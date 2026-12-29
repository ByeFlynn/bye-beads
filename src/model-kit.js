import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const {sin,cos,PI,min,max}=Math
const tau=PI*2,zero=[0,0,0]
const vec=p=>new T.Vector3(...p)

// 每个活动部件单独建组，静态零件在组内按材质合成少量网格。
export function group(p,name,x=0,y=0,z=0){
  const o=new T.Group();o.name=name;o.position.set(x,y,z)
  if(p)p.add(o)
  return o
}

// 建模临时数据只保留到房间搭好，动画时不重新造网格。
export function builder(materials){
  const batches=new Map(),cache=new Map()
  const specs=[
    {roughness:.72},
    {metalness:.37,roughness:.285},
    {metalness:.08,roughness:.183,transparent:true,opacity:.21,depthWrite:false},
    {roughness:.37,emissive:'#ffab49',emissiveIntensity:.82}
  ]
  const mats=materials??specs.map(opts=>new T.MeshStandardMaterial({vertexColors:true,...opts}))
  const rgb=new T.Color(),matrix=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler()
  const v=new T.Vector3(),n=new T.Vector3(),scale=new T.Vector3(),normal=new T.Matrix3()
  // 重复出现的基础轮廓只创建一次。
  function geo(key,fn){
    if(!cache.has(key))cache.set(key,fn())
    return cache.get(key)
  }
  // 用顶点色处理小范围遮光，减少手机端材质数量。
  function add(parent,g,color,pos,rot=zero,kind=0,dim=[1,1,1]){
    if(!batches.has(parent))batches.set(parent,[])
    const parts=batches.get(parent)
    const part=parts[kind]??={points:[],normal:[],tint:[],idx:[]}
    const {position:a,normal:b}=g.attributes
    const first=part.points.length/3
    matrix.compose(v.fromArray(pos),q.setFromEuler(e.set(rot[0],rot[1],rot[2],rot[3]||'XYZ')),scale.fromArray(dim))
    normal.getNormalMatrix(matrix);rgb.set(color)
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(matrix)
      n.fromBufferAttribute(b,i).applyNormalMatrix(normal)
      const k=min(1,.936+n.z*.16)
      part.points.push(v.x,v.y,v.z);part.normal.push(n.x,n.y,n.z)
      part.tint.push(rgb.r*k,rgb.g*k,rgb.b*k)
    }
    if(g.index){for(const i of g.index.array)part.idx.push(first+i)}
    else for(let i=0;i<a.count;i++)part.idx.push(first+i)
  }
  // 盒子的大轮廓用软圆角，地砖和细线少做分段。
  function box(p,col,pos,d,b=.026,kind=0,rot=zero){
    const key='b'+d.join()+'-'+b
    const g=geo(key,()=>b===0?new T.BoxGeometry(...d):new RoundedBoxGeometry(...d,b>.09?3:1,b))
    add(p,g,col,pos,rot,kind)
  }
  // 圆柱的高度沿着 Z 轴。
  function tube(p,col,pos,r,h,kind=0,rot=zero,r2=r){
    const sides=r>.21?32:r>.06?18:12
    const g=geo('t'+[r,h,sides,r2],()=>new T.CylinderGeometry(r2,r,h,sides).rotateX(PI/2))
    add(p,g,col,pos,rot,kind)
  }
  // 圆形装饰、盆栽叶子和机械轴帽。
  function ball(p,col,pos,r,kind=0,rot=zero){
    const dim=Array.isArray(r)?r:[r,r,r],count=max(...dim)>.29?24:10
    add(p,geo('s'+count,()=>new T.SphereGeometry(1,count,count/2+1)),col,pos,rot,kind,dim)
  }
  // 管路保留圆滑的转弯。
  function hose(p,col,points,r,kind=1){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),points.length*4,r,9,false)
    add(p,g,col,zero,zero,kind);g.dispose()
  }
  // 罐口、按键和拼豆的圆形滚边。
  function ring(p,col,pos,r,t,kind=1,rot=zero){
    add(p,geo('r'+[r,t],()=>new T.TorusGeometry(r,t,8,32)),col,pos,rot,kind)
  }
  // 真正有孔的彩豆，外缘高光和内孔都留了倒角。
  function beanGeo(detail){
    return geo('bead'+detail,()=>new T.LatheGeometry([[.43,-.38],[.5,-.29],[.5,.29],[.44,.38],[.245,.38],[.18,.294],[.18,-.37],[.43,-.38]].map(([x,y])=>new T.Vector2(x,y)),detail).rotateX(PI/2))
  }
  // 货架上的示例图不需要单独动画。
  function bean(p,col,pos,d,rot=zero){add(p,beanGeo(9),col,pos,rot,0,[d,d,d])}
  // 透明度渐变的椭圆投影贴住地面，避免出现漂浮感。
  const shadows=new Map()
  function shadow(p,x,y,z,w,h,alpha=.21){
    if(!shadows.has(p))shadows.set(p,[])
    shadows.get(p).push([x,y,z,w,h,alpha])
  }
  // 每组静态阴影一次绘制，不需要逐帧重算阴影贴图。
  function shadowMesh(p,defs){
    const vs=[],cs=[],faces=[]
    for(const [x,y,z,w,h,alpha] of defs){
      const offset=vs.length/3
      for(const [r,a] of [[.002,1],[.58,.81],[.83,.35],[1,0]]){
        for(let k=0;k<32;k++){
          vs.push(x+cos(k*tau/32)*w*r,y+sin(k*tau/32)*h*r,z)
          cs.push(.127,.052,.021,alpha*a)
        }
      }
      for(let j=0;j<3;j++)for(let k=0;k<32;k++){
        const i=offset+32*j+k,l=offset+32*j+(k+1)%32
        faces.push(i,i+32,l+32,i,l+32,l)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,4));g.setIndex(faces)
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
    m.name='柔和接触阴影';m.renderOrder=-2;p.add(m)
  }
  // 生成静态网格并释放建模临时对象。
  function bake(){
    for(const [p,parts] of batches)parts.forEach(({points,normal,tint,idx},i)=>{
      const g=new T.BufferGeometry()
      for(const [key,data] of [['position',points],['normal',normal],['color',tint]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
      g.setIndex(idx);g.computeBoundingSphere()
      const obj=new T.Mesh(g,mats[i]);obj.name=p.name+' · '+['彩釉','磨砂钢','玻璃','暖光'][i]
      obj.receiveShadow=i!==2;obj.castShadow=i!==2&&i!==3
      p.add(obj)
    })
    for(const [p,defs] of shadows)shadowMesh(p,defs)
    batches.clear();shadows.clear()
    for(const g of cache.values())g.dispose()
    cache.clear()
  }
  return {add,box,tube,ball,ring,hose,shadow,bean,beanGeo,bake}
}
