# Cut the monkey out and make two die-cut stickers like the goldfish ones.
import sys, numpy as np, cv2
from PIL import Image, ImageFilter
from rembg import remove, new_session
SRC, OUT = sys.argv[1], sys.argv[2]
WHICH = sys.argv[3] if len(sys.argv) > 3 else 'both'
BAR = WHICH != 'small'  # the towel bar only exists in the first photo
im = Image.open(SRC).convert('RGB')
cut = remove(im, session=new_session('isnet-general-use'))
soft = np.array(cut.split()[-1])
if BAR: soft[270:320, 600:] = 0  # towel bar behind the head
else: soft[:172, 176:] = 0  # tree trunk beside the bob haircut
a = np.where(soft > 40, 255, 0).astype(np.uint8)
a = cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3,3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(a)  # keep the biggest piece only
keep = lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
a = np.where(cv2.dilate(keep.astype(np.uint8), np.ones((5,5), np.uint8)) > 0, soft, 0).astype(np.uint8)
cut.putalpha(Image.fromarray(a)); cut = cut.crop(cut.getbbox())
cut.save(f'{OUT}/monkey-cut.png')
def sticker(name, box, color, pad):
    w, h = box; s = min((w - 2*pad) / cut.width, (h - 2*pad) / cut.height)
    m = cut.resize((round(cut.width*s), round(cut.height*s)), Image.LANCZOS)
    W, H = m.width + 2*pad, m.height + 2*pad
    al = np.zeros((H, W), np.uint8); al[pad:pad+m.height, pad:pad+m.width] = np.array(m.split()[-1])
    border = cv2.dilate(np.where(al > 110, 255, 0).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*pad-1, 2*pad-1)))
    border = cv2.GaussianBlur(border, (3,3), 0)
    out = Image.new('RGBA', (W, H), color + (0,)); out.putalpha(Image.fromarray(border))
    out.alpha_composite(m, (pad, pad)); out.save(f'{OUT}/{name}.png'); print(name, out.size)
if WHICH in ('both', 'big'): sticker('fishtv', (267, 290), (255, 236, 120), 8)   # big one, yellow edge
if WHICH in ('both', 'small'): sticker('fish', (183, 228), (176, 214, 245), 8)  # small one, light blue edge
