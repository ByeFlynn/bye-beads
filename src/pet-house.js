import * as T from 'three'
import {group} from './model-kit.js'

const {sin,cos,PI}=Math
const ivory='#FFF5DE',frost='#FFF9F5',pink='#FFA6B8',rose='#F37999',peach='#FFC6B6',mint='#85DCC4',lemon='#FFE091',maple='#D89156',wood='#AC5F3B',chestnut='#794435'
const face=[PI/2,0,0]

// 门墙上的拼豆孔用表面坐标定位。纹路在远处逐渐淡出，旋转时不会产生闪烁。
export function petMaterials(compact){
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.68})
  const beads=compact?paint:paint.clone()
  if(!compact)beads.onBeforeCompile=shader=>{
    const shared='varying vec3 wallPos; varying vec3 wallNormal;\n'
    shader.vertexShader=shared+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wallPos=position;
      wallNormal=normal;
    `)
    shader.fragmentShader=shared+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 axis=abs(normalize(wallNormal));
      vec2 coord=axis.z>.62?wallPos.xy*vec2(1.14,1.):(axis.y>axis.x?wallPos.xz:wallPos.yz);
      vec2 cell=coord*12.5;
      vec2 delta=fract(cell)-.5;
      float slope=length(fwidth(cell));
      float fade=1.-smoothstep(.16,.53,slope);
      float d=length(delta);
      float outer=smoothstep(.397,.553,d);
      float inner=1.-smoothstep(.086,.191,d);
      float highlight=dot(delta,vec2(-.38,.67));
      float value=1.-.122*outer-.269*inner+highlight*(.177+.291*outer-.68*inner);
      diffuseColor.rgb*=mix(1.,value,fade);
      diffuseColor.rgb+=vec3(.055,.049,.049)*fade*(1.-smoothstep(.035,.17,length(delta-vec2(-.17,.293))));
    `)
  }
  return [paint,beads]
}

// 将平面剪影沿着前后方向挤出，转角处为圆润倒角。
function relief(b,p,shape,c,x,y,z,d,r=.014,kind=0,scale=1){
  const g=new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:r,bevelSize:r,bevelSegments:2,curveSegments:r>.05?14:7})
  b.add(p,g,c,[x,y,z],face,kind,[scale,scale,1]);g.dispose()
}

function arch(path,x,bottom,z,r){
  path.lineTo(x-r,bottom);path.lineTo(x-r,z)
  path.absarc(x,z,r,PI,0,true);path.lineTo(x+r,bottom)
}

// 门套由两条同心拱线拼出，中心留空，镜头能从前门望见地砖。
function casing(b,p,c,x,y,z,r,width,height,kind=0){
  const f=new T.Shape()
  f.moveTo(-r-width,0)
  arch(f,0,0,height,r+width)
  f.lineTo(r,0);f.lineTo(r,height)
  f.absarc(0,height,r,0,PI,false)
  f.lineTo(-r,0);f.closePath()
  relief(b,p,f,c,x,y,z,.079,.018,kind)
}

function windowFrame(b,p,x,y,z,r=.301){
  const panel=new T.Shape()
  panel.moveTo(-r,0);arch(panel,0,0,.314,r);panel.closePath()
  relief(b,p,panel,'#884C31',x,y,z,.025)
  casing(b,p,'#FFD2B0',x,y-.027,z,r,.069,.314)
  b.box(p,ivory,[x,y-.072,z+.304],[.049,.084,.624])
  b.box(p,ivory,[x,y-.073,z+.304],[2*r,.084,.049])
  b.box(p,pink,[x,y-.077,z-.021],[2*r+.191,.178,.092],.043)
  b.box(p,'#D38749',[x-r*.475,y-.031,z+.157],[r*.852,.022,.253],.014)
}

// 屋脊呈柔弧，前端有薄荷绿镶边；屋檐的倒角在侧面连成圆弧。
function roofSection(){
  const path=new T.Shape()
  path.moveTo(0,3.135)
  path.bezierCurveTo(.233,3.145,1.485,2.388,2.075,1.811)
  path.bezierCurveTo(2.269,1.619,2.102,1.503,1.938,1.541)
  path.bezierCurveTo(1.671,1.741,.236,2.832,0,2.819)
  path.bezierCurveTo(-.236,2.832,-1.671,1.741,-1.938,1.541)
  path.bezierCurveTo(-2.102,1.503,-2.269,1.619,-2.075,1.811)
  path.bezierCurveTo(-1.485,2.388,-.233,3.145,0,3.135)
  return path
}

function ear(b,p,s){
  const origin=group(p,'猫耳',s*1.207,.419,2.48)
  const path=new T.Shape()
  path.moveTo(-.499,-.148)
  path.bezierCurveTo(-.503,.328,-.196,1.128,0,1.135)
  path.bezierCurveTo(.196,1.128,.503,.328,.499,-.148)
  path.quadraticCurveTo(0,-.331,-.499,-.148)
  origin.rotation.y=s*.301
  origin.scale.set(1.166,.91,.959)
  relief(b,origin,path,'#FFA6BD',0,.318,.026,.271,.069,1)
  relief(b,origin,path,frost,0,.079,0,.394,.081,1)
  relief(b,origin,path,s<0?lemon:pink,0,-.351,.029,.048,.042,1,.77)
}

// 爪印的趾垫和肉垫分层制作，用在屋顶和门前小径。
export function paw(b,p,x,y,z,size,c,angle=0,outline=false){
  for(const [dx,dy,r,w] of [[0,-.243,.382,.267],[-.426,.067,.131,.157],[-.165,.311,.129,.155],[.165,.311,.129,.155],[.426,.067,.131,.157]]){
    const a=x+size*(dx*cos(angle)-dy*sin(angle)),v=y+size*(dx*sin(angle)+dy*cos(angle))
    if(outline)b.ball(p,'#9B4856',[a,v,z],[r*size*1.25,w*size*1.24,.048],0,[0,0,angle])
    b.ball(p,c,[a,v,z+(outline?.036:0)],[r*size,w*size,outline?.045:.012],outline?1:0,[0,0,angle])
  }
}

export function heart(b,p,c,size=.25){
  const s=new T.Shape()
  s.moveTo(0,-.515);s.bezierCurveTo(-.136,-.402,-.514,-.149,-.519,.147)
  s.bezierCurveTo(-.521,.438,-.226,.579,0,.317)
  s.bezierCurveTo(.226,.579,.521,.438,.519,.147)
  s.bezierCurveTo(.514,-.149,.136,-.402,0,-.515)
  const g=new T.ExtrudeGeometry(s,{depth:.065,curveSegments:6,bevelThickness:.018,bevelSize:.026,bevelSegments:2})
  b.add(p,g,c,[0,0,0],[0,0,0],1,[size,size,1]);g.dispose()
}

function badges(b,p){
  const left=group(p,'爪印屋徽',-1.001,-.826,2.775)
  left.rotation.y=-.43;left.rotation.x=.312
  paw(b,left,0,0,.07,.692,'#FC819E',.045,true)
  const right=group(p,'爱心屋徽',1.259,-.647,2.568)
  right.rotation.y=.64;right.rotation.x=.071
  heart(b,right,'#D88B42',.669)
  const inset=group(right,'爱心糖',0,0,.064)
  heart(b,inset,'#FA789B',.558)
  const bone=group(p,'骨头屋徽',.453,-.717,3.055)
  bone.rotation.y=.498;bone.rotation.x=.164;bone.rotation.z=.191
  for(const i of [0,1]){
    const c=i?frost:'#4466B5',z=.049+i*.069
    b.box(bone,c,[0,0,z],[.406,.171-i*.056,.071],.027,i)
    for(const s of [-1,1])for(const t of [-1,1])b.tube(bone,c,[s*.188,t*.066,z],.099-i*.027,.073,i)
  }
}

// 屋檐贴近镜头，两道真正穿孔的拼豆沿着拱线排开。
function beadTrim(b,p){
  const g=new T.LatheGeometry([[.036,-.019],[.036,.008],[.032,.018],[.016,.018],[.012,.011],[.012,-.011]]
    .map(u=>new T.Vector2(...u)),8).rotateX(PI/2)
  for(const s of [-1,1]){
    const line=new T.CubicBezierCurve3(
      new T.Vector3(0,0,3.087),new T.Vector3(.233,0,3.104),
      new T.Vector3(1.47,0,2.353),new T.Vector3(2.045,0,1.776))
    for(let j=0;j<33;j++){
      const a=line.getPointAt((j+.5)/33)
      b.add(p,g,'#FFF9F0',[s*a.x,-1.421,a.z],face)
    }
    const rim=new T.CubicBezierCurve3(
      new T.Vector3(0,0,2.722),new T.Vector3(.23,0,2.733),
      new T.Vector3(1.647,0,1.634),new T.Vector3(1.924,0,1.426))
    for(let j=0;j<31;j++){
      const a=rim.getPointAt((j+.5)/31)
      b.add(p,g,'#A6EBD1',[s*a.x,-1.29,a.z],face)
    }
  }
  g.dispose()
}

// 砖缝和门阶都落在房子本身的地台上。
export function petHouse(b,p,compact){
  b.shadow(p,.05,.533,.009,2.731,2.313,.33)
  b.box(p,lemon,[0,.557,.118],[3.985,3.34,.235],.109,1)
  b.box(p,'#A76338',[0,.55,.203],[3.415,2.886,.098],.045)
  if(!compact)for(let j=0;j<6;j++)for(let i=0;i<7;i++){
    b.box(p,'#CE8253',[.562+(i-3)*.198,-.886+j*.198,.253],[.195,.194,.029],.004)
  }
  b.box(p,'#91512F',[.562,.362,.945],[1.648,.112,1.404],.045)
  if(!compact)for(let j=0;j<8;j++)b.box(p,'#A76236',[.562+(j-3.5)*.194,.246,.92],[.191,.096,1.322],.019)
  const front=new T.Shape()
  front.moveTo(-1.586,.23);arch(front,.562,.23,.897,.477)
  front.lineTo(1.586,.23);front.lineTo(1.586,1.655);front.lineTo(-1.586,1.655);front.closePath()
  relief(b,p,front,ivory,0,-.782,0,.179,.026,1)
  casing(b,p,rose,.562,-.929,.255,.465,.146,.642,1)
  casing(b,p,pink,.562,-1.015,.255,.469,.119,.642,1)
  windowFrame(b,p,-.681,-.987,.664,.31)
  const gable=new T.Shape()
  gable.moveTo(-1.739,1.611);gable.lineTo(1.739,1.611);gable.lineTo(1.739,1.908)
  gable.quadraticCurveTo(.283,3.018,0,3.015)
  gable.quadraticCurveTo(-.283,3.018,-1.739,1.908);gable.closePath()
  for(const rear of [false,true]){
    const y=rear?2.004:-.785
    relief(b,p,gable,pink,0,y,0,.193,.018,1)
    b.tube(p,chestnut,[0,rear?2.047:-1.029,2.093],.219,.044,0,face)
    b.ring(p,lemon,[0,rear?2.077:-1.064,2.093],.216,.037,0,face)
  }
  b.box(p,peach,[0,1.937,.963],[3.281,.178,1.453],.056,1)
  for(const s of [-1,1]){
    const side=group(p,'侧窗与立柱',s*1.619,.523,0)
    side.rotation.z=s*PI/2
    b.box(side,'#FFDE98',[0,0,1.036],[2.998,.237,1.624],.051,1)
    windowFrame(b,side,-.37,-.13,.634)
    if(!compact)windowFrame(b,side,.581,-.13,.634)
    for(const y of [-.842,1.914])b.box(p,mint,[s*1.526,y,.99],[.359,.409,1.588],.156,1)
    for(let j=0;j<3;j++)b.ball(p,'#FFC250',[s*1.017+.053*cos(j*2.09),-1.013,1.534+.053*sin(j*2.09)],.054)
  }
  const roof=roofSection()
  relief(b,p,roof,'#FFBCC8',0,2.268,0,3.404,.062,1)
  relief(b,p,roof,'#FFE5E2',0,1.898,0,3.11,.092,1)
  relief(b,p,roof,mint,0,-1.14,-.168,.106,.045,1,.993)
  relief(b,p,roof,frost,0,-1.189,-.012,.166,.061,1)
  for(const s of [-1,1]){
    ear(b,p,s)
    b.box(p,s<0?lemon:'#FFF1D5',[s*2.011,.426,1.985],[.449,1.474,1.042],.208,1,[0,-s*.221,0])
  }
  badges(b,p)
  if(!compact)beadTrim(b,p)
  b.ball(p,mint,[0,.936,3.107],[.351,.349,.124],1)
  if(!compact)for(const [x,y,z,a] of [[-.604,-.217,2.987,-.462],[-.324,.531,3.113,-.325],[.781,.008,2.821,.517]]){
    b.ball(p,pink,[x,y,z],[.142,.142,.028],1,[0,a,0])
  }
  for(let j=0;j<3;j++){
    const y=-1.133-j*.187,h=.249-j*.079
    b.box(p,peach,[.562,y,h*.5],[1.027,.214,h],.024)
    if(!compact)for(let i=-3;i<=3;i++)b.box(p,'#FFE2C8',[.562+i*.145,y,h],[.143,.188,.031],.009)
    for(const s of [-1,1])b.box(p,pink,[.562+s*.545,y,h*.5+.023],[.104,.223,h+.071],.039)
  }
}
