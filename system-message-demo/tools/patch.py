# Rebuild hidden structure (checker, window bands, frame lines, paper) where LaMa invented junk.
import sys, numpy as np, cv2
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
o = np.array(Image.open(SRC).convert('RGB')).astype(float)
b = np.array(Image.open(f'{OUT}/base.webp').convert('RGB')).astype(float)
H, W = o.shape[:2]
rng = np.random.default_rng(7)
POS = {'m':(262,0),'fishtv':(345,45),'fish':(85,232),'phone':(56,504),'pc':(486,838),'balloons':(450,940),'jp':(675,890),'camera':(236,847)}
mask = np.zeros((H,W), np.uint8)
for n,(x,y) in POS.items():
    a = np.array(Image.open(f'{OUT}/{n}.png').split()[-1]); h,w = a.shape; h=min(h,H-y); w=min(w,W-x)
    mask[y:y+h, x:x+w] |= np.where(a[:h,:w] > 20, 255, 0).astype(np.uint8)
mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))
WIN = [(406,560,628,684),(426,728,589,820),(58,690,217,756),(16,558,214,693),(146,769,230,880),(287,883,507,1116),
       (358,766,398,802),(358,813,398,850),(358,861,398,888),(75,796,118,832),(75,843,118,880),(279,382,371,471)]
for x0,y0,x1,y1 in WIN: mask[y0-5:y1+5, x0-5:x1+5] = 255
# whole-object boxes so no edge of the photo object survives behind it
for x0,y0,x1,y1 in [(528,834,676,1004),(486,996,716,1062),(645,1058,736,1116),(234,845,290,938),(262,0,354,95),(505,834,530,1000)]:
    mask[y0:y1, x0:x1] = 255
mask[688:705, 12:60] = 255  # bottom edge of the heart window
M = mask > 0
def put(y0,y1,x0,x1,fn):
    for y in range(max(0,y0), min(H,y1)):
        for x in range(max(0,x0), min(W,x1)):
            if M[y,x]: b[y,x] = fn(x,y)
noise = lambda s=3: rng.normal(0, s, 3)

# --- checker phase from a clean patch of the original
g = o[500:535, 120:200].mean(2); best = None
for P in (24, 25, 26):
    h = P / 2
    for oy in range(P):
        for ox in range(P):
            yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]]
            pat = (((xx+120+ox)//h + (yy+500+oy)//h) % 2).astype(bool)
            d = abs(g[pat].mean() - g[~pat].mean())
            if best is None or d > best[0]: best = (d, P, ox, oy, pat)
_, P, ox, oy, pat = best; h = P/2
patch = o[500:535, 120:200]
cA = patch[pat].mean(0); cB = patch[~pat].mean(0)
checker = lambda x,y: (cA if ((x+ox)//h + (y+oy)//h) % 2 else cB) + noise(4)
paperTop = o[520:540, 18:28].reshape(-1,3).mean(0)
paperLow = o[990:1010, 140:160].reshape(-1,3).mean(0)
paper = lambda x,y: paperTop + (paperLow-paperTop)*np.clip((y-500)/600,0,1) + noise(3)
dark = np.array([40,38,45.])

# --- left column
put(500, 690, 14, 33, paper)
# checker: repeat the clean checker rows under the processing window (period 52), stepping past the phone
def checker2(x, y):
    sy = 510 + (y - 510) % 26; sx = x
    while M[sy, sx] and sx < 300: sx += 26
    return o[sy, sx] + noise(2)
put(500, 690, 30, 205, checker2)
# narrow window strip continues left under the heart window
for y in range(556, 690):
    for x in range(199, 224):
        if M[y,x]: b[y,x] = (dark if x in (199,200) and y >= 573 else np.median(o[y, 213:310], 0)) + noise(2)
# PROGRESS window: blue rows taken from the visible right part, text pixels skipped
rows = {}
for y in range(686, 770):
    row = o[y, 228:306]; blue = row[(row[:,2] > row[:,0] + 40) & (row[:,2] > row[:,1] + 25)]
    if len(blue) > 8: rows[y] = np.median(blue, 0)
ks = sorted(rows)
def bluerow(y):
    lo = max([k for k in ks if k <= y], default=ks[0]); hi = min([k for k in ks if k >= y], default=ks[-1])
    return rows[lo] if lo == hi else rows[lo] + (rows[hi]-rows[lo])*(y-lo)/(hi-lo)
sm = {y: np.median([bluerow(k) for k in range(max(686,y-12), min(770,y+12))], 0) for y in range(686, 770)}
for y in range(686, 770):
    col = sm[y]
    for x in range(14, 228):
        if not M[y,x]: continue
        if x < 42: b[y,x] = paper(x,y)
        elif x < 46: b[y,x] = dark + noise(3)
        elif y < 689: b[y,x] = dark + noise(3)
        else: b[y,x] = col + noise(3)
# processing text: never meant to change
b[176:232, 58:240] = o[176:232, 58:240]

# --- bottom right frame
YB = 912  # wallpaper bottom edge
for y in range(838, YB):          # grass: copy from higher grass rows
    for x in range(335, 706):
        if M[y,x]:
            sy = 826 + (y - 826) % 52 if y >= 826 else y
            b[y,x] = o[sy, 400 + (x - 400) % 80] + noise(2)
for y in range(838, H):
    for x in range(280, W):
        if not M[y,x] or (y < YB and 335 <= x < 706): continue
        if 287 <= x < 310 and y < 922: c = o[y-80, x]
        elif x in (288, 289) and y >= 922: c = dark
        elif 287 <= x < 310 and y in (921, 922): c = dark
        elif x in (317, 318) and y >= 470: c = dark
        elif x in (722, 723): c = dark
        elif y in (YB, YB+1) and 335 <= x < 706: c = dark
        elif x in (335, 705) and y < YB: c = dark
        else: c = paper(x,y)
        b[y,x] = c + noise(2)
# search bar stays as in the photo
b[1077:1112, 484:646] = o[1077:1112, 484:646]
img = Image.fromarray(np.clip(b,0,255).astype(np.uint8))
img = Image.fromarray(np.where(M[...,None], cv2.GaussianBlur(np.array(img),(3,3),0), np.array(img)))
img.save(f'{OUT}/base.webp', quality=90); img.save('/private/tmp/claude-501/s/590061434950/scratchpad/base3.png')
for n,bx in {'h1':(45,8,292,112),'h2':(368,423,712,472),'wait':(214,720,306,752),'star':(128,880,154,906)}.items():
    img.crop(bx).save(f'{OUT}/{n}.png')
print('checker P', P, ox, oy)
