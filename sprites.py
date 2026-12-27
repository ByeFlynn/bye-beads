"""从本地模型渲染八个方向的配送车和小岛向导。"""
import sys
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'bead-isle-1226'))
from kit import *
import lighting,kids,friends
start()
size=1.94
for j in range(3):
    for i in range(8):
        x=(i-3.5)*size
        y=(1-j)*size/sin(radians(34))
        g=group('图标',(x,y,0))
        if j==0:
            kids.kid('向导',(0,0,0),45*i,1)
        else:
            o=friends.car('送货',0,j==1)
            o.parent=g
            o.location=(0,0,.15); o.rotation_euler.z=radians(45*i-90)
group('布光')
sc=lighting.setup(1536,576,8)
sc.render.film_transparent=True
sc.render.image_settings.color_mode='RGBA'
sc.camera=lighting.camera('视角',(0,0,.655),8*size,34)
sc.render.filepath=str(here/'sprites.png')
bpy.ops.render.render(write_still=True)
