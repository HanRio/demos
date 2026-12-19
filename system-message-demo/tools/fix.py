import sys, numpy as np, cv2
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
src = cv2.imread(SRC)  # BGR
def gc(name, box, pad=3, extra=None):
    x0,y0,x1,y1 = box
    m = np.zeros(src.shape[:2], np.uint8)
    bg, fg = np.zeros((1,65),np.float64), np.zeros((1,65),np.float64)
    cv2.grabCut(src, m, (x0+pad,y0+pad,x1-x0-2*pad,y1-y0-2*pad), bg, fg, 8, cv2.GC_INIT_WITH_RECT)
    a = np.where((m==1)|(m==3),255,0).astype(np.uint8)[y0:y1,x0:x1]
    if extra: a = extra(a)
    a = cv2.GaussianBlur(a,(3,3),0)
    rgb = cv2.cvtColor(src[y0:y1,x0:x1], cv2.COLOR_BGR2RGB)
    Image.fromarray(np.dstack([rgb,a])).save(f'{OUT}/{name}.png')
gc('m',(262,0,353,94),2)
gc('camera',(236,847,374,938),2)
gc('phone',(56,504,106,548),2)
# small fish: drop the OMG bubble area
f = Image.open(f'{OUT}/fish.png'); a = np.array(f.split()[-1]); a[258-232:300-232, 90-85:168-85] = 0
f.putalpha(Image.fromarray(a)); f.save(f'{OUT}/fish.png')
# pc: drop balloons, 'miss' text, search bar
p = Image.open(f'{OUT}/pc.png'); a = np.array(p.split()[-1])
bl = np.array(Image.open(f'{OUT}/balloons.png').split()[-1])
sub = a[940-838:1060-838, 450-486+36:553-486]  # overlap region
bx0 = 486-450  # balloons crop starts at x450; pc at 486
a[940-838:1060-838, 0:553-486] = np.where(bl[:, bx0:] > 40, 0, a[940-838:1060-838, 0:553-486])
a[0:880-838, 0:540-486] = 0
a[1058-838:, 0:645-486] = 0
p.putalpha(Image.fromarray(a)); p.save(f'{OUT}/pc.png')
print('ok')
