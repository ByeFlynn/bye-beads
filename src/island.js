import north from '../assets/north.webp'
import {cameraSetup,stage} from './roam.js'
import {fleet,traveller,stops,nodes} from './routes.js'
import bay from '../assets/bay.webp'
import sprites from '../assets/sprites.webp'
import './island.css'

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const zones=[
  ['shop','shop','#ec9752',[-5.03,4.59,3.74],[-5.03,4.59,1.39],.115,.15],
  ['sorter','robot','#369c9f',[6.25,5.69,4.05],[5.86,4.66,1.38],.119,.146],
  ['studio','pencil','#f46764',[-7.38,-4.06,4.72],[-6.5,-4.98,1.7],.109,.17],
  ['press','flame','#e78846',[4.53,-5.68,3.95],[5.57,-5.88,1.37],.105,.145],
  ['plaza','waves','#239bd4',[0,1.58,1.467],[0,0,.234],.078,.087],
  ['pets','paw','#ec758a',[-11.431,11.282,1.64],[-14.92,12.02,1.06],.117,.132],
  ['playground','castle','#956acb',[10.14,14.124,1.512],[13.942,14.55,1.25],.117,.132]
]
const npcs=[[-4.56,.78,.6],[3.55,-7.75,.79],[6.134,.703,.59]]
const hints=['去左下角的创作工坊，选张喜欢的图纸吧！','现实里熨烫拼豆，要请家长帮忙哦。','背包里缺少的颜色，可以去材料商店免费补齐。']
let lastStop=stops.guide,hasLanded=false
const smooth=t=>t*t*(3-2*t)
// 绒感全景与可旋转小岛共用按钮、路径、投影和触摸操作。
export function mountIsland(root,api,{delivery}={}){
  const {state,icon,titles,go,toast}=api, q=s=>root.querySelector(s)
  const {camera,aim,project}=cameraSetup()
  const hero=traveller(lastStop),cars=fleet(api,hero)
  let active=true,roam=null,loading=true,yaw=0,pitch=0,scale=1,dx=0,dy=0,w=0,h=0,W=0,H=0,X=0,Y=0,frame,dirty=true,last=0,stepTime=0,follow=null,job=null,arrival=null
  let orbit=false,depth=0,flight=hasLanded||delivery||matchMedia('(prefers-reduced-motion: reduce)').matches?1:0
  hasLanded=true
  const target=delivery==='press'?'press':delivery==='studio'?'studio':'sorter'
  const btn=(act,label,ico,style='btn circle')=>`<button class="${style}" data-act="${act}" title="${label}" aria-label="${label}">${icon(ico)}</button>`
  const nav=(id,ico,text)=>`<button class="btn" data-go="${id}">${icon(ico,23)}${text}</button>`
  root.innerHTML=`
  <div class="sky" style="background-image:url('${api.islandImage}')"></div>
  <div class="pan"><div class="land"><img alt="四间工坊围着水上乐园，两座木桥分别连接萌宠屋和游乐场"></div>
  <div class="sunveil"></div>
  <div class="actors">${['小向导','樱桃号 · 物料车','薄荷号 · 底板车'].map((label,i)=>`<button class="actor actor-${i}" aria-label="${label}" data-car="${i}"><span></span></button>`).join('')}</div>
  <div class="signs">${zones.map(([id,ico,color])=>`<button data-go="${id}" class="pin p-${id}" style="--tone:${color}"><i>${icon(ico,21)}</i>${titles[id]}</button>`).join('')}</div>
  <span class="tapmark"></span></div>
  <header class="hud">
    <button data-act="profile" aria-label="岛主名片" class="brand"><span class="por"><img alt=""></span><span class="logotype">${[...'拼豆乐园'].map((c,i)=>`<b data-text="${c}">${c}</b>`).join('')}</span></button>
    <aside>${api.purse()}${btn('time','切换时光','sun')}${api.voice()}${btn('shortcuts','快捷传送','map')}</aside>
  </header>
  <div class="zoompad">${btn('in','放大','plus')}${btn('reset','回到全景','target')}${btn('out','缩小','minus')}</div>
  <div class="arrival"><button class="btn tiny" data-act="skipIntro">跳过开场 ${icon('arrowRight',17)}</button></div>
  <div class="travel"><button class="btn" data-act="orbit" aria-pressed="false">${icon('box')}<span>3D 视角</span></button><button data-act="roam" class="btn">${icon('pin')}<span>隐藏路牌</span></button></div>
  <div class="dock">${nav('studio','book','图纸库')}<button id="startArt" class="btn primary" data-act="start">${icon('pencil',27)}${state.draft?'继续创作':'开始创作'}</button>${nav('gallery','image','我的作品')}</div>
  <div class="pockets">${btn('bag','我的背包','bag')}${btn('task','每日任务','gift')}</div>
  <section class="popover" hidden></section>
  <div class="iris"></div><div class="dispatch" hidden><span>${icon('truck',25)}<b></b></span><button data-act="faster" class="btn tiny">快进</button><button data-act="skip" class="btn tiny">跳过动画 ${icon('arrowRight',16)}</button></div>
  `
  const land=q('.land'),pan=q('.pan'),actors=[...root.querySelectorAll('.actor')],signs=[...root.querySelectorAll('.pin')],pop=q('.popover'),status=q('.dispatch')
  q('.por img').src=api.avatarImage;q('.land img').src=north
  actors.forEach(el=>el.firstElementChild.style.backgroundImage='url("'+sprites+'")')
  root.dataset.theme=state.theme
  if(flight===0)root.classList.add('inClouds','waking')
  let angleTarget=0,pitchTarget=0,mag=1,px=0,py=0,sim=0,cheerUntil=0,entry=null,labels=true,fast=false
  const approach=(a,b,rate,dt)=>Math.abs(a-b)<.002?b:a+(b-a)*(1-Math.exp(-dt*rate))
  // 镜头留出一圈水面，让主岛有独立的轮廓。
  function layout(){
    W=root.clientWidth;H=root.clientHeight
    const base=Math.max(W,H*1.5,Math.min(W*1.095,H*1.86))
    // 全景为两座桥对面的小岛留出空间，旧贴图仍按原始镜头坐标采样。
    {
      const spread=roam?Math.min(1.58,Math.max(1.17,W/H*.661)):1.17
      camera.zoom=1/spread
      camera.setViewOffset(1.5,1,0,-.058,1.5,1)
    }
    w=base*scale;h=w/1.5
    dx=clamp(dx,-(w-W)/2,(w-W)/2)
    dy=clamp(dy,-(h-H)/2,(h-H)/2)
    X=(W-w)/2+dx;Y=(H-h)/2+dy
    land.style.cssText=`width:${w}px;height:${h}px;transform:translate3d(${X}px,${Y}px,0)`
    const used=[]
    for(let i=0;i<zones.length;i++){
      const [x,y]=screen(zones[i][3]),el=signs[i]
      const outer=zones[i][0]==='pets'||zones[i][0]==='playground'
      const portrait=(H>W*1.12||outer&&H>W*.8)&&scale<1.08
      const margin=W<700?65:76,off=x<margin||x>W-margin
      const top=H<480?40:64
      el.style.left=clamp(x,margin,W-margin)+'px'
      el.style.top=Math.max(top,y)+'px'
      el.classList.toggle('offLeft',portrait&&x<margin)
      el.classList.toggle('offRight',portrait&&x>W-margin)
      el.hidden=!!delivery||!!entry||!labels||(!portrait&&off)||y>H-34||y<-(h*.13)||portrait&&Math.abs(x-W/2)>w*.395
      if(outer&&!orbit&&scale<1.08){
        el.hidden=!!delivery||!!entry||!labels
        el.style.top=(off?Math.min(107,H*.135):Math.max(y,H<500?72:125))+'px'
        continue
      }
      // 环看时建筑前后会相交，离得过近的标记上下错开，给右边的缩放键让路。
      if(orbit&&!el.hidden){
        const radius=W<690?57:68
        const small=W<735&&H>W
        let v=clamp(y,small?112:top+25,H-(small?165:109))
        let u=clamp(x,radius+5,W-radius-5)
        if(small&&u>W-radius-56&&v>H*.25-10&&v<H*.25+159)u=W-radius-56
        for(let tries=0;tries<6;tries++){
          if(!used.some(([l,t])=>Math.abs(l-u)<radius*2&&Math.abs(t-v)<47))break
          v+=48
        }
        if(v>H-(small?144:70))el.hidden=true
        else{used.push([u,v]);el.style.top=v+'px';el.style.left=u+'px'}
      }else if(!el.hidden&&y<top+42&&(x>W-(W<920?188:286)||x<(W<920?150:255)))el.style.top=(top+50)+'px'
    }
    root.style.setProperty('--actor',clamp(w*.047,46,160)+'px')
    dirty=false
  }
  // 摄像机、按钮和拾取点使用同样的位置换算。
  function screen(p){
    const [u,v]=project(p)
    return [X+u*w,Y+v*h]
  }
  // 不可见的无障碍点击区会跟随实际模型；只有无 WebGL 时才显示替代图。
  function position(el,body,i,t){
    const [x,y]=screen(body.pos)
    el.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-78%)`
    if(loading||roam)return
    const dir=(Math.round((body.angle-(5.8+yaw)*Math.PI/180)*4/Math.PI)%8+8)%8
    el.firstElementChild.style.backgroundPosition=(dir*100/7)+'% '+(i*50)+'%'
  }
  // 全景下镜头不跟着人晃。放大或竖屏时，走到边缘才让视线缓慢跟进。
  function track(body){
    const [x,y]=screen(body.pos)
    if(x<W*.22||x>W*.78)px=dx+W*.5-x
    if(y<H*.18||y>H*.82)py=dy+H*.5-y
  }
  // 人物和车辆按秒行进；暂停返回后不会补算刚才错过的时间。
  function run(t){
    if(!active)return
    frame=requestAnimationFrame(run)
    if(t-last<12)return
    const dt=Math.min(.078,Math.max(.001,(t-last)*.001));last=t
    const delta=dt*(fast?2.5:1)
    if(!loading){
      sim+=delta
      for(let i=0,n=Math.ceil(delta/.022);i<n&&active;i++){
        hero.tick(delta/n,2.65);cars.tick(delta/n,delivery?4.6:3.4)
      }
    }
    if(!active)return
    if(flight<1&&!loading){
      // 首帧先绘出云海再启动飞行，加载素材花的时间不会吃掉开场。
      if(root.classList.contains('waking'))root.classList.remove('waking')
      else flight=Math.min(1,flight+dt/4.8)
      const height=1-smooth(flight)
      yaw=-15*height;pitch=38*height
      const extraSpan=clamp(1.16*H/Math.max(1,W)-1.55,0,1.35)
      aim(yaw,pitch,0,height,extraSpan);dirty=true
      if(flight>=1)landNow()
    }
    if(entry){
      const a=Math.min(1,(t-entry.start)/920),p=a*a*(3-2*a)
      const [u,v]=project(entry.p)
      mag=entry.mag+(2.52-entry.mag)*p
      px=entry.x+(w/scale*mag*(.5-u)-entry.x)*p
      py=entry.y+(h/scale*mag*(.52-v)-entry.y)*p
      root.style.setProperty('--fade',clamp((a-.64)/.36,0,1))
      if(a===1){go(entry.id,entry.params);return}
    }else if(follow)track(follow)
    const newYaw=approach(yaw,angleTarget,14,dt),newPitch=approach(pitch,pitchTarget,14,dt)
    const newDepth=approach(depth,orbit?1:0,6.2,dt)
    if(flight===1&&(newYaw!==yaw||newPitch!==pitch||newDepth!==depth)){
      yaw=newYaw;pitch=newPitch;depth=newDepth;aim(yaw,pitch,depth);dirty=true
    }
    px=clamp(px,-(w/scale*mag-W)/2,(w/scale*mag-W)/2)
    py=clamp(py,-(h/scale*mag-H)/2,(h/scale*mag-H)/2)
    if(scale!==mag||dx!==px||dy!==py){
      scale=approach(scale,mag,12,dt)
      dx=approach(dx,px,entry?12:7,dt);dy=approach(dy,py,entry?12:7,dt);dirty=true
    }
    if(dirty)layout()
    position(actors[0],hero,0,t)
    cars.trucks.forEach((car,i)=>{
      position(actors[i+1],car.body,i+1,t)
      if(car.phase==='卸货中'&&Math.hypot(...car.body.pos.map((v,k)=>v-hero.pos[k]))<3)cheerUntil=sim+.75
      if(job===car&&car.job){
        const msg=car.name+' · '+car.phase+'　'+titles[car.job.src]+' → '+titles[car.job.dest]
        if(status.querySelector('b').textContent!==msg)status.querySelector('b').textContent=msg
      }
    })
    if(roam)roam.draw({camera,pose:yaw+','+pitch+','+depth,yaw,pitch,depth,flight,w,h,W,H,X,Y,time:sim,dt:delta,hero,cars,cheer:clamp((cheerUntil-sim)*3,0,1),theme:state.theme})
  }
  // 点建筑后让镜头真正推进门口，再接上室内镜头。
  function enter(id,params={}){
    if(entry)return
    const zone=zones.find(z=>z[0]===id)
    if(!zone||id==='plaza'){go(id,params);return}
    follow=null;dirty=true
    root.classList.add('entering')
    entry={id,p:zone[4],params,start:performance.now(),mag:scale,x:dx,y:dy}
  }
  // 卸完货再带玩家进屋。
  function arrive(){
    if(!active)return
    lastStop=stops[target];enter(target,{delivered:true})
  }
  if(delivery){
    root.classList.add('delivering');status.hidden=false
    job=cars.trucks[delivery==='press'||delivery==='sorter'?1:0];follow=job.body
    if(delivery==='press')cars.add(2,'sorter','press','排好的底板',arrive)
    else if(delivery==='sorter')cars.add(2,'studio','sorter','空白底板',arrive)
    else{
      let ready=false
      cars.add(1,'shop','studio','彩色豆盒',()=>{
        if(delivery==='studio')return arrive()
        ready=true;job=cars.trucks[1];follow=job.body
      })
      if(delivery!=='studio')cars.add(2,'studio','sorter','空白底板',arrive,()=>ready)
    }
  }
  // 点路牌走快捷入口，点建筑则让角色沿路走到门口。
  function visit(id,quick=false,params={}){
    if(delivery||entry)return
    pop.hidden=true
    const stop=params.tab==='poster'?stops.arch:stops[id]
    if(quick||stop==null){
      if(stop!=null)lastStop=stop
      enter(id,params);return
    }
    follow=hero;arrival=id
    hero.move(stop,()=>{
      lastStop=hero.at;cheerUntil=sim+.8
      setTimeout(()=>{if(active&&arrival===id)enter(id,params)},360)
    })
  }
  // 围绕点击位置缩放，实际镜头由主循环平滑追上。
  function zoom(value,x=W/2,y=H/2){
    const next=clamp(value,1,2.72)
    px=x-W/2-(x-W/2-px)*next/mag
    py=y-H/2-(y-H/2-py)*next/mag
    follow=null;mag=next
  }
  // 三维视角改变焦距和观察位置。转过多圈后回正，走最短的一侧。
  function switchView(enable){
    orbit=enable;root.classList.toggle('roaming',orbit)
    const b=q('[data-act=orbit]')
    b.setAttribute('aria-pressed',String(orbit))
    b.querySelector('span').textContent=orbit?'沙盘全景':'3D 视角'
    yaw=((yaw%360+540)%360)-180
    mag=1;px=py=0;follow=null
    angleTarget=orbit?25:0;pitchTarget=orbit?-7:0
    if(orbit){
      const note=document.createElement('span')
      note.className='viewHelp';note.textContent='左右环看 · 上下俯仰'
      q('.travel').append(note);setTimeout(()=>note.remove(),2900)
    }else q('.viewHelp')?.remove()
  }
  // 回正也会恢复全景焦距。
  function reset(){switchView(false)}
  // 略过或完整看完开场都落回同一个相机位置。
  function landNow(){
    flight=1;yaw=pitch=depth=0;aim();dirty=true
    root.classList.remove('inClouds','waking')
  }
  // 从时光菜单里主动重看一次开场。
  function replay(){
    reset();scale=1;dx=dy=depth=0;flight=0;dirty=true
    root.classList.add('inClouds')
  }
  // 关闭路牌后可纯看沙盘，仍能点建筑和路面。
  function toggle(){
    labels=!labels;dirty=true
    q('[data-act=roam] span').textContent=labels?'隐藏路牌':'显示路牌'
  }
  // 等模型和贴图都准备好再推出画面。
  async function prepare(){
    try{
      const still=new Image()
      still.src=bay
      const view=await stage(still)
      if(!active)return
      roam=view;dirty=true;pan.insertBefore(view.canvas,land.nextSibling)
      view.canvas.className='modelView';root.classList.add('real3d')
    }catch(error){
      console.error(error)
      if(active){root.classList.add('liteview');landNow();toast('三维显示不可用，已切到全景模式')}
    }finally{loading=false;last=performance.now()}
  }
  // 小气泡用于看货物、切换时间和选择目的地。
  function menu(title,html){
    pop.innerHTML=`<div class="pophead"><b>${title}</b>${btn('dismiss','关闭','close','smallx')}</div>${html}`
    pop.hidden=false
  }
  // 点击空车呼叫，行驶中可以查看货物和终点。
  function inspect(i){
    if(!i){toast('点一下粉色小路，带我去散步吧！');return}
    const t=cars.trucks[i-1]
    if(delivery){toast(t.name+' · '+(t.job?t.job.goods+' → '+titles[t.job.dest]:t.phase));return}
    const details=t.job?t.job.goods+' · 前往'+titles[t.phase==='前往装货点'?t.job.src:t.job.dest]:i===1?'取彩色豆盒送到创作工坊':'取一块空白底板送到拼豆工坊'
    menu(t.name+' · '+t.phase,`<p>${details}</p><button class="btn mint" data-act="call${i}">${icon('truck')}${t.phase==='空闲'?'呼叫小车':'再叫一趟'}</button>`)
  }
  // 地面点击先匹配居民、拱门和建筑，再吸附到最近的粉色道路。
  function ground(x,y){
    if(delivery||entry)return
    if(!pop.hidden){pop.hidden=true;return}
    const near=(p,a,b)=>{const [u,v]=screen(p);return ((x-u)/w/a/.805)**2+((y-v)/h/b/.68)**2<1}
    for(let i=0;i<npcs.length;i++)if(near(npcs[i],.017,.038))return toast(hints[i])
    if(near([.38,7.3,1.9],.069,.101))return visit('plaza',false,{tab:'poster'})
    for(const [id,,, ,p,a,b] of zones)if(near(p,a,b))return visit(id)
    let best=0,min=Infinity
    nodes.forEach((p,i)=>{
      const [u,v]=screen(p),d=Math.hypot(x-u,y-v)
      if(d<min){min=d;best=i}
    })
    arrival=null;follow=hero
    const mark=q('.tapmark'),[u,v]=screen(nodes[best])
    mark.style.left=u+'px';mark.style.top=v+'px'
    mark.animate([{opacity:1,transform:'scale(.4)'},{opacity:0,transform:'scale(1.9)'}],{duration:620})
    hero.move(best,()=>{lastStop=best;cheerUntil=sim+.65})
  }
  actors[0].onanimationend=()=>actors[0].classList.remove('cheer')
  // 快捷菜单与岛上路牌对应同一批目的地。
  root.onclick=async e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {act,go:id,car,time}=button.dataset
    if(flight<1&&act!=='skipIntro')return
    if(id)return visit(id,true,id==='studio'&&button.closest('.dock')?{show:'library'}:{})
    if(car!=null)return inspect(+car)
    if(!act&&time==null)return
    pop.hidden=true
    if(time!=null){
      const n=+time
      if(n>(state.completed??state.pieces.length))return toast('再完成 '+(n-(state.completed??state.pieces.length))+' 件作品就能解锁')
      state.theme=n;root.dataset.theme=n;api.save();return
    }
    switch(act){
      case 'skipIntro':landNow();break
      case 'orbit':switchView(!orbit);break
      case 'fly':replay();break
      case 'in':zoom(mag+.25);break
      case 'out':zoom(mag-.25);break
      case 'reset':reset();break
      case 'roam':toggle();break
      case 'skip':go(target,{delivered:true});break
      case 'faster':fast=!fast;button.textContent=fast?'正常速度':'快进';break
      case 'start':visit('studio',true,state.draft?{continueDraft:true}:{});break
      case 'bag':visit('shop',true,{bag:true});break
      case 'task':go('plaza',{tab:'daily'});break
      case 'shortcuts':menu('快捷传送',`<div class="popgrid">${zones.map(([id,ico])=>nav(id,ico,titles[id])).join('')}${nav('gallery','image','我的作品')}</div><p>点路牌可直接到达，也可以沿粉色小路散步。</p>`);break
      case 'time':menu('小岛时光',`<div class="times">${['暖阳','黄昏','星光'].map((label,i)=>`<button class="btn ${i===state.theme?'mint':''}" data-time="${i}">${label}</button>`).join('')}</div><p>完成第 1、2 件作品，分别解锁黄昏和星光。</p><button class="btn mint" data-act="fly">${icon('play')}重看云海开场</button>`);break
      case 'profile':{
        const name=await api.ask('岛主名片','给自己起个小昵称，不用真实姓名。','保存',state.player)
        if(name){state.player=name;api.save();toast('欢迎回来，'+name+'！')}
        break
      }
      case 'call1':case 'call2':{
        const i=+act.slice(-1)
        if(i===1)cars.add(1,'shop','studio','彩色豆盒',()=>toast('豆盒送到工坊啦'))
        else cars.add(2,'studio','sorter','空白底板',()=>toast('底板送到拼豆工坊啦'))
        toast(cars.queue.length?'小车忙碌中，已加入队列':'小车出发啦');break
      }
    }
  }
  // 单指平移，漫游时单指旋转；两指以中点为中心缩放。
  const pointers=new Map()
  let origin,moved
  const gap=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
  pan.onpointerdown=e=>{
    if(e.target.closest('button')||delivery||entry||flight<1)return
    pan.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e);origin=e;moved=pointers.size>1
  }
  pan.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return
    const prev=pointers.get(e.pointerId),old=pointers.size===2?gap():0
    pointers.set(e.pointerId,e)
    if(!moved&&Math.hypot(e.x-origin.x,e.y-origin.y)<5)return
    moved=true;follow=null
    if(old){
      const [a,b]=[...pointers.values()]
      zoom(mag*gap()/old,(a.x+b.x)/2,(a.y+b.y)/2);return
    }
    if(roam&&orbit&&!e.shiftKey){
      angleTarget+=(e.x-prev.x)*180/Math.max(435,W*.88)
      pitchTarget=clamp(pitchTarget+(e.y-prev.y)*.107,-12,33)
    }else if(roam&&!e.shiftKey&&mag<1.18&&W>H*.84){
      angleTarget=clamp(angleTarget+(e.x-prev.x)*.09,-18,18)
      pitchTarget=clamp(pitchTarget+(e.y-prev.y)*.052,-6,10)

    }else{px+=e.x-prev.x;py+=e.y-prev.y}
    dirty=true
  }
  pan.onpointerup=e=>{if(pointers.delete(e.pointerId)&&!moved)ground(e.x,e.y)}
  pan.onpointercancel=e=>pointers.delete(e.pointerId)
  pan.onwheel=e=>{e.preventDefault();if(!delivery&&flight===1&&!entry)zoom(mag*Math.exp(-e.deltaY*.002),e.clientX,e.clientY)}
  const observer=new ResizeObserver(()=>{dirty=true;stepTime=1})
  observer.observe(root);layout();prepare();run(performance.now())
  return ()=>{active=false;observer.disconnect();cancelAnimationFrame(frame);root.onclick=null}
}
