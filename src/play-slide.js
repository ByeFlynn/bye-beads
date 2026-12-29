import * as T from 'three'
import {group,flat,PI,sin,cos,tau,white,ivory,gold,peach,lemon,cherry,pink,plum,sky,blue,mint,grass,spectrum} from './play-kit.js'
import {rider} from './play-riders.js'

const poolX=1.779,poolY=-2.376
const vec=a=>new T.Vector3(...a)

// 分段横切曲面，一条滑道的各色拼豆条共用切线，弯道内侧不会和另一条色带错位。
function ribbon(k,p,path,half,colors){
  const count=k.compact?19:49
  const lift=s=>.029*s*s+.041*s**6
  const lines=Array.from({length:count+1},(_,i)=>{
    const t=i/count,at=path.getPointAt(t),dir=path.getTangentAt(t)
    const normal=new T.Vector3(-dir.y,dir.x,0).normalize()
    return (s,d)=>{
      const v=at.clone().addScaledVector(normal,half*s)
      v.z+=lift(s)+d
      return v
    }
  })
  function strip(c,u,v,under=0,lower=under){
    const vertices=[],indices=[]
    for(let i=0;i<=count;i++){
      vertices.push(...lines[i](u,under).toArray(),...lines[i](v,lower).toArray())
      if(i<count){
        const n=i*2
        indices.push(n,n+2,n+1,n+1,n+2,n+3)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices)
    g.computeVertexNormals()
    k.add(p,g,c,flat,flat,k.compact?0:1)
    g.dispose()
  }
  colors.forEach((c,i)=>strip(c,-1+2*i/colors.length,-1+2*(i+1)/colors.length))
  for(const s of [-1,1]){
    const c=colors[s===-1?0:colors.length-1]
    const edge=lines.map(line=>line(s,.026).toArray())
    k.hose(p,c,edge,.068,1)
    if(!k.compact)k.hose(p,white,lines.map(line=>line(s,-.061).toArray()),.035,1)
    strip(c,s,s,s>0?0:-.073,s>0?-.073:0)
  }
  for(let j=0;j<4;j++)strip(white,1-j*.5,.5-j*.5,-.073)
}

// 球池用一份球形网格承载全部彩球。半径随离落点的距离变化，使波纹从滑梯末端向外扩散。
function pool(k,root){
  const {tube,ring}=k
  const p=group(root,'棉花糖海洋球池',poolX,poolY,.046)
  k.shadow(p,0,0,.014,1.721,1.692,.205)
  tube(p,pink,[0,0,.036],1.54,.099,1,flat,1.54,64)
  tube(p,white,[0,0,.099],1.496,.112,1,flat,1.496,64)
  tube(p,'#f7a8c0',[0,0,.143],1.418,.02,0,flat,1.418,64)
  for(const z of [.1,.17,.218])ring(p,white,[0,0,z],1.461,.059,flat,1,72)
  let seed=54773
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const list=[],pitch=k.compact?.225:.133
  for(let i=-13;i<=13;i++)for(let j=-13;j<=13;j++){
    const x=(i+(j%2)*.5+random()*.205)*pitch,y=(j*.892+random()*.181)*pitch
    if(x*x+y*y>1.347**2||Math.abs(x)<.421&&y>.021)continue
    const lift=random()*.042
    list.push({x,y,z:.157+lift,r:pitch*(.525+random()*.046),d:Math.hypot(x+.023,y-.096),phase:random()*tau})
  }
  const geo=new T.SphereGeometry(1,k.compact?5:14,k.compact?4:9)
  const material=new T.MeshStandardMaterial({roughness:.311})
  const balls=new T.InstancedMesh(geo,material,list.length)
  balls.name='缤纷海洋球';balls.castShadow=!k.compact;balls.receiveShadow=true;balls.frustumCulled=false
  p.add(balls)
  const mat=new T.Matrix4(),col=new T.Color()
  const shades=[sky,lemon,pink,white,blue,gold,mint,plum,grass,cherry]
  list.forEach((a,i)=>balls.setColorAt(i,col.set(shades[Math.floor(random()*shades.length)])))
  let splashed=false
  function bounce(time){
    const active=time>=0&&time<2.18
    if(!active&&!splashed&&balls.instanceMatrix.version)return
    splashed=active
    for(let i=0;i<list.length;i++){
      const {x,y,z,d,r,phase}=list[i]
      const t=Math.max(0,time-d*.461),h=active?Math.max(0,1-t/1.451)**2*Math.exp(-1.207*d)*(.589+.228*sin(phase))*Math.abs(sin(t*7.355)):0
      mat.makeScale(r,r,r).setPosition(x+.112*h*cos(phase),y+.103*h*sin(phase),z+h)
      balls.setMatrixAt(i,mat)
    }
    balls.instanceMatrix.needsUpdate=true
  }
  bounce(-1)
  return {root:p,bounce}
}

// 后部彩虹桥以一段短楼梯落地，踏面和扶手都与平台等宽。
function staircase(k,p){
  const path=new T.CatmullRomCurve3([[.463,2.622,1.293],[1.199,2.635,1.137],[2.154,2.457,.968],[2.54,2.178,.898],[2.623,1.707,.829]].map(vec))
  ribbon(k,p,path,.268,[cherry,peach,lemon,grass,mint,blue,plum])
  for(let i=0;i<11;i++){
    const a=i/10,c=spectrum[i%spectrum.length]
    k.box(p,c,[2.623,.845+.866*a,.096+.682*a],[.541,.107,.096],.017,1)
  }
  for(const s of [-1,1]){
    const x=2.623+s*.292
    k.bar(p,white,[x,.793,.049],[x,1.797,.86],.042)
    k.hose(p,s<0?blue:pink,[[x,.827,.115],[x,.954,.366],[x,1.723,.966],[x,1.847,.969]],.033,1)
    for(const y of [1.87,2.221])k.bar(p,s<0?lemon:mint,[x,y,.051],[x,y,.934],.039)
  }
  k.box(p,lemon,[2.61,1.91,.816],[.704,.401,.069],.028,1)
  for(const s of [-1,1]){
    for(let j=0;j<=3;j++){
      const y=1.666+j*.132
      k.tube(p,ivory,[2.62+s*.303,y,.962],.015,.187)
    }
    k.bar(p,gold,[2.62+s*.303,1.655,1.051],[2.62+s*.303,2.071,1.051],.024)
  }
}

export function slides(k,root){
  const p=group(root,'七彩滑梯')
  const path=new T.CatmullRomCurve3([[.491,1.738,1.132],[.945,1.717,1.116],[1.45,1.504,1.046],
    [1.882,1.028,.94],[2.074,.354,.827],[2.091,-.409,.691],[1.933,-1.298,.44],[1.769,-1.973,.285],[1.716,-2.331,.253]].map(vec))
  ribbon(k,p,path,.392,[blue,sky,mint,grass,lemon,gold,peach,cherry,pink])
  for(const t of [.145,.362,.584]){
    const at=path.getPointAt(t)
    k.tube(p,gold,[at.x,at.y,(at.z-.031)*.5],.097,at.z-.098,1)
    k.tube(p,ivory,[at.x,at.y,.082],.14,.087)
    k.ring(p,peach,[at.x,at.y,at.z-.149],.097,.024)
  }
  staircase(k,p)
  const basin=pool(k,root)
  const child=k.compact?null:rider(k,p,3,'slide')
  if(child)child.root.visible=false
  const v=new T.Vector3(),dir=new T.Vector3()
  function update(slideTime,ballTime){
    if(!child)return
    const time=slideTime/2.515
    child.root.visible=time>=0&&time<1.44
    if(child.root.visible){
      const progress=Math.min(1,time**1.54)
      path.getPointAt(progress,v);path.getTangentAt(progress,dir)
      if(time>1){
        const extra=time-1
        v.y-=Math.min(.287,extra*1.53)
        v.z+=.129*sin(Math.min(PI,extra*16))-.086* Math.min(1,extra*4)
      }
      child.root.position.copy(v)
      child.root.rotation.set(.195*progress,.064*sin(progress*tau),Math.atan2(dir.x,-dir.y),'ZYX')
      child.root.scale.setScalar(Math.min(1,time*9,(1.44-time)*9))
      child.move(time*4.52)
    }
    const landing=slideTime-2.556
    basin.bounce(landing>=0&&landing<2.18?landing:ballTime)
  }
  return {update,root:p,pool:basin.root}
}
