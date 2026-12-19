import sys; sys.path.insert(0,'tools')
from pix import *
only=sys.argv[1:]
import os
M=json.load(open('tools/meta.json')) if os.path.exists('tools/meta.json') else {}
def P(name,*a,**k):
    if only and name not in only: return
    M[name]=piece(name,*a,**k); json.dump(M,open('tools/meta.json','w'),indent=1)
P('title',(70,255,440,305),lambda c:c.min(-1)>170,(4.3,5.4))
P('loadtxt',(430,135,675,178),lambda c:dist(c,BEIGE)>60,(4.8,5.4))
P('elea',(888,1306,1042,1346),lambda c:dist(c,BEIGE)>60,(4.3,5.6))
P('red',(940,246,1020,318),lambda c:dist(c,BLUE)>60,thr=40)
P('spark',(748,336,946,486),lambda c:(c[...,0]>170)&(c[...,1]>160)&(c[...,2]<150))

def fillmask(core,near=0,extra=None,close=3,keep=1):
    m=core.copy()
    if near:
        d=nd.binary_dilation(core,iterations=near)
        m|=d&extra
    m=nd.binary_closing(m,iterations=close); m=nd.binary_fill_holes(m)
    lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); keepi=np.argsort(-sz)[:keep]+1
    return np.isin(lab,keepi)
H=lambda c:hsv(c)
def do_start():
    c=SRC[498:724,336:792]; s,ox,oy=12.24,7.25,7.25
    sm,cy,cx,gx,gy=recon(c,s,ox,oy); sm=sm.copy()
    for y in (10,11,12): sm[y,29:36]=sm[9,29:36]
    for y in (13,14,15):
        for x in range(1,8): sm[y,36-x]=sm[y,x]
    ext={1:4,2:3,3:2,13:2,14:3,15:4}
    al=np.zeros(sm.shape[:2],bool)
    for y in range(1,16): l=ext.get(y,1); al[y,l:37-l]=True
    return save('start',sm,al,gx+336,gy+498,s,22)
if not only or 'start' in only: M['start']=do_start(); json.dump(M,open('tools/meta.json','w'),indent=1)
def m_hand(c):
    white=(c.min(-1)>228)&(c[...,2]>244)
    blue=(c[...,2]-c[...,0]>90)&(c[...,0]<70)
    lab,n=nd.label(white); sz=nd.sum(white,lab,range(1,n+1)); w=lab==(sz.argmax()+1)
    m=w|(nd.binary_dilation(w,np.ones((3,3)),iterations=4)&blue)
    return nd.binary_fill_holes(m)
P('hand',(688,604,792,724),m_hand)
def m_cur(c):
    white=(c.min(-1)>228)&(c[...,2]>244)
    dark=(c.max(-1)<120)|((c[...,2]-c[...,0]>90)&(c[...,0]<70))
    lab,n=nd.label(white); m=np.zeros_like(white)
    for i in range(1,n+1):
        w=lab==i; ys,xs=np.where(w)
        if w.sum()<30: continue
        t=max(3,int((np.ptp(ys)+1)/20)); m|=w|(nd.binary_dilation(w,np.ones((3,3)),iterations=t)&dark)
    return nd.binary_fill_holes(nd.binary_closing(m,iterations=2))
P('cursors',(6,282,212,624),m_cur)
json.dump(M,open('tools/meta.json','w'),indent=1)

def do_warn():
    x0,y0=6,802; c=SRC[y0:1025,x0:418].copy()
    L,R_,T,B=11-x0,411-x0,808-y0,1018-y0
    # rebuild the part under the blue heart
    for x in range(365-x0,399-x0): c[960-y0:B+1,x]=c[960-y0:B+1,358-x0]
    for y in range(960-y0,990-y0): c[y,399-x0:R_+1]=c[950-y0,399-x0:R_+1]
    for x in range(380-x0,R_+1): c[990-y0:B+1,x]=c[990-y0:B+1,(L+R_)-x]
    yy,xx=np.mgrid[:c.shape[0],:c.shape[1]]; r=22
    m=(xx>=L)&(xx<=R_)&(yy>=T)&(yy<=B)
    for cx_,cy_ in ((L+r,T+r),(R_-r,T+r),(L+r,B-r),(R_-r,B-r)):
        q=((xx-cx_)*np.sign(cx_-(L+R_)/2)>0)&((yy-cy_)*np.sign(cy_-(T+B)/2)>0)&((xx-cx_)**2+(yy-cy_)**2>r*r)
        m&=~q
    return save('warn',c,m,x0,y0,1,30)
if not only or 'warn' in only: M['warn']=do_warn(); json.dump(M,open('tools/meta.json','w'),indent=1)
def do_pad():
    c=SRC[706:842,876:1068]; sm,cy,cx,gx,gy=recon(c,12.8,6.0,5.0)
    # sm col/row 0 is the partial cell before the grid origin
    sm=sm[1:10,1:15]; gx+=12.8; gy+=12.8
    al=np.zeros(sm.shape[:2],bool)
    al[0,1:12]=1; al[1,1:13]=1; al[2:8,0:14]=1; al[8,1:4]=1; al[8,10:13]=1; al[7,5:9]=0
    return save('pad',sm,al,gx+876,gy+706,12.8,30)
if not only or 'pad' in only: M['pad']=do_pad(); json.dump(M,open('tools/meta.json','w'),indent=1)
pink=lambda c:(c[...,0]>200)&(c[...,1]<185)&(c[...,2]>140)&(c[...,0]-c[...,1]>35)
P('pink1',(336,764,396,812),lambda c:fillmask(pink(c),0,None,1,1),(3,9))
P('pink2',(434,800,494,848),lambda c:fillmask(pink(c),0,None,1,1),(3,9))
def m_bh(c):
    blue=(c[...,2]>140)&(c[...,0]<130)&(c[...,2]-c[...,0]>60); wh=c.min(-1)>220
    return fillmask(blue|wh,8,c.max(-1)<50,2,1)
P('bheart',(360,970,472,1068),m_bh,(5.5,8.5))
def m_bub(c):
    core=(c.min(-1)>215)|pink(c)
    return fillmask(core,7,c.max(-1)<60,2,1)
P('bubble',(855,972,962,1066),m_bub,(3,10))

def m_fold(c):
    hs=H(c); yel=(c[...,0]>190)&(c[...,1]>190)&(c[...,2]<130)
    lg=(hs[...,1]<35)&(c.min(-1)>165)&(dist(c,BEIGE)>14)
    sh=(hs[...,1]<35)&(c.max(-1)>110)&(c.max(-1)<205)
    return fillmask(yel|lg,9,(c.max(-1)<70)|sh,3,1)
P('folder',(818,1062,1080,1266),m_fold,thr=30)
def m_rock(c):
    hs=H(c); notblue=~((c[...,2]>c[...,0]+35)|(dist(c,BLUE)<70))
    grey=(hs[...,1]<45)&(c.max(-1)>60)&(c.max(-1)<230)&(dist(c,BEIGE)>20)&notblue
    grn=(c[...,1]>c[...,0]+25)&(hs[...,1]>90)&(c[...,1]>110)
    dk=(c.max(-1)<75)&notblue&((hs[...,1]<60)|(c[...,1]>c[...,0]+10))
    m=fillmask(grey,3,dk&(hs[...,1]<60),1,1)&notblue
    m[:12]=False
    return m
P('rock',(74,1010,430,1300),m_rock,(6.6,7.1),thr=20)

def m_plant(c):
    hs=H(c); grn=(c[...,1]>c[...,0]+20)&(hs[...,1]>70)&(c[...,1]>80)
    dk=(c.max(-1)<90)&(c[...,1]>=c[...,0])&(c[...,2]<c[...,1]+10)
    m=fillmask(grn|pink(c),6,dk,1,4)
    bad=((c[...,2]>c[...,1]-5)|((c[...,0]>c[...,1]-25)&(c.max(-1)>70)))&~pink(c)
    return m&~bad
P('plant',(250,1105,428,1300),m_plant,(6.5,7.0),thr=20)
