import * as T from 'three'
import {builder,group} from './model-kit.js'

export {group}
export const {sin,cos,PI}=Math
export const tau=PI*2,flat=[0,0,0],front=[PI/2,0,0],side=[0,PI/2,0]
export const white='#fff9ed',ivory='#ffeab6',gold='#ffbe31',peach='#ff954d',lemon='#ffe66b',
  cherry='#ff5569',pink='#ff8abe',plum='#c498ef',sky='#81ceff',blue='#5489ec',mint='#80e3cb',grass='#9bda59',wood='#a86647'
export const spectrum=[cherry,peach,lemon,grass,mint,sky,blue,plum,pink]

// 近景墙面在局部坐标里排满小拼豆，灯光随法线变化，缩远后减弱细节以防闪烁。
function enamel(){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.52})
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vTile; varying vec3 vFace;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvTile=position/.057; vFace=normal;')
    s.fragmentShader='varying vec3 vTile; varying vec3 vFace;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 line=abs(vFace);
      bool cap=line.z>max(line.x,line.y);
      vec2 field=cap?vTile.xy:(line.x>line.y?vTile.yz:vTile.xz);
      vec2 local=fract(field)-.5;
      float level=1.-smoothstep(.11,.5,length(fwidth(field)));
      float r=length(local);
      float rim=smoothstep(.34,.53,r);
      float hole=1.-smoothstep(.09,.19,r);
      diffuseColor.rgb*=1.-level*(.27*rim+.29*hole+.11*(local.x-local.y));
      diffuseColor.rgb+=level*.25*(1.-smoothstep(.02,.21,length(local-vec2(-.146,.242))));
    `)
  }
  return m
}

// 远景替换微小倒角和管路截面，固定物按材质统一合批。
export function playKit(compact){
  const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.64})
  const b=builder(compact?[solid]:[solid,enamel()])
  const {add}=b,cache=new Map()
  const geo=(id,build)=>{
    if(!cache.has(id))cache.set(id,build())
    return cache.get(id)
  }
  function box(p,c,at,dim,r=.026,k=0,rot=flat){
    b.box(p,c,at,dim,compact?0:Math.min(r,.087),compact?0:k,rot)
  }
  function tube(p,c,at,r,h,k=0,rot=flat,top=r,n=compact?12:24){
    const g=geo('柱'+[n,top/r],()=>new T.CylinderGeometry(top/r,1,1,n).rotateX(PI/2))
    add(p,g,c,at,rot,compact?0:k,[r,r,h])
  }
  function ball(p,c,at,r,k=0,rot=flat){
    const d=Array.isArray(r)?r:[r,r,r],n=compact?6:Math.max(...d)>.119?14:8
    const g=geo('球'+n,()=>new T.SphereGeometry(1,n,n/2+1))
    add(p,g,c,at,rot,compact?0:k,d)
  }
  function ring(p,c,at,r,d,rot=flat,k=0,n=compact?24:48){
    const g=geo('圈'+[r,d,n],()=>new T.TorusGeometry(r,d,compact?4:8,n))
    add(p,g,c,at,rot,compact?0:k)
  }
  function hose(p,c,path,r,k=0){
    const curve=new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v)))
    const g=new T.TubeGeometry(curve,path.length*(compact?1:2),r,compact?5:9)
    add(p,g,c,flat,flat,compact?0:k);g.dispose()
  }
  function bar(p,c,a,z,r,n=compact?6:10){
    const v=new T.Vector3(...z).sub(new T.Vector3(...a)),d=v.length()
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),v.normalize())
    tube(p,c,a.map((v,j)=>(v+z[j])*.5),r,d,0,new T.Euler().setFromQuaternion(q).toArray(),r,n)
  }
  function shape(p,c,path,x,y,z,d,k=1,axis=front){
    const g=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:false,curveSegments:compact?5:12})
    add(p,g,c,[x,y,z],axis,compact?0:k);g.dispose()
  }
  function bake(){
    b.bake()
    for(const g of cache.values())g.dispose()
    cache.clear()
  }
  return {compact,box,tube,ball,ring,hose,bar,shape,add,bake,shadow:b.shadow,bean:b.bean}
}
