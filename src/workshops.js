import * as T from 'three'

const {sin,cos,PI}=Math
const ease=T.MathUtils.smoothstep
const clamp=T.MathUtils.clamp

// 索引区间对应 isle.gz 的实心批次，和 Blender 导出的零件顺序一致。
// 只拆索引，静态岛和所有关节共用原始顶点、法线和颜色，原坐标也用于采样烘焙材质。
function splitRig(solid,rig,material){
  const source=solid.index.array,cuts=[]
  function part(name,start,end,x,y,z){
    const geometry=new T.BufferGeometry()
    for(const [key,attr] of Object.entries(solid.attributes))geometry.setAttribute(key,attr)
    geometry.setIndex(new T.BufferAttribute(source.subarray(start,end),1))
    cuts.push([start,end])
    const hinge=new T.Group(),mesh=new T.Mesh(geometry,material)
    hinge.name=name
    hinge.position.set(x,y,z)
    mesh.position.copy(hinge.position).negate()
    geometry.boundingSphere=new T.Sphere(hinge.position.clone(),3.2)
    mesh.castShadow=true
    hinge.add(mesh)
    rig.add(hinge)
    return hinge
  }
  const pens=[],boxes=[]
  for(let i=0;i<4;i++){
    const pen=1981056+i*4944,box=2479620+i*6888
    pens.push(part('创作工坊 · 彩笔'+i,pen,pen+4944,-7.938+.305*i,-4.17+.247*i,3.264))
    boxes.push(part('材料商店 · 抽屉'+i,box,box+6888,-5.364+.541*i,3.343+.439*i,1.516))
  }
  const arm=[
    part('拼豆工坊 · 转台',2925228,2938944,4.859,6.37,1.442),
    part('拼豆工坊 · 肩臂',2938944,2941080,4.859,6.37,1.442),
    part('拼豆工坊 · 肘臂',2941080,2956932,4.54,6.62,2.149),
    part('拼豆工坊 · 前臂',2956932,2972784,5.026,6.239,2.747),
    part('拼豆工坊 · 夹爪',2972784,2994096,5.566,5.814,2.346),
  ]
  const tip=part('拼豆工坊 · 取豆',2994096,2994336,5.566,5.814,1.776)
  const belt=part('拼豆工坊 · 输送带',3072984,3104184,8.82,2.7,.5)
  const piston=part('热压定型机 · 活塞',3373296,3374820,5.548,-5.913,2.273)
  const press=part('热压定型机 · 压头',3374820,3383340,5.549,-5.913,1.519)
  const tray=part('热压定型机 · 进料台',3396816,3484584,5.253,-6.493,.837)
  // 原始解压数据只读，显卡上下文重建时仍能从完整岛屿开始拆分。
  const rest=new Uint32Array(source.length-cuts.reduce((sum,[a,b])=>sum+b-a,0))
  let from=0,to=0
  for(const [start,end] of cuts.sort((a,b)=>a[0]-b[0])){
    rest.set(source.subarray(from,start),to)
    to+=start-from
    from=end
  }
  rest.set(source.subarray(from),to)
  solid.setIndex(new T.BufferAttribute(rest,1))
  return {pens,boxes,arm,tip,belt,piston,press,tray}
}

// 拼豆截面保留中间的通孔和外沿倒角，所有新豆共用一次实例绘制。
function beadBatch(root,count){
  const profile=[[.43,-.44],[.89,-.44],[1,-.33],[1,.34],[.9,.46],[.44,.46],[.35,.36],[.35,-.35],[.43,-.44]]
  const shape=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),12)
  shape.rotateX(PI/2)
  const mesh=new T.InstancedMesh(shape,new T.MeshStandardMaterial({roughness:.43}),count)
  mesh.name='工坊 · 彩豆'
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh)
  const node=new T.Object3D(),color=new T.Color()
  let cursor=0
  function put(x,y,z,r,tint,rx=0,ry=0,rz=0){
    if(r<=.001)return
    node.position.set(x,y,z)
    node.rotation.set(rx,ry,rz,'ZXY')
    node.scale.set(r,r,r*1.63)
    node.updateMatrix()
    mesh.setMatrixAt(cursor,node.matrix)
    mesh.setColorAt(cursor++,color.set(tint))
  }
  function finish(){
    mesh.count=cursor
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    cursor=0
  }
  return {put,finish}
}

// 彩盒依次探出，屋顶料格的豆子轻弹后落回原格。
function storefront(boxes,put){
  const slots=[[-5.90,5.0,0xf33d54],[-5.33,4.29,0xffce22],[-4.59,6.06,0x9e66ef],[-4.02,5.35,0xd27ce9]]
  const rests=boxes.map(box=>box.position.clone())
  return t=>{
    boxes.forEach((box,i)=>{
      const phase=(t+6.4-1.6*i)%6.4
      const slide=.35*(ease(phase,0,.56)-ease(phase,1.14,1.89))
      box.position.copy(rests[i])
      box.position.x+=slide*.63
      box.position.y-=slide*.777
      const [x,y,tint]=slots[i]
      for(let j=0;j<5;j++){
        const u=(phase-.24-j*.105)/.79
        if(u<=0||u>=1)continue
        const lift=4*u*(1-u),a=j*2.4
        put(x+.19*cos(a),y+.19*sin(a),2.145+(.52+.29*sin(j*1.7)**2)*lift,.089,tint,u*PI*2,a+u*2)
      }
    })
  }
}

// 彩笔在屋脊里依次抬起，沿斜画板原有的孔位逐色拼出一道小彩虹。
function sketch(pens,put){
  const swatches=[0x448bea,0x55c885,0xf45980,0xffb222]
  const rows=['...333...','..32223..','.3211123.','321000123','310...013','310...013']
  const dots=[]
  rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
    if(ch==='.')return
    const x=i-4,y=5-j
    dots.push({x:-6.879+.063*x-.029*y,y:-4.51+.051*x+.036*y,z:2.921+.0645*y,ink:+ch,delay:i*.055})
  }))
  return t=>{
    const cycle=t%5.2
    pens.forEach((pen,i)=>{
      const phase=cycle-i*.58
      const peak=ease(phase,0,.35)-ease(phase,.47,1.02)
      pen.position.z=3.264+.21*peak
      pen.scale.z=1+.16*peak
      pen.rotation.y=.13*peak*sin(phase*5.4)
    })
    for(const d of dots){
      const size=ease(cycle-d.ink*.58-d.delay,.21,.46)*(1-ease(cycle-d.delay,3.86,4.37))
      put(d.x,d.y,d.z,.041*size,swatches[d.ink],.946,0,.68)
    }
  }
}

// 读取原输送带的 26 排豆粒中心，沿五条轨道逐排插值，让豆流跟着弯道走。
function conveyor(belt,put){
  const geom=belt.children[0].geometry,pos=geom.attributes.position
  const rows=26,lanes=5,points=[]
  const colors=[0xee4354,0xff9341,0xffd34a,0x60c783,0x28bdb7,0x468be2,0x9965d9,0xf679aa]
  const v=new T.Vector3()
  for(let i=0;i<rows*lanes;i++){
    const bounds=new T.Box3()
    // 每颗豆有 40 个顶点和 80 个三角面，用索引取顶点，首个三角面可能从侧面开始。
    for(let n=0;n<240;n++)bounds.expandByPoint(v.fromBufferAttribute(pos,geom.index.getX(i*240+n)))
    points.push(bounds.getCenter(new T.Vector3()))
  }
  return t=>{
    belt.visible=false
    const distance=t*3.65,shift=Math.floor(distance),u=distance-shift
    for(let row=0;row<rows-1;row++){
      for(let col=0;col<lanes;col++){
        const i=row*lanes+col,a=points[i],b=points[i+lanes]
        v.lerpVectors(a,b,u)
        const index=(Math.floor((row-shift+.21*col)/2)%8+8)%8
        const r=.058*Math.min(1,(row+u)*1.8,(rows-1-row-u)*1.8)
        const dx=b.x-a.x,dy=b.y-a.y
        put(v.x,v.y,v.z,r,colors[index],0,Math.atan2(a.z-b.z,Math.hypot(dx,dy)),Math.atan2(dy,dx))
      }
    }
  }
}

// 让夹爪逐格拼一颗心。落点取自 17×17 底板的行列向量，回程留出展示成品的时间。
function assembly({arm,tip},put){
  const [turn,shoulder,elbow,forearm,claw]=arm
  const pattern=[[-3,1],[-2,2],[-1,2],[0,1],[1,2],[2,2],[3,1],[3,0],[2,-1],[1,-2],[0,-3],[-1,-2],[-2,-1],[-3,0],
    [-2,0],[-2,1],[-1,1],[-1,0],[-1,-1],[0,-1],[0,-2],[1,-1],[2,0],[2,1],[1,1],[1,0],[0,0]]
  const points=pattern.map(([x,y])=>{
    const col=x-1,row=y+3
    return new T.Vector3(5.473+.134*col+.057*row,4.482-.057*col+.133*row,1.404)
  })
  const home=tip.position.clone(),target=new T.Vector3()
  const azimuth=Math.atan2(home.y-turn.position.y,home.x-turn.position.x)
  const axis=new T.Vector3(-sin(azimuth),cos(azimuth),0)
  const tilt=new T.Quaternion()
  const links=[shoulder,elbow,forearm]
  const joints=links.map((link,i)=>{
    const d=arm[i+2].position.clone().sub(link.position)
    return {len:d.length(),angle:Math.atan2(d.z,d.dot(new T.Vector3(cos(azimuth),sin(azimuth),0)))}
  })
  const [a,b,c]=joints.map(j=>j.len)
  const color=i=>i<14?0xe83151:i===15?0xffeee4:0xff8295
  // 先解转台朝向和肩臂伸展量，再用余弦定理闭合肘腕，夹爪始终朝下。
  function reach(point){
    const dx=point.x-turn.position.x,dy=point.y-turn.position.y
    const yaw=Math.atan2(dy,dx),dist=Math.hypot(dx,dy)
    const pitch=Math.acos(clamp((dist-1.43)/a,-.72,.96))
    const x=dist-a*cos(pitch),z=point.z+.57-turn.position.z-a*sin(pitch)
    const bend=Math.acos(clamp((x*x+z*z-b*b-c*c)/(2*b*c),-1,1))
    const lift=Math.atan2(z,x)+Math.atan2(c*sin(bend),b+c*cos(bend))
    turn.rotation.z=yaw-azimuth
    claw.rotation.z=turn.rotation.z
    for(let i=0;i<3;i++){
      const theta=i===0?pitch:i===1?lift:lift-bend
      const link=links[i],joint=joints[i]
      link.quaternion.copy(turn.quaternion).multiply(tilt.setFromAxisAngle(axis,joint.angle-theta))
      const r=joint.len*cos(theta)
      arm[i+2].position.set(link.position.x+r*cos(yaw),link.position.y+r*sin(yaw),link.position.z+joint.len*sin(theta))
    }
  }
  return t=>{
    tip.visible=false
    const count=points.length,step=(t*2.45+5)%(count+8),i=Math.floor(step),u=step-i
    const from=points[i-1]||home,to=points[i]||home
    target.lerpVectors(from,to,ease(u,.06,.88))
    target.z+=i<=count?sin(PI*u)**2*(i===0||i===count?.39:.21):.024*sin((step-count-1)*PI*2/7)
    reach(target)
    for(let j=0;j<Math.min(i,count);j++){
      const p=points[j],scale=1-ease(step,count+4+j*.048,count+5+j*.048)
      put(p.x,p.y,p.z,.072*scale,color(j))
    }
    if(i<count)put(target.x,target.y,target.z,.072*ease(u,.06,.31),color(i))
  }
}

// 进料、合模、保压、回升和出料各自留出停顿。热光只在压板附近出现。
function heatPress({press,piston,tray},root){
  const rest=tray.position.clone()
  const light=new T.Mesh(new T.PlaneGeometry(2.3,1.55),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    uniforms:{heat:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float heat;
      void main(){
        float glow=exp(-8.*v.x*v.x-24.*v.y*v.y);
        gl_FragColor=vec4(1.,.45,.095,heat*glow);
      }`
  }))
  light.rotation.set(PI/2,0,-.471,'ZXY')
  light.name='热压定型机 · 炉光'
  root.add(light)
  return t=>{
    const phase=(t+1.1)%6.85
    const feed=ease(phase,.08,1.17)-ease(phase,4.14,5.51)
    const down=ease(phase,1.38,2.11)-ease(phase,3.33,4.01)
    tray.position.copy(rest)
    tray.position.x+=feed*.296
    tray.position.y+=feed*.581
    press.position.z=1.519-.309*down
    piston.scale.z=1+.309*down/.316
    light.position.set(5.253,-6.493,press.position.z-.18)
    light.material.uniforms.heat.value=(ease(phase,1.22,2.52)-ease(phase,3.49,4.7))*(.61+.05*sin(7*t))
  }
}

export function createWorkshops(solid,motion=matchMedia('(prefers-reduced-motion: reduce)')){
  const rig=new T.Group(),details=new T.Group()
  rig.name='四座工坊 · 活动零件'
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // 外部模型若已重新导出，先保留整座静态岛，避免用旧索引切坏新模型。
  if(solid.attributes.position.count!==749997||solid.index.count!==4367472){
    console.warn('小岛网格已更换，请重新校准工坊活动零件。')
    return {rig,details,material,update(){}}
  }
  const parts=splitRig(solid,rig,material)
  const {put,finish}=beadBatch(details,224)
  const shop=storefront(parts.boxes,put),studio=sketch(parts.pens,put),belt=conveyor(parts.belt,put)
  const arm=assembly(parts,put),press=heatPress(parts,details)
  let paused=false
  function update(t){
    if(paused&&motion.matches)return
    paused=motion.matches
    if(paused)t=2.6
    shop(t);studio(t);belt(t);arm(t);press(t)
    finish()
  }
  return {rig,details,material,update}
}
