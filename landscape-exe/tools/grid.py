import cv2,numpy as np
def scores(d):
    n=len(d); out={}
    for s in np.arange(2.0,14.01,0.02):
        b=(0,0)
        for ph in np.arange(0,s,0.25):
            pos=np.round(ph+np.arange(0,n/s)*s).astype(int)-1
            pos=pos[(pos>=0)&(pos<n)]
            if len(pos)>=4: b=max(b,(d[pos].mean()/(d.mean()+1e-6),ph))
        out[round(s,2)]=b
    return out
def best(d,frac=.85):
    sc=scores(d); m=max(v[0] for v in sc.values())
    for s in sorted(sc):
        if sc[s][0]>=frac*m and sc[s][0]>1.3: 
            # refine: local max near s
            cand=[t for t in sc if abs(t-s)<.3]; t=max(cand,key=lambda t:sc[t][0]); return t,sc[t][1],round(sc[t][0],2)
def find(im,box):
    x0,y0,x1,y1=box; c=im[y0:y1,x0:x1].astype(float)
    dx=np.abs(np.diff(c,axis=1)).sum(2).sum(0); dy=np.abs(np.diff(c,axis=0)).sum(2).sum(1)
    return best(dx),best(dy)
R=dict(sky=(80,350,1000,500),mid=(80,700,1000,800),grass=(450,900,850,1250),title=(70,255,440,305),
  load=(320,85,760,130),loadtxt=(430,135,675,178),start=(345,505,770,690),rock=(85,1030,300,1290),
  plant=(260,1120,415,1290),warn=(15,810,410,1015),fold=(830,1075,1070,1255),pad=(882,712,1062,835),
  bheart=(365,975,465,1062),bub=(860,978,955,1055),curbig=(12,288,140,450),elea=(890,1310,1040,1345),spark=(750,340,940,480),hand=(695,612,785,715),red=(945,250,1015,312))
if __name__=='__main__':
    im=cv2.imread('src.webp')
    for k,b in R.items(): print(k,find(im,b))
