import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {createPark} from './park.js'
import {softLight} from './softlight.js'

// 乐园近景按岛屿直径取景，宽屏保留桥头，竖屏允许拉近观察水池。
export function parkView(canvas,outing=null){
  const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap
  const soft=gl.capabilities.maxSamples>=2&&innerWidth>=860?softLight(gl):null
  const scene=new T.Scene(),park=outing?outing.create():createPark()
  scene.background=new T.Color('#c4eafb')
  scene.fog=new T.Fog('#c4eafb',22,45)
  const sky=new T.HemisphereLight(0xfffaff,0xffe3d1,1.738)
  sky.position.set(0,0,8)
  const sun=new T.DirectionalLight(0xfff2d8,2.184)
  sun.position.set(-6,-2,9)
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.009;sun.shadow.bias=-.00018
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:22})
  const fill=new T.DirectionalLight(0xc0efff,.659)
  fill.position.set(3,6,6)
  scene.add(park.root,sky,sun,fill)
  const camera=new T.PerspectiveCamera(19,1,.06,88)
  camera.up.set(0,0,1)
  const orbit=new OrbitControls(camera,canvas)
  orbit.enableDamping=true;orbit.dampingFactor=.105;orbit.enablePan=false
  orbit.minPolarAngle=.192;orbit.maxPolarAngle=1.296
  orbit.maxDistance=22;orbit.minDistance=7
  let portrait,move=null
  orbit.addEventListener('start',()=>{move=null})
  const reset=()=>{
    move=null
    orbit.target.set(0,0,outing?.id==='playground'?1.264:outing?1.009:.294)
    if(outing){
      const angle=outing.id==='pets'?.287:.39
      const r=portrait?15.2:17.4
      camera.position.set(r*Math.sin(angle),-r*Math.cos(angle),portrait?13.04:9.886)
    }
    else if(portrait)camera.position.set(1.417,-14.063,13.75)
    else camera.position.set(1.815,-17.12,9.55)
    orbit.update()
  }
  function resize(w,h){
    gl.setPixelRatio(Math.min(2,devicePixelRatio,2680/Math.max(w,h)))
    gl.setSize(w,h,false)
    camera.aspect=w/h
    if(portrait!==(w<h)){portrait=w<h;reset()}
    const width=4.64+1.25*T.MathUtils.smoothstep(camera.aspect,.45,1.14)
    const half=outing?Math.max(outing.id==='playground'?4.647:4.412,(portrait?5.398:6.235)/camera.aspect):Math.max(3.545,width/camera.aspect)
    camera.fov=360/Math.PI*Math.atan(half/19.5)
    camera.updateProjectionMatrix()
  }
  function draw(time,boost=1,extra=false){
    if(move){
      const k=T.MathUtils.smoothstep(time-move.t,0,.77)
      camera.position.lerpVectors(move.from,move.to,k)
      orbit.target.lerpVectors(move.origin,move.focus,k)
      if(k===1)move=null
    }
    orbit.update()
    park.update(time,boost,extra)
    if(soft)soft.draw(scene,camera)
    else gl.render(scene,camera)
  }
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,0,1),-.15)
  // 近景跟随选中的设施。手动拖动或缩放可随时接管镜头。
  function play(key,t,reduce){
    const spot=park.spots.find(s=>s.key===key)
    if(!spot||!park.play(key))return
    const focus=new T.Vector3(...spot.p)
    focus.x*=.836;focus.y*=.824;focus.z+=.357
    if(key==='slide'&&outing.id==='playground')focus.y-=1.06
    const from=camera.position.clone(),origin=orbit.target.clone()
    const to=from.clone().sub(origin).setLength(portrait?10.5:12.38).add(focus)
    move={focus,from,origin,to,t:reduce?t-1:t}
  }
  function tap(x,y,time){
    ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera)
    if(outing){
      let nearest=.105,chosen
      for(const spot of park.spots){
        const v=new T.Vector3(...spot.p).project(camera)
        const d=Math.hypot(((v.x+1)*.5-x)*camera.aspect,(1-v.y)*.5-y)
        if(d<nearest){nearest=d;chosen=spot.key}
      }
      if(chosen)return chosen
      let depth=Infinity
      for(const s of park.spots)if(s.object){
        const hit=ray.intersectObject(s.object,true)[0]
        if(hit&&hit.distance<depth){depth=hit.distance;chosen=s.key}
      }
      return chosen
    }
    const hit=ray.ray.intersectPlane(plane,new T.Vector3())
    if(!hit)return
    const r=Math.hypot(hit.x,hit.y)
    if(r>3.152){hit.x*=3.152/r;hit.y*=3.152/r}
    park.splash(hit.x,hit.y,time)
  }
  function dispose(){
    orbit.dispose()
    const items=new Set()
    park.root.traverse(o=>{
      if(!o.isMesh)return
      items.add(o.geometry);items.add(o.material)
      if(o.isInstancedMesh)o.dispose()
    })
    items.forEach(it=>it.dispose())
    soft?.dispose();sun.shadow.dispose();gl.dispose();gl.forceContextLoss()
  }
  return {tap,play,draw,reset,resize,dispose}
}
