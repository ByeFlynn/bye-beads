"""把小岛四周多留一圈水域，让新的沙盘镜头有足够的活动空间。"""
from pathlib import Path
import bpy,sys
from mathutils import Vector,Matrix
from math import pi
root=Path(__file__).resolve().parent
scene=bpy.context.scene
scene.frame_set(1)
cam=scene.camera
cam.data.lens=103.0
cam.data.dof.use_dof=False
# 把两位居民请到路边，给行驶的小车和步行的小朋友让出位置。
for ob in scene.objects:
    if ob.type!='EMPTY': continue
    if ob.name.startswith('朵朵 · 爱心拼豆'):ob.location=(-4.56,.78,.069)
    if ob.name.startswith('栗子 · 选色时间'):ob.location=(3.55,-7.75,.237)
# 绕小岛中心再取一个背面角度，为环看时的背光面保留材质。
rear='--rear' in sys.argv
if rear:
    turn=Matrix.Rotation(pi,3,'Z')
    center=Vector((.415,0,-.347))
    cam.location=center+turn@(cam.location-center)
    cam.rotation_euler.z+=pi
    for ob in scene.objects:
        if ob.name.startswith('浅海'):
            ob.scale.x*=1.49
            ob.scale.y*=1.49
scene.render.resolution_x=3072 if rear else 4608
scene.render.resolution_y=2048 if rear else 3072
scene.render.resolution_percentage=100
scene.cycles.samples=16 if rear else 24
scene.cycles.adaptive_threshold=.032
scene.render.filepath=str(root/('rear.png' if rear else 'clear.png'))
scene.render.image_settings.file_format='PNG'
print('沙盘镜头',cam.name,cam.location,cam.data.lens,flush=True)
bpy.ops.render.render(write_still=True)
