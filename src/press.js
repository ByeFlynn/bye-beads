import * as T from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {group} from './model-kit.js'
import {pressKit,front,flat,side,steel,silver,iron,rubber,brass,milk,gold,teal,red,lit,rainbow,slab,halo,piping,wheel} from './press-style.js'
import {pressYard,showpiece} from './press-yard.js'

const {PI,cos,sin}=Math
const ease=T.MathUtils.smoothstep

// 内外两条连续圆角拱线挤出带倒角的金属壳，托盘能真正穿过炉口。
function arch(b,p,col,y,depth,width,top,inner,ceiling,base,r,ri,bevel){
  const s=new T.Shape()
  s.moveTo(-width,base);s.lineTo(-width,top-r)
  s.absarc(-width+r,top-r,r,PI,PI/2,true)
  s.lineTo(width-r,top);s.absarc(width-r,top-r,r,PI/2,0,true)
  s.lineTo(width,base);s.lineTo(inner,base);s.lineTo(inner,ceiling-ri)
  s.absarc(inner-ri,ceiling-ri,ri,0,PI/2)
  s.lineTo(-inner+ri,ceiling);s.absarc(-inner+ri,ceiling-ri,ri,PI/2,PI)
  s.lineTo(-inner,base);s.closePath()
  const g=new T.ExtrudeGeometry(s,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:8}).rotateX(PI/2)
  b.add(p,toCreasedNormals(g,.79),col,[0,y,0],flat,1);g.dispose()
}

// 拱门拼豆沿竖边、四分之一圆和横梁连续变色。
function trim(b,p){
  for(let row=0;row<2;row++){
    const r=.48+row*.101,corner=r*PI/2,upright=1.63,half=upright+corner+1.145
    const count=Math.round(2*half/.101)
    for(let i=0;i<=count;i++){
      const t=i/count,dist=half*(1-Math.abs(2*t-1)),s=t<.5?-1:1
      let x,z
      if(dist<upright){x=1.145+r;z=.68+dist}
      else if(dist<upright+corner){
        const angle=(dist-upright)/r
        x=1.145+r*cos(angle);z=2.31+r*sin(angle)
      }else{x=half-dist;z=2.31+r}
      b.bead(p,rainbow(t*1.31-.305+row*.069),[s*x,-.992,z],.103,front,.188)
    }
  }
}

// 透明半筒顶罩、手柄、回流管和带放气阀的锅炉。
function canopy(b,p){
  const {box,tube,ring,hose}=b
  slab(b,p,iron,[0,.56,3.78],[4.09,2.56,.1],.28)
  piping(b,p,0,.56,3.877,3.98,2.44,.115)
  const lid=group(p,'弧形玻璃罩',-.31,.113,3.843)
  slab(b,lid,steel,[0,0,.038],[2.86,1.53,.11],.22)
  slab(b,lid,rubber,[0,0,.095],[2.72,1.4,.042],.17)
  const s=new T.Shape()
  s.moveTo(-.605,0);s.lineTo(-.605,.066);s.absarc(0,.066,.605,PI,0,true)
  s.lineTo(.605,0);s.closePath()
  const dome=new T.ExtrudeGeometry(s,{depth:2.32,bevelSize:.054,bevelThickness:.14,bevelSegments:8,curveSegments:17})
  dome.translate(0,0,-1.16).rotateX(PI/2).rotateZ(PI/2)
  b.add(lid,toCreasedNormals(dome,.73),'#bde4ff',[0,0,.102],flat,2)
  dome.dispose()
  for(const x of [-1.15,1.15]){
    const arc=Array.from({length:17},(_,i)=>[x,.659*cos(PI*i/16),.17+.659*sin(PI*i/16)])
    hose(lid,'#f5fafb',arc,.022,2)
    box(lid,iron,[x*.76,.058,.172],[.17,.48,.178],.047,1)
  }
  tube(lid,brass,[0,.035,.288],.114,1.93,1,side)
  tube(lid,lit,[0,-.063,.31],.033,1.86,3,side)
  halo(lid,0,-.098,.311,2.66,.53,.54)
  hose(lid,silver,[[-.47,-.73,.066],[-.47,-.73,.248],[-.412,-.73,.306],[.412,-.73,.306],[.47,-.73,.248],[.47,-.73,.066]],.044)
  for(const x of [-.47,.47])tube(lid,iron,[x,-.73,.132],.074,.061,1)
  for(const [x,h,r] of [[-.81,.43,.256],[.88,.667,.305],[1.614,.854,.24]]){
    tube(p,iron,[x,1.397,3.924],r+.052,.167,1)
    tube(p,steel,[x,1.397,3.903+h/2],r,h,1)
    ring(p,iron,[x,1.397,3.894+h],r,.024)
    tube(p,iron,[x,1.397,3.957+h],r*.63,.124,1)
  }
  const loop=[[-.81,1.397,4.34],[-.81,1.397,4.804],[-.74,1.397,4.978],[-.563,1.397,5.066],
    [.629,1.397,5.066],[.81,1.397,4.978],[.88,1.397,4.804],[.88,1.397,4.569]]
  hose(p,'#e3f8ff',loop,.134,2)
  hose(p,'#ffffff',loop.map(([x,y,z])=>[x,y-.118,z+.024]),.017,2)
  for(const x of [-.339,.464])tube(p,steel,[x,1.397,5.066],.16,.068,1,side)
  tube(p,gold,[1.614,1.397,4.689],.247,.07)
  wheel(b,p,gold,1.614,1.397,4.943,.232,flat)
}

function plumbing(b,p){
  const {tube,hose,box}=b
  // 外侧的管路绕开室内控制台，阀门朝向走道。
  hose(p,iron,[[1.73,1.397,4.189],[2.328,1.397,4.189],[2.53,1.397,4.107],[2.591,1.397,3.95]],.117)
  tube(p,steel,[2.202,1.397,4.189],.145,.104,1,side)
  tube(p,milk,[2.591,1.397,3.305],.11,1.324,2)
  for(const z of [2.645,3.23,3.928])tube(p,iron,[2.591,1.397,z],.144,.09,1)
  hose(p,steel,[[2.591,1.397,2.7],[2.591,1.397,1.015],[2.512,1.397,.841],[2.353,1.397,.801],[2.112,1.397,.801]],.114)
  hose(p,milk,[[2.16,.055,2.775],[2.556,.055,2.775],[2.699,.123,2.775],[2.74,.306,2.775],[2.74,1.219,2.775],[2.706,1.372,2.775],[2.545,1.397,2.775]],.123,2)
  for(const y of [.456,1.049])tube(p,steel,[2.74,y,2.775],.145,.083,1,front)
  for(const z of [2.775,.801])tube(p,iron,[2.21,z>2?.055:1.397,z],.215,.156,1,side)
  tube(p,brass,[2.591,.055,2.42],.062,.581,1)
  wheel(b,p,red,2.591,.055,2.478,.134,flat)
  wheel(b,p,gold,2.72,.055,2.156,.128,side)
  wheel(b,p,gold,2.318,-.263,2.032,.237,side)
  box(p,iron,[2.206,.71,3.247],[.072,.615,.397],.035,1)
  box(p,steel,[2.246,.71,3.247],[.035,.523,.301],.014,1)
  tube(p,brass,[2.223,-.398,2.966],.142,.08,1,side)
  tube(p,lit,[2.268,-.398,2.966],.095,.029,3,side)
  for(let i=0;i<6;i++)box(p,rubber,[-2.2,.839+i*.14,1.389],[.04,.052,.614],.018,1)
}

// 表盘的刻度、指针和轮阀都有独立的几何结构。
function controls(b,p){
  const {box,tube,ring}=b
  for(const [x,c,r] of [[-1.841,gold,.09],[-.979,teal,.124],[.956,lit,.139]]){
    tube(p,iron,[x,-.927,3.316],r+.049,.116,1,front)
    tube(p,c,[x,-1.019,3.316],r,.081,x>0?3:0,front)
    ring(p,silver,[x,-1.046,3.316],r,.015,1,front)
    tube(p,milk,[x,-1.064,3.316],r*.31,.017,1,front)
  }
  wheel(b,p,red,-1.427,-1.059,3.318,.197)
  const gauge=group(p,'压力表',1.569,-.925,3.339)
  tube(gauge,iron,[0,0,0],.265,.178,1,front)
  tube(gauge,lit,[0,-.097,0],.218,.027,3,front)
  ring(gauge,silver,[0,-.113,0],.235,.031,1,front)
  ring(gauge,brass,[0,-.123,0],.206,.009,1,front)
  for(let i=0;i<21;i++){
    const a=(i-10)*.22
    box(gauge,i>16?red:iron,[.174*sin(a),-.115,.174*cos(a)],[.009,.012,i%5?.024:.048],0,0,[0,a,0])
  }
  const needle=group(gauge,'随压力摆动的指针',0,-.133,0)
  box(needle,rubber,[0,0,.056],[.016,.012,.192],.005)
  tube(gauge,brass,[0,-.15,0],.034,.045,1,front)
  function lightBar(x,y,z,w,h){
    box(p,brass,[x,y,z],[w+.05,.064,h+.046],.031,1)
    box(p,lit,[x,y-.032,z],[w,.041,h],.018,3)
    halo(p,x,y-.063,z,w+.52,h+.44,.66)
  }
  lightBar(0,-.897,3.099,1.975,.046)
  lightBar(0,-2.141,.599,1.35,.069)
  for(const s of [-1,1]){
    lightBar(s*1.806,-1.037,1.719,.054,.736)
    tube(p,brass,[s*1.967,-.908,.709],.139,.076,1,front)
    tube(p,lit,[s*1.967,-.95,.709],.097,.042,3,front)
    halo(p,s*1.967,-.985,.709,.665,.665,.72)
    for(const [x,y,z] of [[1.985,-.884,1.038],[1.985,-.884,2.766],[1.181,-2.155,.566],[.761,-.887,3.339],[2.011,-.87,2.316]]){
      tube(p,iron,[x*s,y,z],.04,.039,1,front)
      tube(p,silver,[x*s,y-.019,z],.027,.016,1,front)
      box(p,iron,[x*s,y-.031,z],[.032,.008,.007],0,1,[0,.59,0])
    }
  }
  return needle
}

// 主机门架、保温内胆、直线导轨和接地脚垫。
function housing(b,p){
  const {box,tube,shadow}=b
  shadow(p,0,.18,.016,3.08,2.742,.36)
  arch(b,p,steel,1.846,2.573,2.043,3.617,1.613,2.847,.384,.307,.486,.156)
  arch(b,p,iron,-.877,.067,1.825,2.974,1.518,2.686,.579,.643,.357,.026)
  arch(b,p,silver,-.922,.079,1.552,2.718,1.48,2.641,.698,.403,.32,.025)
  arch(b,p,'#be652b',1.76,2.632,1.532,2.699,1.456,2.626,.861,.385,.331,.016)
  box(p,'#984825',[0,1.823,1.647],[3.212,.295,2.65],.111,1)
  box(p,brass,[0,1.648,1.694],[2.867,.084,1.477],.04,1)
  for(let i=-3;i<=3;i++)box(p,iron,[i*.31,1.58,2.084],[.157,.058,.049],.02,1)
  for(const s of [-1,1]){
    box(p,rubber,[s*1.837,.55,.147],[.728,2.775,.284],.119)
    box(p,iron,[s*1.837,.55,.254],[.717,2.769,.122],.059,1)
    box(p,rubber,[s*1.28,-1.691,.14],[.503,.538,.278],.111)
    box(p,iron,[s*2.195,.586,2.597],[.012,2.513,.022],0,1)
    box(p,iron,[s*2.196,1.201,1.913],[.015,.019,3.069],0,1)
    for(const y of [-.391,1.661])for(const z of [.672,2.428,3.407])
      tube(p,iron,[s*2.208,y,z],.038,.031,1,side)
    for(const z of [1.4,2.387])box(p,lit,[s*1.433,.41,z],[.029,2.104,.039],.012,3)
    box(p,rubber,[s*.986,-.216,.869],[.318,3.45,.128],.058,1)
    box(p,silver,[s*.986,-.216,.979],[.136,3.625,.067],.028,1)
    for(const y of [-1.87,1.389])tube(p,iron,[s*1.474,y,.851],.057,.047,1)
  }
  slab(b,p,steel,[0,-.197,.538],[3.372,3.888,.6],.274,1,.078)
  slab(b,p,iron,[0,-.211,.851],[2.879,3.543,.061],.146)
  trim(b,p);canopy(b,p);plumbing(b,p)
  // 从背面漫游时能看到单独的检修门与通风百叶。
  box(p,iron,[0,1.977,1.566],[3.257,.119,2.732],.059,1)
  box(p,steel,[0,2.021,1.575],[3.122,.132,2.572],.063,1)
  for(const x of [-.714,.714]){
    box(p,iron,[x,2.098,1.773],[1.24,.058,1.036],.026,1)
    for(let j=0;j<6;j++){
      box(p,rubber,[x,2.133,1.406+.143*j],[1.028,.042,.099],.019)
      box(p,steel,[x,2.167,1.46+.143*j],[1.076,.11,.055],.022,1,[.227,0,0])
    }
    for(const z of [.466,2.624])tube(p,silver,[x*1.869,2.101,z],.054,.049,1,front)
  }
  for(let i=-5;i<=5;i++)box(p,rainbow((i+5)/11),[i*.126,2.099,.816],[.106,.036,.119],.017)
  return controls(b,p)
}

// 顶阀排出的水汽在抬头时散开，动画完全服从生产进度。
function vapor(p){
  const mist=[]
  for(let i=0;i<5;i++){
    const cloud=halo(p,1.614,1.397,5.02,1,1,0,'#fffbf0')
    cloud.name='泄压蒸汽'
    cloud.material.blending=T.NormalBlending
    mist.push(cloud)
  }
  return (phase,hot)=>{
    for(let i=0;i<mist.length;i++){
      const cloud=mist[i],k=(phase*4+i*.2)%1
      cloud.visible=hot>.01
      cloud.position.set(1.614+.18*k+.115*k*sin(i*6.85+phase*24),1.397+.12*k*cos(i),5+k*1.26)
      cloud.scale.set(.21+k*.94,.39+k,1)
      cloud.material.opacity=hot*sin(k*PI)*.28
    }
  }
}

// 岛上以样品循环演示，进入工坊后切换为生产事件和玩家底板。
export function createPress({room=false,island=false}={}){
  const b=pressKit(island),root=group(null,'彩虹热压定型机')
  const machine=group(root,'热压主机',room?0:.451,room?0:.068,room?0:.35)
  const needle=housing(b,machine),steam=vapor(machine)
  const tray=group(machine,'热压定型机 · 进料台',0,-.653,1.345)
  slab(b,tray,steel,[0,0,-.235],[2.856,2.708,.21],.155,1,.037)
  slab(b,tray,iron,[0,0,-.136],[2.674,2.527,.039],.117,1,.01)
  const sample=room?null:showpiece(b,tray)
  if(!room)pressYard(b,root,island)
  const upper=group(machine,'热压定型机 · 压头',0,.348,2.069)
  slab(b,upper,steel,[0,0,.156],[2.678,2.486,.237],.112,1,.054)
  slab(b,upper,iron,[0,0,.067],[2.624,2.441,.063],.106)
  slab(b,upper,lit,[0,0,.02],[2.549,2.398,.04],.09,3,.012)
  b.tube(upper,iron,[0,0,.322],.429,.126,1)
  b.tube(upper,silver,[0,0,.424],.338,.095,1)
  const piston=group(machine,'热压定型机 · 活塞',0,.348,2.674)
  b.tube(piston,steel,[0,0,-.5],.233,1.044,1)
  for(const s of [-1,1])b.tube(piston,iron,[s*.859,.563,-.5],.077,1.029,1)
  // 送入完成后降下透明护板，回程前先收回横条。
  const shutter=group(machine,'热压定型机 · 透明舱门',0,-1.112,2.593)
  b.box(shutter,'#e1ecff',[0,0,-.5],[2.838,.034,1],.016,2)
  const lip=group(machine,'热压定型机 · 舱门压边',0,-1.112,2.593)
  b.box(lip,iron,[0,0,0],[2.854,.065,.069],.028,1)
  b.box(lip,lit,[0,-.036,.003],[.478,.013,.024],.005,3)
  const glow=halo(upper,0,-1.266,.024,3.94,.78,.43)
  const wash=halo(machine,0,-1.098,1.91,4.607,2.866,.242,'#ff6508')
  const lamp=new T.PointLight(0xff7018,1,room?3.67:2.08,1.62)
  lamp.position.set(0,-.501,1.886);machine.add(lamp)
  b.bake()
  function update(time,progress,step=.134){
    const p=progress??Math.max(0,(time%7.8-1.13)/6.67)
    const feed=ease(p,0,.18)-ease(p,.816,1)
    const guard=ease(p,.18,.277)-ease(p,.718,.811)
    const down=ease(p,.277,.414)-ease(p,.579,.718)
    const hot=ease(p,.265,.394)-ease(p,.676,.817)
    const fuse=ease(p,.371,.579)
    tray.position.y=-.653+feed*1.001
    shutter.visible=lip.visible=guard>.001
    shutter.scale.z=Math.max(.001,1.574*guard)
    lip.position.z=shutter.position.z-shutter.scale.z
    // 展示样品出仓后放回未压制的厚度，室内成品保持定型状态。
    const scale=1-.318*fuse*(room?1:1-ease(p,.918,1))
    if(sample)sample.scale.z=scale
    const contact=tray.position.z+.769*step*scale
    upper.position.z=T.MathUtils.lerp(2.069,contact,down)
    piston.scale.z=2.674-upper.position.z-.273
    needle.rotation.y=-1.18+down*2.096+hot*(.49+.047*sin(p*144))
    lamp.intensity=(room?1:.401)*(1.47+hot*(2.28+.161*sin(p*78)))
    glow.material.opacity=.48+hot*.38
    wash.material.opacity=.236+hot*.183
    steam(p,ease(p,.514,.63)-ease(p,.78,.936))
    return fuse
  }
  update(0)
  return {root,tray,update}
}
