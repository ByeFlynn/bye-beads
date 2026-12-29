import * as T from 'three'
import {group} from './model-kit.js'

const {PI,sin,cos}=Math
const cream='#fff6dd',lemon='#ffcd3d',mint='#38cec3',pink='#f84f82',blue='#2288d8'
const ink='#40232a',zero=[0,0,0]
const spots=[
  // 水面位置、朝向、肤色、发色、泳衣配色、泳帽。
  [-2.26,-.27,.29,'#ffc797','#703c30',[pink,cream,lemon]],
  [-2.2,-1.63,.43,'#ffbd89','#542e27',['#4653b5',lemon,'#ff8246']],
  [-1.22,-2.47,-.04,'#ffd1a6','#ae6332',[blue,cream,mint],lemon],
  [.65,-2.55,-.19,'#f9b682','#8e462d',['#4696e5',cream,'#fa8a60'],mint],
  [1.79,-2.06,-.35,'#ffc294','#46282c',['#009fc9',pink,lemon]]
]

// 帽檐和发际线沿脸颊向后颈延伸，留出抬头看喷泉时的视野。
function capShape(compact,swim,band=false){
  const n=compact?12:22,rows=band?2:compact?6:10
  const g=new T.SphereGeometry(1,n,rows,0,PI*2,band?.1:0,2.8)
  const v=g.attributes.position
  // 帽沿与帽顶沿同一组经线分段，避免露出缝隙。
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
    const angle=i*2*PI/n,back=1-sin(angle)
    const edge=swim?1.22+back*.43:1.05+Math.min(1.48,back*1.13)
    const t=band?j/rows:Math.min(j/(rows-1),1)
    const a=band?edge-.095+t*.118:edge*t
    // 最后一排向内收拢，让发尾贴合脸颊。
    const scale=band?1.015:j===rows?.79:1
    const r=sin(a)*scale
    v.setXYZ(j*(n+1)+i,-.214*cos(angle)*r,-.203*sin(angle)*r,.214*cos(a)*scale)
  }
  g.computeVertexNormals()
  return g
}

// 泳衣的相邻色条使用相同的边界半径，沿躯干弧线收口。
function suit(b,body,colors,compact){
  const [main,stripe,trim]=colors
  const levels=[[0,.114],[.077,.118],[.105,.155],[.096,.212],[.096,.248],[.102,.279],[.109,.317],[.096,.345],[.047,.37]]
  const bands=[main,main,main,stripe,main,trim,main,stripe]
  for(let j=0;j<bands.length;j++){
    const line=levels.slice(j,j+2).map(pt=>new T.Vector2(...pt))
    const g=new T.LatheGeometry(line,compact?8:14).rotateX(PI/2)
    b.add(body,g,bands[j],zero,zero,0,[1,.861,1]);g.dispose()
  }
}

// 头发、笑脸、泳镜随头部一起运动，两侧的发饰和小辫子各有不同。
function face(b,head,ball,shapes,i,compact){
  const [,,,skin,hair,colors,cap]=spots[i]
  ball(head,skin,[0,-.009,0],[.199,.179,.182])
  b.add(head,cap?shapes.hat:shapes.hair,cap||hair,[0,.011,.012])
  if(cap)b.add(head,shapes.band,cream,[0,.011,.012])
  for(const s of [-1,1]){
    ball(head,skin,[s*.19,-.032,-.031],[.037,.039,.046])
    ball(head,ink,[s*.071,-.175,-.014],[.02,.012,.031],[0,0,s*.35])
    ball(head,cream,[s*.071-.003,-.185,-.004],.0063)
    ball(head,'#ff8074',[s*.114,-.148,-.055],[.032,.009,.016],[.34,0,s*.66])
    if(!cap){
      ball(head,hair,[s*.18,-.084,.022],[.034,.056,.077],[0,-.29*s,0])
      const up=i===1
      ball(head,hair,[s*(up?.147:.204),.053,up?.157:-.073],up?.079:[.065,.066,.053])
      ball(head,colors[2],[s*.193,.006,up?.102:-.046],[.032,.035,.025])
    }else if(!compact){
      ball(head,hair,[s*.164,-.093,.046],[.033,.037,.056],[0,-s*.39,0])
    }
  }
  ball(head,'#8e3036',[0,-.174,-.071],[.033,.011,.022],[.39,0,0])
  if(!compact){
    for(const s of [-1,1])ball(head,'#8e3036',[s*.022,-.177,-.062],[.018,.009,.009],[.39,-.49*s,.09*s])
    ball(head,'#ff8275',[0,-.181,-.08],[.019,.005,.011],[.42,0,0])
  }
  if(!cap){
    for(const [x,y,z,tilt] of [[-.126,-.121,.081,-.48],[-.05,-.149,.108,-.56],[.039,-.155,.102,-.26],[.113,-.128,.088,.67]]){
      ball(head,hair,[x,y,z],[.067,.045,.052],[.1,tilt,0])
    }
  }
  if(i===2){
    // 泳镜推到额头上，露出眼睛。
    for(const s of [-1,1]){
      const rot=[-.51,0,s*.34,'ZXY']
      ball(head,cream,[s*.059,-.158,.122],[.061,.019,.045],rot)
      ball(head,blue,[s*.061,-.171,.13],[.046,.014,.033],rot)
      if(!compact)ball(head,'#9feaff',[s*.062,-.181,.144],[.021,.007,.009],rot)
    }
  }else if(i!==0){
    const x=.151,y=-.139,z=.099
    for(let k=0;k<5;k++){
      const a=2*PI*k/5
      ball(head,i===1?mint:cream,[x+.029*cos(a),y+.019*cos(a)+.01*sin(a),z+.032*sin(a)],.019)
    }
    ball(head,i===3?pink:lemon,[x+.009,y-.012,z+.007],.022)
  }
}

function visitor(b,root,ball,shapes,i,compact){
  const [x,y,yaw,skin,,colors]=spots[i]
  const body=group(root,'戏水游客'+(i+1),x,y,.15)
  const head=group(body,'笑脸',0,-.009,.522)
  const waveSide=i%2?-1:1
  const arm=group(body,'挥手',waveSide*.093,0,.314)
  face(b,head,ball,shapes,i,compact)
  suit(b,body,colors,compact)
  ball(body,skin,[0,0,.369],[.047,.044,.061])
  for(const s of [-1,1]){
    ball(body,skin,[.068*s,0,.042],[.039,.038,.128],[0,-s*.12,0])
    ball(body,skin,[.082*s,-.021,-.08],[.043,.063,.026])
    ball(body,colors[0],[.057*s,0,.143],[.056,.068,.043])
    const moving=s===waveSide
    const limb=moving?arm:body
    const u=moving?0:s*.093,h=moving?0:.314
    ball(limb,colors[0],[u+s*.018,0,h-.015],[.043,.047,.056],[0,-s*.737,0])
    ball(limb,skin,[u+s*.086,-.022,h-.084],[.031,.031,.096],[-.31,-s*.79,0])
    ball(limb,skin,[u+s*.146,-.047,h-.142],.037)
    if(!compact)ball(limb,skin,[u+s*.132,-.075,h-.126],.016)
  }
  return time=>{
    const t=time*(1.84+i*.14)+i*2.421
    const wave=Math.max(0,sin(time*1.19+i*1.59))**4
    body.position.z=.15+.014*sin(t)
    body.rotation.z=yaw+.099*sin(.527*t)
    head.rotation.set(-.335+.053*sin(t+.41),.081*cos(t*.76),.137*sin(t*.53))
    arm.rotation.set(-.139+.143*cos(t),-waveSide*(.188+.132*sin(t)+wave*(.928+.106*sin(time*9))),0)
  }
}

// 浮鸭与条纹泳圈共用浪尖，下一次波动前仅作轻微侧倾。
function duckRing(b,root,ball,compact){
  const toy=group(root,'小黄鸭泳圈',2.38,-1.70,.183)
  const sector=new T.TorusGeometry(.149,.048,compact?5:8,compact?3:5,PI/4)
  for(let i=0;i<8;i++)b.add(toy,sector,i%2?mint:cream,zero,[0,0,i*PI/4])
  sector.dispose()
  ball(toy,lemon,[0,0,.045],[.103,.12,.068])
  ball(toy,'#ffe054',[0,-.069,.141],.075)
  ball(toy,'#ff8635',[0,-.141,.132],[.042,.045,.018])
  for(const s of [-1,1]){
    ball(toy,ink,[.042*s,-.127,.157],.011)
    ball(toy,'#ffad22',[.087*s,.008,.065],[.027,.07,.032],[.32,0,0])
  }
  return time=>{
    toy.position.z=.183+.012*sin(2.67*time)
    toy.rotation.set(.084*cos(time*2.67),.125*sin(1.63*time),-.86+.28*cos(.95*time))
  }
}

// 小岛远景减少曲面细分，眼睛和条纹仍然保留，每位游客只需三个活动节点。
export function buildSwimmers(b,root,compact=false){
  const spheres=[compact?6:8,compact?8:12,compact?12:20].map(n=>new T.SphereGeometry(1,n,n/2+1))
  const shapes={hat:capShape(compact,true),band:capShape(compact,true,true),hair:capShape(compact,false)}
  function ball(p,col,pos,r,rot=zero){
    const dim=Array.isArray(r)?r:[r,r,r],size=Math.max(...dim)
    b.add(p,spheres[size>.15?2:size>.04?1:0],col,pos,rot,0,dim)
  }
  const animate=spots.map((_,i)=>visitor(b,root,ball,shapes,i,compact))
  animate.push(duckRing(b,root,ball,compact))
  for(const g of [...spheres,...Object.values(shapes)])g.dispose()
  function update(time){
    for(const move of animate)move(time)
  }
  update.ripples=spots.map(([x,y])=>[x,y]).concat([[2.38,-1.70]])
  update(0)
  return update
}
