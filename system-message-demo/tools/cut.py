import sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from rembg import remove, new_session
SRC, OUT = sys.argv[1], sys.argv[2]
im = Image.open(SRC).convert('RGB'); W, H = im.size
sess = new_session('isnet-general-use')
STICK = {  # name: box (x0,y0,x1,y1) in source px
 'm':(265,0,352,92), 'fishtv':(345,45,612,335), 'fish':(85,232,268,460),
 'phone':(58,506,104,546), 'hand':(648,776,680,810), 'pc':(486,838,736,1116),
 'balloons':(450,940,553,1060), 'jp':(675,890,736,1036), 'camera':(237,848,373,936)}
mask_st = np.zeros((H,W), np.uint8)
for n,b in STICK.items():
    c = im.crop(b).resize(((b[2]-b[0])*3,(b[3]-b[1])*3), Image.LANCZOS)
    a = remove(c, session=sess).split()[-1].resize((b[2]-b[0],b[3]-b[1]), Image.LANCZOS)
    rgba = im.crop(b).copy(); rgba.putalpha(a); rgba.save(f'{OUT}/{n}.png')
    m = (np.array(a) > 40).astype(np.uint8)*255
    mask_st[b[1]:b[3], b[0]:b[2]] |= m
# coded overlays that replace pictured items
CODED = [(518,9,625,86),(90,258,165,298),(105,540,201,575),(132,535,302,558)]
for x0,y0,x1,y1 in CODED: mask_st[y0:y1, x0:x1] = 255
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))
mask1 = cv2.dilate(mask_st, k)
src = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)
clean1 = cv2.inpaint(src, mask1, 6, cv2.INPAINT_TELEA)
c1 = Image.fromarray(cv2.cvtColor(clean1, cv2.COLOR_BGR2RGB))
# warning dialog: repaint title + body where the camera sat
d = ImageDraw.Draw(c1)
tb = c1.getpixel((440,896)); body = c1.getpixel((470,960))
d.rectangle((291,889,457,919), fill=tb); d.rectangle((291,920,372,936), fill=body)
try: f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Black.ttf', 19)
except Exception: f = ImageFont.load_default()
d.text((300,892),'WARNING', font=f, fill=(25,30,90))
WIN = {'notif':(406,560,628,684),'upload':(426,728,589,820),'howday':(58,690,217,756),
 'media':(16,558,214,693),'calc':(146,769,230,880),'warn':(287,883,507,1116),
 'f1':(358,766,398,802),'f2':(358,813,398,850),'f3':(358,861,398,888),
 'f4':(75,796,118,832),'f5':(75,843,118,880),'cd':(279,382,371,471)}
for n,b in WIN.items(): c1.crop(b).save(f'{OUT}/{n}.png')
mask2 = mask1.copy()
for x0,y0,x1,y1 in WIN.values(): mask2[y0:y1, x0:x1] = 255
base = cv2.inpaint(cv2.cvtColor(np.array(c1), cv2.COLOR_RGB2BGR), mask2, 8, cv2.INPAINT_TELEA)
base = Image.fromarray(cv2.cvtColor(base, cv2.COLOR_BGR2RGB))
base.save(f'{OUT}/base.webp', quality=88)
for n,b in {'h1':(45,8,292,112),'h2':(368,423,712,472),'wait':(214,720,306,752),'star':(128,880,154,906)}.items():
    base.crop(b).save(f'{OUT}/{n}.png')
print('done')
