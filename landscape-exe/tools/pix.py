"""Rebuild each poster piece as true pixel art: find its cell grid, sample one colour per cell, snap to a palette."""
import cv2,numpy as np,json,sys
from scipy import ndimage as nd
SRC=cv2.cvtColor(cv2.imread('src.webp'),cv2.COLOR_BGR2RGB).astype(float)
BEIGE=np.array([243,240,232.]); BLUE=np.array([24,75,163.])
def dist(c,col): return np.sqrt(((c-col)**2).sum(-1))
def hsv(c): return cv2.cvtColor(c.clip(0,255).astype(np.uint8),cv2.COLOR_RGB2HSV).astype(int)

def cells(n,o,s):
    k=np.floor((np.arange(n)-o)/s).astype(int); k0=k.min()
    ctr=np.clip((o+(np.arange(k0,k.max()+1))*s+s/2).astype(int),0,n-1)
    return k-k0,ctr,o+k0*s
def recon(c,s,ox,oy):
    h,w=c.shape[:2]
    cx,px,gx=cells(w,ox,s); cy,py,gy=cells(h,oy,s)
    return c[np.ix_(py,px)],cy,cx,gx,gy
def err(c,m,s,ox,oy):
    small,cy,cx,_,_=recon(c,s,ox,oy); r=small[np.ix_(cy,cx)]
    return np.abs(r-c)[m].mean()
def find_grid(c,m,lo,hi):
    best=None
    for s in np.arange(lo,hi,0.02):
        e=min((err(c,m,s,ox,oy),ox,oy) for ox in np.arange(0,s,s/5) for oy in np.arange(0,s,s/5))
        if best is None or e[0]<best[0]: best=(e[0],s)+e[1:]
    e,s,_,_=best
    e2=min((err(c,m,s,ox,oy),ox,oy) for ox in np.arange(0,s,.25) for oy in np.arange(0,s,.25))
    return s,e2[1],e2[2],e2[0]
def palette(px,thr=22):
    """greedy merge of similar colours, returns palette"""
    q=(px//4*4).astype(int); u,cnt=np.unique(q,axis=0,return_counts=True)
    order=np.argsort(-cnt); pal=[]
    for i in order:
        col=u[i]+2
        if not pal or min(np.abs(np.array(pal)-col).sum(1))>thr: pal.append(col)
    return np.array(pal,float)
def snap(img,pal):
    d=((img[...,None,:]-pal)**2).sum(-1); return pal[d.argmin(-1)]

def piece(name,box,maskfn,grid=None,thr=22,fix=None):
    x0,y0,x1,y1=box; c=SRC[y0:y1,x0:x1].copy()
    if fix: c=fix(c)
    m=maskfn(c)
    if grid:
        s,ox,oy,e=find_grid(c,m,*grid) if len(grid)==2 else (*grid,0)
        small,cy,cx,gx,gy=recon(c,s,ox,oy); gx+=x0; gy+=y0
        a=np.zeros(small.shape[:2]);np.add.at(a,(cy[:,None].repeat(len(cx),1),cx[None].repeat(len(cy),0)),m)
        n=np.zeros_like(a);np.add.at(n,(cy[:,None].repeat(len(cx),1),cx[None].repeat(len(cy),0)),1)
        alpha=(a/np.maximum(n,1))>.5
        # origin of cell 0 in poster coords
    else:
        s,small,alpha,gx,gy,e=1,c,m,x0,y0,0
    return save(name,small,alpha,gx,gy,s,thr,e)
def save(name,small,alpha,gx,gy,s,thr=22,e=0):
    pal=palette(small[alpha],thr) if alpha.any() else None
    out=snap(small,pal) if pal is not None else small
    rgba=np.dstack([out,alpha*255]).clip(0,255).astype(np.uint8)
    ys,xs=np.where(alpha); rgba=rgba[ys.min():ys.max()+1,xs.min():xs.max()+1]
    meta=dict(x=round(float(gx+xs.min()*s),2),y=round(float(gy+ys.min()*s),2),s=round(float(s),3),w=int(rgba.shape[1]),h=int(rgba.shape[0]),err=round(float(e),1),colors=len(pal))
    cv2.imwrite(f'img/{name}.png',cv2.cvtColor(rgba,cv2.COLOR_RGBA2BGRA))
    print(name,meta,flush=True); return meta
