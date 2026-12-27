"""在独立 Blender 进程里只读导出可旋转的小岛。"""
import bpy, bmesh, numpy as np, gzip, struct
from pathlib import Path
from collections import Counter
from math import tau,sin,cos
out=Path(__file__).resolve().parent/'assets'/'isle.gz'
cache={}; stat=Counter()
# 把小球和拼豆换成低面数版本，保留真实的通孔。
def proxy(n):
    if n=='球':
        bm=bmesh.new()
        bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1)
        me=bpy.data.meshes.new('小球')
        bm.to_mesh(me);bm.free()
    else:
        r=8
        vs=[(x*cos(i*tau/r),x*sin(i*tau/r),z) for x,z in [(1,-1),(1,.84),(.88,1),(.39,1),(.39,-1)] for i in range(r)]
        fs=[(j*r+i,j*r+(i+1)%r,(j+1)%5*r+(i+1)%r,(j+1)%5*r+i) for j in range(5) for i in range(r)]
        me=bpy.data.meshes.new('豆')
        me.from_pydata(vs,[],fs)
    me.update()
    return me
# 只解码一次相同网格，小零件共用。
def arrays(me):
    if me in cache:return cache[me]
    me.calc_loop_triangles()
    v=np.empty(len(me.vertices)*3,np.float32); n=v.copy()
    idx=np.empty(len(me.loop_triangles)*3,np.int32)
    me.vertices.foreach_get('co',v);me.vertices.foreach_get('normal',n)
    me.loop_triangles.foreach_get('vertices',idx)
    cache[me]=v.reshape((-1,3)),n.reshape((-1,3)),idx
    return cache[me]
groups=[[],[]]; totals=[0,0]
ball=proxy('球');bead=proxy('豆')
# 保持与沙盘全景相同的路边站位。
for ob in bpy.context.scene.objects:
    if ob.type!='EMPTY': continue
    if ob.name.startswith('朵朵 · 爱心拼豆'):ob.location=(-4.56,.78,.069)
    if ob.name.startswith('栗子 · 选色时间'):ob.location=(3.55,-7.75,.237)
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
for o in list(bpy.context.scene.objects):
    group=o.users_collection[0].name[:2]
    if group in ('05','15','16','18','19') or o.hide_render or o.type not in ('MESH','CURVE') or o.name.startswith('浅海') or not o.active_material:continue
    if group=='01' and o.dimensions.length>5:continue
    M=np.array(o.matrix_world,dtype=np.float32)
    if max(abs(M[0,3]),abs(M[1,3]))>24:continue
    me=o.data
    if me.name.startswith('有孔拼豆'):me=bead
    elif me.name.startswith('软糖圆球') and o.dimensions.length<.9:me=ball
    elif o.dimensions.length<.107:continue
    elif o.type=='CURVE':me=o.evaluated_get(dg).to_mesh()
    if len(me.vertices)>120000: continue
    v,n,i=arrays(me)
    if not len(i):continue
    c=o.active_material.diffuse_color
    g=int(c[3]<.95)
    a=v@M[:3,:3].T+M[:3,3]
    norm=n@np.linalg.inv(M[:3,:3]);norm/=np.maximum(1e-5,np.linalg.norm(norm,axis=1)[:,None])
    col=np.tile(np.rint(np.sqrt(c[:3])*255).clip(0,255).astype('u1'),(len(v),1))
    stat[group]+=len(i)//3
    groups[g].append(((a.clip(-32,32)*1000).round().astype('<i2'),(norm*127).round().astype('i1'),col,(i+totals[g]).astype('<u4')))
    totals[g]+=len(v)
with gzip.open(out,'wb',compresslevel=5) as file:
    for g,rows in enumerate(groups):
        file.write(struct.pack('<II',totals[g],sum(len(row[3]) for row in rows)))
        if rows:
            for col in zip(*rows):file.write(np.concatenate(col).tobytes())
print(stat,totals,out.stat().st_size)
