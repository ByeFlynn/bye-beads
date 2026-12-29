import {builder,group} from './model-kit.js'
import {createPets,createAnimal} from './pets.js'
import {createPlayground} from './playground.js'

// 桥对面的两座岛沿用主地图的地形，只叠加可活动的模型。
export function neighbors(){
  const root=group(null,'北岸小岛'),b=builder()
  const cottage=createPets(true),castle=createPlayground(true)
  for(const [model,x,y,s,a] of [[cottage,-14.95,12.02,.92,.176],[castle,13.942,14.55,.812,-.072]]){
    model.root.position.set(x,y,.062)
    model.root.scale.setScalar(s);model.root.rotation.z=a
    b.shadow(root,x+.32,y-.26,.041,3.32,2.49,.368)
    root.add(model.root)
    model.root.traverse(mesh=>{if(mesh.isMesh)mesh.castShadow=false})
  }
  // 用低矮花丛和围栏接住步道，避开桥头、小滑梯和球池。
  for(const [u,v,bridge] of [[-14.5,12.12,-.858],[13.46,15.16,-2.362]]){
    for(let i=0;i<46;i++){
      const a=Math.PI*2*i/46,mid=a+Math.PI/46
      if(Math.cos(mid-bridge)>.932)continue
      const x=u+4.83*Math.cos(a),y=v+4.83*Math.sin(a)
      b.tube(root,'#db9a65',[x,y,.285],.06,.54)
      for(const h of [.21,.405])b.box(root,'#e5b579',[u+4.83*Math.cos(mid),v+4.83*Math.sin(mid),h],[.068,.691,.073],0,0,[0,0,mid])
      if(i%7<4){
        const fx=u+4.52*Math.cos(a),fy=v+4.52*Math.sin(a)
        b.ball(root,'#86b250',[fx,fy,.117],[.266,.259,.234])
        b.ball(root,i%2?'#ff9aaf':'#fff5cb',[fx,fy,.319],.108)
      }
    }
    for(const a of [.66,1.74,2.87]){
      const x=u+4.38*Math.cos(a),y=v+4.38*Math.sin(a)
      b.tube(root,'#925631',[x,y,.385],.123,.81)
      b.shadow(root,x+.21,y-.13,.036,.781,.568,.32)
      for(const side of [-1,0,1])b.ball(root,side?'#7ca747':'#9cc354',[x+.215*side,y,side?.936:1.292],[.375,.392,.508])
    }
  }
  // 只在主岛的小草坪上散步。回头前先停顿，耳朵和尾巴在停下后继续摇摆。
  const trails=[
    ['cat',-3.299,-6.256,.226,.068,1.32],
    ['dog',1.44,-5.14,.376,-.13,1.46],
    ['bunny',-2.11,3.38,.141,.193,1.24],
    ['kitten',8.462,-2.026,.28,.073,1.29]
  ].map(([kind,x,y,u,v,s],i)=>{
    const animal=createAnimal(kind),ground=group(root,'草地上的小伙伴',x,y,.021)
    ground.scale.setScalar(s);ground.add(animal.root)
    b.shadow(ground,0,0,.004,.39,.35,.42)
    return t=>{
      const p=t*.744+i*2.68,phase=Math.sin(p),walk=Math.cos(p)
      ground.position.set(x+phase*u,y+phase*v,.021)
      animal.root.rotation.z=1.13*Math.tanh(walk*3.6)+v*.6
      animal.root.position.z=kind==='bunny'?Math.abs(Math.sin(t*5))*walk**2*.139:0
      animal.update(t+2*i,Math.abs(walk),.42*Math.pow(phase,12))
    }
  })
  b.bake()
  return {root,update(t){
    cottage.update(t);castle.update(t)
    for(const step of trails)step(t)
  }}
}
