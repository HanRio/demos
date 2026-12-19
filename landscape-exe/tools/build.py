"""Write index.html and the Aseprite build script from tools/meta.json."""
import json,cv2,numpy as np,os
M=json.load(open('tools/meta.json')); T='/private/tmp/claude-501/s/590061434950/scratchpad/ase'
order=['land','spark','start','hand','pad','pink1','pink2','warn','bheart','rock','plant','bubble','folder','cursors','title','red','loadtxt','elea']
fixed={'land','title','loadtxt','elea','red','hand'}
imgs=[]
for n in order:
    m=M[n]; cls='' if n in fixed else ' class="drag"'
    st=f"left:{m['x']}px;top:{m['y']}px;width:{round(m['w']*m['s'],2)}px"
    if n=='red': st+=';cursor:pointer'
    if n=='hand': st+=';pointer-events:none'
    imgs.append(f'<img id="{n}"{cls} src="img/{n}.png" alt="" style="{st}">')
open('index.html','w').write(open('tools/page.tpl.html').read().replace('%%IMGS%%','\n'.join(imgs)))
lua=['local spr=Sprite(1080,1350)','local bg=spr.layers[1]; bg.name="background"','local im=Image(1080,1350); im:clear(Color{r=243,g=240,b=232}); spr:newCel(bg,1,im,Point(0,0))',
 f'do local l=spr:newLayer(); l.name="frame"; spr:newCel(l,1,Image{{fromFile="{T}/frame.png"}},Point(0,0)) end']
for n in order:
    m=M[n]; a=cv2.imread(f'img/{n}.png',cv2.IMREAD_UNCHANGED)
    if a.shape[2]==3: a=np.dstack([a,np.full(a.shape[:2],255,np.uint8)])
    cv2.imwrite(f'{T}/{n}.png',cv2.resize(a,(round(m['w']*m['s']),round(m['h']*m['s'])),interpolation=cv2.INTER_NEAREST))
    lua.append(f'do local l=spr:newLayer(); l.name="{n}"; spr:newCel(l,1,Image{{fromFile="{T}/{n}.png"}},Point({round(m["x"])},{round(m["y"])})) end')
lua.append(f'spr:saveAs("{os.getcwd()}/poster.aseprite")')
open('tools/build.lua','w').write('\n'.join(lua))
