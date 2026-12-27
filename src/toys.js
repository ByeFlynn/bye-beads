import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI=Math.PI, TAU=2*PI
const {sin,cos,max,min,sqrt,abs,atan2,acos}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const ease=v=>v*v*(3-2*v)
const zero=[0,0,0]
const cream='#FFF2D4', vanilla='#FFFCED', mint='#1CB599', red='#EA4D49', gold='#FFBF39'

// 只有会单独转动的部件才需要关节，其他零件合并进同一份网格。
function joint(parent,name,x=0,y=0,z=0){
  const o=new T.Group()
  o.name=name
  o.position.set(x,y,z)
  if(parent)parent.add(o)
  return o
}

// 一套玩具共用一种材质，颜色和小范围的接触阴影直接记在顶点上。
function workshop(){
  const batches=new Map()
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:0})
  const rgb=new T.Color(), transform=new T.Matrix4(), q=new T.Quaternion(), a=new T.Euler()
  const origin=new T.Vector3(),scale=new T.Vector3()
  const geos=[]

  // 顺着关节分批保存顶点，保留索引，减少重复提交的小球和螺丝。
  function add(parent,geometry,color,pos,rot=zero,size=[1,1,1]){
    let part=batches.get(parent)
    if(!part){part={vertices:[],normals:[],colors:[],indices:[]};batches.set(parent,part)}
    const {vertices,normals,colors,indices}=part
    const base=vertices.length/3
    const xyz=geometry.attributes.position
    const nz=geometry.attributes.normal
    q.setFromEuler(a.set(...rot))
    transform.compose(origin.fromArray(pos),q,scale.fromArray(size))
    geometry.applyMatrix4(transform)
    rgb.set(color)
    for(let i=0;i<xyz.count;i++){
      vertices.push(xyz.getX(i),xyz.getY(i),xyz.getZ(i))
      normals.push(nz.getX(i),nz.getY(i),nz.getZ(i))
      const ao=clamp(.948+.123*nz.getZ(i),.79,1)
      colors.push(rgb.r*ao,rgb.g*ao,rgb.b*ao)
    }
    if(geometry.index){
      const index=geometry.index.array
      for(let i=0;i<index.length;i++)indices.push(base+index[i])
    }else for(let i=0;i<xyz.count;i++)indices.push(base+i)
    geometry.dispose()
  }

  // 圆角盒子在小尺寸下用一圈倒角，大轮廓再多细分一圈。
  function box(p,c,xyz,dim,b=.015,rot=zero){
    add(p,new RoundedBoxGeometry(...dim,b>.06?2:1,b),c,xyz,rot)
  }

  // 眼睛、腮红等小配件减少球面细分，脸部轮廓保留更多细节。
  function ball(p,c,xyz,r,rot=zero){
    const dim=typeof r==='number'?[r,r,r]:r
    const m=max(...dim),n=m>.21?28:m>.1?16:m>.042?12:8
    add(p,new T.SphereGeometry(1,n,n/2+1),c,xyz,rot,dim)
  }

  // 将竖直截面绕 Z 轴旋转，车胎、袜口和真正有孔的拼豆都用这套轮廓。
  function spun(p,c,xyz,profile,n=14,rot=zero){
    const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),n)
    g.rotateX(PI/2)
    add(p,g,c,xyz,rot)
  }

  // 圆柱的端面留一圈高光，避免轮毂和鞋口看起来有硬折角。
  function disc(p,c,xyz,r,h,rot=zero,b=.007,n=14){
    const z=h/2,t=min(b,z*.95,r*.9)
    spun(p,c,xyz,[[0,-z],[r-t,-z],[r-t*.24,-z+t*.24],[r,-z+t],[r,z-t],[r-t*.24,z-t*.24],[r-t,z],[0,z]],n,rot)
  }

  // 软管沿三维曲线弯曲，用于微笑、背带和车身扶手。
  function cord(p,c,points,r){
    const line=new T.CatmullRomCurve3(points.map(pt=>new T.Vector3(...pt)))
    add(p,new T.TubeGeometry(line,points.length*3,r,7,false),c,zero)
  }

  // 拼豆的内侧也有曲面，俯视或转到侧面都能看见通孔。
  function bead(p,c,x,y,z,r,h,rot=zero){
    const a=h/2
    spun(p,c,[x,y,z],[[r*.88,-a],[r,-a*.77],[r,a*.75],[r*.88,a],[r*.46,a],[r*.37,a*.77],[r*.37,-a],[r*.88,-a]],10,rot)
  }

  // 把静态部件变成每个活动节点一张网格，动画期间不重建几何体。
  function finish(){
    for(const [part,data] of batches){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(data.vertices,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(data.normals,3))
      g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
      g.setIndex(data.indices)
      g.computeBoundingSphere()
      const mesh=new T.Mesh(g,material)
      mesh.name=part.name+' · 造型'
      mesh.receiveShadow=true
      part.add(mesh);geos.push(g)
    }
    batches.clear()
  }

  // 切换岛屿视图时只释放这件玩具自己的显存。
  function dispose(){
    for(const g of geos)g.dispose()
    geos.length=0;material.dispose()
  }
  return {add,box,ball,disc,cord,bead,spun,finish,dispose}
}

// 前额处抬高发际线，脑后包住后颈，最后折一圈边封住发梢。
function hairCap(){
  const points=[],indices=[],cols=32,rows=12
  for(let j=0;j<=rows+1;j++)for(let k=0;k<cols;k++){
    const a=TAU*k/cols
    const cut=1.01+1.55*min(1,(1-cos(a))*.88)+.025*sin(a*5)
    const t=max(.004,cut*min(j,rows)/rows)
    const r=sin(t)*(1+.008*cos(a*7))*(j===rows+1?.8:1)
    points.push(.318*r*sin(a),.026-.301*r*cos(a),.022+.298*cos(t)+(j===rows+1?.018:0))
    if(j>0){
      const lo=(j-1)*cols+k,hi=(j-1)*cols+(k+1)%cols
      indices.push(lo,lo+cols,hi+cols,lo,hi+cols,hi)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// 圆脸、立体发束和独立的眼睑在任何方向都跟着头部运动。
function guideFace(torso,k){
  const {add,ball,cord}=k,skin='#FFBF8B',hair='#8D4128',dark='#41242A'
  const head=joint(torso,'向导 · 脸蛋',0,-.014,.487)
  const eyes=joint(head,'会眨的眼睛',0,0,-.022)
  const tuft=joint(head,'翘发',0,.026,.285)
  const mouth=joint(head,'开心的嘴角',0,-.259,-.092)
  ball(head,skin,[0,-.014,0],[.291,.264,.263])
  add(head,hairCap(),hair,zero)
  for(const s of [-1,1]){
    ball(head,skin,[s*.279,-.036,-.039],[.056,.059,.071])
    ball(head,'#F6936A',[s*.296,-.08,-.044],[.023,.019,.04])
    ball(head,hair,[.256*s,-.106,.061],[.045,.077,.11],[0,-.28*s,.1])
    ball(head,'#FB776A',[.168*s,-.216,-.079],[.052,.016,.028],[.30,0,s*.6])
    ball(eyes,dark,[s*.103,-.261,0],[.027,.016,.043],[0,0,.355*s])
    ball(eyes,vanilla,[s*.103-.006,-.274,.016],.0088)
    cord(head,'#864325',[[.103*s-.029,-.255-.009*s,.064],[.103*s,-.255,.072],[.103*s+.029,-.255+.009*s,.064]],.006)
  }
  for(const [x,y,z,w,angle] of [[-.184,-.159,.125,.087,-.7],[-.086,-.210,.151,.101,-.59],[.033,-.216,.161,.099,-.44],[.155,-.183,.13,.112,.529]]){
    ball(head,hair,[x,y,z],[w,.07,.086],[.15,angle,0])
  }
  ball(tuft,hair,[-.045,-.011,.028],[.11,.061,.049],[0,.67,0])
  ball(tuft,'#95472A',[.031,.023,.029],[.093,.049,.045],[0,-.64,0])
  ball(mouth,'#912D32',[0,0,0],[.042,.018,.029],[.32,0,0])
  cord(mouth,'#862B28',[[-.049,.001,.017],[0,-.01,.003],[.049,.001,.017]],.008)
  ball(mouth,'#FF8374',[0,-.011,-.014],[.026,.01,.014],[.37,0,0])
  return {head,eyes,tuft,mouth}
}

// 腿和鞋分开转，膝盖弯曲时鞋底仍然能平贴路面。
function leg(root,k,side){
  const {box,ball,disc}=k
  const thigh=joint(root,'背带裤 · 裤管',.094*side,0,.332)
  const shin=joint(thigh,'小腿',0,0,-.148)
  const shoe=joint(shin,'焦糖鞋',0,0,-.136)
  disc(thigh,'#D3423D',[0,0,-.066],.083,.16,zero,.031)
  disc(thigh,'#FF7161',[0,0,-.127],.086,.044,zero,.016)
  ball(shin,cream,[0,0,-.009],[.065,.066,.065])
  disc(shin,cream,[0,0,-.062],.064,.126,zero,.018)
  disc(shin,'#64CBAC',[0,0,-.044],.066,.018)
  box(shoe,'#703126',[0,-.033,-.062],[.165,.239,.046],.021)
  box(shoe,'#AB5231',[0,-.036,-.012],[.168,.239,.114],.055)
  box(shoe,'#F2C37B',[0,-.065,.042],[.108,.03,.015],.007)
  return {side,thigh,shin,shoe}
}

// 手臂有肩肘两段，经过站点时能抬臂招手。
function arm(torso,k,side){
  const {ball,disc}=k
  const shoulder=joint(torso,'薄荷短袖',side*.158,-.004,.199)
  const elbow=joint(shoulder,'小臂',0,0,-.139)
  ball(shoulder,mint,[0,0,0],.075)
  disc(shoulder,mint,[0,0,-.068],.077,.148,zero,.023)
  disc(shoulder,cream,[0,0,-.131],.079,.032,zero,.013)
  ball(elbow,'#FFBF8B',[0,0,-.046],[.06,.06,.103])
  ball(elbow,'#FFC798',[0,0,-.131],[.067,.066,.078])
  ball(elbow,'#FFC798',[-side*.028,-.048,-.11],[.034,.033,.043])
  return {side,shoulder,elbow}
}

// 以脚踝目标反推髋膝角，支撑脚的后移距离和根节点前进距离相抵。
function stepLeg(part,phase,hip,step,run,walking,rest){
  const {thigh,shin,shoe,side}=part
  const stance=.49-.207*run
  const push=phase<stance
  const t=push?phase/stance:(phase-stance)/(1-stance)
  const span=step*stance
  let ankleY=(push?t-.5:.5-ease(t))*span*walking
  let lift=push?0:sin(PI*t)**2*(.083+.058*run)*walking
  let pitch=push?0:.22*sin(TAU*t)*walking
  // 停下时先放下悬空脚，再抬起支撑脚收步，鞋底不贴着地面拖行。
  if(rest<.3){
    const progress=clamp((rest-part.delay)/.15)
    const settle=1-ease(progress)
    ankleY=part.startY*settle
    lift=part.startLift*settle+sin(PI*progress)*min(.055,abs(part.startY)*.59)
    pitch=part.startPitch*settle
  }
  part.y=ankleY;part.lift=lift;part.pitch=pitch
  // 旋转鞋子时将前掌和后跟都抬到地面之上。
  const clearance=max(.15*sin(pitch),-.087*sin(pitch))
  const depth=hip-.085-lift-clearance
  const reach=clamp(sqrt(ankleY*ankleY+depth*depth),.024,.28399)
  const upper=.148,lower=.136
  const bend=acos(clamp((upper**2+reach**2-lower**2)/(2*upper*reach),-1,1))
  const knee=acos(clamp((reach**2-upper**2-lower**2)/(2*upper*lower),-1,1))
  thigh.position.z=hip
  thigh.rotation.x=atan2(ankleY,depth)-bend
  shin.rotation.x=knee
  shoe.rotation.x=-thigh.rotation.x-knee+pitch
  shoe.rotation.z=side*.075
}

// 小向导的动作按路程推进，停止后只做呼吸、眨眼和招手。
function guide(root,k){
  const {box,ball,cord,bead}=k
  const torso=joint(root,'小向导 · 上身',0,0,.335)
  const bag=joint(torso,'柠檬小背包',0,.14,.163)
  const {head,eyes,tuft,mouth}=guideFace(torso,k)
  ball(torso,mint,[0,0,.131],[.182,.147,.205])
  ball(torso,red,[0,0,.012],[.17,.137,.119])
  box(torso,red,[0,-.104,.08],[.228,.093,.18],.042)
  box(torso,'#FF705C',[0,-.148,.066],[.133,.023,.075],.011)
  bead(torso,gold,0,-.166,.07,.031,.018,[PI/2,0,0])
  box(bag,'#ED9235',[0,.04,-.022],[.289,.145,.274],.068)
  box(bag,gold,[0,.109,-.046],[.24,.067,.145],.032)
  bead(bag,cream,0,.146,-.04,.043,.022,[PI/2,0,0])
  for(const s of [-1,1]){
    cord(torso,red,[[s*.103,.133,.063],[s*.11,.132,.199],[s*.12,0,.286],[s*.105,-.126,.209],[s*.09,-.15,.109]],.024)
    ball(torso,gold,[s*.089,-.161,.144],.021)
  }
  const arms=[arm(torso,k,-1),arm(torso,k,1)]
  const legs=[leg(root,k,-1),leg(root,k,1)]
  let stride=0,prev=0,walking=0,lean=0,attention=0,run=0,moved=false,rest=.3
  // 行走时按距离踩点，停步时用一小段缓冲把腿收回。
  return function update({time=0,dt=1/60,speed=0,distance=0,turn=0,cheer=0}={}){
    dt=clamp(dt,0,.09)
    const v=abs(speed),moving=v>.01
    const step=max(0,distance-prev)
    prev=distance
    walking=T.MathUtils.damp(walking,moving?1:0,moving?20:27,dt)
    if(!moving&&moved){
      rest=0
      const first=legs[0].lift>=legs[1].lift?0:1
      legs.forEach((l,i)=>{l.startY=l.y;l.startLift=l.lift;l.startPitch=l.pitch;l.delay=i===first?0:.15})
    }
    moved=moving
    rest=moving?.3:min(.3,rest+dt)
    if(!moving&&walking<.005)walking=0
    if(moving)run=clamp((v-1.04)/1.58)
    const cycle=.63+.46*run
    if(moving&&step<1.75)stride=(stride+step/cycle)%1
    const walk=sin(TAU*stride),beat=cos(TAU*2*stride)
    const lift=(.023+.012*run)*-beat*walking
    const hip=.335+lift-.013*walking-.019*sin(PI*rest/.3)
    lean=T.MathUtils.damp(lean,clamp(turn,-3,3)*walking,9,dt)
    attention=T.MathUtils.damp(attention,clamp(cheer),17,dt)
    const breathe=sin(2.85*time)
    torso.position.set(.014*walk*walking,0,hip+.0045*breathe)
    torso.rotation.set((-.065-.073*run)*walking+.022*breathe,.051*walk*walking+.042*lean,.087*walk*walking)
    bag.rotation.x=.047*breathe+.14*beat*walking
    bag.position.z=.163+lift*.30
    head.rotation.set(-.25-.022*breathe+.045*beat*walking-.114*attention,
      -.035+.048*sin(1.59*time)+.029*lean,.108*sin(time*1.16)*(1-walking)+.089*lean)
    tuft.rotation.y=.075*sin(time*1.57)+.275*walk*walking+.13*sin(time*9)*attention
    tuft.rotation.x=.25*lift
    const blink=(time+1.19)%3.87
    eyes.scale.z=1-.918*max(0,1-abs(blink-.09)/.088)
    eyes.position.x=.006*sin(time*1.3)*(1-walking)
    mouth.scale.z=.77+.12*sin(time*2.85)+.49*attention
    for(const part of legs)stepLeg(part,(stride+(part.side>0?.5:0))%1,hip,cycle,run,walking,rest)
    for(const {side,shoulder,elbow} of arms){
      const wave=side>0?attention:0
      const swing=-side*cos(TAU*(stride+.065*run))*walking
      shoulder.rotation.y=-side*(.205+.04*breathe+1.87*wave)
      shoulder.rotation.x=.047+(.64+.24*run)*swing*(1-wave)-.21*wave
      elbow.rotation.x=-.27-(.21+.44*run)*walking-.108*swing
      elbow.rotation.y=-(.29+.42*sin(time*13))*wave
    }
  }
}

// 转向轴和滚动轴分开，奶油色辐条让轮子转动时一眼可见。
function wheel(root,k,sx,sy,paint){
  const {spun,disc,box}=k
  const axis=joint(root,sy<0?'前轮转向':'后桥',.349*sx,.395*sy,.156)
  const rim=joint(axis,'软胶轮')
  const xRot=[0,PI/2,0]
  spun(rim,'#3B3847',zero,[[0,-.056],[.121,-.056],[.148,-.048],[.156,-.031],[.156,.031],[.148,.048],[.121,.056],[0,.056]],24,xRot)
  disc(rim,cream,[sx*.054,0,0],.102,.016,xRot,.008,20)
  disc(rim,paint,[sx*.063,0,0],.058,.016,xRot,.007,18)
  disc(rim,gold,[sx*.069,0,0],.024,.011,xRot)
  for(let i=0;i<4;i++){
    const a=i*PI/2
    box(rim,'#966A51',[sx*.061,.079*sin(a),.079*cos(a)],[.008,.023,.034],.004,[-a,0,0])
  }
  return {axis,rim,sy,sx}
}

// 两类小车共享货台，料盒和空白底板分别做成独立的可装卸物件。
function cargoPack(bed,k,type){
  const {box,bead,disc}=k
  const parcel=joint(bed,type===1?'四色拼豆料盒':'三层空白底板',0,.294,.408)
  if(type===1){
    const colors=['#3984D6','#F45461','#FFCA35','#3AC6A5']
    for(let i=0;i<4;i++){
      const x=i%2?.154:-.154,y=i>1?.149:-.149,c=colors[i]
      box(parcel,c,[x,y,.083],[.289,.281,.166],.025)
      box(parcel,cream,[x,y,.124],[.294,.286,.023],.01)
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        bead(parcel,c,x+.089*a,y+.087*b,.198+.009*cos(i+a+b),.043,.084)
      }
    }
  }else{
    for(let i=0;i<3;i++)box(parcel,i===1?'#FFCF72':cream,[0,0,.037+i*.067],[.577,.571,.061],.025)
    for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++){
      disc(parcel,vanilla,[.077*x,.077*y,.216],.0185,.047,zero,.005,8)
    }
  }
  return parcel
}

// 车头弧面、前后灯和侧窗都独立建模，转弯或绕到背面仍然看得出车的方向。
function deliveryTruck(root,k,type){
  const {box,ball,disc,cord}=k
  const paint=type===1?'#FF7159':'#3BAFC7'
  const trim=type===1?'#D84338':'#2179A1'
  const chassis=joint(root,'悬挂',0,0,.213)
  const body=joint(chassis,'送货车厢',0,0,-.213)
  const eyes=joint(body,'挡风玻璃 · 眼睛',0,-.661,.611)
  const light=joint(body,'车顶小灯',0,-.327,.846)
  const gate=joint(body,'尾门',0,.628,.351)
  const wheels=[]
  box(body,trim,[0,.01,.193],[.675,1.257,.166],.063)
  box(body,cream,[0,.007,.274],[.72,1.313,.111],.051)
  box(body,paint,[0,-.33,.531],[.704,.628,.554],.122)
  box(body,cream,[0,-.318,.794],[.737,.607,.122],.059)
  box(body,'#283B52',[0,-.615,.607],[.584,.099,.229],.048)
  box(body,trim,[0,-.626,.358],[.658,.126,.11],.052)
  box(body,cream,[0,-.639,.292],[.702,.101,.101],.048)
  box(body,gold,[0,-.681,.296],[.173,.029,.066],.012)
  cord(body,'#622F30',[[-.055,-.643,.437],[0,-.65,.417],[.055,-.643,.437]],.009)
  disc(body,trim,[0,-.327,.858],.077,.028)
  ball(light,'#FFD265',[0,0,.046],[.065,.065,.067])
  box(body,paint,[0,.298,.351],[.711,.726,.134],.059)
  box(body,'#88624E',[0,.29,.404],[.63,.652,.023],.009)
  for(let i=0;i<5;i++){
    box(body,'#F2BD72',[(i-2)*.12,.291,.416],[.116,.632,.023],.009)
  }
  box(gate,trim,[0,.006,.067],[.647,.056,.163],.024)
  box(gate,cream,[0,.035,.067],[.513,.015,.041],.006)
  box(gate,gold,[0,.046,.067],[.145,.014,.071],.006)
  for(const s of [-1,1]){
    ball(eyes,vanilla,[s*.113,-.01,0],[.029,.015,.051])
    ball(body,'#F99686',[s*.191,-.664,.557],[.036,.008,.017])
    ball(body,gold,[s*.227,-.628,.413],[.079,.05,.074])
    ball(body,'#FFF6C7',[s*.227,-.653,.418],[.062,.034,.056])
    box(body,'#40576B',[s*.342,-.312,.616],[.047,.38,.219],.022)
    box(body,'#6794A4',[s*.359,-.312,.613],[.022,.339,.182],.01)
    box(body,'#ABDDE0',[s*.371,-.41,.63],[.009,.027,.117],.004,[-.35,0,0])
    box(body,cream,[s*.353,-.188,.459],[.021,.093,.029],.01)
    box(body,trim,[s*.368,-.514,.543],[.067,.107,.082],.03)
    box(body,paint,[s*.337,.296,.431],[.047,.689,.14],.023)
    box(body,type===1?'#FFD588':'#FFBA4F',[s*.34,.296,.494],[.055,.69,.044],.02)
    for(const y of [.075,.293,.513])box(body,trim,[s*.359,y,.418],[.021,.039,.118],.009)
    box(body,'#E04E35',[s*.254,.665,.28],[.123,.031,.052],.015)
    for(const ax of [-1,1])wheels.push(wheel(root,k,s,ax,paint))
  }
  const cargo=cargoPack(body,k,type)
  let steer=0,roll=0,nod=0,lastV=0
  // 路程驱动车轮，车身只做小幅悬挂起伏，轮底始终踩着路面。
  return function update({time=0,dt=1/60,speed=0,distance=0,turn=0,phase='空闲',load}={}){
    dt=clamp(dt,0,.09)
    const v=abs(speed),running=clamp(v/.72)
    const work=phase==='装货中'||phase==='卸货中'
    const amount=clamp(load??(['运输中','到达卸货点','卸货中'].includes(phase)?1:0))
    const seated=ease(amount)
    const bump=sin(distance*6.7)*.006+sin(distance*11.2)*.002
    const accel=(v-lastV)/max(.007,dt)
    lastV=v
    steer=T.MathUtils.damp(steer,clamp(Math.atan(.74*turn/max(.52,v)),-.46,.46)*running,14,dt)
    roll=T.MathUtils.damp(roll,clamp(-turn*v*.011,-.084,.084)*running,9,dt)
    nod=T.MathUtils.damp(nod,clamp(-accel*.009,-.099,.099),12,dt)
    chassis.position.z=.213+running*bump-.011*seated+.016*sin(PI*amount)
    chassis.rotation.x=nod+running*.007*cos(distance*5.7)-.028*sin(PI*amount)
    chassis.rotation.y=roll
    for(const {axis,rim,sy,sx} of wheels){
      if(sy<0)axis.rotation.z=steer*(1+sx*steer*.27)
      rim.rotation.x=(distance/.156)%TAU
    }
    gate.rotation.x=-1.12*sin(PI*amount)
    cargo.visible=amount>.002
    cargo.position.z=.428+.22*(1-seated)+.081*sin(PI*amount)
    cargo.position.y=.294+.238*(1-seated)
    cargo.scale.setScalar(.16+.84*seated)
    cargo.rotation.x=-.094*sin(PI*amount)
    eyes.scale.z=1-.875*max(0,1-abs((time+.77*type)%4.2-.091)/.086)
    light.scale.z=work?1.04+.23*sin(time*24):1+.046*running*sin(time*7)
  }
}

// 根节点朝向 -Y，外层负责路网和平移，这里只改变关节与车身。
export function createToy(type){
  const root=joint(null,['拼豆向导','珊瑚物料车','蓝色底板车'][type])
  const builder=workshop()
  const update=type===0?guide(root,builder):deliveryTruck(root,builder,type)
  builder.finish()
  update({time:0,dt:0,load:0})
  return {root,update,dispose:builder.dispose}
}
