# Split the poster into layered pieces + a clean background (LaMa fill).
# usage: python cut.py poster.webp img/
import sys, numpy as np, cv2
from PIL import Image
from simple_lama_inpainting import SimpleLama
SRC, OUT = sys.argv[1], sys.argv[2]
lama = SimpleLama()
im = Image.open(SRC).convert('RGB'); W, H = im.size
O = np.array(im)
def fill(arr, mask, box=None, scale=2, pad=48):
    # LaMa on a local crop (upscaled) so the fill copies nearby detail, untouched pixels kept
    if not mask.any(): return arr
    ys, xs = np.nonzero(mask)
    x0, y0 = max(0, xs.min()-pad), max(0, ys.min()-pad)
    x1, y1 = min(W, xs.max()+pad), min(H, ys.max()+pad)
    if box: x0, y0, x1, y1 = max(x0, box[0]-pad), max(y0, box[1]-pad), min(x1, box[2]+pad), min(y1, box[3]+pad)
    c, m = arr[y0:y1, x0:x1], mask[y0:y1, x0:x1]
    w, h = (x1-x0)*scale, (y1-y0)*scale
    out = lama(Image.fromarray(c).resize((w, h), Image.NEAREST), Image.fromarray(m).resize((w, h), Image.NEAREST))
    out = np.array(out.convert('RGB').crop((0, 0, w, h)).resize((x1-x0, y1-y0), Image.LANCZOS))
    res = arr.copy(); sub = res[y0:y1, x0:x1]; sub[m > 0] = out[m > 0]; return res
# bottom -> top. kind: 'win' keeps its full rectangle, 'cut' gets a shape from the difference to the background
LAYERS = [
 ('mainwin','win',(78,264,659,753)), ('vk','cut',(46,353,147,454)), ('hourglass','cut',(596,376,713,547)),
 ('sad','cut',(551,503,629,577)), ('bubble1','cut',(33,573,432,647)), ('error','win',(494,650,702,788)),
 ('folder','cut',(528,766,627,852)), ('warning','win',(141,700,484,880)), ('arrow','cut',(158,845,237,965)),
 ('bubble2','cut',(390,860,608,925)), ('hearts','cut',(424,928,567,956)), ('heart','cut',(98,76,184,167)),
 ('hand','cut',(626,168,685,237)),
]
allm = np.zeros((H, W), np.uint8)
for _, _, (x0,y0,x1,y1) in LAYERS: allm[y0-3:y1+3, x0-3:x1+3] = 255
base = fill(O, allm, scale=1, pad=80)
# background is flat pixel blocks: redraw the big holes as blocks in the page's own colors
bgpix = O[allm == 0].reshape(-1, 3).astype(float)
Z = np.float32(bgpix[::7]); _, lab, cen = cv2.kmeans(Z, 3, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1), 3, cv2.KMEANS_PP_CENTERS)
cen = cen[np.argsort(-cen.sum(1))]  # light -> dark
dist = cv2.distanceTransform(allm, cv2.DIST_L2, 5)
G = 13
q = base.copy()
for gy in range(0, H, G):
    for gx in range(0, W, G):
        cell = allm[gy:gy+G, gx:gx+G]
        if not cell.any(): continue
        col = base[gy:gy+G, gx:gx+G].reshape(-1, 3).mean(0)
        k = np.argmin(((cen - col) ** 2).sum(1))
        deep = dist[gy:gy+G, gx:gx+G].mean() > 26
        if deep: k = 0  # far from any edge: plain page color
        blk = q[gy:gy+G, gx:gx+G]; blk[cell > 0] = cen[k]
rng = np.random.default_rng(3)  # a few soft blocks so the middle is not empty
for _ in range(9):
    bx, by = rng.integers(6, 50) * G, rng.integers(22, 66) * G
    bw, bh = rng.integers(3, 8) * G, rng.integers(2, 6) * G
    reg = (dist[by:by+bh, bx:bx+bw] > 26)
    blk = q[by:by+bh, bx:bx+bw]; blk[reg] = cen[1]
base = np.clip(q + rng.normal(0, 1.2, q.shape) * (allm[..., None] > 0), 0, 255).astype(np.uint8)
def holes_filled(m):
    p = cv2.copyMakeBorder(m, 1,1,1,1, cv2.BORDER_CONSTANT, 0); ff = p.copy()
    cv2.floodFill(ff, None, (0,0), 255)
    return (m | (255 - ff[1:-1,1:-1]))
alphas = {}  # full-size alpha of each piece
for i in range(len(LAYERS)-1, -1, -1):
    name, kind, (x0,y0,x1,y1) = LAYERS[i]
    above = np.zeros((H, W), np.uint8)
    for n2, _, _ in LAYERS[i+1:]: above |= alphas[n2]
    above = cv2.dilate(above, np.ones((9,9), np.uint8))
    reg = np.zeros((H, W), np.uint8); reg[y0:y1, x0:x1] = 255
    if name in ('error', 'warning'):  # flat UI windows: plain neighbour-colour fill looks right
        hole = cv2.dilate(above & reg, np.ones((3,3), np.uint8)) & reg
        clean = O.copy()
        if hole.any():  # inpaint inside the window crop only, so nothing outside bleeds in
            sub = cv2.inpaint(np.ascontiguousarray(O[y0:y1, x0:x1]), np.ascontiguousarray(hole[y0:y1, x0:x1]), 3, cv2.INPAINT_TELEA)
            clean[y0:y1, x0:x1] = sub
            if name == 'error':  # rows of this box are uniform: copy each hidden pixel from its row's left side
                hy, hx = np.nonzero(hole[y0:y1, x0:x1]); clean[y0 + hy, x0 + hx] = O[y0 + hy, x0 + 20]
    else:
        clean = fill(O, above & reg, box=(x0,y0,x1,y1), pad=0)  # only the piece itself as context
    a = np.zeros((H, W), np.uint8)
    if kind == 'win':
        a[y0:y1, x0:x1] = 255
    else:
        c = clean.astype(int); r, g, b = c[...,0], c[...,1], c[...,2]
        # each sticker has a closed outline in one ink: find it, fill inside
        k = 5
        yy, xx = np.mgrid[0:H, 0:W]
        if name == 'hourglass':
            ink = (b > 140) & (r < 80) & (g < 130); k = 13
            ink &= ~((xx >= 650) & (xx <= 661) & (yy > 412) & (yy < 522))  # big window's edge runs behind it
        elif name == 'vk': ink = ((b - r > 30) & (b > 110) & (r < 150) & (g < 160)) | ((r > 170) & (g < 90))
        elif name == 'folder':  # yellow body plus its thin outline, nothing of the black ERROR box
            ink = cv2.dilate(np.where((r > 180) & (g > 160) & (b < 150), 255, 0).astype(np.uint8), np.ones((7,7), np.uint8)) > 0
        elif name in ('sad', 'bubble1'): ink = (c.max(2) < 95) & (c.max(2) - c.min(2) < 40)  # grey-black ink only
        else:
            ink = np.abs(c - base.astype(int)).max(2) > 28  # on the plain page: anything not page
            if name == 'arrow': ink &= ~((b - r > 60) & (b > 120))  # not the dialog's blue edge
        m = np.where(ink, 255, 0).astype(np.uint8) & reg
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((k,k), np.uint8))
        m = holes_filled(m)
        n, lab, st, _ = cv2.connectedComponentsWithStats(m)
        if name == 'hearts':
            for k in range(1, n):  # five separate hearts: drop specks only
                if st[k, cv2.CC_STAT_AREA] < 40: m[lab == k] = 0
        elif n > 1:  # one sticker = one piece
            m = np.where(lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
        a = m & reg
    alphas[name] = a
    piece = np.dstack([clean, a])[y0:y1, x0:x1]
    Image.fromarray(piece.astype(np.uint8), 'RGBA').save(f'{OUT}/{name}.png')
    print(name, kind, int((a > 0).sum()))
Image.fromarray(base).save(f'{OUT}/base.webp', quality=92)
for n, b in {'title':(126,126,608,250),'sp1':(640,110,676,146),'sp2':(68,209,86,228),'sp3':(62,815,98,868),'sp4':(648,825,692,898)}.items():
    Image.fromarray(base).crop(b).save(f'{OUT}/{n}.png')
