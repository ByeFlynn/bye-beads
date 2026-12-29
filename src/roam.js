import {cloudPass} from './clouds.js'
import {createToy} from './toys.js'
import {createBreeze} from './breeze.js'
import {createWorkshops} from './workshops.js'
import {neighbors} from './neighbors.js'
import * as T from 'three'
import backImage from '../assets/rear.webp'
import model from '../assets/isle.gz'
// 复用 Blender 的全景焦距，路标、车和角色都按同一相机投影。
export function cameraSetup(){
  const camera=new T.PerspectiveCamera(Math.atan(36/103/3)*360/Math.PI,1.5,60,150)
  camera.up.set(0,0,1)
  const origin=new T.Vector3(.415,0,-.347)
  // 用角度控制视线，避免鼠标拖动时镜头翻转。
  function aim(dx=0,dy=0,depth=0,altitude=0,extraSpan=0){
    const a=(5.8+dx)*Math.PI/180,b=(36.38+dy)*Math.PI/180
    // 距离与焦距联动。三维模式拉近镜位，前后景比例会随角度真实变化。
    // 开场沿弧线升高机位，裁剪面随行。竖屏多留一些水面，四座工坊都能入画。
    const rise=56*altitude,distance=101.2-70*depth+rise
    camera.near=60-56*depth+rise;camera.far=150+rise
    camera.fov=Math.atan((101.2*12/103)*(1+(.82+extraSpan)*altitude)/distance)*360/Math.PI
    camera.updateProjectionMatrix()
    camera.position.set(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b)).multiplyScalar(distance).add(origin)
    camera.lookAt(origin);camera.updateMatrixWorld()
  }
  const point=new T.Vector3()
  // 转成屏幕比例，缩放和平移在界面统一处理。
  function project([x,y,z=.065]){
    point.set(x,y,z).project(camera)
    return [(1+point.x)*.5,(1-point.y)*.5]
  }
  aim()
  return {camera,aim,project}
}
let data
// 从离线压缩包取出两个合批网格，分别绘制实心模型和透明盖子。
async function unpack(){
  const bytes=Uint8Array.from(atob(model.slice(model.indexOf(',')+1)),c=>c.charCodeAt(0))
  const result=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  let offset=0
  // 按导出脚本的字段顺序读取连续数据。
  function take(Typed,n){
    const view=new Typed(result,offset,n)
    offset+=view.byteLength
    return view
  }
  return [0,1].map(()=>{
    const [n,m]=take(Uint32Array,2)
    const xyz=Float32Array.from(take(Int16Array,n*3),x=>x*.001)
    const norm=take(Int8Array,n*3)
    const rgb=Uint8Array.from(take(Uint8Array,n*3),x=>Math.round(x*x/255))
    return {xyz,norm,rgb,idx:take(Uint32Array,m)}
  })
}
// 只有切换漫游才创建显卡上下文，拖动时才需要重画。
export async function createRoam(canvas,still){
  const parts=await(data??=unpack())

  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  const scene=new T.Scene()
  scene.background=new T.Color('#73b9c9')
  const sun=new T.DirectionalLight(0xfff4e7,1.84)
  sun.position.set(-10,-6,15)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.1,far:50})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.bias=-.00025;sun.shadow.normalBias=.024
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  const sky=new T.HemisphereLight(0xfff9ee,0xfce3d2,1.93)
  sky.position.set(0,0,5)
  scene.add(sky,sun,sun.target)
  parts.forEach(({xyz,norm,rgb,idx},i)=>{
    if(!idx.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(xyz,3))
    geo.setAttribute('normal',new T.BufferAttribute(norm,3,true))
    geo.setAttribute('color',new T.BufferAttribute(rgb,3,true))
    geo.setIndex(new T.BufferAttribute(idx,1))
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:!!i,opacity:i?.34:1,depthWrite:!i})
    const mesh=new T.Mesh(geo,mat)
    mesh.receiveShadow=true;mesh.castShadow=!i;scene.add(mesh)
  })
  const glass=scene.children.find(o=>o.isMesh&&o.material.transparent)
  const workshops=createWorkshops(scene.children.find(m=>m.isMesh).geometry,glass?.geometry)
  const sea=new T.Mesh(new T.PlaneGeometry(260,260).translate(0,0,-.91),new T.MeshLambertMaterial({color:0x6ab1cb}))
  sea.receiveShadow=true
  scene.add(sea)
  // 为正、背面各保留一张深度图，避免把正门上的装饰投到房子背后。
  const baseCam=cameraSetup().camera,reverse=cameraSetup()
  reverse.aim(180)
  // 深度沿用完整模型，红色通道记录活动零件的原像素，移开后露出真实背景。
  const plain=new T.MeshBasicMaterial({side:T.DoubleSide,color:0})
  const stencil=new T.Scene()
  stencil.add(workshops.rig,workshops.retired)
  stencil.overrideMaterial=new T.MeshBasicMaterial({side:T.DoubleSide})
  scene.overrideMaterial=plain
  // 只记录可见的表面。深度和颜色共用同一视角，转到侧面时由实时光照补足。
  function record(cam,pixels,image){
    const w=Math.min(pixels,renderer.capabilities.maxTextureSize),h=Math.round(w*2/3)
    const rt=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),format:T.RedFormat})
    const transform=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    renderer.setRenderTarget(rt);renderer.render(scene,cam)
    renderer.autoClear=false
    renderer.render(stencil,cam)
    renderer.autoClear=true
    const map=new T.Texture(image)
    map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4)
    map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
    return {transform,map,rt}
  }
  const smaller=innerWidth<850
  const back=new Image()
  back.src=backImage
  await back.decode()
  const front=record(baseCam,smaller?2016:2880,still)
  const rear=record(reverse.camera,smaller?1728:2400,back)
  renderer.setRenderTarget(null);scene.overrideMaterial=null;plain.dispose()
  stencil.overrideMaterial.dispose()
  if(glass)glass.material.opacity=.22
  const baked=front.map,projection={value:1},seaInk={value:1}
  for(const material of [...scene.children.filter(x=>x.isMesh).map(x=>x.material),workshops.material]){
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        face:projection,seaInk,
        frontMatrix:{value:front.transform},rearMatrix:{value:rear.transform},
        frontInk:{value:baked},rearInk:{value:rear.map},
        frontZ:{value:front.rt.depthTexture},rearZ:{value:rear.rt.depthTexture},
        frontCut:{value:front.rt.texture}
      })
      shader.vertexShader=`
      uniform mat4 frontMatrix,rearMatrix;
      varying vec4 frontPos,rearPos;
      varying vec3 objectP;
      `+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        objectP = position;
        frontPos = frontMatrix*vec4(objectP,1.);
        rearPos = rearMatrix*vec4(objectP,1.);
      `)
      // 距离镜头烘焙区域太远就改用实时水纹，不让远海出现矩形色块。
      shader.fragmentShader=`
        uniform float face,seaInk;
        uniform sampler2D frontInk,rearInk,frontZ,rearZ,frontCut;
        varying vec4 frontPos,rearPos;
        varying vec3 objectP;
        float surfaceMask(vec3 p,sampler2D zmap){
          vec2 v=p.xy;
          float edge=min(min(v.x,v.y),min(1.-v.x,1.-v.y));
          float alpha=smoothstep(.006,.085,edge)*(1.-smoothstep(.00014,.00043,abs(texture2D(zmap,v).r-p.z)));
          vec2 du=vec2(.00076,0.),dv=vec2(0.,.00118);
          float gap=min(min(texture2D(zmap,v+du).r,texture2D(zmap,v-du).r),min(texture2D(zmap,v+dv).r,texture2D(zmap,v-dv).r));
          return alpha*(1.-smoothstep(.001,.0045,p.z-gap));
        }
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 f=frontPos.xyz/frontPos.w*.5+.5;
        vec3 r=rearPos.xyz/rearPos.w*.5+.5;
        float a=surfaceMask(f,frontZ)*(1.-smoothstep(.888,.952,f.y)),b=surfaceMask(r,rearZ);
        vec3 A=texture2D(frontInk,f.xy,-.42).rgb,B=texture2D(rearInk,r.xy,-.36).rgb;
        bool water=abs(objectP.z+.91)<.001;
        if(water){
          vec2 st=objectP.xy;
          float swell=sin(.68*st.y+sin(st.x*.56))+sin(.72*st.x-.41*st.y);
          st+=.108*vec2(sin(st.y*2.7+st.x*1.98),cos(st.x*1.08-st.y*3.1))+.095*swell;
          float wave=sin(19.*st.y+4.*sin(1.27*st.x+1.3*st.y)+sin(st.x*6.));
          float sparkle=sin(10.2*st.y+1.9*st.x)*sin(3.*st.x+st.y*.7)+sin(st.y*12.4+st.x*1.7)+cos(st.x*7.8-st.y*8.4);
          float d=1.-smoothstep(11.,48.,length(st));
          outgoingLight*=vec3(.71,.75,.83)*(.90+d*(.064*wave+.038*sparkle+.048*swell));
          outgoingLight+=vec3(.43,.49,.54)*smoothstep(2.12,3.,sparkle+.42*wave)*d;
          outgoingLight=mix(vec3(.21,.49,.61),outgoingLight,.52+.48*d);
        }
        float fiber=fract(sin(dot(floor(objectP*115.),vec3(.127,.518,.413)))*4794.75)-.5;
        float plant=step(diffuseColor.r*.98,diffuseColor.g)*step(diffuseColor.b,diffuseColor.g);
        outgoingLight*=vec3(.98,.995,1.02)*(1.+fiber*mix(.08,.34,plant));
        float frontWeight=a*(.36+.64*face),rearWeight=b*(1.-.64*face);
        vec3 bakedLight=(A*frontWeight+B*rearWeight)/max(.00001,frontWeight+rearWeight);
        vec3 illuminated=mix(bakedLight,mix(B,A,face),a*b);
        float blend=.925*min(1.,frontWeight+rearWeight);
        if(water)blend*=seaInk;
        outgoingLight=mix(outgoingLight,illuminated,blend);
        // 零件后面的草地没有正面烘焙信息，用草地底色补足。
        float hidden=texture2D(frontCut,f.xy).r*smoothstep(.00055,.0015,f.z-texture2D(frontZ,f.xy).r);
        if(hidden>0. && !water && plant>.5 && objectP.y>0.)
          outgoingLight=mix(outgoingLight,vec3(.31,.285,.095)*(1.+.55*fiber),hidden*.78);
        // 新工坊让出的路面和花丛在旧底图中被遮住，补回相邻地面的颜色。
        if(hidden>0. && objectP.x>1.8 && objectP.y<0. && !water){
          if(abs(objectP.z-.05)<.004)
            outgoingLight=mix(outgoingLight,vec3(.714,.386,.374)*(1.+fiber*.055),hidden);
          if(plant>.5 && objectP.z>.14)
            outgoingLight*=mix(vec3(1.),vec3(.67,.622,.76),hidden);
        }
        #include <opaque_fragment>
      `)
    }
    material.needsUpdate=true
  }
  // 缓存静态场景的颜色和深度。小人在场景里行走时不必重画上百万个面。
  const plate=new T.WebGLRenderTarget(2,2,{depthTexture:new T.DepthTexture(2,2)})
  plate.texture.colorSpace=T.SRGBColorSpace
  const frameScene=new T.Scene(),viewCam=baseCam.clone()
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{stillMap:{value:baked},moving:{value:front.rt.texture},wall:{value:plate.texture},surface:{value:plate.depthTexture},area:{value:new T.Vector4()},framing:{value:new T.Vector2(1,0)},baseMix:{value:1}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v; uniform vec4 area;uniform vec2 framing;uniform sampler2D wall,surface,stillMap,moving;uniform float baseMix;
    void main(){
      vec2 p=v*area.zw+area.xy;
      vec3 clr=texture2D(wall,p).rgb;
      vec2 ink=(p-.5+vec2(0.,framing.y))*framing.x+.5;
      float e=min(min(ink.x,1.-ink.x),min(ink.y,1.-ink.y));
      float f=smoothstep(.0,.046,e)*(1.-smoothstep(.90,.966,ink.y));
      float fixedPart=1.-smoothstep(.01,.48,texture2D(moving,ink).r);
      clr=mix(clr,texture2D(stillMap,ink,-.55).rgb,f*baseMix*fixedPart);
      float edge=smoothstep(.33,.72,length((v-.5)*vec2(.88,1.05)));
      gl_FragColor=vec4(clr*(1.-.13*edge),1.);
      gl_FragDepth=texture2D(surface,p).r;
      #include <colorspace_fragment>
    }`
  }))
  quad.frustumCulled=false;frameScene.add(quad)
  // 角色、车辆和水上乐园共用室外的光照与朝向，影子跟随脚和轮子。
  const life=new T.Scene(),toys=[0,1,2].map(createToy),garden=createBreeze()
  const key=new T.DirectionalLight(0xffefd6,2.15)
  key.position.set(-9,3,13)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:.25,far:38})
  key.shadow.normalBias=.017;key.shadow.bias=-.0003;key.shadow.radius=3
  const county=neighbors(),motion=matchMedia('(prefers-reduced-motion: reduce)')
  life.add(sky.clone(),key,key.target,garden.root,workshops.rig,workshops.details,county.root)
  const catchLight=new T.Mesh(new T.PlaneGeometry(24,20),new T.ShadowMaterial({opacity:.215,color:0x573248,depthWrite:false}))
  catchLight.position.z=.074;catchLight.receiveShadow=true;life.add(catchLight)
  const contacts=toys.map((toy,i)=>{
    life.add(toy.root)
    toy.root.traverse(m=>{if(m.isMesh)m.castShadow=true})
    const g=new T.Mesh(new T.PlaneGeometry(i?1.16:1,i?1.84:.72),new T.ShaderMaterial({
      vertexShader:'varying vec2 q; void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.24,.09,.05,.42*exp(-17.*dot(q,q)));}',
      transparent:true,depthWrite:false
    }))
    life.add(g);return g
  })
  let lastPose='',lastSize='',lastTime=0,clouds=null,rest=0,lastHigh=false
  renderer.autoClear=false
  // 只有改变观察角度时才需更新岛屿的颜色和深度，缩放和平移用同一份缓存。
  function draw({camera,pose,yaw,pitch,w,h,X,Y,W,H,time,dt,cars,hero,cheer,theme,depth=0,flight=1}){
    const size=W+'x'+H
    const ratio=Math.min(2,devicePixelRatio,3100/Math.max(W,H))
    if(size!==lastSize){
      lastSize=size
      renderer.setSize(Math.round(W*ratio),Math.round(H*ratio),false)
      lastPose=''
    }
    // 转动时先流畅更新近景，停下后补画一张高分辨率的三维缓存。
    rest=pose===lastPose?rest+dt:0
    const high=rest>.15&&flight===1
    if(pose!==lastPose||high!==lastHigh){
      const tw=Math.min(high?3618:1602,Math.max(high?2250:1152,Math.round(W*ratio*1.38/3)*3))
      plate.setSize(tw,tw*2/3)
      lastPose=pose;lastHigh=high
      projection.value=T.MathUtils.smoothstep(Math.cos(yaw*Math.PI/180),-.66,.66)
      // 高空或偏离正背机位时以实时水面为主，消除树冠和桥在海面的投影残边。
      const seaAngle=Math.hypot(pitch,Math.sin(yaw*Math.PI/180)*26,depth*9)
      seaInk.value=1-T.MathUtils.smoothstep(seaAngle,.75,10)
      renderer.setRenderTarget(plate);renderer.clear()
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
    }
    // 采用窗口在完整画幅中的位置作为透视偏移，脚底和岛上坐标严格对齐。
    viewCam.copy(camera)
    const top=camera.view?.offsetY||0
    viewCam.setViewOffset(w,h,-X,-Y+top*h,W,H)
    quad.material.uniforms.framing.value.set(1/camera.zoom,-top)
    quad.material.uniforms.area.value.set(-X/w,1+(Y-H)/h,W/w,H/h)
    quad.material.uniforms.baseMix.value=Math.exp(-9*(Math.abs(yaw)+Math.abs(pitch)+depth*12))
    toys.forEach((a,i)=>{
      const truck=cars.trucks[i-1],b=truck?.body||hero
      const [x,y]=b.pos,z=y>5.8?.102:.068
      a.root.position.set(x,y,z);a.root.rotation.z=b.angle
      a.update({time,dt,speed:b.speed,distance:b.distance,turn:b.turn,cheer:i?0:cheer,load:truck?.load,phase:truck?.phase})
      contacts[i].position.set(x,y,z+.015);contacts[i].rotation.z=b.angle
    })
    garden.update(time,dt,theme)
    workshops.update(time)
    county.update(motion.matches?1.55:time)
    renderer.clear()
    renderer.render(frameScene,viewCam)
    if(time-lastTime>1/30){renderer.shadowMap.needsUpdate=true;lastTime=time}
    renderer.render(life,viewCam)
    if(flight<1)(clouds??=cloudPass(renderer)).draw(flight,W,H)
  }
  // 在房间与岛屿之间切换时保留一个岛屿上下文，避免每次都重新传模型。
  return {canvas,draw,valid:()=>!renderer.getContext().isContextLost()}
}
let shared
// 同一台设备在本次运行里仅初始化一次小岛。
export async function stage(still){
  if(!shared||(await shared)?.valid()===false){
    await still.decode()
    shared=createRoam(document.createElement('canvas'),still)
  }
  return shared
}
