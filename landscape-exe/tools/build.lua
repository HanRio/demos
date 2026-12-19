local spr=Sprite(1080,1350)
local bg=spr.layers[1]; bg.name="background"
local im=Image(1080,1350); im:clear(Color{r=243,g=240,b=232}); spr:newCel(bg,1,im,Point(0,0))
do local l=spr:newLayer(); l.name="frame"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/frame.png"},Point(0,0)) end
do local l=spr:newLayer(); l.name="land"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/land.png"},Point(68,338)) end
do local l=spr:newLayer(); l.name="spark"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/spark.png"},Point(752,342)) end
do local l=spr:newLayer(); l.name="start"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/start.png"},Point(343,505)) end
do local l=spr:newLayer(); l.name="hand"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/hand.png"},Point(696,616)) end
do local l=spr:newLayer(); l.name="pad"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/pad.png"},Point(882,711)) end
do local l=spr:newLayer(); l.name="pink1"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/pink1.png"},Point(344,770)) end
do local l=spr:newLayer(); l.name="pink2"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/pink2.png"},Point(443,806)) end
do local l=spr:newLayer(); l.name="warn"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/warn.png"},Point(11,808)) end
do local l=spr:newLayer(); l.name="bheart"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/bheart.png"},Point(360,973)) end
do local l=spr:newLayer(); l.name="rock"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/rock.png"},Point(70,1023)) end
do local l=spr:newLayer(); l.name="plant"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/plant.png"},Point(258,1122)) end
do local l=spr:newLayer(); l.name="bubble"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/bubble.png"},Point(858,976)) end
do local l=spr:newLayer(); l.name="folder"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/folder.png"},Point(830,1065)) end
do local l=spr:newLayer(); l.name="cursors"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/cursors.png"},Point(14,284)) end
do local l=spr:newLayer(); l.name="title"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/title.png"},Point(77,270)) end
do local l=spr:newLayer(); l.name="red"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/red.png"},Point(944,249)) end
do local l=spr:newLayer(); l.name="loadtxt"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/loadtxt.png"},Point(436,145)) end
do local l=spr:newLayer(); l.name="elea"; spr:newCel(l,1,Image{fromFile="/private/tmp/claude-501/s/590061434950/scratchpad/ase/elea.png"},Point(895,1314)) end
spr:saveAs("/Users/a0000/Develop/Demo/landscape-exe/poster.aseprite")