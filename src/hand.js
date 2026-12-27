import * as T from 'three'
import {boardPicker} from './board.js'
import './hand.css'

const storeKey='bead-island.hand.v1'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))

// 正对倾斜台面，用视野宽度适配手机，镜头始终在房顶下方。
export function handView(W,H,board){
  const top=H<500?68:82,bottom=H<500?88:W<650?153:144
  const span=Math.max(2.707*H/W,2.54*H/Math.max(100,H-top-bottom))
  const rise=(top-bottom)*span/(2*H)
  const {center:[x,y,z],tilt,step}=board
  const extra=step*.74
  const distance=Math.min(3.37,span/(2*Math.tan(Math.PI/5))+extra)
  const fov=2*Math.atan(span/(2*(distance-extra)))*180/Math.PI
  return {aim:[x,y+rise*Math.cos(tilt),z+rise*Math.sin(tilt)],distance,tilt:Math.PI/2-tilt,fov}
}

// 保留完整网格和板形作为存档标识，改名不丢进度，改图不会串档。
function pattern(api,shape){
  const grid=api.state.draft?.grid||[],cols=grid[0]?.length||0,rows=grid.length
  const cells=grid.flat(),targets=[]
  let over=0
  for(let k=0;k<cells.length;k++){
    if(cells[k]==null)continue
    if(!api.boardOK(k%cols,Math.floor(k/cols),cols,rows,shape)){over++;continue}
    targets.push(k)
  }
  const id=shape+'-'+cols+'-'+cells.map(c=>c==null?'_':String.fromCharCode(256+c)).join('')
  return {id,targets,cells,cols,rows,over}
}

// 只记格子顺序和选中的色号，恢复时仍按原图核对每一格。
function readAll(){
  try{
    const data=JSON.parse(localStorage.getItem(storeKey)||'[]')
    return Array.isArray(data)?data.filter(x=>x&&Array.isArray(x.order)):[]
  }catch{return []}
}

// 旧记录若重复或坐标越界，忽略不合法的格子。
function readProgress(data){
  const row=readAll().find(x=>x.id===data.id)
  const valid=new Set(data.targets)
  const order=[...new Set(row?.order||[])].filter(k=>valid.has(k))
  return {order,color:row?.color}
}

// 进度与背包分开存，放下豆子和撤销都不操作库存。
function saveProgress(id,order,color){
  try{
    const list=readAll().filter(row=>row.id!==id)
    if(order.length)list.unshift({id,order,color})
    if(list.length)localStorage.setItem(storeKey,JSON.stringify(list.slice(0,24)))
    else localStorage.removeItem(storeKey)
    return true
  }catch{return false}
}

// 从室内直接点自动时，也从上次手工完成的位置接着拼。
export function resumeHand(api,kit,shape='square'){
  const data=pattern(api,shape),{order}=readProgress(data)
  kit.board.setShape(shape)
  kit.board.arrange(order)
  return {placed:order.length,total:data.targets.length}
}

// 只有整张拼完才清档，切换自动后中途退出仍能找回手工部分。
export function clearHand(api,shape='square'){
  saveProgress(pattern(api,shape).id,[])
}

// 用半透明薄环和虚线描出目标色，真正落豆时只隐藏对应格子。
function guideLayer(plate,target,colors,step){
  const {cells,cols,rows,targets}=target
  const matrix=new T.Matrix4(),rgb=new T.Color(),white=new T.Color('#fffaf1')
  const ink=new T.Color('#563a32'),gray=new T.Color('#b8a180')
  const slots=new Map(targets.map((k,i)=>[k,i]))
  const localX=k=>(k%cols-(cols-1)*.5)*step
  const localY=k=>((rows-1)*.5-Math.floor(k/cols))*step
  // 图纸贴着板面，不投影，底板的实体小柱仍可看见。
  function rings(name,r1,r2,count,opacity,dashed=false){
    const g=new T.RingGeometry(r1*step,r2*step,32)
    if(dashed)g.setIndex(Array.from(g.index.array).filter((_,i)=>i%24<12))
    const m=new T.MeshBasicMaterial({transparent:true,opacity,depthWrite:false})
    const inst=new T.InstancedMesh(g,m,Math.max(1,count))
    inst.name=name;inst.count=count;inst.frustumCulled=false
    inst.renderOrder=3;inst.userData.noShadow=true;plate.add(inst)
    return inst
  }
  const paint=rings('图纸 · 目标豆色',.167,.388,targets.length,.77)
  const outline=rings('图纸 · 选色提示',.388,.451,targets.length,.83,true)
  const pulse=rings('落豆小波纹',.469,.513,1,.9)
  pulse.count=0;pulse.renderOrder=4
  let flashTime=1,flashKey
  // 每个格子保留固定槽位，撤销一颗时只恢复这一圈提示。
  function show(k,visible){
    const i=slots.get(k),s=visible?1:0
    matrix.makeScale(s,s,s).setPosition(localX(k),localY(k),step*.025)
    paint.setMatrixAt(i,matrix);outline.setMatrixAt(i,matrix)
    paint.instanceMatrix.needsUpdate=outline.instanceMatrix.needsUpdate=true
  }
  // 当前颜色高亮，其他颜色仍能看到整幅底稿。
  function tint(color){
    targets.forEach((k,i)=>{
      const pick=cells[k]===color
      paint.setColorAt(i,rgb.set(colors[cells[k]]).lerp(white,pick?0:.36))
      outline.setColorAt(i,pick?ink:gray)
    })
    if(targets.length)paint.instanceColor.needsUpdate=outline.instanceColor.needsUpdate=true
  }
  // 轻轻亮一下，提示刚才点到的格子。
  function flash(k,ok){
    flashKey=k;flashTime=0;pulse.count=1
    pulse.material.color.set(ok?'#20ba89':'#ef6a50')
  }
  // 提示圈沿台面向外散开。
  function animate(dt){
    if(!pulse.count)return
    flashTime=Math.min(1,flashTime+dt*3.3)
    const s=1+flashTime*.61
    matrix.makeScale(s,s,s).setPosition(localX(flashKey),localY(flashKey),step*.801)
    pulse.setMatrixAt(0,matrix);pulse.instanceMatrix.needsUpdate=true
    pulse.material.opacity=1-flashTime
    if(flashTime===1)pulse.count=0
  }
  // 临时图纸离开手工模式就移除，不影响原有的模型。
  function dispose(){
    for(const obj of [paint,outline,pulse]){
      plate.remove(obj);obj.dispose();obj.geometry.dispose();obj.material.dispose()
    }
  }
  return {show,tint,flash,localX,localY,animate,dispose}
}

// 手工和自动共用同一块三维底板，不另外做平面画布。
export function mountHand(host,api,kit,canvas,cam,shape='square',callbacks={}){
  const data=pattern(api,shape),{cells,cols,rows,targets,over}=data
  const {colors,icon}=api,{board}=kit,{step}=board
  const saved=readProgress(data),order=saved.order,placed=new Set(order)
  board.setShape(shape)
  const {plate,beads}=board.arrange(order,true)
  const guide=guideLayer(plate,data,colors,step)
  const {cell}=boardPicker(board,cam,canvas,cols,rows,.03)
  const total=targets.length,left=new Map(),allowed=new Set(targets)
  for(const k of targets){
    const id=cells[k]
    left.set(id,(left.get(id)||0)+(placed.has(k)?0:1))
    guide.show(k,!placed.has(k))
  }
  const palette=[...left.keys()].sort((a,b)=>left.get(b)-left.get(a)||a-b)
  let selected=left.get(saved.color)>0?saved.color:palette[0]
  let ended=false,disposed=false,complete=0,dirty=false,warned=false
  let pointer=null,lastCell=null,pan=null,zoom=1,dx=0,dy=0,lastSound=-90
  const drops=new Map(),matrix=new T.Matrix4(),scale=new T.Vector3(),rgb=new T.Color()
  const el=document.createElement('div')
  el.className='hb-panel'
  el.innerHTML='<div class="hb-tools">'+
    '<button class="btn tiny" data-hb="exit" aria-label="稍后继续">'+icon('arrowLeft',17)+'<span>稍后继续</span></button>'+
    '<div class="hb-meter" role="status"><b></b><div><i></i></div></div>'+
    '<button class="btn tiny" data-hb="zoom" aria-label="放大底板">'+icon('plus',19)+'</button>'+
    '<button class="btn tiny" data-hb="undo" aria-label="撤销一颗">'+icon('undo',18)+'<span>撤销</span></button>'+
    '<button class="btn tiny mint" data-hb="auto" aria-label="自动拼豆">'+icon('robot',19)+'<span>自动拼豆</span></button></div>'+
    '<div class="hb-palette" aria-label="选择拼豆颜色">'+palette.map(id=>
      '<button type="button" data-bean="'+id+'" style="--bean:'+colors[id]+'"><i></i><span>'+(id+1)+' 号<small></small></span></button>').join('')+'</div>'
  host.appendChild(el)
  const q=s=>el.querySelector(s),meter=q('.hb-meter b'),bar=q('.hb-meter i'),swatches=q('.hb-palette')
  const buttons=new Map([...el.querySelectorAll('[data-bean]')].map(b=>[+b.dataset.bean,b]))
  const zoomButton=q('[data-hb="zoom"]'),undoButton=q('[data-hb="undo"]'),autoButton=q('[data-hb="auto"]')
  const before=canvas.style.cursor
  canvas.style.cursor='crosshair'

  // 选色和进度独立刷新，不重置调色盘的滚动位置。
  function hud(only=null){
    const full=order.length===total
    meter.textContent=order.length+' / '+total+' 颗'
    bar.style.width=(total?order.length/total*100:0)+'%'
    undoButton.disabled=!order.length
    autoButton.disabled=full||!!over
    for(const [id,b] of buttons){
      if(only!==null&&id!==only)continue
      const n=left.get(id)
      b.setAttribute('aria-pressed',String(id===selected&&n>0))
      b.setAttribute('aria-label',(id+1)+' 号豆，还差 '+n+' 颗')
      b.disabled=!n
      b.querySelector('small').textContent=n?'还差 '+n:'完成'
    }
    if(full&&total&&!over&&!complete)complete=.48
    if(!full)complete=0
  }
  // 错色时把正确的豆盒滚到眼前，但仍由孩子亲自选色。
  function reveal(id,hint=false){
    const b=buttons.get(id)
    if(!b)return
    const x=b.offsetLeft-swatches.offsetLeft
    if(x<swatches.scrollLeft||x+b.offsetWidth>swatches.scrollLeft+swatches.clientWidth)
      swatches.scrollLeft=x-(swatches.clientWidth-b.offsetWidth)*.5
    if(hint)b.animate?.([{transform:'translateY(0)'},{transform:'translateY(-5px)'},{transform:'translateY(0)'}],{duration:280,iterations:2})
  }
  // 连续拖动合并写入，在松手、切换模式或离开页面时立即存档。
  function flush(){
    if(!dirty)return
    dirty=false
    if(!saveProgress(data.id,order,selected)&&!warned){
      warned=true;api.toast('这台设备没能保存手工进度')
    }
  }
  // 先完成实体交接，再通知外层切换镜头和操作条。
  function leave(kind){
    if(ended||disposed)return
    ended=true
    if(kind==='finish')clearHand(api,shape)
    else{dirty=true;flush()}
    board.arrange(order)
    callbacks[kind]?.()
  }
  // 在已有实例上做下落、回弹，最终姿态与自动拼豆完全相同。
  function position(slot,k,t){
    const u=Math.max(0,1-t/.72),bounce=t>.72?Math.sin((t-.72)/.28*Math.PI):0
    const up=u*u,s=1+.19*up+.058*bounce
    matrix.makeRotationX(up*.365).scale(scale.set(.989*step*s,.989*step*s,step*(1-.13*bounce)))
    matrix.setPosition(guide.localX(k)-up*step*.32,guide.localY(k)+up*step*.495,.389*step+up*Math.min(.42,step*2.33))
    beads.setMatrixAt(slot,matrix);beads.instanceMatrix.needsUpdate=true
  }
  // 只允许当前色落在对应的空位，连划越过其他颜色时不会替它们填充。
  function put(p,hint=false){
    if(!p||over||ended)return
    const k=p.y*cols+p.x,id=cells[k]
    if(!allowed.has(k)||placed.has(k))return
    if(selected!==id){
      if(hint){guide.flash(k,false);reveal(id,true);api.toast('这里用 '+(id+1)+' 号豆')}
      return
    }
    const slot=order.length
    placed.add(k);order.push(k);left.set(id,left.get(id)-1)
    guide.show(k,false);guide.flash(k,true)
    beads.setColorAt(slot,rgb.set(colors[id]));beads.instanceColor.needsUpdate=true
    beads.count=order.length;beads.boundingSphere=null
    drops.set(slot,{k,t:0});position(slot,k,0)
    const now=performance.now()
    if(now-lastSound>39){api.sound('bead');lastSound=now}
    if(!left.get(id)&&order.length<total){
      const next=palette.find(c=>left.get(c)>0)
      reveal(next,true);api.toast('这个颜色拼好啦，再选一种吧')
    }
    dirty=true;hud(id)
  }
  // 撤销只移除最后一颗，便于继续拼同一个颜色。
  function undo(){
    if(!order.length)return
    const k=order.pop(),id=cells[k]
    placed.delete(k);drops.delete(order.length);beads.count=order.length
    selected=id;left.set(id,left.get(id)+1)
    guide.show(k,true);guide.tint(id);reveal(id)
    dirty=true;hud();flush()
  }
  // 补齐两次触摸之间经过的格子，不跳过快速滑动时的中间点。
  function stroke(p){
    if(!p||!lastCell){put(p);lastCell=p;return}
    const a=lastCell,x=p.x-a.x,y=p.y-a.y,n=Math.max(Math.abs(x),Math.abs(y))
    for(let i=1;i<=n;i++)put({x:Math.round(a.x+x*i/n),y:Math.round(a.y+y*i/n)})
    lastCell=p
  }
  // 放大时保持手指指向的位置不动，拖动空白处可以看其余格子。
  function magnify(z,x=.5,y=.5){
    const toggle=(zoom===1)!==(z===1)
    dx=clamp(dx+x/zoom-x/z,0,1-1/z)
    dy=clamp(dy+y/zoom-y/z,0,1-1/z)
    zoom=z
    if(z===1)cam.clearViewOffset()
    else cam.setViewOffset(canvas.clientWidth,canvas.clientHeight,dx*canvas.clientWidth,dy*canvas.clientHeight,canvas.clientWidth/z,canvas.clientHeight/z)
    if(toggle){
      zoomButton.innerHTML=icon(z===1?'plus':'minus',19)
      zoomButton.setAttribute('aria-label',z===1?'放大底板':'还原底板')
    }
  }
  // 优先接收机台手势，不让场景相机跟着拖动。
  function input(e){
    e.stopImmediatePropagation();e.preventDefault()
    if(ended||disposed)return
    if(e.type==='wheel'){
      const r=canvas.getBoundingClientRect()
      magnify(clamp(zoom*Math.exp(-e.deltaY*.002),1,3),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
      return
    }
    if(e.type==='pointerdown'){
      if(pointer!==null||e.button!==0)return
      pointer=e.pointerId;canvas.setPointerCapture?.(pointer)
      lastCell=cell(e)
      const k=lastCell?lastCell.y*cols+lastCell.x:-1
      if(zoom>1&&(!allowed.has(k)||placed.has(k)||cells[k]!==selected))pan={x:e.clientX,y:e.clientY,dx,dy}
      else put(lastCell,true)
      return
    }
    if(e.pointerId!==pointer)return
    if(e.type==='pointermove'){
      if(pan){
        dx=pan.dx+(pan.x-e.clientX)/canvas.clientWidth/zoom
        dy=pan.dy+(pan.y-e.clientY)/canvas.clientHeight/zoom
        magnify(zoom)
      }else stroke(cell(e))
      return
    }
    if(e.type==='pointerup'&&!pan)stroke(cell(e))
    if(canvas.hasPointerCapture?.(pointer))canvas.releasePointerCapture(pointer)
    pointer=null;pan=lastCell=null;flush()
  }
  // 只拦截调色盘和手工工具，不接管房间的返回按钮。
  el.onclick=e=>{
    const b=e.target.closest('button')
    if(!b||b.disabled||ended)return
    if(b.dataset.bean!=null){
      selected=+b.dataset.bean;guide.tint(selected);dirty=true;hud();flush()
      return
    }
    const action=b.dataset.hb
    if(action==='zoom'){
      magnify(zoom===1?2.15:1)
      if(zoom>1)api.toast('拖动空白处可平移底板')
    }else if(action==='undo')undo()
    else if(action==='auto'||action==='exit')leave(action)
  }
  const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','wheel']
  for(const event of events)canvas.addEventListener(event,input,{capture:true,passive:false})
  window.addEventListener('pagehide',flush)
  guide.tint(selected);hud();reveal(selected)
  if(over)api.toast('图案超出底板了，请换一块底板')
  else if(order.length)api.toast('已接着上次的进度，继续拼吧')
  else if(total)api.toast('选好豆子，点按或划过同色虚线圈')

  // 连续滑动时同时更新所有正在落下的豆子。
  function update(time,dt){
    if(ended||disposed)return
    guide.animate(dt)
    for(const [slot,drop] of drops){
      drop.t=Math.min(1,drop.t+dt*4.7)
      position(slot,drop.k,drop.t)
      if(drop.t===1)drops.delete(slot)
    }
    if(complete>0){
      complete-=dt
      if(complete<=0)leave('finish')
    }
  }
  // 清理手工层，并把已经放好的豆子留在实物机台上。
  function dispose(){
    if(disposed)return
    disposed=true
    for(const event of events)canvas.removeEventListener(event,input,true)
    window.removeEventListener('pagehide',flush)
    if(pointer!==null&&canvas.hasPointerCapture?.(pointer))canvas.releasePointerCapture(pointer)
    if(!ended){flush();board.arrange(order)}
    if(zoom!==1)cam.clearViewOffset()
    canvas.style.cursor=before
    guide.dispose();el.remove()
  }
  return {update,dispose}
}
