import * as T from 'three'
import {handView} from './hand.js'

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const smooth=v=>clamp(v)**2*(3-2*clamp(v))
const mix=(a,b,p)=>a+(b-a)*p
// 将相机放在门内的过道里。眼睛转向侧面时，稍往对侧退，让近处的陈列架也看得全。
export function lenses(cam,kit,shell,press){
  const next=cam.clone(),point=new T.Vector3()
  const start=cam.clone()
  let prev='',transition=0
  // 选取桌面或底板时，按其真实法线对准，竖屏多给一些垂直空间。
  function overhead(aim,distance,tilt,fov){
    next.position.set(aim[0],aim[1]-distance*Math.cos(tilt),aim[2]+distance*Math.sin(tilt))
    next.lookAt(point.set(...aim));next.fov=fov
  }
  // 门扇先开，镜头穿过门槛后再关。每次切换工作台，从当前镜头出发。
  function update({W,H,arrival,dt,yaw,look,zoom,view}){
    const a=W/H
    const vfov=press?clamp(360/Math.PI*Math.atan(1.24/a),75,115):clamp(360/Math.PI*Math.atan(1.16/a),52,kit.floatItems?92:88)
    const move=smooth((arrival-.50)/1.63)
    shell.update(arrival,dt,smooth((arrival-.23)/1.02)*(1-smooth((arrival-2.22)/.72)))
    next.position.set(-1.13*Math.sin(yaw),mix(-7.23,-2.26-1.13*Math.cos(yaw),move),mix(2.05,press?2.81:2.55,move))
    const pitch=mix(-.059,look,move)
    point.set(Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),-Math.sin(pitch))
    next.lookAt(point.add(next.position))
    next.fov=mix(clamp(118/a,79,96),vfov/zoom,move)
    if(view==='desk'){
      const c=kit.desk.center
      overhead([c[0],c[1]-.075,c[2]],2.79,1.562,360/Math.PI*Math.atan(2.69/Math.min(1,a)/5.58))
    }else if(view==='hand'||view==='board'){
      const v=handView(W,H,kit.board)
      overhead(v.aim,v.distance,v.tilt,v.fov)
    }else if(view==='run'){
      if(press)overhead([-.118,.036,1.86],3.439,.206,clamp(360/Math.PI*Math.atan(.79/a),65,113))
      else overhead([-.218,.32,1.48],4.12,.746,clamp(360/Math.PI*Math.atan(.62/a),58,100))
    }
    if(view!==prev){
      transition=prev?0:1
      start.copy(cam);prev=view
    }
    transition=clamp(transition+dt/.72)
    const p=smooth(transition)
    cam.position.lerpVectors(start.position,next.position,p)
    cam.quaternion.slerpQuaternions(start.quaternion,next.quaternion,p)
    cam.fov=mix(start.fov,next.fov,p)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    return transition
  }
  return {update}
}
