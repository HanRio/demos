import sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from simple_lama_inpainting import SimpleLama
SRC, OUT = sys.argv[1], sys.argv[2]
lama = SimpleLama()
im = Image.open(SRC).convert('RGB'); W, H = im.size
def fill(img, mask):
    out = lama(img, Image.fromarray(mask)).convert('RGB').crop((0, 0, W, H))
    keep = Image.fromarray(255 - mask)  # untouched pixels stay exactly as the photo
    out.paste(img, (0, 0), keep); return out
POS = {'m':(262,0),'fishtv':(345,45),'fish':(85,232),'phone':(56,504),'pc':(486,838),'balloons':(450,940),'jp':(675,890),'camera':(236,847)}
mask = np.zeros((H,W), np.uint8)
for n,(x,y) in POS.items():
    a = np.array(Image.open(f'{OUT}/{n}.png').split()[-1]); h,w = a.shape; h=min(h,H-y); w=min(w,W-x)
    mask[y:y+h, x:x+w] |= np.where(a[:h,:w] > 20, 255, 0).astype(np.uint8)
mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17)))
for x0,y0,x1,y1 in [(528,834,676,1004),(486,996,716,1062),(645,1058,736,1116),(234,845,290,938),(262,0,354,95),(505,834,530,1000)]:
    mask[y0:y1, x0:x1] = 255
# fixed coded overlays (HELLO, OMG, march, bar) always cover their spot: no fill needed there
c1 = fill(im, mask)
# computer: take back the keyboard corner the balloons hid
pc = Image.open(f'{OUT}/pc.png'); pa = np.array(pc.split()[-1])
ba = np.array(Image.open(f'{OUT}/balloons.png').split()[-1])
reg = np.zeros_like(pa); bx = 486-450
reg[940-838:1060-838, 0:553-486] = ba[:, bx:]
reg[:1000-838, :] = 0; reg[1058-838:, :] = 0  # keyboard rows only
reg[:, :490-486] = 0
pa = np.maximum(pa, np.where(reg > 20, 255, 0).astype(np.uint8))
pc_rgb = im.crop((486,838,736,1116)); pc_rgb.paste(c1.crop((486,838,736,1116)), (0,0), Image.fromarray(np.where(reg > 20, 255, 0).astype(np.uint8))); pc_rgb.putalpha(Image.fromarray(cv2.GaussianBlur(pa,(3,3),0))); pc_rgb.save(f'{OUT}/pc.png')
# warning dialog: keep its real text wherever the camera did not actually sit
raw = np.zeros((H,W), np.uint8)
for n,(x,y) in POS.items():
    a = np.array(Image.open(f'{OUT}/{n}.png').split()[-1]); h,w = a.shape; h=min(h,H-y); w=min(w,W-x)
    raw[y:y+h, x:x+w] |= np.where(a[:h,:w] > 10, 255, 0).astype(np.uint8)
keep = np.zeros((H,W), np.uint8); keep[920:1116, 287:507] = 255; keep[raw > 0] = 0
keep = cv2.erode(255 - cv2.dilate(255 - keep, np.ones((5,5),np.uint8)), np.ones((1,1),np.uint8))
c1.paste(im, (0,0), Image.fromarray(keep))
d = ImageDraw.Draw(c1)
tb = c1.getpixel((440,896)); body = c1.getpixel((470,960))
d.rectangle((291,889,457,919), fill=tb); d.rectangle((291,920,372,936), fill=body)
f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Black.ttf', 19)
d.text((300,891),'WARNING', font=f, fill=(255,255,255))
WIN = {'notif':(406,560,628,684),'upload':(426,728,589,820),'howday':(58,690,217,756),
 'media':(16,558,214,693),'calc':(146,769,230,880),'warn':(287,883,507,1116),
 'f1':(358,766,398,802),'f2':(358,813,398,850),'f3':(358,861,398,888),
 'f4':(75,796,118,832),'f5':(75,843,118,880),'cd':(279,382,371,471)}
for n,b in WIN.items(): c1.crop(b).save(f'{OUT}/{n}.png')
m2 = mask.copy()
for x0,y0,x1,y1 in WIN.values(): m2[y0-5:y1+5, x0-5:x1+5] = 255
base = fill(im, m2)
base.save(f'{OUT}/base.webp', quality=90)
for n,b in {'h1':(45,8,292,112),'h2':(368,423,712,472),'wait':(214,720,306,752),'star':(128,880,154,906)}.items():
    base.crop(b).save(f'{OUT}/{n}.png')
base.save('/private/tmp/claude-501/s/590061434950/scratchpad/base2.png')
print('ok', base.size)
