import {createInterior} from './interior.js'
import {lenses} from './lenses.js'
import {mountHand,resumeHand,clearHand} from './hand.js'
import {softLight} from './softlight.js'
import * as T from 'three'
import {createCraftRoom} from './craftroom.js'
import {createStoreRoom} from './storeroom.js'
import {createMillRoom} from './millroom.js'
import {createToy} from './toys.js'
import {mountDesk} from './desk.js'
import {mountEditor} from './editor.js'
import {mountShop} from './shop.js'
import {boardTool} from './board.js'
import './rooms.css'

const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const ease=n=>{n=clamp(n);return n*n*(3-2*n)}
const mix=(a,b,t)=>a+(b-a)*t
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const badges={photo:'camera',library:'book',draw:'pencil',drafts:'heart',import:'image',parts:'gift',beans:'grid',bag:'bag',supply:'truck',run:'play',manual:'grid',shelf:'box'}
let renderer
// 进出房间共用一个绘图上下文，物件和动画状态仍按房间分开。
function getRenderer(){
  if(!renderer||renderer.getContext().isContextLost()){
    renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
  }
  return renderer
}
// 柔光箱从敞开的正面照进来，保留家具和脚下的接触阴影。
function illuminate(scene){
  const sky=new T.HemisphereLight(0xfff4e6,0xffdfbc,1.77)
  sky.position.set(0,0,9)
  const sun=new T.DirectionalLight(0xffedd4,2.07)
  sun.position.set(-5,-7,12)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-7.8,right:7.8,top:8,bottom:-8,near:.15,far:36})
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.018
  sun.shadow.bias=-.00017;sun.shadow.radius=3
  const rim=new T.DirectionalLight(0xe8f5ff,.72)
  rim.position.set(4,-1,6)
  scene.add(sky,sun,rim)
  return sun
}
// 门口到操作点用平滑加减速，行走距离用来驱动左右脚。
function walkTo(start,spot,now,cb){
  const [x,y]=spot.walk,d=Math.hypot(x-start.x,y-start.y)
  return {start:[start.x,start.y],x,y,d,spot,now,cb,angle:Math.atan2(x-start.x,start.y-y),seconds:Math.max(.26,d/2.24+.24)}
}
// 选图、选材用室内展开的抽屉。收起后仍然站在原来的家具旁边。
export function mountRoom(root,api,id,params={}){
  const {icon,state,go,esc,toast}=api
  const craft=id==='studio',shop=id==='shop',press=id==='press',mill=!(craft||shop)
  let gl
  try{gl=getRenderer()}catch{
    queueMicrotask(()=>{go(id,{...params,panel:true,fallback:true});toast('设备不支持三维显示，已打开平面操作台')})
    return
  }
  const canvas=gl.domElement,scene=new T.Scene()
  const cam=new T.PerspectiveCamera(36,1,.06,88)
  cam.up.set(0,0,1)
  const key=illuminate(scene),soft=gl.capabilities.maxSamples>=2&&innerWidth>=960?softLight(gl):null
  const kit=craft?createCraftRoom(api):shop?createStoreRoom(api):createMillRoom(api,press)
  const child=createToy(0)
  child.root.position.set(-.68,-1.88,.008);child.root.rotation.z=Math.PI
  scene.add(kit.root,child.root)
  for(const g of [kit.root,child.root])g.traverse(m=>{
    if(m.isMesh&&!m.material?.transparent&&!m.userData.noShadow){m.receiveShadow=true;m.castShadow=true}
  })
  const shell=createInterior(id,api)
  scene.add(shell.root)
  const lens=lenses(cam,kit,shell,press)
  const q=s=>root.querySelector(s)
  let W,H,alive=true,frame,now=0,last=performance.now(),busy=false,walking=null,action=null,yaw=0,target=0,zoom=1,zoomGoal=1,look=.14,tilt=.14
  let spot=null,foot=0,cheer=0,desk=null,deskTime=0,opening=false,panel=null,pause=false,done=false,previous=-1
  let mode='',shape='square',hand=null,holding=false
  let entering=true,arrivalTime=params.inside||params.edit||matchMedia('(prefers-reduced-motion: reduce)').matches?3:0
  const millOnly=id==='sorter'
  let side=1
  const aligned=id==='sorter'&&state.draft?{...state.draft,grid:state.draft.grid.map(row=>row.slice())}:null
  const tool=aligned&&kit.board?boardTool(kit,api,cam,canvas,scene,aligned.grid):null
  const art=()=>press?state.plate:aligned||state.draft
  // 计算当前图案在新底板上有几格放不下。
  const outside=()=>!aligned?0:aligned.grid.reduce((n,row,y)=>n+row.filter((c,x)=>c!=null&&!api.boardOK(x,y,row.length,aligned.grid.length,shape)).length,0)
  const count=()=>Object.values(api.needs(art())).reduce((a,b)=>a+b,0)
  const btn=(code,label,glyph,cls='')=>`<button data-room="${code}" class="btn ${cls}">${icon(glyph,20)}${label}</button>`
  root.innerHTML=`<div class="setview"></div>
    <div class="doorSkip">${btn('skipDoor','直接进屋','arrowRight','tiny')}</div>
    <div class="orbit"><button data-room="left" aria-label="向左看">${icon('arrowLeft')}</button>
    <button data-room="reset" title="回到正面">360°</button><button data-room="right" aria-label="向右看">${icon('arrowRight')}</button></div><div class="roomHead">
    <button class="btn" data-room="exit">${icon('home')}<span>回小岛</span></button>
    <h1>${api.titles[id]}</h1><div>${api.voice()}${btn('reset','','target','circle')}</div>
    </div><div class="anchors"></div><div class="roomTools"></div><div class="bench"></div>
    <div class="roomSheet" hidden><div class="sheetCard"><header><b></b>${btn('close','收起','close','tiny')}</header><div class="sheetBody"></div></div></div>`
  const bottom=q('.roomTools'),anchors=q('.anchors'),sheet=q('.roomSheet'),bench=q('.bench')
  canvas.className='floorplan'
  q('.setview').append(canvas)
  root.classList.add('movingIn')
  const list=kit.spots.concat(kit.floatItems||[])
  const tags=list.map(s=>{
    if(press&&s.id==='manual')s.label='检查底板'
    if(millOnly&&s.id==='manual')s.label='选底板'
    const b=document.createElement('button')
    b.className='placeTag';b.dataset.place=s.id
    b.innerHTML=`<i>${icon(badges[s.id]||'gift',17)}</i>${s.label}`
    anchors.append(b)
    return b
  })
  // 配方和提示贴在房间边缘，不遮盖中央的操作物。
  function hud(){
    root.classList.toggle('occupied',!!(opening||hand||holding||mode||busy||panel))
    if(desk||opening||holding||hand){bottom.hidden=true;return}
    bottom.hidden=false
    const d=art(),n=count(),missing=api.shortage(d)
    const head=n?`<span class="jobpic"><img alt="" src="${api.thumb(d,96)}"><span><b>${esc(d.name)}</b><small>${n} 颗${shop&&missing?' · 缺 '+missing+' 颗':''}</small></span></span>`:''
    const safety=press?'<div class="safety">'+icon('shield',17)+' 虚拟热压 · 现实熨烫请家长操作</div>':''
    let bar=''
    if(mode==='shape'){
      const over=outside()
      bar='<div class="shapeLine">'+[['square','方形'],['circle','圆形'],['hex','六边形']].map(([key,name])=>'<button data-room="pick-'+key+'" class="btn '+(key===shape?'mint':'')+'">'+name+'</button>').join('')+'</div>'+btn('confirmShape',over?over+' 颗越界':'选好啦',over?'alert':'check','primary')
    }else if(mode==='adjust'){
      bar='<span class="moveTip">点选或拖动拼豆换位置</span>'+btn('undo','撤销','undo')+btn('accept','调好啦','check','primary')
    }else if(craft){
      bar=btn('library','选图纸','book')+btn('photo','图片变拼豆','camera','primary')+btn('draw',state.draft?'继续创作':'自由创作','pencil')
    }else if(shop){
      bar=head+btn('air','空中选材','sparkles')+(n?btn('supply',missing?'补齐并装车':'装车配送','truck','primary'):btn('beans','挑选彩豆','grid','primary'))+btn('bag','背包','bag')
    }else if(done&&!press){
      bar=head+btn('manual','微调','grid')+btn('forward','送往热压定型','truck','mint')
    }else if(action?.id==='run'&&action.active){
      bar='<div class="meter"><b></b><progress max="1" value="0"></progress></div>'+btn('pause',pause?'继续':'暂停',pause?'play':'pause')
    }else{
      if(press)bar=head+btn('run',!n?state.draft?'去拼豆工坊':'去创作':missing?'补齐材料':'开始热压定型',!n?'brush':missing?'truck':'flame','primary')
      else bar=head+btn('run',missing?'先补齐材料':'手工拼豆',missing?'truck':'grid','primary')+btn('auto','自动拼豆','robot')+(n?btn('manual','选底板','shapes'):btn('design','去创作','pencil'))
    }
    bottom.innerHTML=safety+'<div class="roomBar">'+bar+'</div>'
  }
  // 房内从架子选图、挑豆时，保留原房间和角色。
  function openPanel(mode){
    closePanel()
    sheet.hidden=false;root.classList.add('occupied')
    const body=q('.sheetBody')
    q('.sheetCard header b').textContent=craft?'工坊图纸台':'材料收纳柜'
    body.scrollTop=0
    const stop=craft?mountEditor(body,api,{}):mountShop(body,api,{order:params.order,bag:mode==='bag',tab:mode})
    panel=()=>{stop?.();body.replaceChildren()}
    if(mode==='drafts')body.querySelector('.be-archive')?.click()
  }
  // 关闭二级界面时保留上次的站位。
  function closePanel(){
    panel?.();panel=null;sheet.hidden=true;hud()
  }
  // 切换到近乎正上方的桌面，真正让光线落在三维豆子上。
  function openDesk(){
    opening=true;busy=false;spot=null;walking=null;action=null;hud()
    root.classList.add('atDesk');anchors.hidden=true;bottom.hidden=true
  }
  // 放回桌面的道具，镜头退到门内过道。
  function leaveDesk(){
    desk?.dispose();desk=null;opening=false
    kit.desk?.activate(false);root.classList.remove('atDesk')
    center()
    anchors.hidden=false;hud()
  }
  // 在场内领取某一格豆，或按图纸一次装齐。
  function supply(){
    const delta={}
    for(const [key,need] of Object.entries(api.needs(state.draft))){
      const n=need-(state.inventory[key]||0)
      if(n>0)delta[key]=n
    }
    if(Object.keys(delta).length)api.stock(delta,'小车补料')
    api.sound('done');api.dispatch()
  }
  // 只有机器结束后才结算，不在动作开始时扣库存。
  function arrived(code){
    if(!alive)return
    busy=false;cheer=.6;spot=null
    if(code==='draw')return openDesk()
    if(code==='photo'||code==='import')return go('studio',{panel:true,show:'photo'})
    if(code==='hand'){
      action=null;holding=true;hud();return
    }
    if(code.startsWith('float')){
      const item=kit.floatItems.find(v=>v.id===code)
      api.stock(item.stock,'空中选材');api.sound('bead')
      toast('已装入背包 · '+item.label)
      anchors.hidden=false;hud();return
    }
    if(code==='manual'){
      if(!tool){anchors.hidden=false;return go('studio')}
      mode=done?'adjust':'shape';action=null;hud()
      if(done)tool.zoomIn()
      return
    }
    if(code==='shelf')return go(press?'gallery':'shop',{bag:!press})
    if(code==='supply'&&count())return supply()
    if(code.startsWith('bin')){
      const bin=kit.bins[+code.slice(3)]
      const amount=bin.amount??100
      api.stock({[bin.color]:amount},'货架取豆');api.sound('bead')
      toast('已领取 '+(bin.color+1)+' 号豆 '+amount+' 颗')
      anchors.hidden=false;hud();return
    }
    if(code==='run'){
      done=true;api.sound('done')
      if(press){api.finish(state.plate);return}
      clearHand(api,shape)
      list.find(v=>v.id==='manual').label='微调'
      tags[list.findIndex(v=>v.id==='manual')].lastChild.textContent='微调'
      toast('拼好啦，可以微调或送往热压')
      hud();anchors.hidden=false;return
    }
    anchors.hidden=false
    openPanel(code==='supply'?'beans':code)
  }
  // 按顺序完成靠近、转身、操作和机器反馈。
  function operate(s,auto=false){
    if(!s)return
    if(s.id==='manual'&&press){
      if(!state.plate)return go(state.draft?'sorter':'studio')
      return api.preview(state.plate)
    }
    const run=s.id==='run'
    if((run||s.id==='manual')&&!count()){
      if(millOnly)return starter(auto)
      return go(state.draft?'sorter':'studio')
    }
    if(run&&api.shortage(art()))return go('shop',{order:true})
    if(run&&done&&!press)return operate(list.find(x=>x.id==='manual'))
    if(run&&!press&&outside())return toast('先选择能放下图案的底板')
    spot=s;anchors.hidden=true;busy=true;pause=false
    if(run||s.id==='draw'||s.id==='manual')center()
    else{
      const a=Math.atan2(s.p[0],s.p[1]+2.26)
      target=yaw+angleDiff(a,yaw)
      tilt=clamp(Math.atan2(2.55-s.p[2],Math.hypot(s.p[0],s.p[1]+2.26)+1.13),-.29,.42)
    }
    hud()
    const enterAction=()=>{
      if(run&&millOnly&&!auto)return arrived('hand')
      if(run&&millOnly)resumeHand(api,kit,shape)
      action={id:s.id,progress:0,active:true,elapsed:0,total:run?(press?6.7:Math.min(12,5.8+count()*.014)):s.id==='supply'?1.78:s.id==='draw'?.78:1.07}
      if(run||s.id==='supply')api.sound('truck')
      else api.sound('bead')
      if(run)hud()
    }
    const walk=()=>{walking=walkTo(child.root.position,s,now,enterAction)}
    // 切换柜子时先走回过道，不抄近路穿过中央桌子。
    if(child.root.position.y> -2.55&&Math.abs(child.root.position.x-s.walk[0])>1.22){
      const aisle={p:[0,-3.1,.7],walk:[0,-2.61]}
      walking=walkTo(child.root.position,aisle,now,walk)
    }else walk()
  }
  // 第一次直接进拼豆工坊，也可以从一张小图开始，领取对应的免费材料。
  function starter(auto){
    const cards=[
      ['爱心糖', ['.......','.22.22.','2222222','2222222','.22222.','..222..','...2...']],
      ['小花朵', ['..33..','.3333.','335533','335533','.3333.','..33..']],
      ['小星星',['...5...','..555..','5555555','.55555.','..555..','.55.55.','.5...5.']]
    ].map(([name,rows])=>({name,category:'入门',source:'工坊体验包',grid:rows.map(row=>[...row].map(c=>c==='.'?null:+c)),createdAt:Date.now()}))
    sheet.hidden=false;root.classList.add('starter','occupied')
    q('.sheetCard header b').textContent=(auto?'自动拼豆':'手工拼豆')+' · 选个体验包'
    const body=q('.sheetBody')
    body.innerHTML='<p>选一张小图，免费领齐彩豆</p><div>'+cards.map((d,i)=>'<button data-trial="'+i+'"><img src="'+api.thumb(d,180)+'">'+d.name+'</button>').join('')+'</div>'+btn('design','去创作工坊选更多图纸','book')
    body.querySelectorAll('[data-trial]').forEach(b=>b.onclick=()=>{
      const d=cards[+b.dataset.trial]
      if(state.draft)state.archive.unshift(state.draft)
      api.setDraft(d);api.stock(api.needs(d),'体验包')
      go('sorter',{inside:true,start:auto?'auto':'run'})
    })
    panel=()=>{root.classList.remove('starter');body.replaceChildren()}
  }
  // 进门播完才显示可点击的标记，避免进门时误领商品。
  function entered(){
    entering=false;root.classList.remove('movingIn')
    if(craft&&(params.edit||params.continueDraft))openDesk()
    else if(params.show||params.start)handle(params.show||params.start)
    else if(shop&&params.bag)handle('bag')
  }
  // 不管已经转了几圈，都从较近的方向回正。
  function center(){target=yaw+angleDiff(0,yaw);tilt=.14;zoomGoal=1}
  // 手工进度保存在同一块板上；让机器接手时只补空位。
  function leaveHand(next){
    hand?.dispose();hand=null;holding=false
    if(next==='auto'){
      pause=false;busy=true;previous=-1;api.sound('truck')
      action={id:'run',progress:0,active:true,elapsed:0,total:Math.min(12,5.8+count()*.014)}
    }else if(next==='finish'){
      action={id:'run',progress:1,active:false}
      arrived('run')
    }else{anchors.hidden=false;action=null}
    hud()
  }
  // 点击物件名与点击物件本身进入同一个动作。
  function handle(code){
    if(code==='exit')return go()
    if(code==='skipDoor'){arrivalTime=3;return}
    if(entering)return
    if(code==='close')return closePanel()
    if(code==='design')return go('studio',{show:'library'})
    if(code==='photo'&&!busy&&!desk&&!opening&&!panel)return go('studio',{panel:true,show:'photo'})
    if(code==='reset')return center()
    if(code==='pause'){
      pause=!pause
      q('[data-room=pause]').innerHTML=icon(pause?'play':'pause',20)+(pause?'继续':'暂停')
      return
    }
    if(busy||desk||opening||panel||holding||hand)return
    if(code==='left'||code==='right'){target+=(code==='left'?-1:1)*Math.PI/3;tilt=.12;return}
    if(code==='air'){
      side=-side;target=yaw+angleDiff(side*1.5,yaw);tilt=.01;zoomGoal=1;return
    }
    if(code==='auto')return operate(list.find(s=>s.id==='run'),true)
    if(mode){
      if(code.startsWith('pick-')){
        shape=code.slice(5);tool.shape=shape;kit.board.setShape(shape);hud();return
      }
      if(code==='undo')return tool.undo()
      if(code==='accept'||code==='confirmShape'){
        if(outside())return toast('还有 '+outside()+' 颗在底板外，请换块底板')
        tool.clear();mode='';anchors.hidden=false;hud()
      }
      return
    }
    if(code==='forward'&&done)return api.sendToPress(aligned,shape)
    const item=list.find(s=>s.id===code)
    if(item)operate(item)
  }
  root.onclick=e=>{
    if(e.target===sheet){closePanel();return}
    const b=e.target.closest('[data-place],[data-room]')
    if(b)handle(b.dataset.place||b.dataset.room)
  }
  const ray=new T.Raycaster(),cursor=new T.Vector2()
  let grab,pinch=0
  const touches=new Map()
  // 记录两根手指间距，缩放松手时不触发购买。
  function separation(){
    const [a,b]=touches.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  // 在三维场景里点选真实柜门和机器，不用估算固定坐标。
  function pick(e){
    if(entering||busy||opening||panel||hand||holding||mode)return
    const box=canvas.getBoundingClientRect()
    cursor.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2)
    ray.setFromCamera(cursor,cam)
    const bins=kit.bins||[]
    const candidates=bins.map((b,i)=>({...b,id:'bin'+i})).concat(list)
    let best=null,depth=Infinity
    for(const s of candidates){
      if(!s.object)continue
      const h=ray.intersectObject(s.object,true)[0]
      if(h&&h.distance<depth-.001){depth=h.distance;best=s}
    }
    if(best)operate(best)
  }
  canvas.onpointerdown=e=>{
    if(entering||opening||busy||panel||hand||holding)return
    canvas.setPointerCapture(e.pointerId)
    if(mode){if(mode==='adjust')tool.downAt(e);return}
    touches.set(e.pointerId,e)
    if(touches.size>=2){pinch=separation();grab=null;return}
    grab={x:e.x,y:e.y,yaw,tilt:look,moved:false}
  }
  canvas.onpointermove=e=>{
    if(!touches.has(e.pointerId)||opening)return
    touches.set(e.pointerId,e)
    if(touches.size===2){
      const dist=separation()
      if(pinch>4)zoomGoal=clamp(zoomGoal*dist/pinch,.86,1.82)
      pinch=dist;return
    }
    if(!grab)return
    const dx=e.x-grab.x,dy=e.y-grab.y
    if(Math.hypot(dx,dy)<5&&!grab.moved)return
    grab.moved=true;target=grab.yaw-dx*Math.PI/Math.max(440,W*.94);tilt=clamp(grab.tilt-dy*2.1/H,-.89,1.02)
  }
  canvas.onpointerup=e=>{
    touches.delete(e.pointerId)
    if(mode==='adjust'){tool.upAt(e);return}
    if(grab&&!grab.moved)pick(e)
    pinch=0;grab=null
  }
  canvas.onpointercancel=e=>{touches.delete(e.pointerId);pinch=0;grab=null}
  canvas.onwheel=e=>{if(!entering&&!opening&&!busy&&!mode&&!hand&&!holding){e.preventDefault();zoomGoal=clamp(zoomGoal*Math.exp(-.001*e.deltaY),.86,1.82)}}
  // 只把正前方、看得见的物品标出来。转到背面时不把路标挤在屏幕边缘。
  const proj=new T.Vector3()
  function place(dt){
    const rate=1-Math.exp(-11*dt)
    yaw=mix(yaw,target,rate);look=mix(look,tilt,rate);zoom=mix(zoom,zoomGoal,rate)
    const view=opening?'desk':holding?'hand':mode?'board':action?.active&&action.id==='run'?'run':'room'
    const progress=lens.update({W,H,arrival:arrivalTime,dt,yaw,look,zoom,view})
    deskTime=opening?progress:0
    child.root.visible=view==='room'&&progress>.8&&Math.hypot(child.root.position.x-cam.position.x,child.root.position.y-cam.position.y)>2.03
    if(holding&&!hand&&progress===1){
      hand=mountHand(bench,api,kit,canvas,cam,shape,{auto:()=>leaveHand('auto'),finish:()=>leaveHand('finish'),exit:()=>leaveHand('exit')})
    }
    if(anchors.hidden||entering)return
    const placed=[]
    for(let i=0;i<tags.length;i++){
      const el=tags[i],s=list[i],p=s.p
      proj.set(...p).project(cam)
      const x=W*(1+proj.x)*.5
      let y=H*(1-proj.y)*.5
      if(s.id==='run')y-=Math.min(H*.145,W*.2)
      if(s.id.startsWith('float'))y-=H*.088
      const margin=W<650?51:68
      el.hidden=(s.id==='run'&&done)||proj.z>1||proj.z<0||x<margin||x>W-margin||y<40||y>H-50
      if(el.hidden)continue
      y=clamp(y,H<480?83:131,H-(W<540?155:93))
      for(const [u,v] of placed)if(Math.abs(x-u)<margin*1.83&&Math.abs(y-v)<50)y=v+55
      el.hidden=y>H-76
      el.style.left=x+'px';el.style.top=y+'px';placed.push([x,y])
    }
  }
  // 行走、投豆和热压都逐帧更新，动作结束后只执行一次结果。
  function tick(t){
    if(!alive)return
    frame=requestAnimationFrame(tick)
    if(t-last<14)return
    const dt=clamp((t-last)/1000,.001,.085)
    now+=dt;last=t
    if(panel)return
    arrivalTime+=dt
    if(entering&&arrivalTime>=2.13)entered()
    if(!alive)return
    let speed=0,turn=0
    const kid=child.root
    if(walking){
      const s=walking,p=clamp((now-s.now)/s.seconds)
      const k=ease(p),a=kid.position.x,b=kid.position.y
      kid.position.set(mix(s.start[0],s.x,k),mix(s.start[1],s.y,k),.009)
      const step=Math.hypot(a-kid.position.x,b-kid.position.y)
      foot+=step;speed=step/dt
      turn=clamp(angleDiff(s.angle,kid.rotation.z),-9*dt,9*dt)
      kid.rotation.z+=turn
      if(p===1){walking=null;s.cb()}
    }else if(spot){
      const a=Math.atan2(spot.p[0]-kid.position.x,kid.position.y-spot.p[1])
      kid.rotation.z+=clamp(angleDiff(a,kid.rotation.z),-8*dt,8*dt)
    }
    if(action?.active&&!pause){
      action.elapsed+=dt
      action.progress=clamp(action.elapsed/action.total)
      if(action.id==='run'){
        const p=action.progress,pc=Math.floor(p*100)
        if(pc!==previous){
          previous=pc
          const phase=press?(p<.2?'底板送入':p<.4?'合上舱门':p<.82?'热压融合':'冷却出炉'):'自动拼豆'
          q('.meter b').textContent=phase+' · '+pc+'%'
          q('progress').value=p
          if(!press&&pc%5===0)api.sound('bead')
          if(press&&[15,42,82].includes(pc))api.sound('unload')
        }
      }
      if(action.progress===1){action.active=false;arrived(action.id);if(!alive)return}
    }
    cheer=Math.max(0,cheer-dt)
    child.update({time:now,dt,speed,turn:turn/dt,distance:foot,cheer:clamp(cheer*2)})
    kit.update(now,dt,action||{})
    place(dt)
    if(deskTime===1&&opening&&!desk){
      kit.desk.activate(true)
      desk=mountDesk(bench,api,kit,canvas,cam,leaveDesk)
    }
    desk?.update(now,dt)
    hand?.update(now,dt)
    if(soft)soft.draw(scene,cam)
    else gl.render(scene,cam)
  }
  // 手机旋转时重新计算画布尺寸。
  function resize(){
    W=root.clientWidth;H=root.clientHeight
    gl.setPixelRatio(Math.min(2,devicePixelRatio,2560/Math.max(W,H)))
    gl.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(root);resize()
  hud();frame=requestAnimationFrame(tick)
  return ()=>{
    alive=false;observer.disconnect();cancelAnimationFrame(frame);panel?.();desk?.dispose()
    canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onwheel=canvas.onpointercancel=null
    hand?.dispose();shell.dispose();tool?.dispose();key.shadow.dispose();kit.dispose();child.dispose();root.onclick=null
    soft?.dispose();gl.renderLists.dispose()
  }
}
