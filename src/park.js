import * as T from 'three'
import {builder,group} from './model-kit.js'
import {buildShore} from './park-shore.js'
import {buildSwimmers} from './park-swimmers.js'
import {waterEffects,waterSurface} from './park-water.js'

const {PI,cos,sin,hypot}=Math
const tau=PI*2,zero=[0,0,0]
const gold='#ffcf26',coral='#ff6550',pink='#ff96b8',aqua='#1db8ef',teal='#1bd3b5',iris='#9870f1'
const paving=['#ffedce','#f4daba','#ffe3bd','#ffe5cc','#efcda9','#f9debd']
const bridges=[-2.825,-.514,.818,2.39]

// 铺地、泳池和堤岸都沿同一条闭合样条线取样，水面不会钻到台阶上。
function loop(knots,n){
  const curve=new T.CatmullRomCurve3(knots.map(([x,y])=>new T.Vector3(x,y,0)),true)
  return curve.getSpacedPoints(n).slice(0,-1).map(({x,y})=>new T.Vector2(x,y))
}
const circle=(r,n)=>Array.from({length:n},(_,i)=>new T.Vector2(r*cos(i*tau/n),r*sin(i*tau/n)))
function curb(b,o,points,z,width,h,compact){
  const v=new T.Vector2()
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length]
    v.subVectors(q,p)
    b.box(o,paving[i%5],[(q.x+p.x)/2,(q.y+p.y)/2,z],[v.length()*1.023,width,h],compact?0:.018,0,[0,0,v.angle()])
  })
}
function pool(b,o,compact){
  const n=compact?72:128
  const edge=loop([[-.2,3.24],[.87,2.93],[1.65,3.164],[2.3,2.81],[2.29,1.97],[2.78,1.32],[3.24,.978],
    [3.51,-.09],[3.24,-1.2],[2.915,-1.936],[2.12,-2.709],[.75,-3.501],[-.773,-3.632],[-1.945,-3.06],
    [-2.817,-2.031],[-3.526,-1.498],[-3.675,-.534],[-3.279,.574],[-3.014,1.73],[-2.064,2.278],[-1.43,3.062]],n)
  const divide=loop([[1.98,2.67],[1.89,1.881],[2.442,1.07],[2.868,.592],[3.003,.012],[2.914,-.883],[2.679,-1.421],
    [2.738,-1.037],[2.82,-.373],[2.71,.388],[2.213,.947],[1.697,1.726],[1.727,2.519]],compact?32:58)
  const grass=new T.Shape(circle(5,n))
  grass.holes.push(new T.Path(circle(4.46,n)))
  const turf=new T.ShapeGeometry(grass)
  b.add(o,turf,'#9bcc57',[0,0,.198]);turf.dispose()
  const floor=new T.Shape(circle(4.48,n))
  floor.holes.push(new T.Path(edge))
  const pavingGeo=new T.ShapeGeometry([floor,new T.Shape(divide)])
  b.add(o,pavingGeo,'#f9dcb3',[0,0,.2]);pavingGeo.dispose()
  const water=new T.Shape(edge)
  water.holes.push(new T.Path(divide))
  const surf=waterSurface(new T.ShapeGeometry(water))
  surf.mesh.position.z=.15
  o.add(surf.mesh)
  curb(b,o,edge,.16,.151,.161,compact)
  curb(b,o,divide,.132,.107,.17,compact)
  curb(b,o,circle(1.448,compact?48:78),.169,.145,.156,compact)
  const base=new T.CylinderGeometry(4.984,4.92,.384,n).rotateX(PI/2)
  b.add(o,base,'#cfa36e',[0,0,-.177]);base.dispose()
  const lip=new T.CylinderGeometry(5,5,.192,n,1,true).rotateX(PI/2)
  b.add(o,lip,'#93bc56',[0,0,.1]);lip.dispose()
  // 铺设浅色石砖。池缘处留一圈素面压边。
  for(let j=0;j<3;j++){
    const r=3.845+j*.239,k=compact?48:94
    for(let i=0;i<k;i++){
      const a=tau*(i+j*.5)/k
      b.box(o,paving[(i+3*j)%6],[r*cos(a),r*sin(a),.186],[.239,r*tau/k,.035],compact?0:.009,0,[0,0,a])
    }
  }
  return surf.clock
}

export function fence(b,o,compact){
  const k=compact?48:80
  for(let i=0;i<k;i++){
    const a=i*tau/k,mid=a+PI/k
    if(bridges.some(v=>cos(v-mid)>.993))continue
    for(const z of [.314,.435])
      b.box(o,'#d89755',[4.807*cos(mid),4.807*sin(mid),z],[.047,4.81*tau/k+.014,.055],compact?0:.012,0,[0,0,mid])
    for(const f of [a,a+tau/k]){
      if(f!==a&&!bridges.some(v=>cos(v-f-PI/k)>.993))continue
      b.box(o,'#dfaa6c',[4.815*cos(f),4.815*sin(f),.343],[.082,.082,.359],.018,0,[0,0,f])
    }
  }
  // 桥头石路在主岛视角下通向环形车道。
  for(const a of bridges){
    for(let i=0;i<3;i++)b.box(o,paving[i],[4.74*cos(a)-(i-1)*.271*sin(a),4.74*sin(a)+(i-1)*.271*cos(a),.195],[.48,.268,.043],.012,0,[0,0,a])
  }
}

// 滑道横截面两头向上卷，纵向曲线在出口处逐渐放平。
function slide(b,o,from,to,width,c,rim,compact){
  const [x,y,z]=from,dx=to[0]-x,dy=to[1]-y,len=hypot(dx,dy)
  const across=[-dy/len,dx/len],steps=compact?11:22
  const rails=[[],[]],vs=[],tri=[]
  function lane(t,f){
    const h=(1-cos(t*PI))*.5
    return [x+dx*t+across[0]*width*f,y+dy*t+across[1]*width*f,z+(to[2]-z)*h+.093*Math.pow(2*f,6)]
  }
  for(let j=0;j<=steps;j++){
    for(let k=0;k<=8;k++){
      const pt=lane(j/steps,k/8-.5)
      vs.push(...pt)
      if(k===0||k===8)rails[k/8].push(pt)
      if(k===8||j===steps)continue
      const i=j*9+k
      tri.push(i,i+9,i+1,i+1,i+9,i+10)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(tri);g.computeVertexNormals()
  b.add(o,g,c,zero)
  g.setIndex(tri.reverse());g.computeVertexNormals();b.add(o,g,rim,[0,0,-.029]);g.dispose()
  for(const path of rails){
    b.hose(o,rim,path,.041,0)
    b.hose(o,c,path.map(([u,v,h])=>[u,v,h-.059]),.044,0)
  }
  for(const f of [-.32,.32]){
    const [u,v,h]=lane(.161,f)
    b.tube(o,teal,[u,v,h/2],.044,h-.087)
  }
  b.box(o,rim,lane(1,0),[.05,width,.065],.024,0,[0,0,Math.atan2(dy,dx)])
}

// 彩虹门和伞顶用同一份拼豆截面，节点独立于水花。
function beadwork(b,root,compact){
  const entries=[]
  const bead=(x,y,z,d,c,angle=0)=>entries.push([x,y,z,d,c,angle])
  const bands=[aqua,gold,coral,pink]
  for(let i=0;i<4;i++){
    const r=.562+.061*i
    for(const s of [-1,1]){
      b.tube(root,bands[i],[.39+s*r,3.69,.557],.034,.689)
      if(!compact)for(let j=0;j<10;j++)bead(.39+s*r,3.69,.284+j*.063,.069,j<5?teal:bands[i],PI/2)
    }
    const g=new T.TorusGeometry(r,.034,6,34,PI)
    b.add(root,g,bands[i],[.39,3.69,.888],[PI/2,0,0]);g.dispose()
    if(!compact)for(let k=0;k<34;k++)bead(.39+r*cos(k*PI/33),3.69,.888+r*sin(k*PI/33),.073,bands[i],PI/2)
  }
  for(const x of [-.267,1.047])b.tube(root,teal,[x,3.69,.247],.165,.099)
  for(let j=0;j<10;j++){
    const r=.081+j*.058,z=2.16-r*r*.62
    const count=Math.floor(tau*r/.056)
    for(let i=0;i<count;i++){
      const a=i*tau/count
      const petals=cos(7*a+j*.114)
      const color=j>7?pink:j===7?'#ffd9eb':j>=3&&petals>(j===3?.71:.18)?(j===5?'#fff8d7':'#ffb4dc'):iris
      bead(r*cos(a),r*sin(a),z,.067,color)
    }
  }
  const mat=new T.MeshStandardMaterial({roughness:.355})
  const geo=compact?new T.IcosahedronGeometry(.5,0):b.beanGeo(8).clone()
  const mesh=new T.InstancedMesh(geo,mat,entries.length),t=new T.Object3D(),color=new T.Color()
  mesh.name='拼豆彩虹与花瓣伞顶'
  entries.forEach(([x,y,z,d,c,angle],i)=>{
    t.position.set(x,y,z);t.rotation.x=angle;t.scale.set(d,d,d*1.15);t.updateMatrix()
    mesh.setMatrixAt(i,t.matrix);mesh.setColorAt(i,color.set(c))
  })
  mesh.receiveShadow=true;root.add(mesh)
}
// 花池、小鸭玩具筐与蘑菇路灯在走道外侧，桥面留给来往的游客。
export function decorations(b,o,compact,flowersOnly=false){
  const {ball,box,tube,ring}=b
  const ivory='#fff5dc'
  for(const a of [-2.195,-.991,.382,1.244,2.124,2.901]){
    for(let i=-3;i<=3;i++){
      const ang=a+i*.046,x=4.565*cos(ang),y=4.565*sin(ang)
      box(o,'#ddb183',[x,y,.239],[.25,.206,.113],.022,0,[0,0,ang])
      ball(o,i%2?'#71ae4c':'#9dca4d',[x,y,.356],[.153,.143,.131])
      const c=[ivory,pink,'#ffb920',coral][(i+3)%4]
      if(compact)ball(o,c,[x,y,.467],.073)
      else{
        for(let j=0;j<5;j++)ball(o,c,[x+.053*cos(j*tau/5),y+.053*sin(j*tau/5),.452+.018*sin(j*3)],[.044,.044,.034])
        ball(o,gold,[x,y,.484],.032)
      }
    }
  }
  if(flowersOnly)return
  // 入口一侧的玩具水鸭和备用泳圈。
  const toys=group(o,'租借泳圈',.749,-4.086,.209)
  tube(toys,aqua,[0,0,.048],.261,.082)
  ring(toys,pink,[0,0,.107],.238,.044,0)
  ball(toys,gold,[0,0,.186],[.148,.132,.087])
  ball(toys,'#ffde41',[-.056,-.029,.295],.102)
  ball(toys,'#ff8235',[-.135,-.099,.274],[.067,.058,.027])
  for(const x of [-.121,-.048])ball(toys,'#59392b',[x,x<-.1?-.091:-.13,.311],.013)
  for(let i=0;i<3;i++)ring(toys,[teal,ivory,aqua][i],[.574,.127,.049+i*.081],.119,.042,0)
  const mush=group(o,'蘑菇灯',-1.057,4.391,.19)
  tube(mush,gold,[0,0,.493],.098,.991,0,zero,.066)
  tube(mush,'#fa9652',[0,0,.096],.132,.179,0,zero,.095)
  ball(mush,'#ff9a33',[0,0,1.025],[.326,.326,.293])
  ring(mush,'#ffdc77',[0,0,1.002],.304,.037,0)
  for(let i=0;i<9;i++){
    const a=i*tau/9,r=i%2?.179:.282
    ball(mush,ivory,[r*cos(a),r*sin(a),1.025+.279*Math.sqrt(1-(r/.326)**2)],.051)
  }
}

// 人工草坪和木栈道保留细小的颜色变化，近看也能分辨不同材质。
export function groundTexture(root){
  const mats=new Set()
  root.traverse(m=>{
    if(m.isMesh&&m.material.vertexColors&&!m.material.transparent&&m.material.isMeshStandardMaterial)mats.add(m.material)
  })
  for(const mat of mats){
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        localP=position;
      `)
      shader.fragmentShader='varying vec3 localP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float leafy=step(diffuseColor.r*1.067,diffuseColor.g)*step(diffuseColor.b*1.84,diffuseColor.g);
        float grain=fract(sin(dot(floor(localP*197.),vec3(15.126,75.131,12.517)))*7348.);
        float dapple=sin(localP.x*19.1+localP.z*9.)*sin(localP.y*15.3+localP.z*6.);
        diffuseColor.rgb*=1.+(grain-.5)*mix(.044,.31,leafy)+.058*dapple*leafy;
      `)
    }
  }
}

function tower(b,o,compact){
  const {tube,ball,ring,box}=b
  const pads=[[-.739,coral,iris],[.739,'#e34bb4','#ff8933']]
  for(const [x,cap,pole] of pads){
    tube(o,pole,[x,.05,.543],.075,.89)
    tube(o,teal,[x,.05,.815],.09,.18)
    tube(o,coral,[x,.05,.219],.128,.144)
    tube(o,cap,[x,.05,.949],.301,.101)
    ring(o,cap,[x,.05,.993],.278,.038,0)
    tube(o,'#95edfa',[x,.05,1.009],.24,.024)
    ball(o,cap,[x,.05,1.052],[.077,.077,.065])
  }
  for(let i=0;i<4;i++){
    const a=(i+.5)*PI/2,x=.504*cos(a),y=.504*sin(a)
    tube(o,i<2?'#ff9633':aqua,[x,y,.614],.083,.981)
    for(const [z,c,r,h] of [[.207,coral,.124,.119],[1.446,gold,.084,.973],[1.792,teal,.093,.189]])
      tube(o,c,[x,y,z],r,h)
    if(!compact)for(let j=0;j<11;j++)ring(o,j===5?teal:j<5?aqua:gold,[x,y,.35+j*.128],.081,.008,0)
  }
  tube(o,gold,[0,0,.941],.591,.125)
  tube(o,'#84d7fa',[0,0,1.017],.562,.047)
  ring(o,'#d2bbff',[0,0,1.036],.552,.039,0)
  ring(o,'#b1eff7',[0,0,1.788],.49,.036,1)
  tube(o,teal,[0,0,1.927],.606,.085)
  tube(o,iris,[0,0,2.012],.61,.239,0,zero,.173)
  ring(o,pink,[0,0,1.911],.583,.058,0)
  tube(o,teal,[0,0,2.172],.119,.086)
  ring(o,'#78f8de',[0,0,2.212],.096,.024,0)
  for(const s of [-1,1])
    b.hose(o,coral,[[s*.186,.953,.115],[s*.186,.58,1.118],[s*.186,.385,1.158]],.037,0)
  for(let j=0;j<6;j++)box(o,'#ffb32f',[0,.926-.068*j,.23+.133*j],[.418,.145,.069],.026)
  slide(b,o,[-.122,-.426,1.051],[-.645,-1.683,.19],.413,gold,'#ffe451',compact)
  slide(b,o,[-2.63,2.32,.659],[-1.987,1.799,.153],.317,'#ffb765','#ff9368',compact)
  slide(b,o,[3.54,-.1,.579],[2.39,-.87,.168],.319,'#ffa7be','#f96993',compact)
  // 两侧小滑梯的踏步沿滑道后方延伸。
  for(const [x,y,a,h] of [[-2.63,2.32,2.461,.659],[3.54,-.10,.59,.579]]){
    for(let k=0;k<4;k++){
      const height=(h-.2)*(1-k*.25)
      box(o,k%2?'#ffe78b':'#fff1d4',[x+k*.114*cos(a),y+k*.114*sin(a),.2+height/2],[.136,.284,height],.019,0,[0,0,a])
    }
  }
  beadwork(b,o,compact)
}

// 近看模式有独立海面、栈桥和对岸，岛上缩略景观与车道共用底座。
export function bay(b,root){
  const sea=waterSurface(new T.PlaneGeometry(110,110),true)
  sea.mesh.position.z=-.28;root.add(sea.mesh)
  const rock=new T.SphereGeometry(1,12,8)
  for(let k=0;k<88;k++){
    const a=k*tau/88
    b.add(root,rock,['#ac8d71','#be9981','#a68f79','#dfbb8e'][k%4],[4.933*cos(a),4.933*sin(a),-.163],[.1*sin(k),0,a],0,[.157,.254,.233+.055*sin(14*a)])
  }
  for(const a of bridges){
    const shore=group(root,'海边栈桥')
    shore.rotation.z=a
    for(let s=0;s<16;s++){
      const x=5.078+.192*s
      b.box(shore,s%3?'#df9c60':'#e7ac70',[x,0,.129],[.188,.801,.139],.023)
      if(s%3===0)for(const j of [-1,1]){
        b.tube(shore,'#ac744c',[x,j*.404,-.082],.042,.924)
        b.tube(shore,'#ffe3a4',[x,j*.404,.395],.044,.023)
      }
    }
    for(const j of [-1,1])b.box(shore,'#cc8951',[6.514,j*.391,.297],[2.932,.058,.054],.018)
    b.tube(shore,'#b4cc6f',[11.325,0,-.12],3.7,.58,0,zero,3.52)
    for(let k=-12;k<=12;k++)b.add(shore,rock,k%2?'#c9ad8f':'#dac495',[11.325-3.51*cos(.136*k),3.51*sin(.136*k),-.151],[.14*sin(k),.115*cos(k),-.136*k],0,[.231,.323,.294+.056*sin(5*k)])
    for(let i=0;i<9;i++){
      const y=(i%2?1:-1)*(.741+Math.floor(i/2)*.523)
      const x=Math.max(8.54+(i%3)*.667+.24*sin(i*4),11.325-Math.sqrt(3.21**2-y*y))
      const size=.779+.263*sin(i*1.97+a)**2
      b.tube(shore,'#94572d',[x,y,.51],.076,.763)
      b.shadow(shore,x,y,.173,.63,.505,.27)
      for(const [dx,h,r] of [[0,1.424,.367],[-.172,1.091,.373],[.157,1.128,.355]]){
        b.add(shore,rock,i%3?'#7dad52':'#91c161',[x+dx,y,h*size],zero,0,[r*size,r*size,r*size*1.26])
      }
    }
    for(let i=-8;i<=8;i++){
      const x=8.155+.019*i*i,y=i*.263
      b.ball(shore,i%2?'#83b44f':'#6daa45',[x,y,.247],[.202,.216,.13])
      for(let j=0;j<3;j++)b.ball(shore,i%3?pink:'#fff5c2',[x+.075*cos(j*2),y+.09*sin(j*2),.355],.049)
    }
  }
  rock.dispose()
  return sea.clock
}

export function createPark(compact=false){
  const root=group(null,'水上乐园'),b=builder()
  const clock=pool(b,root,compact),sea=compact?null:bay(b,root)
  fence(b,root,compact)
  decorations(b,root,compact)
  buildShore(b,root,compact)
  tower(b,root,compact)
  const guests=buildSwimmers(b,root,compact)
  const fx=waterEffects(root,compact,guests.ripples)
  b.bake()
  if(!compact)groundTexture(root)
  function update(time,boost=1,bubbles=false){
    clock.value=time*.812
    if(sea)sea.value=time*.487
    guests(time)
    fx.update(time,boost,bubbles)
  }
  update(0)
  return {root,update,splash:fx.splash}
}
