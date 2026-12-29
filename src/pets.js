import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {builder,group} from './model-kit.js'
import {makeAnimal} from './pet-animals.js'
import {petHouse,petMaterials} from './pet-house.js'
import {petYard,bowl,slideX,slideY,slideZ} from './pet-yard.js'
export {createAnimal} from './pet-animals.js'

const {sin,PI}=Math
const clamp=n=>Math.max(0,Math.min(1,n))
const ease=n=>clamp(n)**2*(3-2*clamp(n))
const mix=(a,b,u)=>a+(b-a)*u
const home=[
  ['cat',-2.037,-2.794,.684],
  ['dog',1.877,-2.929,-.392],
  ['kitten',2.93,-2.005,-.571],
  ['bunny',3.64,.967,-.352]
]
const duration={feed:5.85,slide:4.85,ball:5.21}
const ballHome=[-1.393,-2.573,.129]

// 屋顶装饰和侧墙不再动，按材质一起绘制。远景宠物保留整体的轻微起伏。
function combine(parent){
  const batches=new Map()
  parent.updateWorldMatrix(true,true)
  const local=parent.matrixWorld.clone().invert()
  parent.traverse(o=>{
    if(!o.isMesh)return
    if(!batches.has(o.material))batches.set(o.material,[])
    batches.get(o.material).push(o)
  })
  for(const list of batches.values()){
    if(list.length===1)continue
    const geos=list.map(o=>o.geometry.applyMatrix4(local.clone().multiply(o.matrixWorld)))
    const geometry=mergeGeometries(geos)
    for(const mesh of list){mesh.removeFromParent();mesh.geometry.dispose()}
    const [mesh]=list
    mesh.geometry=geometry;mesh.position.set(0,0,0)
    parent.add(mesh)
  }
}

// 三种游戏都从草地上的固定站位出发，结束后走回原位。
export function createPets(compact=false){
  const b=builder(petMaterials(compact)),root=group(null,'萌宠屋')
  const house=group(root,'奶油猫耳小屋')
  petHouse(b,house,compact)
  const {ball,snacks}=petYard(b,root,compact)
  const pets=home.slice(0,compact?2:4).map(([kind])=>makeAnimal(b,root,kind,compact))
  b.bake()
  combine(house)
  if(compact)for(const pet of pets)combine(pet.pose)
  const spots=[
    {key:'slide',p:[slideX,-1.13,.583]},
    {key:'ball',p:[-1.519,-2.573,.366]},
    {key:'feed',p:[bowl[0],bowl[1],.324]}
  ]
  let key='',start=0,time=0
  function play(name){
    if(!Object.hasOwn(duration,name))return false
    key=name;start=time
    return true
  }
  // 喂食时小狗绕开白猫再靠近食盆，最后几步放慢并探头。
  function feed(p,dog,t){
    const k=ease(t/.37)*ease((1-t)/.34),eat=ease((t-.366)/.045)*ease((.669-t)/.046)
    const [,x,y,a]=home[1],arc=sin(PI*k)
    const bx=bowl[0]+.396,by=bowl[1]+.188
    const u=1-k
    dog.root.position.set(
      u**3*x+3*u*u*k*3.724+3*u*k*k*4.168+k**3*bx,
      u**3*y+3*u*u*k*(-3.267)+3*u*k*k*(-1.691)+k**3*by,0)
    const walkAngle=1.52+1.965*k
    const turn=ease((t-.355)/.088)*ease((.692-t)/.08)
    const angle=t<.5?walkAngle:walkAngle-PI
    dog.root.rotation.z=mix(mix(a,angle,ease(k*6)),t<.5?5.153:-1.13,turn)
    dog.update(p,arc,eat*(.568+.219*sin(p*12)))
    dog.pose.position.z+=.017*Math.abs(sin(p*13))*arc+.034*eat
    dog.pose.rotation.x=eat*.128
    snacks.scale.z=1-.85*eat*ease((t-.36)/.23)
  }
  // 滑梯入口和终点高度与实体滑道共用函数，最后向前轻跳到草地。
  function slide(cat,t,p){
    const [,x,y,a]=home[0],up=ease(t/.349),down=ease((t-.413)/.281),back=ease((t-.695)/.305)
    const rise=sin(PI*up),land=sin(PI*back)
    const h=mix(0,slideZ(down)+.035,up)*(1-back)+.716*rise+.225*land
    cat.root.position.set(mix(mix(x,slideX,up)-.127*rise,x,back)+.276*land,mix(mix(y,slideY(down),up),y,back),0)
    cat.pose.rotation.x=.529*sin(PI*down)+.172*land
    cat.root.rotation.z=mix(mix(a,-2.517,up),0,ease((t-.306)/.123))+a*back
    cat.update(p,land+rise)
    cat.pose.position.z+=h
  }
  // 绒球每次触地减小弹跳幅度，小猫转身扑球再把球顶回原处。
  function chase(cat,t,p){
    const [,x,y,a]=home[0],u=ease(t/.416)*ease((1-t)/.467),v=ease((t-.091)/.397)*ease((1-t)/.341)
    const hop=Math.abs(sin(PI*5*t)),run=sin(v*PI)
    const targetX=-.73,targetY=-3.628
    ball.position.set(mix(ballHome[0],targetX,u),mix(ballHome[1],targetY,u),.129+.55*hop*(1-t))
    ball.rotation.x=-u*9.82;ball.rotation.z=u*5
    cat.root.position.set(mix(x,targetX-.259,v),mix(y,targetY+.196,v),0)
    cat.root.rotation.z=mix(a,.958,v)+1.476*ease((t-.453)/.112)*ease((1-t)/.221)
    cat.update(p,run)
    cat.pose.position.z+=run*.155*Math.abs(sin(PI*4*t))
  }
  function update(t){
    time=t
    if(t-start>=duration[key])key=''
    const u=key?clamp((t-start)/duration[key]):0
    snacks.scale.z=1
    ball.position.set(...ballHome);ball.rotation.set(0,0,0)
    pets.forEach((pet,i)=>{
      const [,x,y,angle]=home[i]
      pet.root.position.set(x,y,0);pet.root.rotation.set(0,0,angle);pet.pose.rotation.x=0
      const p=t+i*1.227
      if(i===1&&key==='feed')feed(p,pet,u)
      else if(i===0&&key==='slide')slide(pet,u,p)
      else if(i===0&&key==='ball')chase(pet,u,p)
      else{
        pet.update(p)
        if(i===3){
          const step=clamp((p%4.52-.627)/.672)
          pet.pose.position.z+=.123*Math.abs(sin(2*PI*step))
          pet.root.rotation.z+=sin(t*.712)*.219
        }
      }
    })
  }
  update(0)
  return {root,spots,update,play}
}
