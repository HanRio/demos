import cv2,numpy as np,sys
sys.path.insert(0,'tools'); from grid import R
def recon_err(c,s,ox,oy):
    h,w=c.shape[:2]
    xs=np.arange(ox+s/2,w,s); ys=np.arange(oy+s/2,h,s)
    xs=xs[xs<w].astype(int); ys=ys[ys<h].astype(int)
    small=c[np.ix_(ys,xs)]
    # map each pixel to its cell
    cx=np.clip(np.floor((np.arange(w)-ox)/s).astype(int),0,len(xs)-1)
    cy=np.clip(np.floor((np.arange(h)-oy)/s).astype(int),0,len(ys)-1)
    rec=small[np.ix_(cy,cx)]
    return np.abs(rec-c).mean()
def fit(c):
    out=[]
    for s in np.arange(2.5,14.01,0.04):
        e=min((recon_err(c,s,ox,oy),ox,oy) for ox in np.arange(-s/2,s/2,s/6) for oy in np.arange(-s/2,s/2,s/6))
        out.append((s,)+e)
    return out
if __name__=='__main__':
    im=cv2.imread('src.webp').astype(float)
    for k in sys.argv[1:]:
        x0,y0,x1,y1=R[k]; o=fit(im[y0:y1,x0:x1])
        print(k,' '.join(f'{s:.2f}:{e:.1f}' for s,e,_,_ in o[::5]))
