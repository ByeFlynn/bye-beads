import {parkView} from './park-view.js'
import parkImage from '../assets/park.webp'
import './park.css'

// 近景保留原来的作品墙和活动入口。未开启三维渲染时仍能看到乐园和进入各栏目。
export function mountPark(root,api,tabs){
  const {icon}=api,host=root.parentElement
  host.classList.add('waterpark')
  const daily=api.daily()
  const reward=daily.made>=1&&!daily.claimed.includes('made')||daily.likes>=3&&!daily.claimed.includes('likes')
  root.innerHTML=`
    <img class="park-still" src="${parkImage}" alt="水上乐园的浅水池、喷水塔、彩虹门和三座滑梯">
    <canvas class="park-view" aria-label="水上乐园，可拖动旋转、滚轮缩放或轻点水面"></canvas>
    <div class="park-tools">
      <button data-play="spray" class="btn" aria-pressed="false">${icon('waves')}大喷泉</button>
      <button data-play="foam" class="btn" aria-pressed="false">${icon('bubbles')}泡泡雨</button>
    </div>
    <button data-play="reset" class="btn circle" aria-label="复位视角" title="复位视角">${icon('target')}</button>
    <nav class="park-nav" aria-label="水上乐园栏目">${tabs.map(([id,symbol,title])=>
      `<button data-ga="tab" data-key="${id}">${icon(symbol,23)}${title}${id==='daily'&&reward?'<i></i>':''}</button>`).join('')}</nav>`
  const canvas=root.querySelector('canvas')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let start,view,frame,observer,large=false,foam=false,t=0,last=performance.now(),boost=1
  function draw(now){
    const dt=Math.max(0,Math.min(.075,(now-last)/1000))
    last=now
    if(!motion.matches)t+=dt
    const target=large?1.95:1
    boost=motion.matches||Math.abs(boost-target)<.003?target:boost+(target-boost)*(1-Math.exp(-6*dt))
    view.draw(t,boost,foam)
    frame=requestAnimationFrame(draw)
  }
  function resize(){view.resize(root.clientWidth,root.clientHeight)}
  try{
    view=parkView(canvas)
    resize()
    draw(last)
    canvas.classList.add('ready')
    observer=new ResizeObserver(resize);observer.observe(root)
  }catch(e){
    cancelAnimationFrame(frame);view?.dispose();view=null
    console.warn('三维乐园不可用，显示乐园全景。',e)
    root.classList.add('park-static')
  }
  canvas.onpointerdown=e=>{start=e.isPrimary?[e.x,e.y]:null}
  canvas.onpointerup=e=>{
    if(!start||Math.hypot(start[0]-e.x,start[1]-e.y)>6||!view)return
    const rect=canvas.getBoundingClientRect()
    if(!motion.matches)view.tap((e.x-rect.left)/rect.width,(e.y-rect.top)/rect.height,t)
    api.sound('bead')
  }
  root.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {key,play}=button.dataset
    if(key){api.go('plaza',{tab:key,park:true});return}
    if(play==='reset'){view.reset();return}
    if(play==='spray')large=!large
    if(play==='foam')foam=!foam
    button.setAttribute('aria-pressed',String(play==='spray'?large:foam))
    api.sound('bead')
  }
  return ()=>{
    cancelAnimationFrame(frame);observer?.disconnect();view?.dispose()
    canvas.onpointerdown=canvas.onpointerup=root.onclick=null
    host.classList.remove('waterpark')
  }
}
