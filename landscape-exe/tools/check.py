"""side by side: original crop | piece rendered back at its scale (over magenta)"""
import cv2,numpy as np,json,sys,glob
SRC=cv2.imread('src.webp'); rows=[]
M=json.load(open('tools/meta.json'))
for n in sys.argv[2:]:
    m=M[n]; im=cv2.imread(f'img/{n}.png',cv2.IMREAD_UNCHANGED)
    W,H=round(m['w']*m['s']),round(m['h']*m['s'])
    up=cv2.resize(im,(W,H),interpolation=cv2.INTER_NEAREST)
    x,y=round(m['x']),round(m['y'])
    o=SRC[y:y+H,x:x+W].copy(); bg=np.full_like(o,(255,0,255)); a=up[...,3:]/255.
    r=(up[...,:3]*a+bg*(1-a)).astype(np.uint8)
    pair=np.hstack([o,np.full((H,6,3),255,np.uint8),r]); z=float(sys.argv[1])
    rows.append(cv2.resize(pair,None,fx=z,fy=z,interpolation=cv2.INTER_NEAREST))
w=max(r.shape[1] for r in rows)
out=np.vstack([np.pad(r,((0,8),(0,w-r.shape[1]),(0,0)),constant_values=40) for r in rows])
cv2.imwrite('/private/tmp/claude-501/s/590061434950/scratchpad/chk.png',out)
