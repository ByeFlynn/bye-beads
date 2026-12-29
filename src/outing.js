import * as T from 'three'
import {builder,group} from './model-kit.js'
import {bay,decorations,fence,groundTexture} from './park.js'
import {createPets} from './pets.js'
import {createPlayground} from './playground.js'
import {parkView} from './park-view.js'
import petImage from '../assets/pets.webp'
import parkImage from '../assets/playground.webp'
import './outing.css'

const options={
  pets:[['feed','heart','喂点心'],['ball','bubbles','抛绒球'],['slide','slide','玩滑梯']],
  playground:[['slide','slide','彩虹滑梯'],['carousel','star','旋转木马'],['swing','swing','荡秋千'],['balls','bubbles','海洋球']]
}

// 两座新岛采用与水上乐园相同的海面、桥头高度和岩石岸线。
function createOuting(id){
  const pets=id==='pets',kit=pets?createPets():createPlayground()
  const b=builder(),root=group(null,'桥对面的小岛')
  const sea=bay(b,root)
  const turf=new T.LatheGeometry([[0,-.38],[4.83,-.38],[4.951,-.27],[5,-.016],[4.984,.132],[4.92,.188],[4.83,.2],[0,.2]].map(([r,h])=>new T.Vector2(r,h)),128).rotateX(Math.PI/2)
  b.add(root,turf,pets?'#a7c768':'#a2c865',[0,0,0])
  turf.dispose()
  fence(b,root,false)
  decorations(b,root,false,true)
  // 高树集中在后排，前排低矮花草避开滑梯、木马和爪印小径。
  const {cos,sin}=Math
  const canopy=new T.SphereGeometry(1,14,10)
  for(const [a,s] of [[.191,.83],[1.048,.94],[1.886,.75],[2.668,.96],[3.067,.72]]){
    if(!pets&&(a<.2||a>3))continue
    const x=4.35*cos(a),y=4.35*sin(a)
    b.shadow(root,x+.155,y-.08,.205,.8*s,.531*s,.39)
    b.tube(root,'#9e673e',[x,y,.543],.11*s,.713)
    for(const [u,v,h,r] of [[0,0,1.254,.406],[-.165,.032,.934,.388],[.184,-.031,.966,.382]]){
      b.add(root,canopy,h>1?'#88b955':'#75ab4f',[x+u*s,y+v*s,.2+h*s],[0,v,0],0,[r*s,r*s,r*s*1.267])
    }
  }
  canopy.dispose()
  // 沿岸草地用零散的叶簇和小花打破整齐的圆边。
  for(let j=0;j<105;j++){
    const a=j*2.4,r=4.184+.27*sin(j*3.139+j*j)
    if(!pets||sin(a)<-.8&&cos(a)>.02&&cos(a)<.38)continue
    const x=r*cos(a),y=r*sin(a)
    for(let k=-1;k<2;k++)b.ball(root,k?'#8eb952':'#c4dc78',[x+.04*k,y,.217],[.027,.029,.065],0,[.1,k*.71,a])
    if(j%4===1)b.ball(root,j%3?'#fff5d2':'#f8b7af',[x,y,.287],.042)
  }
  b.bake()
  groundTexture(root)
  kit.root.position.z=.201
  root.add(kit.root)
  const spots=kit.spots.map(s=>({...s,p:[s.p[0],s.p[1],s.p[2]+.201]}))
  return {root,spots,play:kit.play,update(t){sea.value=t*.487;kit.update(t)}}
}

export function mountOuting(root,api,id){
  const host=root.parentElement
  host.classList.add('waterpark','outing')
  const symbols=options[id],{icon}=api
  root.innerHTML=`
    <canvas class="park-view" aria-label="${api.titles[id]}，可拖动旋转、滚轮缩放或点选游玩"></canvas>
    <button data-play="photo" class="btn mint">${icon('camera',21)}拍成拼豆</button>
    <nav class="park-nav" aria-label="互动项目">${symbols.map(([key,glyph,label])=>
      `<button data-ride="${key}" aria-pressed="false">${icon(glyph,21)}${label}</button>`).join('')}</nav>
    <button data-play="reset" class="btn circle" aria-label="复位视角" title="复位视角">${icon('target')}</button>`
  const canvas=root.querySelector('canvas')
  const cameraButton=root.querySelector('[data-play=photo]')
  const buttons=[...root.querySelectorAll('[data-ride]')]
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let view,frame,observer,press,until=0,t=0,last=performance.now()
  // 同一帧读取三维画布，不把导航栏或按钮带入图纸，也不用常驻保留绘图缓冲。
  cameraButton.onclick=async()=>{
    cameraButton.disabled=true
    try{
      let source=canvas
      if(view)view.draw(t)
      else{
        const still=root.querySelector('.park-still')
        await still.decode()
        source=document.createElement('canvas')
        source.width=still.naturalWidth;source.height=still.naturalHeight
        source.getContext('2d').drawImage(still,0,0)
      }
      const blob=await new Promise(resolve=>source.toBlob(resolve,'image/webp',.965))
      if(!blob)throw Error('画布为空')
      if(!root.isConnected)return
      const picture=new File([blob],api.titles[id]+'.webp',{type:blob.type})
      api.go('studio',{panel:true,show:'photo',from:id,picture})
    }catch{
      if(root.isConnected){cameraButton.disabled=false;api.toast('画面还没准备好，稍后再试一次')}
    }
  }
  function resize(){view.resize(root.clientWidth,root.clientHeight)}
  function activate(key){
    if(!key)return
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ride===key)))
    view.play(key,t,motion.matches)
    until=t+6
    api.sound('bead')
  }
  function update(now){
    const dt=Math.min(.085,(now-last)/1000)
    last=now
    if(!motion.matches||until>t)t+=dt
    if(until&&t>=until){
      until=0;buttons.forEach(b=>b.setAttribute('aria-pressed','false'))
    }
    view.draw(t)
    frame=requestAnimationFrame(update)
  }
  try{
    view=parkView(canvas,{id,create:()=>createOuting(id)})
    resize();update(last);canvas.classList.add('ready')
    observer=new ResizeObserver(resize);observer.observe(root)
  }catch(error){
    cancelAnimationFrame(frame);view?.dispose();view=null
    console.warn('小岛三维显示不可用',error)
    root.classList.add('park-static')
    const still=new Image()
    still.className='park-still'
    still.alt=id==='pets'?'猫耳萌宠屋、小猫、小狗和白兔':'彩虹城堡、双滑梯、木马和海洋球池'
    still.src=id==='pets'?petImage:parkImage
    root.prepend(still)
    root.querySelector('nav').remove()
    return
  }
  canvas.onpointerdown=e=>{press=e.isPrimary?[e.x,e.y]:null}
  canvas.onpointerup=e=>{
    if(!press||Math.hypot(e.x-press[0],e.y-press[1])>7)return
    const rect=canvas.getBoundingClientRect()
    activate(view.tap((e.x-rect.left)/rect.width,(e.y-rect.top)/rect.height,t))
    press=null
  }
  root.onclick=e=>{
    const el=e.target.closest('button')
    if(el?.dataset.play==='reset')view.reset()
    else activate(el?.dataset.ride)
  }
  return ()=>{
    cancelAnimationFrame(frame);observer.disconnect();view.dispose()
    canvas.onpointerdown=canvas.onpointerup=root.onclick=null
  }
}
