import * as T from 'three'
import {group} from './model-kit.js'

const {PI,sin,cos}=Math
const front=[PI/2,0,0],side=[0,PI/2,0],tau=PI*2
export const petrol='#267984',teal='#34bba9',blue='#46a5e2',sea='#276fa7',brass='#ec9940',honey='#ffc13a',shell='#fff5d9',navy='#26435c'
const cherry='#ff6164',ice='#9dfaea'
const spectrum=['#ff515d','#ff9028','#ffd23e','#77c857','#31c5a6','#449fdc','#8a71de','#f675ac']

// 小徽章有真正的厚度和圆边，近看时反光沿着外轮廓走。
export function badge(b,p,c,x,y,z,r,heart=false,kind=0){
  const shape=new T.Shape()
  if(heart){
    shape.moveTo(0,-.91)
    shape.bezierCurveTo(-2.026,.58,-.514,1.403,0,.544)
    shape.bezierCurveTo(.514,1.403,2.026,.58,0,-.91)
  }else{
    for(let j=0;j<10;j++){
      const a=PI*.5+j*PI/5,d=j%2?.55:1
      shape[j?'lineTo':'moveTo'](d*cos(a),d*sin(a))
    }
  }
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:.18,bevelSegments:3,bevelThickness:.079,bevelSize:.068,curveSegments:8})
  b.add(p,g,c,[x,y,z],front,kind,[r,r,r])
  g.dispose()
}

// 齿轮露出空心轮辐，外侧还有一圈光滑的黄铜轮缘。
function gear(b,p,x,y,z,r,n,c){
  const o=group(p,'传动齿轮',x,y,z)
  o.scale.setScalar(r)
  b.ring(o,c,[0,0,0],.71,.127,1,front)
  b.ring(o,'#ffdb8c',[0,-.092,0],.699,.035,1,front)
  for(let j=0;j<n;j++){
    const a=j*tau/n
    b.box(o,c,[.842*sin(a),0,.842*cos(a)],[2.68/n,.214,.283],.032,1,[0,a,0])
    if(j%3===0)b.box(o,c,[.396*sin(a),0,.396*cos(a)],[.154,.114,.621],.026,1,[0,a,0])
  }
  b.tube(o,navy,[0,.011,0],.239,.193,1,front)
  b.tube(o,honey,[0,-.101,0],.172,.119,1,front)
  b.box(o,brass,[0,-.166,0],[.186,.026,.039],.012,1,[0,.731,0])
  return o
}

// 后墙的彩虹由同心弧形灯管、白云和一圈真的有孔拼豆组成。
function rainbow(b,p){
  const {hose,ball,bean}=b
  const cloud=group(p,'彩虹珐琅灯架',-.225,3.37,2.385)
  const arcs=r=>Array.from({length:21},(_,i)=>[r*cos(i*PI/20),0,r*sin(i*PI/20)])
  for(const [i,c] of ['#40b2db','#5bcf9c','#ffd944','#ff8c45','#f96a71'].entries()){
    hose(cloud,c,arcs(1.26+i*.123),.071,0)
  }
  for(const r of [1.163,1.855])hose(cloud,shell,arcs(r),.062,0)
  for(let i=0;i<41;i++){
    const a=i*PI/40
    bean(cloud,spectrum[Math.floor(i/5)%8],[1.859*cos(a),-.067,1.859*sin(a)],.112,front)
  }
  for(const s of [-1,1]){
    const x=s*1.567
    for(const [u,z,r] of [[-.328,.084,.194],[-.109,.171,.266],[.182,.103,.205],[.341,.038,.138]])
      ball(cloud,shell,[x+u,-.029,z],[r,.127,r])
    b.box(cloud,shell,[x,-.033,0],[.983,.238,.236],.115)
    for(const [u,z,r] of [[.246,-.341,.095],[-.013,-.455,.122],[-.284,-.268,.074]])
      badge(b,cloud,honey,x+u,-.029,z,r)
  }
  for(const [x,z,r] of [[-1.53,1.542,.178],[1.313,1.809,.147],[-1.875,1.242,.106],[1.621,1.52,.092]])
    badge(b,cloud,honey,x,-.045,z,r)
}

// 豆宝装在出料台后方，两只手搭住料斗。机器工作时头部跟着夹爪，停机后回到中央。
export function millHelper(b,room){
  const {box,tube,ball,ring,hose,bean}=b
  rainbow(b,room)
  const mount=group(room,'豆宝分色站',-.225,2.535,0)
  const a=gear(b,mount,-1.083,.28,2.41,.462,15,brass)
  const d=gear(b,mount,-.806,.28,3.081,.301,9,teal)
  const c=gear(b,mount,.884,.28,2.52,.417,12,honey)
  box(mount,petrol,[0,0,.88],[2.559,.75,1.708],.146,1)
  box(mount,teal,[0,-.019,1.722],[2.566,.814,.382],.124)
  box(mount,navy,[0,-.356,1.953],[2.393,.17,.289],.075)
  box(mount,brass,[0,-.12,1.801],[2.691,.771,.102],.048,1)
  for(let j=0;j<16;j++)bean(mount,spectrum[Math.floor(j/2)],[(j-7.5)*.139,-.475,1.946],.135,front)
  tube(mount,petrol,[0,0,2.143],.427,.61)
  ring(mount,honey,[0,0,2.165],.42,.028)
  for(const s of [-1,1]){
    tube(mount,brass,[s*.91,.27,1.984],.067,.944,1)
    hose(mount,blue,[[s*.237,-.014,2.316],[s*.609,-.035,2.336],[s*.755,-.313,2.255],[s*.684,-.414,2.191]],.116)
    ball(mount,shell,[s*.667,-.423,2.161],[.173,.131,.161])
    for(const i of [-1,0,1])ball(mount,shell,[s*.667+i*.084,-.507,2.139],[.064,.068,.087])
  }
  const head=group(mount,'豆宝 · 机长头盔',0,-.071,2.851)
  box(head,sea,[0,.079,0],[1.571,.81,1.188],.342,1)
  box(head,blue,[0,-.018,0],[1.572,.837,1.132],.341)
  box(head,shell,[0,-.193,-.029],[1.483,.68,1.005],.304)
  box(head,petrol,[0,-.367,-.028],[1.295,.426,.803],.211,1)
  box(head,navy,[0,-.421,-.025],[1.223,.374,.736],.182)
  const eyes=group(head,'豆宝 · 眼睛',0,-.616,.003)
  for(const s of [-1,1]){
    tube(head,navy,[s*.758,0,0],.32,.163,1,side)
    tube(head,honey,[s*.836,0,0],.288,.181,1,side)
    tube(head,brass,[s*.922,0,0],.196,.044,1,side)
    tube(head,shell,[s*.951,0,0],.158,.048,0,side)
    ball(eyes,ice,[s*.242,0,0],[.066,.024,.101])
    ball(eyes,'#fffef3',[s*.242-.014,-.022,.043],[.026,.014,.028])
    ball(head,'#ff888d',[s*.398,-.603,-.107],[.073,.021,.038])
  }
  hose(head,shell,[[-.086,-.616,-.106],[-.034,-.619,-.151],[.034,-.619,-.151],[.086,-.616,-.106]],.019,0)
  tube(head,brass,[0,0,.573],.115,.097,1)
  tube(head,petrol,[0,0,.694],.028,.19,1)
  badge(b,head,brass,0,.027,.853,.171)
  badge(b,head,honey,0,-.019,.853,.146)
  badge(b,head,cherry,0,-.561,.399,.089,true)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return (time,p)=>{
    const active=p>0&&p<1
    const t=reduced?0:active?p*12:time
    const move=active?sin(PI*p):0
    head.position.z=2.851+sin(t*(active?4.21:1.82))*.032
    head.rotation.x=active?-.117-.035*sin(t*3.31):-.044
    head.rotation.z=.079*sin(t*1.47)
    head.rotation.y=.063*sin(t*1.21)
    eyes.scale.z=1-.941*Math.exp(-((t%4.36-3.38)**2)/.005)
    eyes.position.z=.003-.032*move
    a.rotation.y=p*tau*2;d.rotation.y=-a.rotation.y*15/9+PI/9;c.rotation.y=-p*tau*2.5
  }
}

// 用釉面外框包住机床，两侧铜轨上依次点亮一列像素灯。
export function workLights(b,p){
  const {box,tube,ring,bean}=b
  for(const s of [-1,1]){
    const x=s*1.585
    box(p,petrol,[x,-.04,.626],[.437,2.953,1.011],.137,1)
    box(p,teal,[x,-.056,.675],[.422,2.978,.852],.129)
    box(p,shell,[x,-1.502,.683],[.344,.16,.712],.074)
    tube(p,navy,[x,-1.599,.738],.129,.064,1,front)
    tube(p,brass,[x,-1.648,.738],.11,.046,1,front)
    tube(p,'#ffea95',[x,-1.679,.738],.072,.031,3,front)
    ring(p,honey,[x,-1.684,.738],.091,.011,1,front)
    box(p,petrol,[x,-1.59,.513],[.194,.024,.035],.009)
    for(const y of [-1.345,1.245]){
      box(p,brass,[s*1.681,y,1.115],[.176,.217,.19],.048,1)
      tube(p,shell,[s*1.681,y,1.211],.052,.025,1)
    }
    tube(p,honey,[s*1.674,-.053,1.16],.039,2.637,1,front)
  }
  box(p,navy,[0,-1.509,.762],[2.601,.145,.318],.079)
  box(p,brass,[0,-1.573,.766],[2.513,.076,.258],.037,1)
  box(p,petrol,[0,-1.608,.768],[2.451,.058,.196],.028)
  for(let j=0;j<16;j++)bean(p,spectrum[Math.floor(j/2)],[(j-7.5)*.147,-1.674,.767],.145,front)
  box(p,navy,[0,-1.143,1.062],[2.713,.506,.127],.05)
  box(p,honey,[0,-1.424,1.071],[2.685,.074,.109],.036,1)
  const bar=group(p,'拼豆机 · 进度灯',-1.248,-1.467,1.07)
  box(bar,'#fff4a3',[1.248,0,0],[2.496,.022,.042],.01,3)
  return p=>{bar.scale.x=.025+.975*p}
}
