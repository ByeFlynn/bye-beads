import * as T from 'three'

const {sin,cos,PI}=Math
const tau=2*PI
const smooth=u=>u*u*(3-2*u)

// 把同一侧的前翅、后翅和斑纹合成一个网格，一起绕胸部转动。
function shapes(parts) {
  const unit=new T.SphereGeometry(1,12,8)
  const coords=[],colors=[],indices=[]
  const v=new T.Vector3(),c=new T.Color()
  for(const [x,y,z,rx,ry,rz,angle,color] of parts) {
    const base=coords.length/3,a=cos(angle),b=sin(angle)
    c.set(color)
    for(let i=0;i<unit.attributes.position.count;i++) {
      v.fromBufferAttribute(unit.attributes.position,i)
      coords.push(x+v.x*rx*a-v.y*ry*b,y+v.x*rx*b+v.y*ry*a,z+v.z*rz)
      colors.push(c.r,c.g,c.b)
    }
    for(const i of unit.index.array) indices.push(base+i)
  }
  unit.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// 四个花箱和中央花环的数据取自 roads.py 的 plaza。
function planter(index) {
  const a=(index+.5)*PI/2+.064
  return [2.026*cos(a),2.026*sin(a),.523]
}

// 选定最外圈的一朵真花，花蕊的高低也跟着原场景走。
function blossom(index) {
  const a=tau*(index+1.35)/41
  return [1.091*cos(a),1.091*sin(a),.427+.025*sin(3*index)]
}

// 两只蝴蝶有各自的停歇时长、飞行弧线和振翅节奏。
function butterfly(root,gold,body,mat) {
  const group=new T.Group()
  group.name=gold?'花园 · 柠檬蝶':'花园 · 蓝粉蝶'
  const [rim,base,spot]=gold?[0xed843d,0xffd72e,0xfff7b3]:[0x5688c5,0x64dafa,0xe4ffff]
  const wing=shapes([
    [.09,-.05,0,.089,.068,.014,-.46,rim],
    [.09,-.05,.004,.077,.057,.014,-.46,base],
    [.119,.054,.008,.124,.081,.016,.47,rim],
    [.114,.054,.011,.11,.069,.017,.47,base],
    [.18,.098,.027,.027,.017,.005,.66,spot],
    [.121,-.073,.018,.016,.013,.005,0,spot]
  ])
  const right=new T.Mesh(wing,mat),left=new T.Mesh(wing,mat)
  left.scale.x=-1
  group.add(left,right,new T.Mesh(body,mat))
  group.scale.setScalar(gold ? .96 : .91)
  root.add(group)
  // 每段分别记落脚点、停留秒数、飞行秒数、向外绕行的距离。
  const route=gold?
    [[planter(0),3.6,5.2,.82],[planter(3),4.4,3.2,-.36],[blossom(39),3.7,3.6,.41]]:
    [[planter(2),4.1,5.8,-.77],[planter(1),3.8,3.9,.33],[blossom(20),4.8,3.4,-.48]]
  let phase=gold?2.8:6.4, index=0, heading=gold?-.84:.42
  return (time,dt,night)=>{
    const [start,rest,travel,bend]=route[index]
    const end=route[(index+1)%route.length][0]
    // 夜里先飞完当前这一段，然后就留在花上。
    if(!night||phase>rest) phase+=dt
    const u=smooth(T.MathUtils.clamp((phase-rest)/travel,0,1))
    const lift=sin(PI*u),dx=end[0]-start[0],dy=end[1]-start[1]
    const t=time*(gold?1:.92)
    group.position.set(
      start[0]+dx*u+lift*(bend+.058*sin(3*t)),
      start[1]+dy*u+lift*.091*sin(3.6*t),
      start[2]+(end[2]-start[2])*u+lift*(.55+.117*sin(5*t)+.034*sin(11*t))
    )
    const target=Math.atan2(-dx-PI*bend*cos(PI*u),dy)
    heading+=Math.atan2(sin(target-heading),cos(target-heading))*(1-Math.exp(-dt*4.4))*Math.min(1,lift*6)
    group.rotation.set(lift*.15*cos(PI*u),lift*.22*sin(3*t),heading,'ZXY')
    const flying=Math.min(1,lift*9)
    const folded=night?1.21:.89+.12*sin(t*2.2)
    const flap=folded*(1-flying)+flying*(.42+.73*sin(28*t+.92*sin(5*t)))
    right.rotation.y=-flap
    left.rotation.y=flap
    if(phase>=rest+travel) {phase=0;index=(index+1)%route.length}
  }
}

// 生成一张中心亮、边缘柔和的小贴图，水面高光和萤火虫各共用一份。
function lights(root,count,night) {
  const bytes=new Uint8Array(32*32*4)
  for(let i=0;i<1024;i++) {
    const x=(i%32-15.5)/16,y=(Math.floor(i/32)-15.5)/16,d=x*x+y*y
    const a=night?Math.exp(-58*d)+.31*Math.exp(-4*d):Math.exp(-4.7*d)
    bytes.set([255,255,255,Math.round(255*Math.min(1,a))],i*4)
  }
  const map=new T.DataTexture(bytes,32,32)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,count)
  mesh.name=night?'花丛 · 萤火':'浅海 · 波光'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  root.add(mesh)
  return mesh
}

// 所有亮斑都在海平面上，避开六座桥和附近岛屿。
const coves=[[-4.2,-10.76],[.5,-10.58],[5.1,-10.43],[-8.5,-9.26],[-11.6,-6.55],
  [-13.59,-3.16],[-13.92,2.27],[-12.64,5.12],[-6.4,10.48],[-3.87,11.19],
  [4.28,10.84],[7.49,9.54],[12.34,5.98],[13.26,3.4],[13.59,-2.63],[11.99,-6.31]]
const flowers=[[-2.77,-5.66],[-4.07,-8.75],[1.95,-5.17],[-1.64,1.25],[1.37,-1.68],
  [-2.23,7.15],[3.37,7.29],[7.67,-2.73]]

// 每帧只动两对翅膀和两组实例，不创建灯光或额外的渲染循环。
export function createBreeze() {
  const root=new T.Group()
  root.name='海湾与花园 · 微风'
  const brown=0x6d4133
  const body=shapes([
    [0,-.014,0,.022,.105,.023,0,brown],[0,.082,.007,.025,.025,.026,0,brown],
    ...[-1,1].map(s=>[s*.023,.119,.011,.004,.041,.004,-s*.55,brown])
  ])
  const mat=new T.MeshLambertMaterial({vertexColors:true,emissive:0x25140b})
  const gold=butterfly(root,true,body,mat),blue=butterfly(root,false,body,mat)
  const glints=lights(root,coves.length*4,false),flies=lights(root,flowers.length,true)
  const temp=new T.Object3D()
  let oldTheme=-1
  // 白天是淡蓝白的碎光，黄昏带一点暖色，星光时只让花丛亮起来。
  function update(time,dt,theme) {
    const night=theme===2
    gold(time,dt,night)
    blue(time,dt,night)
    if(oldTheme!==theme) {
      oldTheme=theme
      glints.visible=!night
      flies.visible=night
      glints.material.color.set(theme===1?0xffbd85:0xddf8ff)
      glints.material.opacity=theme===1 ? .29 : .36
      flies.material.color.set(0xffed85)
      mat.color.set(night?0x705f78:theme===1?0xffd4af:0xffffff)
    }
    if(!night) {
      for(let i=0;i<glints.count;i++) {
        const anchor=coves[i>>2]
        const t=time*(1.47+.24*sin(i*8))+i*4.78
        const shine=Math.max(0,sin(t))**2
        temp.position.set(anchor[0]+.58*cos(i*11.4)+.084*sin(t),anchor[1]+.29*sin(i*3.97)+.06*cos(t),-.898)
        temp.rotation.set(0,0,.12*sin(i+t*.36))
        temp.scale.set((.23+.16*cos(i*5))*shine,.087*shine,1)
        temp.updateMatrix()
        glints.setMatrixAt(i,temp.matrix)
      }
      glints.instanceMatrix.needsUpdate=true
    } else {
      for(let i=0;i<flies.count;i++) {
        const [x,y]=flowers[i],t=time*.8+i*8.32
        const size=.066+.23*(.5+.5*sin(2.66*t))**2
        temp.position.set(x+.22*sin(t),y+.196*cos(t*1.6),.747+.163*sin(t*1.48))
        temp.rotation.set(.91,0,0)
        temp.scale.set(size,size,1)
        temp.updateMatrix()
        flies.setMatrixAt(i,temp.matrix)
      }
      flies.instanceMatrix.needsUpdate=true
    }
  }
  // 两只蝴蝶共享身体和材质，退出时只释放一次。
  function dispose() {
    const meshes=new Set()
    root.traverse(m=>{if(m.geometry) meshes.add(m.geometry)})
    meshes.forEach(g=>g.dispose())
    for(const m of [glints,flies]) {
      m.material.map.dispose()
      m.material.dispose()
      m.dispose()
    }
    mat.dispose()
    root.removeFromParent()
    root.clear()
  }
  update(0,0,0)
  return {root,update,dispose}
}
