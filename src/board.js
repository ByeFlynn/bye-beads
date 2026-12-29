import * as T from 'three'
// 手工拼豆和排完后的微调共用一块倾斜平面，避免触摸坐标漂移。
export function boardPicker(b,cam,canvas,cols,rows,lift=b.lift??.65){
  const n=new T.Vector3(0,-Math.sin(b.tilt),Math.cos(b.tilt))
  const down=new T.Vector3(0,-Math.cos(b.tilt),-Math.sin(b.tilt))
  const center=new T.Vector3(...b.center).addScaledVector(n,b.step*lift)
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,center)
  const ray=new T.Raycaster(),point=new T.Vector3(),screen=new T.Vector2()
  // 用当前镜头朝向，把鼠标或手指的位置换成板上格子。
  function cell(ev){
    const r=canvas.getBoundingClientRect()
    screen.set(((ev.clientX??ev.x)-r.left)/r.width*2-1,1-((ev.clientY??ev.y)-r.top)/r.height*2)
    ray.setFromCamera(screen,cam)
    if(!ray.ray.intersectPlane(plane,point))return null
    point.sub(center)
    const x=Math.floor(point.x/b.step+cols/2),y=Math.floor(point.dot(down)/b.step+rows/2)
    return x>=0&&x<cols&&y>=0&&y<rows?{x,y}:null
  }
  return {cell,center,down}
}

// 手工与微调共用相机偏移。双指、滚轮都围绕手势中心缩放，单独的平移键也能在满板时拖动。
export function boardNavigator(host,api,cam,canvas,cols,rows,actions){
  const nav=document.createElement('div')
  nav.className='hb-navigation'
  nav.setAttribute('role','group')
  nav.setAttribute('aria-label','底板视野')
  const panIcon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M2 12h20M5 9l-3 3 3 3m14-6 3 3-3 3"/></svg>'
  const button=(id,name,glyph)=>'<button type="button" data-hb="'+id+'" aria-label="'+name+'" title="'+name+'">'+glyph+'</button>'
  nav.innerHTML=button('zoom','放大底板',api.icon('plus',19))+button('fit','还原底板','1×')+
    button('out','缩小底板',api.icon('minus',19))+button('pan','平移底板',panIcon)
  const [plus,fit,minus,pan]=nav.children
  host.appendChild(nav)
  const before=canvas.style.cursor,touches=new Map()
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v))
  let zoom=1,x=0,y=0,drag=false,pinch=null,press=null
  function apply(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    x=limit(x,0,1-1/zoom);y=limit(y,0,1-1/zoom)
    if(zoom>1)cam.setViewOffset(w,h,x*w,y*h,w/zoom,h/zoom)
    else{cam.clearViewOffset();drag=false}
    pan.setAttribute('aria-pressed',String(drag))
    canvas.style.cursor=drag?'grab':'crosshair'
    plus.disabled=zoom>=maximum()
    fit.disabled=minus.disabled=pan.disabled=zoom===1
    fit.textContent=Number(zoom.toFixed(1))+'×'
  }
  function maximum(){
    const short=Math.min(canvas.clientWidth,Math.max(120,canvas.clientHeight-200))
    return limit(Math.ceil(38*Math.max(cols,rows)/short),4,48)
  }
  function magnify(z,cx=.5,cy=.5){
    z=limit(z,1,maximum())
    x+=cx/zoom-cx/z;y+=cy/zoom-cy/z;zoom=z
    apply()
  }
  plus.onclick=()=>magnify(zoom*2)
  minus.onclick=()=>magnify(zoom/2)
  fit.onclick=()=>magnify(1)
  pan.onclick=()=>{
    drag=!drag;apply()
    api.toast(drag?'拖动底板，再点一次平移键继续拼':'可以选豆子了')
  }
  // 第二根手指按下前先等一次移动，避免双指缩放被当成一次落豆。
  function pinchInfo(){
    const [a,b]=touches.values(),r=canvas.getBoundingClientRect()
    return {cx:((a.clientX+b.clientX)/2-r.left)/r.width,cy:((a.clientY+b.clientY)/2-r.top)/r.height,
      d:Math.max(4,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
  }
  function input(e){
    e.stopImmediatePropagation();e.preventDefault()
    if(e.type==='wheel'){
      const r=canvas.getBoundingClientRect()
      magnify(zoom*Math.exp(-e.deltaY*.002),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
      return
    }
    const id=e.pointerId
    if(e.type==='pointerdown'){
      if(e.button!==0&&e.button!==1||touches.size>=2)return
      canvas.setPointerCapture?.(id);touches.set(id,e)
      if(touches.size===2){
        if(press?.started)actions.end(null)
        press=null;pinch=pinchInfo()
      }else{
        const forced=drag||e.button===1||e.shiftKey
        press={e,x,y,forced,pan:forced||zoom>1&&actions.canPan?.(e),moved:false,started:false}
        if(!press.pan&&e.pointerType!=='touch'){actions.down(e);press.started=true}
      }
      return
    }
    if(!touches.has(id))return
    if(e.type==='pointermove'){
      touches.set(id,e)
      if(pinch){
        const next=pinchInfo()
        x+=(pinch.cx-next.cx)/zoom;y+=(pinch.cy-next.cy)/zoom
        magnify(zoom*next.d/pinch.d,next.cx,next.cy);pinch=next
      }else if(press){
        const dx=press.e.clientX-e.clientX,dy=press.e.clientY-e.clientY
        if(!press.moved&&Math.hypot(dx,dy)<3)return
        press.moved=true
        if(press.pan){
          x=press.x+dx/canvas.clientWidth/zoom;y=press.y+dy/canvas.clientHeight/zoom
          apply()
        }else{
          if(!press.started){actions.down(press.e);press.started=true}
          actions.move?.(e)
        }
      }
      return
    }
    if(press){
      const release=e.type==='pointerup'
      if(release&&!press.started&&!press.forced&&(!press.pan||!press.moved)){
        actions.down(press.e);press.started=true
      }
      if(press.started)actions.end(release?e:null)
    }
    touches.delete(id);press=pinch=null
    if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)
  }
  const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','wheel']
  for(const event of events)canvas.addEventListener(event,input,{capture:true,passive:false})
  apply()
  return {
    dispose(){
      for(const event of events)canvas.removeEventListener(event,input,true)
      for(const id of touches.keys())if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)
      cam.clearViewOffset();canvas.style.cursor=before;nav.remove()
    }
  }
}

// 在倾斜的真实机器底板上做拾取，编辑副本不改动工坊的草稿。
export function boardTool(kit,api,cam,canvas,scene,copy){
  const b=kit.board,rows=copy.length,cols=copy[0].length
  const {cell,center,down}=boardPicker(b,cam,canvas,cols,rows)
  const ring=new T.Mesh(new T.TorusGeometry(b.step*.537,b.step*.062,8,24),new T.MeshBasicMaterial({color:0xffad25,depthTest:false,transparent:true}))
  ring.rotation.x=b.tilt;ring.renderOrder=20;ring.visible=false
  scene.add(ring)
  let selected=null,held=null,navigation=null
  const history=[]
  // 选中的豆子套一个细圈，空格也能当作移动目标。
  function choose(p){
    selected=p;ring.visible=!!p
    if(!p)return
    ring.position.copy(center).addScaledVector(down,(p.y-(rows-1)/2)*b.step)
    ring.position.x+=(p.x-(cols-1)/2)*b.step
  }
  // 成对交换，因此库存和颜色用量不会改变。
  function swap(a,c){
    const old=copy[a.y][a.x]
    copy[a.y][a.x]=copy[c.y][c.x];copy[c.y][c.x]=old
    b.swap(a,c,copy)
    api.sound('bead');choose(null)
  }
  function downAt(e){
    const p=cell(e)
    if(!p)return
    held=p
    if(!selected&&copy[p.y][p.x]!=null)choose(p)
  }
  function upAt(e){
    if(!held)return
    const p=cell(e);held=null
    if(!p||!selected)return
    if(p.x===selected.x&&p.y===selected.y)return
    if(!api.boardOK(p.x,p.y,cols,rows,tool.shape)){api.toast('这个位置在底板外');return}
    history.push([selected,p]);swap(selected,p)
  }
  function clear(){
    held=null;choose(null)
    navigation?.dispose();navigation=null
  }
  const tool={shape:'square',downAt,upAt,clear,
    zoomIn(){
      if(navigation)return
      navigation=boardNavigator(canvas.parentElement,api,cam,canvas,cols,rows,{
        down:downAt,end(e){if(e)upAt(e);else held=null}
      })
    },
    undo(){if(history.length)swap(...history.pop());else api.toast('还没有移动过豆子')},
    dispose(){clear();scene.remove(ring);ring.geometry.dispose();ring.material.dispose()}}
  return tool
}
