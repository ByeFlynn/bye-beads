import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import './desk.css'

// 网格单独复制，撤销和上次存档不会跟着这笔一起变化。
function copy(grid){return grid.map(row=>row.slice())}

// 沿着圆润的剖面旋一圈，孔壁向下渐暗，俯视也能看出豆子的厚度。
function beadGeometry(size,segments){
  const points=[[.426,0,.58],[.487,.06,.84],[.487,.572,.94],[.466,.621,1],[.409,.649,1],[.234,.649,.96],[.195,.615,.65],[.174,.565,.42],[.174,.004,.25],[.426,0,.34]]
  const g=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r*size,z*size)),segments).rotateX(Math.PI/2)
  const tones=[]
  for(let i=0;i<=segments;i++)for(const [,,v] of points)tones.push(v,v,v)
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  return g
}

// 板面上印浅格线和柱子的接触阴影，四格一分组便于数格子。
function surface(d,cols,rows){
  const paper=document.createElement('canvas'),unit=Math.min(64,Math.floor(1536/Math.max(cols,rows)))
  paper.width=cols*unit;paper.height=rows*unit
  const ctx=paper.getContext('2d'),map=new T.CanvasTexture(paper)
  map.colorSpace=T.SRGBColorSpace
  // 把底稿等比缩放到网格内，和完整画板沿用同一份透明度。
  function draw(img){
    const {width:w,height:h}=paper
    ctx.fillStyle='#fff7e7';ctx.fillRect(0,0,w,h)
    if(img){
      const k=Math.min(w/img.width,h/img.height),a=img.width*k,b=img.height*k
      ctx.globalAlpha=d.referenceOpacity??.47
      ctx.drawImage(img,(w-a)/2,(h-b)/2,a,b);ctx.globalAlpha=1
    }
    for(let i=0;i<=Math.max(cols,rows);i++){
      ctx.fillStyle=i%4?'#cda87852':'#b78a5568'
      const t=i%4?1:2
      ctx.fillRect(i*unit-t/2,0,t,h);ctx.fillRect(0,i*unit-t/2,w,t)
    }
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=(i+.54)*unit,y=(j+.565)*unit
      const g=ctx.createRadialGradient(x,y,0,x,y,.292*unit)
      g.addColorStop(0,'#8f4e1c9e');g.addColorStop(1,'#8f4e1c00')
      ctx.fillStyle=g;ctx.fillRect(i*unit,j*unit,unit,unit)
    }
    map.needsUpdate=true
  }
  draw()
  if(d.referenceOpacity!==0&&/^data:image\/(png|jpeg|webp);base64,/.test(d.reference||'')){
    const img=new Image()
    img.onload=()=>draw(img)
    map.addEventListener('dispose',()=>{img.onload=null})
    img.src=d.reference
  }
  return map
}

// 共享主场景的相机和画布，桌面只拥有这一块活动板和自己的工具栏。
export function mountDesk(host,api,room,canvas,camera,exit){
  const {desk}=room,{icon,colors}=api
  const d=api.state.draft?{...api.state.draft,grid:copy(api.state.draft.grid)}:{
    name:'我的拼豆',category:'原创',source:'原创',createdAt:Date.now(),
    grid:Array.from({length:16},()=>Array(16).fill(null))
  }
  if(!api.state.draft)api.setDraft({...d,grid:copy(d.grid)})
  const rows=d.grid.length,cols=d.grid[0].length,total=cols*rows
  const size=Math.min((desk.width-.104)/cols,(desk.depth-.104)/rows)
  const group=new T.Group()
  group.name='创作中 · 桌面拼豆';group.position.set(...desk.center)
  room.root.add(group);desk.activate(true)

  // 圆角板和定位柱坐在同一张桌子上，柱子的中心就是落豆点。
  function layer(name,geo,mat,z=0,instances=0){
    const mesh=instances?new T.InstancedMesh(geo,mat,instances):new T.Mesh(geo,mat)
    mesh.position.z=z;mesh.name=name
    mesh.receiveShadow=true
    group.add(mesh);return mesh
  }
  const base=layer('奶油底板',new RoundedBoxGeometry(desk.width,desk.depth,.071,3,.035),new T.MeshStandardMaterial({color:'#fff1d8'}),-.0355)
  base.castShadow=true
  const map=surface(d,cols,rows)
  layer('辅助线与参考底稿',new T.PlaneGeometry(cols*size,rows*size),new T.MeshLambertMaterial({map}),.0009)
  const pegs=layer('定位柱',new T.CylinderGeometry(.096*size,.139*size,.28*size,total>800?8:14).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:'#e4c094'}),.14*size,total)
  const beads=layer('空心拼豆',beadGeometry(size,total>1250?10:total>500?14:24),new T.MeshStandardMaterial({vertexColors:true,roughness:.42}),.0013,total)
  beads.castShadow=true;beads.frustumCulled=false;beads.count=0
  beads.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const transform=new T.Matrix4(),ink=new T.Color()
  const lookup=new Int32Array(total),keys=new Int32Array(total),drops=new Map()
  const xOf=i=>(i%cols-(cols-1)*.5)*size
  const yOf=i=>((rows-1)*.5-Math.floor(i/cols))*size
  for(let i=0;i<total;i++)pegs.setMatrixAt(i,transform.makeTranslation(xOf(i),yOf(i),0))
  const marker=layer('当前格',new T.RingGeometry(.388*size,.48*size,32),new T.MeshBasicMaterial({color:'#ff6860',transparent:true,opacity:.86}),.666*size)
  marker.visible=false;marker.receiveShadow=false
  const glow=layer('取色提示圈',new T.RingGeometry(.104,.12,32),new T.MeshBasicMaterial({color:'#fffefa'}))
  glow.visible=false;glow.receiveShadow=false
  let flash=0

  // 只上传有豆子的实例，擦除后用末尾一颗补上空位。
  function position(i,z=0,angle=0){
    transform.makeRotationX(angle).setPosition(xOf(i),yOf(i),z)
    beads.setMatrixAt(lookup[i],transform)
    beads.instanceMatrix.needsUpdate=true
  }
  // 新豆会从指尖落下，旧豆换色时位置不变。
  function place(i,color,delay=null){
    if(lookup[i]<0){
      keys[beads.count]=i;lookup[i]=beads.count++
    }
    beads.setColorAt(lookup[i],ink.set(colors[color]))
    beads.instanceColor.needsUpdate=true
    if(delay!==null){
      drops.set(i,-delay);position(i,Math.min(.27,size*2.3),.21)
    }else position(i)
  }
  // 删除沉在底部的豆子时同时撤销它的落下动画。
  function erase(i){
    const slot=lookup[i],last=--beads.count
    drops.delete(i);lookup[i]=-1
    if(slot===last)return
    const key=keys[last]
    keys[slot]=key;lookup[key]=slot
    beads.getMatrixAt(last,transform);beads.setMatrixAt(slot,transform)
    beads.getColorAt(last,ink);beads.setColorAt(slot,ink)
    beads.instanceMatrix.needsUpdate=beads.instanceColor.needsUpdate=true
  }
  // 打开模板时让最前面的几颗豆子依次落板。
  function rebuild(animate){
    lookup.fill(-1);beads.count=0;drops.clear()
    d.grid.forEach((row,y)=>row.forEach((c,x)=>{
      if(c!=null)place(y*cols+x,c,animate&&beads.count<6?beads.count*.045:null)
    }))
  }
  rebuild(true)

  const ui=document.createElement('div'),controller=new AbortController()
  const {signal}=controller
  const actions=[['exit','arrowLeft','离开桌面'],['pen','pencil','放豆'],['erase','eraser','擦除'],['undo','undo','撤销'],['tools','shapes','完整工具'],['send','arrowRight','去拼豆工坊']]
  ui.className='dk-ui'
  ui.innerHTML=`<div class="dk-control" role="group" aria-label="桌面工具">
    ${actions.map(([id,key,text])=>`<button type="button" data-dk="${id}" title="${text}" aria-label="${text}">${icon(key,20)}<span>${text}</span></button>`).join('')}
    <div class="dk-status"><b></b><small></small></div>
  </div>
  <div class="dk-tray"><button class="dk-prev" aria-label="前面的颜色">${icon('arrowLeft',18)}</button>
    <div class="dk-palette" role="group" aria-label="选择拼豆颜色">${colors.map((c,i)=>`<button class="dk-bead" style="--dk-color:${c}" aria-label="${i+1} 号色" title="${i+1} 号色" data-color="${i}"></button>`).join('')}</div>
    <button class="dk-next" aria-label="后面的颜色">${icon('arrowRight',18)}</button>
  </div>`
  host.appendChild(ui)
  const get=q=>ui.querySelector(q),action=id=>get('[data-dk="'+id+'"]')
  const palette=get('.dk-palette'),swatches=palette.children
  get('.dk-status b').textContent=d.name||'我的拼豆'
  let color=2,rubber=false,active=null,last=-1,before=null,lastSound=-1000,disposed=false
  const history=[],oldTouch=canvas.style.touchAction,oldCursor=canvas.style.cursor
  canvas.style.touchAction='none';canvas.style.cursor='crosshair'

  // 换颜色时自动切回放豆，按钮和悬停圈同步提示。
  function select(i,eraseMode=false){
    swatches[color].setAttribute('aria-pressed','false')
    color=i;rubber=eraseMode
    swatches[i].setAttribute('aria-pressed',String(!rubber))
    action('pen').setAttribute('aria-pressed',String(!rubber))
    action('erase').setAttribute('aria-pressed',String(rubber))
    marker.material.color.set(rubber?'#854c31':colors[color])
  }
  // 作品信息只用纯文本，避免把用户输入当成标签。
  function status(){
    action('undo').disabled=!history.length
    get('.dk-status small').textContent=cols+' × '+rows+' · '+beads.count+' 颗'
  }
  select(color);status()

  // 把指尖射线换到板面坐标，斜视、缩放和高分屏下都使用真实画布边界。
  const pointer=new T.Vector2(),ray=new T.Raycaster(),inverse=new T.Matrix4(),hit=new T.Vector3()
  const plane=new T.Plane(new T.Vector3(0,0,1),0)
  function cell(e){
    const r=canvas.getBoundingClientRect()
    pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
    camera.updateMatrixWorld();group.updateWorldMatrix(true,false)
    ray.setFromCamera(pointer,camera)
    ray.ray.applyMatrix4(inverse.copy(group.matrixWorld).invert())
    if(!ray.ray.intersectPlane(plane,hit))return -1
    const x=Math.floor(hit.x/size+cols*.5),y=Math.floor(rows*.5-hit.y/size)
    return x>=0&&x<cols&&y>=0&&y<rows?y*cols+x:-1
  }
  // 料盒比底板高，按实际高度与鼠标射线相交，避免斜视时点错颜色。
  function well(){
    const r=ray.ray
    for(const pt of desk.wells){
      r.at((pt.z-r.origin.z)/r.direction.z,hit)
      const x=hit.x-pt.x,y=hit.y-pt.y
      if(pt.tray?Math.abs(x)<.176&&Math.abs(y)<.162:x*x+y*y<.014)return pt
    }
  }
  // 从桌上的彩豆盒或调色盘直接选色，亮一下圆圈提示已经拿好。
  function sample(pt){
    flash=.35;glow.visible=true
    glow.position.set(pt.x,pt.y,pt.z+(pt.tray?.074:.012))
    glow.scale.setScalar(pt.tray?1.32:1)
    select(pt.id)
    swatches[pt.id].scrollIntoView({behavior:'smooth',block:'nearest',inline:'nearest'})
    api.sound('bead')
  }
  // 一笔只备份一次，连着拖动也能整笔撤销。
  function paint(i){
    const y=Math.floor(i/cols),x=i%cols,c=rubber?null:color
    if(d.grid[y][x]===c)return
    if(!before)before=copy(d.grid)
    d.grid[y][x]=c
    if(c==null)erase(i)
    else place(i,c,0)
    const now=performance.now()
    if(now-lastSound>54){api.sound('bead');lastSound=now}
  }
  // 手指移动得很快时补齐中间经过的格，离开板子后不跨空白连线。
  function stroke(i){
    if(i===last)return
    if(i>=0){
      if(last<0)paint(i)
      else{
        const x=last%cols,y=Math.floor(last/cols)
        const dx=i%cols-x,dy=Math.floor(i/cols)-y,n=Math.max(Math.abs(dx),Math.abs(dy))
        for(let j=1;j<=n;j++)paint(Math.round(y+dy*j/n)*cols+Math.round(x+dx*j/n))
      }
      status()
    }
    last=i
  }
  // 保存独立快照，避免后续落豆影响已送到拼豆工坊的数据。
  function save(){api.setDraft({...d,grid:copy(d.grid)})}
  // 抬手、被系统打断或切到其他工具时都保存这一笔。
  function commit(e){
    if(active==null||e?.pointerId!=null&&active!==e.pointerId)return
    if(e?.type==='pointerup')stroke(cell(e))
    const id=active
    last=-1;active=null;marker.visible=false
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    if(before){
      history.push(before);before=null
      if(history.length>40)history.shift()
      status();save()
    }
  }
  // 只接管板内开始的一笔，第二根手指不会抢走画笔。
  function start(e){
    if(active!=null||e.button!==0)return
    const i=cell(e)
    if(i<0){
      const pt=well()
      if(pt){e.preventDefault();e.stopPropagation();sample(pt)}
      return
    }
    e.preventDefault();e.stopPropagation()
    active=e.pointerId;canvas.setPointerCapture(active);marker.visible=false;stroke(i)
  }
  // 鼠标移入时提示落点，触屏只在按下以后绘制。
  function move(e){
    if(active!==null&&e.pointerId!==active)return
    const i=cell(e)
    if(active!==null){e.preventDefault();stroke(i);return}
    canvas.style.cursor=i>=0?'crosshair':well()?'pointer':'default'
    marker.visible=e.pointerType==='mouse'&&i>=0
    if(marker.visible){marker.position.x=xOf(i);marker.position.y=yOf(i)}
  }
  canvas.addEventListener('pointerdown',start,{signal})
  canvas.addEventListener('pointermove',move,{signal})
  canvas.addEventListener('pointerleave',()=>{marker.visible=false},{signal})
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,commit,{signal})
  window.addEventListener('blur',commit,{signal})
  window.addEventListener('pagehide',commit,{signal})

  // 横屏手机把色盘竖起来，翻页按钮也按同一方向滚动。
  function slide(delta,smooth=true){
    const vertical=palette.scrollHeight>palette.clientHeight+2&&palette.scrollWidth<=palette.clientWidth+2
    const step=smooth?delta*(vertical?palette.clientHeight:palette.clientWidth)*.83:delta
    palette.scrollBy({left:vertical?0:step,top:vertical?step:0,behavior:smooth?'smooth':'instant'})
  }
  palette.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
    e.preventDefault();slide(e.deltaY,false)
  },{passive:false,signal})
  get('.dk-prev').onclick=()=>slide(-1)
  get('.dk-next').onclick=()=>slide(1)
  ui.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    commit()
    if(button.dataset.color!==undefined)return select(Number(button.dataset.color))
    switch(button.dataset.dk){
      case 'pen':select(color);break
      case 'erase':select(color,true);break
      case 'undo':
        if(history.length){d.grid=history.pop();rebuild(false);status();save()}
        break
      case 'tools':api.go('studio',{edit:true,panel:true});break
      case 'send':api.submit({...d,grid:copy(d.grid)});break
      case 'exit':exit();break
    }
  },{signal})

  // 先加速落下，再轻弹一次。停稳后不再改实例矩阵。
  function update(time,dt){
    if(flash>0){flash-=dt??.016;glow.visible=flash>0}
    for(const [i,t] of drops){
      const a=t+Math.min(dt??.016,.1)
      if(a>=.256){position(i);drops.delete(i);continue}
      drops.set(i,a)
      if(a<=0)continue
      const p=Math.min(a/.168,1)
      const height=(1-p*p)*Math.min(.27,size*2.3)+size*.205*Math.sin(Math.max(0,a-.168)/.088*Math.PI)
      position(i,height,.21*(1-p))
    }
  }
  // 仅移除桌面占用的资源，保留房间渲染器和原来的装饰板。
  function dispose(){
    if(disposed)return
    disposed=true;commit();controller.abort()
    canvas.style.touchAction=oldTouch;canvas.style.cursor=oldCursor
    ui.remove();group.removeFromParent();map.dispose()
    for(const m of group.children){
      if(m.isInstancedMesh)m.dispose()
      m.geometry.dispose();m.material.dispose()
    }
    desk.activate(false)
  }
  return {update,dispose}
}
