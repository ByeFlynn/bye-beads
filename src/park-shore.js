import * as T from 'three'
import {group} from './model-kit.js'

const {PI,sin,cos}=Math
const front=[PI/2,0,0],side=[0,PI/2,0]
const ivory='#fff9e7',pink='#ff9fb1',rose='#f5788e',coral='#ff7356',honey='#ffbe41'
const mint='#51d9b9',aqua='#45b9d3',blue='#347ab0',sand='#efb982',peach='#ffc092'

// 用连续的布片曲面缝合伞面、垂边和棕榈叶，不在每个小褶上添加单独网格。
function surface(rows){
  const points=[],indices=[],n=rows[0].length
  for(const row of rows)for(const p of row)points.push(...p)
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n-1;j++){
    const k=i*n+j
    indices.push(k,k+n,k+n+1,k,k+n+1,k+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

// 沿逆时针的檐口排布。每片布沿中脊微微鼓起，末端垂成圆瓣。
function canopy(b,o,z,height,corners,colors,compact,round=false){
  for(let i=0;i<corners.length;i++){
    const a=corners[i],next=corners[(i+1)%corners.length],color=colors[i%colors.length]
    const count=compact?4:8
    const edge=Array.from({length:count+1},(_,j)=>{
      const t=j/count,wave=sin(PI*t)
      let x=a[0]*(1-t)+next[0]*t,y=a[1]*(1-t)+next[1]*t
      if(round){
        const r=Math.hypot(...a)/Math.hypot(x,y)
        x*=r;y*=r
      }
      return {x,y,wave}
    })
    const rows=(round?[.003,.31,.6,.82,1]:[.003,.64,1]).map(r=>edge.map(({x,y,wave})=>{
      const h=round?Math.sqrt(1-.94*r*r)-.245*r*r:1-r
      return [x*r,y*r,z+height*h+.016*wave*r]
    }))
    const outside=surface(rows)
    b.add(o,outside,color,[0,0,0])
    // 伞下也有衬里，从低角度看不到空洞。
    if(!compact){
      const inner=surface(rows.map(row=>[...row].reverse()))
      b.add(o,inner,color,[0,0,-.009]);inner.dispose()
    }
    const skirt=surface([rows[rows.length-1],edge.map(({x,y,wave})=>[x,y,z-.039-.054*wave])])
    b.add(o,skirt,color,[0,0,0])
    outside.dispose();skirt.dispose()
  }
}

function lifeRing(b,o,x,y,z,rot,compact){
  const g=new T.TorusGeometry(.13,.036,compact?5:7,compact?4:7,PI/4)
  for(let i=0;i<8;i++)
    b.add(o,g,i%2?ivory:coral,[x,y,z],[...rot.slice(0,2),i*PI/4])
  g.dispose()
}

// 彩色储物柜每个小格都有独立门板、拉手和编号牌。
function lockers(b,o,x,y,z,compact){
  b.box(o,ivory,[x,y,z+.325],[.459,.252,.665],.026)
  const doors=[aqua,pink,honey,mint,rose,blue]
  for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const dx=x+(k-.5)*.215,dz=z+.122+j*.205
    b.box(o,doors[j*2+k],[dx,y-.134,dz],[.202,.033,.194],compact?0:.014)
    b.box(o,ivory,[dx-.036,y-.157,dz+.036],[.081,.018,.038],0)
    if(!compact)b.tube(o,honey,[dx+.055,y-.165,dz-.022],.02,.034,1,front)
  }
}

function costume(b,o,x,y,z,color,compact){
  b.tube(o,color,[x,y,z-.164],.097,.221,0,undefined,.051)
  b.ball(o,ivory,[x,y,z-.047],[.058,.034,.026])
  for(const s of [-1,1])b.box(o,color,[x+s*.065,y,z-.101],[.06,.089,.119],compact?0:.022,0,[0,-s*.51,0])
  if(!compact){
    b.tube(o,ivory,[x,y,z-.212],.091,.026)
    b.tube(o,sand,[x,y,z-.02],.011,.06)
  }
}

function cabana(b,deck,compact){
  const hut=group(deck,'珊瑚更衣亭',-4.223,.696)
  hut.rotation.z=.98
  b.shadow(hut,0,0,.009,.861,.525,.32)
  b.box(hut,peach,[0,0,.045],[1.285,.757,.084],.035)
  b.box(hut,'#d7877c',[0,.283,.474],[1.201,.095,.85],.031)
  for(const s of [-1,1]){
    b.box(hut,'#ffdad2',[s*.547,0,.476],[.091,.649,.868],.029)
    for(const t of [-1,1]){
      b.tube(hut,ivory,[s*.585,t*.326,.48],.043,.852)
      b.tube(hut,rose,[s*.585,t*.326,.122],.056,.116)
    }
    if(!compact)for(let j=-2;j<=2;j++)
      b.box(hut,'#fff0d8',[s*.596,j*.105,.476],[.014,.016,.764],0)
    lifeRing(b,hut,s*.64,0,.52,[0,s*PI/2,0],compact)
  }
  b.box(hut,honey,[.032,-.022,.478],[.059,.613,.784],.021)
  lockers(b,hut,.282,-.129,.083,compact)
  b.tube(hut,ivory,[-.253,-.139,.762],.022,.548,0,side)
  for(let j=0;j<3;j++){
    const x=-.412+j*.163
    b.box(hut,['#bda3e9',rose,mint][j],[x,-.11,.363],[.145,.12,.536],compact?0:.047)
    costume(b,hut,x,-.211,.739,[aqua,ivory,honey][j],compact)
  }
  b.box(hut,ivory,[0,0,.895],[1.292,.78,.079],.033)
  const edge=[]
  for(const s of [1,-1]){
    for(let j=0;j<5;j++)edge.push([s*(-.693+j*.2772),-s*.438])
    for(let j=0;j<3;j++)edge.push([s*.693,s*(-.438+j*.292)])
  }
  canopy(b,hut,.937,.379,edge,[ivory,pink],compact)
  b.ball(hut,honey,[0,0,1.316],.055)
  if(!compact)for(let j=-4;j<=4;j++)b.bean(hut,j%2?ivory:honey,[j*.063,-.378,.835],.063,front)
}

function parasol(b,deck,compact){
  const tent=group(deck,'遮阳伞和泳衣架',-1.69,3.927)
  tent.rotation.z=.286
  b.shadow(tent,0,0,.01,.718,.596,.24)
  b.tube(tent,ivory,[0,.151,.493],.037,.978)
  b.tube(tent,peach,[0,.151,.051],.118,.102)
  const edge=Array.from({length:12},(_,j)=>[.615*cos(j*PI/6),.615*sin(j*PI/6)])
  canopy(b,tent,.933,.263,edge,[ivory,pink],compact,true)
  b.ball(tent,honey,[0,0,1.211],.051)
  for(const s of [-1,1])b.tube(tent,ivory,[s*.53,-.019,.522],.025,1.041)
  lockers(b,tent,.23,-.002,0,compact)
  b.tube(tent,mint,[-.265,-.036,.041],.158,.082)
  b.tube(tent,ivory,[-.265,-.036,.359],.024,.611)
  b.tube(tent,peach,[-.265,-.036,.679],.019,.298,0,side)
  costume(b,tent,-.265,-.081,.66,aqua,compact)
}


// 瞭望台的四个白色斜撑落在脚墩上，台下有木梯，面向水池挂救生圈。
function lookout(b,deck,compact){
  const o=group(deck,'贝壳救生瞭望台',2.505,3.357)
  o.rotation.z=-.464
  b.shadow(o,0,0,.01,.709,.617,.28)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      b.tube(o,ivory,[s*.332,t*.317,.414],.039,.845,0,[t*.112,-s*.108,0])
      b.tube(o,sand,[s*.377,t*.364,.051],.054,.096)
      b.tube(o,ivory,[s*.3,t*.281,1.149],.034,.743)
      b.tube(o,coral,[s*.3,t*.281,1.035],.046,.371)
    }
    for(const z of [.827,1.209]){
      b.box(o,z>1?ivory:coral,[0,s*.301,z],[.772,.073,.086],.022)
      b.box(o,z>1?ivory:coral,[s*.349,0,z],[.074,.622,.086],.022)
    }
    for(let j=-2;j<=2;j++){
      b.box(o,j%2?ivory:pink,[j*.118,s*.301,1.023],[.066,.046,.319],compact?0:.018)
      b.box(o,j%2?ivory:pink,[s*.349,j*.101,1.023],[.046,.059,.319],compact?0:.018)
    }
    b.box(o,sand,[s*.161,.056,.402],[.039,.044,.855],.016,0,[-.348,0,0])
  }
  for(let j=0;j<5;j++)b.box(o,peach,[0,-.048+j*.051,.098+j*.143],[.342,.111,.042],.014)
  b.box(o,peach,[0,0,.798],[.786,.698,.069],.026)
  lifeRing(b,o,0,-.381,1.028,front,compact)
  b.box(o,ivory,[0,0,1.523],[.838,.788,.071],.027)
  const cap=new T.CylinderGeometry(.013,.634,.238,4).rotateX(PI/2)
  b.add(o,cap,coral,[0,0,1.677],[0,0,PI/4]);cap.dispose()
  b.box(o,rose,[0,0,1.567],[.928,.93,.072],.027)
  if(!compact)for(let j=1;j<=3;j++){
    const w=.452*(1-j*.218)
    for(const s of [-1,1]){
      b.box(o,'#ff988a',[0,s*w,1.57+j*.051],[w*2,.037,.044],.016)
      b.box(o,'#ff988a',[s*w,0,1.57+j*.051],[.037,w*2,.044],.016)
    }
  }
}

function bubbles(b,deck,compact){
  const o=group(deck,'泡泡机',4.14,.78)
  o.rotation.z=-.68
  b.shadow(o,0,0,.01,.51,.485,.26)
  b.tube(o,peach,[0,0,.055],.399,.11)
  b.box(o,'#cac3ea',[0,0,.358],[.544,.445,.557],.069)
  b.box(o,'#847abc',[0,-.197,.299],[.321,.108,.405],.042)
  for(const s of [-1,1]){
    b.box(o,ivory,[s*.214,-.203,.324],[.114,.138,.483],.033)
    b.tube(o,ivory,[s*.273,0,.358],.131,.028,0,side)
    b.tube(o,aqua,[s*.293,0,.358],.102,.023,0,side)
    b.tube(o,'#95dcf0',[s*.311,0,.358],.077,.013,0,side)
    b.ball(o,s<0?pink:honey,[s*.214,-.27,.442],.048)
    b.ball(o,s<0?aqua:rose,[s*.179,.159,.691],.046)
  }
  b.box(o,ivory,[0,0,.593],[.585,.517,.156],.052)
  if(!compact){
    // 用大小不同的彩色圆珠标记泡泡机的前窗。
    for(const [x,z,r,c] of [[-.041,.25,.063,aqua],[.058,.344,.042,mint],[-.026,.411,.023,pink]]){
      b.tube(o,c,[x,-.254,z],r,.014,0,front)
      b.ball(o,ivory,[x-r*.37,-.266,z+r*.41],r*.19)
    }
  }
  b.tube(o,mint,[0,0,.669],.193,.055)
  b.tube(o,aqua,[0,0,.704],.157,.049)
  if(!compact)b.ring(o,ivory,[0,0,.733],.129,.018,0)
  b.tube(o,'#91dcff',[0,0,.731],.119,.018)
}

function bench(b,deck,x,y,angle,c,trim,compact){
  const o=group(deck,'池边休息椅',x,y)
  o.rotation.z=angle
  b.shadow(o,0,0,.006,.472,.246,.28)
  for(let i=0;i<3;i++){
    b.box(o,c,[0,i*.077-.096,.193],[.726,.071,.041],compact?0:.017)
    b.box(o,i===1?trim:c,[0,.112+i*.013,.275+i*.075],[.715,.041,.068],compact?0:.019,0,[-.155,0,0])
  }
  for(const s of [-1,1]){
    const frame=c===coral?'#b46448':'#3082ac'
    b.tube(o,frame,[s*.289,.113,.224],.019,.451,0,[-.133,0,0])
    b.tube(o,frame,[s*.289,-.096,.092],.019,.19,0,[.117,0,0])
    b.box(o,frame,[s*.289,0,.164],[.042,.251,.028],.009)
  }
}


// 沿叶脉逐步展宽、下垂，在两侧齐根的裂片之间留浅缺口。
function palms(b,deck,compact){
  const rows=[]
  const n=compact?9:22
  for(let i=0;i<=n;i++){
    const t=i/n,z=.243*sin(PI*t)-.121*t
    const size=.094*Math.pow(sin(PI*t),.68)+.001
    const width=size*(i%3===2&&t>.21?.67:1)
    rows.push([-1,0,1].map(s=>[.579*t+Math.abs(s)*width*.29,s*width,z+(s?-.39:.09)*size]))
  }
  const leaf=surface(rows),back=surface(rows.map(row=>[...row].reverse()))
  const trees=[[-4.387,-1.661,.852],[-3.142,3.332,.93],[3.974,2.249,.971]]
  for(let j=0;j<trees.length;j++){
    const [x,y,k]=trees[j],height=1.02*k,segments=compact?4:9
    b.shadow(deck,x,y,.009,.361,.312,.25)
    for(let i=0;i<segments;i++){
      const t=i/segments
      b.tube(deck,i%2?'#ae7341':'#c78e4c',[x,y,height*(i+.5)/segments],
        .081-.031*t,height/segments+.009,0,undefined,.069-.027*t)
    }
    for(let i=0;i<12;i++){
      const angle=j*1.415+(i<8?i*PI/4:i*PI/2+.31),tilt=i<8?.169+.15*cos(i*2.9+1):-.657
      const length=k*(i<8?1:.79)
      const scale=[length,k,k],rot=[.15*sin(i),tilt,angle,'ZYX']
      const shade=['#61af50','#83bd43','#91cb53','#509e54'][i%4]
      b.add(deck,leaf,shade,[x,y,height],rot,0,scale)
      b.add(deck,back,shade,[x,y,height-.007],rot,0,scale)
    }
    if(!compact)for(let i=0;i<3;i++)
      b.ball(deck,i?peach:honey,[x+.081*cos(i*2),y+.081*sin(i*2),height-.072],.056)
  }
  leaf.dispose();back.dispose()
}

// 花坛顺着草坪外沿分段排布，中间留出桥头和入口。
function flowerBeds(b,deck,compact){
  const green=['#78b73e','#639b50','#a2cc4c','#54b486']
  const blossom=[pink,ivory,coral,honey]
  for(const angle of [-2.565,-.625,.718,1.834,2.512]){
    for(let i=-2;i<=2;i++){
      const a=angle+i*.053,c=cos(a),s=sin(a)
      const x=4.563*c,y=4.563*s
      b.ball(deck,green[(i+2)%4],[x,y,.087],[.136,.173,.127])
      if(!compact)b.box(deck,peach,[x+.137*c,y+.137*s,.066],[.073,.25,.134],.017,0,[0,0,a])
      if(compact&&i%2!==0)continue
      const color=blossom[(i+2+Math.round(Math.abs(angle)*3))%4]
      if(compact)b.ball(deck,color,[x-.066*c,y-.066*s,.214],.067)
      else{
        b.box(deck,sand,[x-.165*c,y-.165*s,.061],[.069,.239,.122],.014,0,[0,0,a])
        for(let j=0;j<5;j++){
          const t=j*PI*.4
          b.ball(deck,color,[x-.055*c+.048*cos(t),y-.055*s+.048*sin(t),.208+.023*sin(t)],.038)
        }
        b.ball(deck,'#ffde62',[x-.055*c,y-.055*s,.224],.03)
      }
    }
  }
}

export function buildShore(b,root,compact=false){
  const deck=group(root,'水上乐园 · 岸边',0,0,.2)
  cabana(b,deck,compact)
  parasol(b,deck,compact)
  lookout(b,deck,compact)
  bubbles(b,deck,compact)
  bench(b,deck,-4.024,-.419,.607,coral,peach,compact)
  bench(b,deck,4.012,-1.245,-.965,mint,honey,compact)
  palms(b,deck,compact)
  flowerBeds(b,deck,compact)
}
