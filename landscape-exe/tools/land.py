"""Landscape as 5px pixel art; cells hidden by pieces are filled by LaMa at cell scale, then snapped to the landscape palette."""
import sys,json; sys.path.insert(0,'tools'); from pix import *
from PIL import Image
from simple_lama_inpainting import SimpleLama
M=json.load(open('tools/meta.json'))
X0,Y0,X1,Y1=69,342,1015,1271
c=SRC[Y0:Y1,X0:X1]; s=5.0
e,ox,oy=min((err(c,np.ones(c.shape[:2],bool),s,a,b),a,b) for a in np.arange(0,5,.5) for b in np.arange(0,5,.5))
sm,cy,cx,gx,gy=recon(c,s,ox,oy); gx+=X0; gy+=Y0
hid=np.zeros(sm.shape[:2],bool)
for n,m in M.items():
    if n in ('title','loadtxt','elea','red','land'): continue
    a=cv2.imread(f'img/{n}.png',cv2.IMREAD_UNCHANGED)[...,3]>0
    W,Hh=round(m['w']*m['s']),round(m['h']*m['s'])
    a=cv2.resize(a.astype(np.uint8),(W,Hh),interpolation=cv2.INTER_NEAREST)>0
    for j in range(sm.shape[0]):
        for i in range(sm.shape[1]):
            px,py=int(gx+i*s+2.5-m['x']),int(gy+j*s+2.5-m['y'])
            if 0<=px<W and 0<=py<Hh and a[py,px]: hid[j,i]=True
hid=nd.binary_dilation(hid,iterations=2)
pal=palette(sm[~hid],18)
big=cv2.resize(sm.clip(0,255).astype(np.uint8),None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST)
mk=cv2.resize(hid.astype(np.uint8)*255,None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST)
out=np.array(SimpleLama()(Image.fromarray(big),Image.fromarray(mk)))[:big.shape[0],:big.shape[1]]
fill=cv2.resize(out,(sm.shape[1],sm.shape[0]),interpolation=cv2.INTER_AREA).astype(float)
res=np.where(hid[...,None],fill,sm)
res=snap(res,pal)
cv2.imwrite('img/land.png',cv2.cvtColor(res.clip(0,255).astype(np.uint8),cv2.COLOR_RGB2BGR))
M['land']=dict(x=round(float(gx),2),y=round(float(gy),2),s=s,w=int(res.shape[1]),h=int(res.shape[0]),colors=len(pal))
json.dump(M,open('tools/meta.json','w'),indent=1); print(M['land'],hid.sum())
