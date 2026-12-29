import * as THREE from 'three'
import './preview.css'

// 只取有豆子的范围，预览单颗拼豆时也能看清纹理。
function measure(d) {
  let minX=Infinity,minY=Infinity,maxX=-1,maxY=-1
  const dots=[]
  for(const [y,row] of (d?.grid||[]).entries()) for(const [x,id] of row.entries()) {
    if(!Number.isInteger(id)||id<0) continue
    minX=Math.min(minX,x)
    minY=Math.min(minY,y)
    maxX=Math.max(maxX,x)
    maxY=Math.max(maxY,y)
    dots.push({x,y,id})
  }
  return {dots,minX,minY,w:maxX-minX+1,h:maxY-minY+1}
}

// 俯视时的亮边、内孔和外侧暗面，优先在小画布里一次画好。
function sprite(color,px) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=px
  const ctx=canvas.getContext('2d')
  ctx.scale(px/100,px/100)
  const disc=(x,y,r,c)=>{
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fillStyle=c
    ctx.fill()
  }
  disc(50,52,47.8,color)
  disc(50,52,47.8,'#5729105c')
  disc(50,47,46.6,color)
  const shine=ctx.createRadialGradient(31,16,3,41,42,53)
  shine.addColorStop(0,'#ffffffaa')
  shine.addColorStop(.58,'#ffffff10')
  shine.addColorStop(1,'#4c211a2d')
  disc(50,47,46.6,shine)
  disc(50,48,20,'#fff7')
  disc(50,46,19,color)
  disc(50,46,19,'#3916108c')
  ctx.globalCompositeOperation='destination-out'
  disc(50,50,14,'black')
  return canvas
}

// 输出透明底缩略图，格子的方向与工坊和图纸保持一致。
export function thumb(d,px=280,colors=[]) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.round(px)
  const ctx=canvas.getContext('2d')
  const {dots,minX,minY,w,h}=measure(d)
  if(dots.length) {
    const step=px/Math.max(w,h),ox=(px-w*step)/2,oy=(px-h*step)/2
    // 图标中细于两像素的豆子先按原始网格合成，缩小后仍能看清颜色分布。
    if(step<2.5){
      const plane=document.createElement('canvas')
      plane.width=w;plane.height=h
      const ink=plane.getContext('2d')
      for(const {x,y,id} of dots){
        ink.fillStyle=colors[id]||'#edb098'
        ink.fillRect(x-minX,y-minY,1,1)
      }
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(plane,ox,oy,w*step,h*step)
      return canvas.toDataURL('image/png')
    }
    const cache=new Map()
    for(const {x,y,id} of dots) {
      if(!cache.has(id)) cache.set(id,sprite(colors[id]||'#edb098',Math.min(512,Math.max(60,Math.ceil(step*1.5)))))
      ctx.drawImage(cache.get(id),ox+(x-minX)*step,oy+(y-minY)*step,step,step)
    }
  }
  return canvas.toDataURL('image/png')
}

// 从圆角纵剖面旋转出空心豆粒，孔壁稍暗，凸缘保留高光。
function beadGeometry(count) {
  const profile=[
    [.495,-.278, .84],[.495,.278,.84],[.486,.319,.91],[.456,.352,.99],
    [.412,.37,1],[.235,.37,1],[.191,.358,.98],[.162,.322,.82],
    [.154,.28,.62],[.154,-.28,.49],[.162,-.322,.76],[.191,-.358,.96],
    [.235,-.37,1],[.412,-.37,1],[.456,-.352,.97],[.486,-.319,.87],[.495,-.278,.84]
  ]
  const segments=count>1200?12:count>400?16:count>100?24:36
  const geometry=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),segments)
  geometry.rotateX(Math.PI/2)
  const shades=[]
  for(let i=0;i<=segments;i++) for(const [,,brightness] of profile) shades.push(brightness,brightness,brightness)
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(shades,3))
  return geometry
}

// 所有豆子共用一份网格和材质，每一颗只提交自己的位置、颜色。
function view3D(canvas,shape,palette) {
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'low-power'})
  if(!context) return null
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
  renderer.setClearColor(0,0)
  const scene=new THREE.Scene()
  const {dots,w,h,minX,minY}=shape
  const extent=Math.hypot(w,h)+2
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,extent*4)
  camera.position.z=extent*2
  // 高密度画板把内孔和边缘的圆角画进端面，侧壁仍有真实厚度。
  const dense=dots.length>4096
  const geometry=dense?new THREE.CylinderGeometry(.494,.494,.68,8).rotateX(Math.PI/2):beadGeometry(dots.length)
  const material=new THREE.MeshStandardMaterial({roughness:.42,metalness:.012,vertexColors:!dense})
  if(dense){
    const uv=geometry.attributes.uv
    for(let i=0;i<18;i++)uv.setXY(i,.5,.82)
    const map=new THREE.CanvasTexture(sprite('#ffffff',96))
    map.colorSpace=THREE.SRGBColorSpace
    material.map=map
    material.alphaTest=.32
  }
  const beads=new THREE.InstancedMesh(geometry,material,dots.length)
  const color=new THREE.Color(), matrix=new THREE.Matrix4()
  dots.forEach(({x,y,id},i)=>{
    beads.setMatrixAt(i,matrix.makeTranslation(x-minX-(w-1)*.5,(h-1)*.5-(y-minY),0))
    beads.setColorAt(i,color.set(palette[id]||'#edb098'))
  })
  scene.add(beads)
  scene.add(new THREE.HemisphereLight(0xfffbef,0xffddcf,1.76))
  for(const [x,y,z,c,power] of [[-4,7,7,0xfff2d8,2.22],[6,1,3,0xd8edff,1.12],[-3,3,-3,0xfff7ed,1.5]]) {
    const light=new THREE.DirectionalLight(c,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  let lastW=0,lastH=0
  return {
    // 只在尺寸、视角或缩放变化时绘制一帧。
    draw(width,height,pose) {
      if(lastW!==width||lastH!==height) {
        renderer.setSize(width,height,false)
        lastW=width
        lastH=height
      }
      const unit=Math.min(width/(w+.65),height/(h+.65))*.87*pose.zoom
      camera.left=-width/(2*unit)
      camera.right=-camera.left
      camera.top=height/(2*unit)
      camera.bottom=-camera.top
      camera.updateProjectionMatrix()
      beads.rotation.set(pose.x,pose.y,0,'YXZ')
      beads.position.set(pose.u/unit,-pose.v/unit,0)
      renderer.render(scene,camera)
    },
    // 关闭预览时，把显存和浏览器持有的绘图上下文一并归还。
    dispose() {
      beads.dispose()
      geometry.dispose()
      material.map?.dispose()
      material.dispose()
      renderer.dispose()
      if(!context.isContextLost()) renderer.forceContextLoss()
    }
  }
}

let closePrevious=null

// 预览只读，拖动旋转、双指缩放和切换模式都不会改动图案。
export function preview(d,api) {
  const shape=measure(d)
  if(!shape.dots.length) {
    api.toast('先放一颗拼豆，再来看效果吧')
    return
  }
  closePrevious?.()
  const before=document.activeElement
  const sheet=document.createElement('div')
  sheet.className='pv-shade'
  const ico=(key,size=21)=>api.icon(key,size)
  const circle=(key,name,label)=>`<button class="btn circle" type="button" data-pv="${key}" title="${label}" aria-label="${label}">${ico(name)}</button>`
  sheet.innerHTML=`<section class="pv-sheet" role="dialog" aria-modal="true" aria-label="作品预览">
    <header><div><h2>${api.esc(d.name||'我的作品')}</h2><small>${d.grid[0].length} × ${d.grid.length} 格　·　${shape.dots.length} 颗豆子</small></div>${circle('close','close','关闭预览')}</header>
    <div class="pv-stage" tabindex="0" aria-label="拖动旋转作品，滚轮或双指缩放">
      <div class="pv-flat"><img alt="平面拼豆" draggable="false" src="${thumb(d,920,api.colors)}"></div>
      <canvas aria-label="立体拼豆"></canvas>
      <div class="pv-zoom" aria-live="polite">100%</div>
    </div>
    <div class="pv-controls"><div class="pv-modes">
      <button type="button" data-pv="flat">${ico('grid',18)} 平面</button>
      <button type="button" data-pv="solid">${ico('box',19)} 立体</button>
    </div><div class="pv-tools">${circle('minus','minus','缩小')}${circle('reset','rotate','回到原位')}${circle('plus','plus','放大')}</div></div>
    <div class="pv-hint" aria-live="polite"></div>
  </section>`
  document.body.append(sheet)
  const get=q=>sheet.querySelector(q), control=k=>get('[data-pv="'+k+'"]')
  const stage=get('.pv-stage'),canvas=get('canvas'),flat=get('.pv-flat')
  const points=new Map()
  const init=()=>({x:-.42,y:-.305,u:0,v:0,zoom:1})
  let pose=init(), model=null, solid=true, frame=0, closed=false
  const limit=(v,a,b)=>Math.max(a,Math.min(v,b))
  const observer=new ResizeObserver(redraw)
  observer.observe(stage)

  // WebGL 不可用或丢失时自动切换到可缩放的平面图。
  function switchMode(wantSolid) {
    solid=wantSolid && !!model
    control('solid').disabled=!model
    control('solid').setAttribute('aria-pressed',String(solid))
    control('flat').setAttribute('aria-pressed',String(!solid))
    get('.pv-hint').textContent=solid?'拖动旋转，双指或滚轮缩放':'拖动平移，双指或滚轮缩放'+(!model?' · 当前设备显示平面预览':'')
    flat.hidden=solid
    canvas.hidden=!solid
    pose=init()
    points.clear()
    redraw()
  }
  // 合并一帧内的连续手势，平面和立体只绘制当前可见的一种。
  function redraw() {
    if(frame||closed) return
    frame=requestAnimationFrame(()=>{
      frame=0
      const w=stage.clientWidth,h=stage.clientHeight
      if(!w||!h||closed) return
      const reach=Math.max(.47,(pose.zoom-.4)*.5)
      pose.u=limit(pose.u,-w*reach,w*reach)
      pose.v=limit(pose.v,-h*reach,h*reach)
      get('.pv-zoom').textContent=Math.round(pose.zoom*100)+'%'
      control('plus').disabled=pose.zoom>=4
      control('minus').disabled=pose.zoom<=.5
      if(solid) model.draw(w,h,pose)
      else flat.style.transform=`translate(${pose.u}px,${pose.v}px) scale(${pose.zoom})`
    })
  }
  // 鼠标和触屏共用缩放范围。
  function zoom(factor) {
    pose.zoom=limit(pose.zoom*factor,.5,4)
    redraw()
  }
  // 退出时移除监听并把焦点还给原来的按钮。
  function close() {
    if(closed) return
    closed=true
    closePrevious=null
    document.removeEventListener('keydown',keyed,true)
    cancelAnimationFrame(frame)
    observer.disconnect()
    sheet.remove()
    model?.dispose()
    before?.focus?.({preventScroll:true})
  }
  // 方向键转动，Tab 只在弹层内切换。
  function keyed(e) {
    if(e.key==='Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if(e.key==='Tab') {
      const items=[...sheet.querySelectorAll('button:not(:disabled),[tabindex="0"]')]
      const i=items.indexOf(document.activeElement)
      e.preventDefault()
      items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus()
    } else if(e.key.startsWith('Arrow')) {
      e.preventDefault()
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
      const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
      if(solid) {pose.y+=dx*.14;pose.x+=dy*.14}
      else {pose.u+=dx*15;pose.v+=dy*15}
      redraw()
    }
  }
  sheet.addEventListener('click',e=>{
    if(e.target===sheet) return close()
    const key=e.target.closest('[data-pv]')?.dataset.pv
    if(key==='close') close()
    if(key==='flat'||key==='solid') switchMode(key==='solid')
    if(key==='minus'||key==='plus') zoom(key==='plus'?1.25:.8)
    if(key==='reset') {pose=init();redraw()}
  })
  stage.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-limit(e.deltaY,-150,150)*.0028))
  },{passive:false})
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>=2) return
    stage.setPointerCapture(e.pointerId)
    points.set(e.pointerId,[e.clientX,e.clientY])
  })
  stage.addEventListener('pointermove',e=>{
    const old=points.get(e.pointerId)
    if(!old) return
    const dx=e.clientX-old[0],dy=e.clientY-old[1]
    const other=[...points.values()].find(v=>v!==old)
    if(other) {
      const initial=Math.hypot(old[0]-other[0],old[1]-other[1])
      if(initial>5) zoom(Math.hypot(e.clientX-other[0],e.clientY-other[1])/initial)
      pose.u+=dx/2
      pose.v+=dy/2
    } else if(!solid||e.shiftKey) {
      pose.u+=dx
      pose.v+=dy
    } else {
      pose.x+=dy*.0105
      pose.y+=dx*.0105
    }
    points.set(e.pointerId,[e.clientX,e.clientY])
    redraw()
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,e=>points.delete(e.pointerId))
  canvas.addEventListener('webglcontextlost',()=>{
    if(closed) return
    model?.dispose()
    model=null
    switchMode(false)
  })
  closePrevious=close
  document.addEventListener('keydown',keyed,true)
  control('close').focus({preventScroll:true})
  try {model=view3D(canvas,shape,api.colors)} catch {model=null}
  switchMode(true)
  return close
}
