import './editor.css'
import {templates as kits} from './templates.js'

const tools = [['pencil','画笔'],['fill','填充'],['eraser','橡皮'],['eyedropper','取色'],['shapes','印章'],['image','底稿']]
const shapes=[
  ['爱心',['.##.##.','#######','#######','.#####.','..###..','...#...']],
  ['圆形',['..###..','.#####.','#######','#######','#######','.#####.','..###..']],
  ['小猫',['#.....#','##...##','#######','#.#.#.#','###.###','.#####.']],
  ['兔子',['.#...#.','.#...#.','.#...#.','.#####.','#.#.#.#','#######','..###..']],
  ['字母 A',['..#..','.###.','##.##','#####','##.##','##.##']],
  ['字母 B',['####.','##..#','####.','##..#','##..#','####.']],
  ['星星',['...#...','..###..','#######','.#####.','..###..','.#...#.']],
  ['小花',['..###..','..###..','#######','###.###','#######','..###..','..###..']]
]
const sizes=[12,16,24,32,48]
const categoryNames=['全部','动物','植物','节日','字母','头像']

// 只复制将要修改的网格，避免改到上一版或公共模板。
function duplicate(d) {return {...d,grid:d.grid.map(row=>row.slice())}}

// 空格用 null 表示，黑色豆子的编号 0 也是有效颜色。
function blank(w,h) {return Array.from({length:h},()=>Array(w).fill(null))}

// 图纸台和画板共用一套尺寸、颗数信息。
function info(d) {
  return d.grid[0].length+' × '+d.grid.length+'　'+d.grid.flat().filter(c=>c!=null).length+' 颗'
}

// 只解码本机静态图片，不把文件传到网络。
async function readPicture(file) {
  if(!file || file.size>15*1024*1024)throw Error('请选择 15 MB 以内的图片')
  if(!/^image\/(jpeg|png|webp)$/i.test(file.type))throw Error('请选择 JPG、PNG 或 WebP 图片')
  const src=URL.createObjectURL(file)
  try {
    const im=new Image()
    im.src=src
    await im.decode()
    if(!im.naturalWidth || !im.naturalHeight)throw Error()
    return im
  }catch { throw Error('图片没能打开，换一张试试吧') }
  finally { URL.revokeObjectURL(src) }
}

// 按原比例居中缩放，透明像素不铺豆，不拉伸原图。
function contain(ctx,im,w,h) {
  const ratio=Math.min(w/im.naturalWidth,h/im.naturalHeight)
  const dw=im.naturalWidth*ratio, dh=im.naturalHeight*ratio
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(im,(w-dw)/2,(h-dh)/2,dw,dh)
}

// 缩小底稿，限制存储体积，原始文件不会随草稿保存。
function referenceUrl(im) {
  const c=document.createElement('canvas')
  const scale=Math.min(1,560/Math.max(im.naturalWidth,im.naturalHeight))
  c.width=Math.max(1,Math.round(im.naturalWidth*scale))
  c.height=Math.max(1,Math.round(im.naturalHeight*scale))
  contain(c.getContext('2d'),im,c.width,c.height)
  return c.toDataURL('image/webp',.83)
}

// 颜色按人眼对红绿蓝的敏感程度匹配到色卡里最接近的实色。
function samplePhoto(im,w,h,colors) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const ctx=c.getContext('2d')
  contain(ctx,im,w,h)
  const data=ctx.getImageData(0,0,w,h).data
  const palette=colors.map(color=>color.slice(1).match(/../g).map(v=>parseInt(v,16)))
  const grid=blank(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x)
    if(data[i+3]<100)continue
    let best=Infinity
    for(let k=0;k<palette.length;k++){
      const [r,g,b]=palette[k]
      const distance=2*(data[i]-r)**2+4*(data[i+1]-g)**2+3*(data[i+2]-b)**2
      if(distance<best){best=distance;grid[y][x]=k}
    }
  }
  return grid
}

// 连续采样之间补齐格点，快速划过画板也不会断线。
function stroke(x,y,x2,y2,put) {
  const count=Math.max(Math.abs(x-x2),Math.abs(y-y2),1)
  for(let i=0;i<=count;i++)put(Math.round(x+(x2-x)*i/count),Math.round(y+(y2-y)*i/count))
}

// 四向填充，不穿过斜角，也不会递归爆栈。
function flood(grid,x,y,color,put) {
  const initial=grid[y][x]
  if(initial===color)return
  const queue=[[x,y]]
  for(let n=0;n<queue.length;n++){
    const [a,b]=queue[n]
    if(grid[b]?.[a]!==initial)continue
    put(a,b)
    queue.push([a+1,b],[a-1,b],[a,b-1],[a,b+1])
  }
}

// 小面板都在当前房间内打开，按 Esc 或点背景可以回去。
function popup(host,api,title,body) {
  const shade=document.createElement('div')
  shade.className='be-shade'
  shade.innerHTML=`<section class="be-popup" role="dialog" aria-modal="true" aria-label="${api.esc(title)}"><header><b>${api.esc(title)}</b><button class="btn tiny" data-close>收起</button></header>${body}</section>`
  host.append(shade)
  const prior=document.activeElement
  // 关闭面板后把键盘焦点交还给刚才的按钮。
  function close(){shade.remove();if(prior?.isConnected)prior.focus()}
  shade.querySelector('[data-close]').onclick=close
  shade.onclick=e=>{if(e.target===shade)close()}
  shade.onkeydown=e=>{
    if(e.key==='Escape'){e.stopPropagation();close()}
    if(e.key==='Tab'){
      const items=shade.querySelectorAll('button:not(:disabled),input:not(:disabled)')
      if(e.shiftKey && e.target===items[0]){e.preventDefault();items[items.length-1].focus()}
      if(!e.shiftKey && e.target===items[items.length-1]){e.preventDefault();items[0].focus()}
    }
  }
  shade.querySelector('[data-close]').focus()
  return {el:shade,close}
}

// 新建和导入共用尺寸选择；导入时随尺寸实时换算拼豆预览。
function startPattern(host,api,upload) {
  const {el,close}=popup(host,api,upload?'图片变拼豆':'新建小画板',`
    ${upload?`<input class="be-file" type="file" accept="image/png,image/jpeg,image/webp">
    <button class="be-photo" type="button"><span>${api.icon('upload',32)}<strong>选一张图片</strong><small>仅在这台设备上处理</small></span></button>`:''}
    <div class="be-presets">${sizes.map(n=>`<button class="be-pill" data-n="${n}">${n}×${n}</button>`).join('')}</div>
    <div class="be-dims"><label>宽 <input type="number" min="8" max="48" value="${upload?32:16}" inputmode="numeric"></label><span>×</span><label>高 <input type="number" min="8" max="48" value="${upload?32:16}" inputmode="numeric"></label></div>
    <p class="be-hint">每边可以放 8 到 48 颗豆子</p>
    <button class="btn primary be-accept">${api.icon('pencil')} 开始创作</button>`)
  const [width,height]=el.querySelectorAll('.be-dims input')
  const action=el.querySelector('.be-accept'), photo=el.querySelector('.be-photo')
  let im=null,grid,name=upload?'我的图片':'我的小作品',loading=false
  // 尺寸没填完时先禁用提交，避免误生成空数组。
  function update(){
    const w=+width.value,h=+height.value
    const valid=[w,h].every(n=>Number.isInteger(n)&&n>=8&&n<=48)
    el.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('on',+b.dataset.n===w&&w===h))
    action.disabled=!valid||loading||(upload&&!im)
    if(action.disabled)return
    grid=im?samplePhoto(im,w,h,api.colors):blank(w,h)
    if(im) {
      photo.innerHTML=`<img alt="拼豆预览" src="${api.thumb({name,grid},260)}"><small>换张图片 · ${info({grid})}</small>`
      if(!grid.some(row=>row.some(v=>v!==null)))action.disabled=true
    }
  }
  el.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{width.value=height.value=b.dataset.n;update()})
  width.oninput=height.oninput=update
  if(upload){
    const file=el.querySelector('.be-file')
    photo.onclick=()=>file.click()
    file.onchange=async()=>{
      const f=file.files[0]
      if(!f)return
      file.value=''
      loading=true;photo.disabled=true;update()
      try{im=await readPicture(f);name=f.name.replace(/\.[^.]+$/,'').slice(0,20)||'我的图片'}
      catch(e){api.toast(e.message)}
      finally {loading=false;photo.disabled=false;if(el.isConnected)update()}
    }
  }
  action.onclick=()=>{
    if(action.disabled)return
    close()
    const d={name,grid,category:upload?'图片':'自由创作',source:upload?'图片导入':'原创'}
    if(im){d.reference=referenceUrl(im);d.referenceOpacity=0}
    api.openDesign(d)
  }
  update()
}

// 把未完成的图案收在草稿本，换图时仍能继续画。
function sketchbook(host,api){
  const {el,close}=popup(host,api,'我的草稿本','<div class="be-archive-list"></div>')
  const list=el.querySelector('.be-archive-list')
  // 删除、重新打开草稿后统一更新列表。
  function paint(){
    const drafts=[api.state.draft,...api.state.archive].filter(Boolean)
    list.innerHTML=drafts.map((d,i)=>`<div class="be-draft-item"><button class="be-reopen"><img alt="" src="${api.thumb(d,128)}"><span><b>${api.esc(d.name)}</b><small>${i?'':'当前 · '}${info(d)}</small></span></button><button class="be-remove" aria-label="删除草稿">${api.icon('trash',19)}</button></div>`).join('')||'<p class="be-hint">到画板放上第一颗豆，草稿就会留在这里。</p>'
    list.querySelectorAll('.be-draft-item').forEach((row,i)=>{
      const d=drafts[i]
      row.querySelector('.be-reopen').onclick=()=>{
        close()
        if(d!==api.state.draft){
          const old=api.state.draft
          api.state.archive=api.state.archive.filter(v=>v!==d)
          if(old)api.state.archive.unshift(old)
          api.state.plate=null
          api.setDraft(d)
        }
        api.go('studio',{edit:true})
      }
      row.querySelector('.be-remove').onclick=async()=>{
        if(!await api.confirm('删除这张草稿？','已定型的作品会保留，删除的草稿无法恢复。','删除草稿'))return
        if(d===api.state.draft){
          api.state.draft=api.state.archive.shift()||null
          api.state.plate=null
        }else api.state.archive=api.state.archive.filter(v=>v!==d)
        api.save();api.go('studio')
      }
    })
  }
  paint()
}

// 图纸台先放最近一次草稿，所有图纸载入时都会复制一份。
function library(root,api){
  const d=api.state.draft
  root.innerHTML=`<section class="be-library">
    <div class="be-start">
      ${d?`<button class="be-resume"><img alt="" src="${api.thumb(d,160)}"><span><strong>继续创作</strong><small>${api.esc(d.name||'我的小作品')}</small></span>${api.icon('arrowRight')}</button>`:''}
      <button class="be-new"><i>${api.icon('plus',30)}</i><span><strong>自由创作</strong><small>从空白画板开始</small></span></button>
      <button class="be-upload"><i>${api.icon('image',30)}</i><span><strong>图片变拼豆</strong><small>上传照片或画作</small></span></button>
    </div>
    <div class="be-list-title"><h2>乐园图纸 <button class="btn tiny be-archive">${api.icon("book",17)}草稿本</button></h2><nav>${categoryNames.map(c=>`<button class="be-pill">${c}</button>`).join('')}</nav></div>
    <div class="be-cards"></div>
  </section>`
  const host=root.firstElementChild
  const templates=api.templates?.length?api.templates:kits
  const cache=new Map()
  // 分类切换复用缩略图，不重复绘制。
  function show(category){
    host.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('on',b.textContent===category);b.setAttribute('aria-pressed',b.textContent===category)})
    const items=templates.filter(t=>category==='全部'||t.category===category)
    const cards=host.querySelector('.be-cards')
    cards.innerHTML=items.map((t,i)=>{
      if(!cache.has(t.id))cache.set(t.id,api.thumb(t,240))
      return `<button class="be-card" data-index="${i}"><span><img src="${cache.get(t.id)}" alt=""></span><b>${api.esc(t.name)}</b><small>${info(t)}</small></button>`
    }).join('')
    cards.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>api.openDesign(duplicate(items[i])))
  }
  host.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.textContent))
  if(d)host.querySelector('.be-resume').onclick=()=>api.go('studio',{edit:true})
  host.querySelector('.be-archive').onclick=()=>sketchbook(host,api)
  host.querySelector('.be-new').onclick=()=>startPattern(host,api,false)
  host.querySelector('.be-upload').onclick=()=>startPattern(host,api,true)
  show('全部')
}

// 用一张离屏小画布绘制同色豆，编辑时只需贴到对应格子。
function paintBead(color) {
  const c=document.createElement('canvas')
  c.width=c.height=72
  const ctx=c.getContext('2d')
  // 叠出厚度、亮边和内孔。
  function dot(x,y,r,fill){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
  dot(36,39,33,'#72402338')
  dot(36,37,33,color);dot(36,37,33,'#56251856')
  dot(36,33,32,color)
  const g=ctx.createLinearGradient(4,1,60,68)
  g.addColorStop(0,'#ffffff94');g.addColorStop(.49,'#ffffff03');g.addColorStop(1,'#49323138')
  dot(36,33,32,g)
  dot(36,34,13,'#ffffff72');dot(36,32,12,color);dot(36,32,12,'#381c216e')
  dot(33,28,9,'#3c1d2338')
  return c
}

// 画板入口，草稿编辑过程中始终保留一份独立的工作副本。
export function mountEditor(root,api,params={}) {
  if(!params.edit||!api.state.draft)return library(root,api)
  const d=duplicate(api.state.draft)
  const h=d.grid.length,w=d.grid[0].length
  const icon=api.icon
  const ac=new AbortController()
  const undo=[], redo=[],sprites=new Map()
  if(!Array.isArray(api.state.favoriteColors))api.state.favoriteColors=[]
  const shelf=api.state.favoriteColors=api.state.favoriteColors.filter(i=>Number.isInteger(i)&&i>=0&&i<api.colors.length)
  let tool='pencil',color=2,stamp=0,favoritesOnly=false,move=false
  let ref=null,zoom=1,drag=null,pending=null,frame=0,alive=true,changed=false,serial=0
  root.innerHTML=`<section class="be-editor">
    <header class="be-actions">
      <button class="btn be-home">${icon('grid')}图纸库</button>
      <label class="be-name">${icon('pencil',18)}<input maxlength="24" aria-label="作品名称"></label>
      <span class="be-status" aria-live="polite">自动保存</span>
      <button class="btn be-preview">${icon('eye')}预览</button>
      <button class="btn primary be-next">去拼豆工坊 ${icon('arrowRight',19)}</button>
    </header>
    <div class="be-work">
      <div class="be-tools" role="toolbar" aria-label="拼豆工具">${tools.map(([id,label])=>`<button data-tool="${id}" title="${label}">${icon(id,23)}<span>${label}</span></button>`).join('')}</div>
      <div class="be-stage">
        <div class="be-bar"><span class="be-count"></span>
          <button data-op="undo" aria-label="撤销" title="撤销">${icon('undo',20)}</button>
          <button data-op="redo" aria-label="重做" title="重做">${icon('redo',20)}</button>
          <button data-op="clear" aria-label="清空画板" title="清空画板">${icon('trash',20)}</button>
        </div>
        <div class="be-viewport"><div class="be-inner"><canvas class="be-grid" aria-label="拼豆画板" width="${w*36}" height="${h*36}"></canvas></div></div>
        <div class="be-zoom"><span class="be-using"></span><button data-op="minus" aria-label="缩小">${icon('minus',17)}</button>
          <button data-op="fit" title="恢复默认大小">100%</button><button data-op="plus" aria-label="放大">${icon('plus',17)}</button>
          <button data-op="pan" class="be-pan" hidden>移动</button>
        </div>
      </div>
      <aside class="be-palette"><div class="be-color-top">
        <button class="be-all">全部</button><button class="be-only">${icon('heart',16)}常用</button>
        <button class="be-fav"></button>
      </div><div class="be-colors"></div></aside>
    </div></section>`
  const host=root.firstElementChild
  const $=s=>host.querySelector(s)
  const grid=$('.be-grid'),view=$('.be-viewport'),ctx=grid.getContext('2d')
  const nameInput=$('.be-name input')
  nameInput.value=d.name||'我的小作品'
  const op=k=>$('[data-op="'+k+'"]')

  // 每次动作结束即保存，长笔划和输入名称也会在离开前落盘。
  function persist(){
    if(!changed)return
    d.name=nameInput.value.trim()||'我的小作品'
    const saved=api.setDraft(duplicate(d))
    changed=false
    $('.be-status').textContent=saved===false?'存档空间不足':'已自动保存'
  }
  // 以一整笔为一步撤销，拖动时只保存一次历史快照。
  function begin(){
    if(!pending)pending=d.grid.map(row=>row.slice())
  }
  // 历史长度有限，几十张画布也不会无限累积。
  function finish(){
    if(pending){
      undo.push(pending)
      if(undo.length>50)undo.shift()
      pending=null;redo.length=0
      changed=true;persist();refresh()
    }
    drag=null
  }
  // 更新按钮和材料颗数，画笔移动时只更新画面。
  function refresh(){
    $('.be-count').textContent=info(d)
    op('undo').disabled=!undo.length
    op('redo').disabled=!redo.length
    op('clear').disabled=!d.grid.some(r=>r.some(v=>v!=null))
  }
  // 撤销重做都同步到草稿，没有另外的保存按钮。
  function history(from,to) {
    finish()
    if(!from.length)return
    to.push(d.grid);d.grid=from.pop()
    changed=true;persist();draw();refresh()
  }
  // 底稿显示在网格背后，豆子始终绘制在最上层。
  function draw(){
    ctx.fillStyle='#fffcf4';ctx.fillRect(0,0,grid.width,grid.height)
    const alpha=d.referenceOpacity??.47
    if(ref&&alpha>0){
      ctx.globalAlpha=alpha
      contain(ctx,ref,grid.width,grid.height)
      ctx.globalAlpha=1
    }
    ctx.beginPath()
    for(let x=1;x<w;x++){ctx.moveTo(x*36,0);ctx.lineTo(x*36,h*36)}
    for(let y=1;y<h;y++){ctx.moveTo(0,y*36);ctx.lineTo(w*36,y*36)}
    ctx.strokeStyle='#9b715437';ctx.lineWidth=1.45;ctx.stroke()
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const id=d.grid[y][x]
      if(id==null){
        ctx.fillStyle='#bf9d762e';ctx.beginPath();ctx.arc(x*36+18,y*36+18,3.5,0,2*Math.PI);ctx.fill()
      }else{
        if(!sprites.has(id))sprites.set(id,paintBead(api.colors[id]))
        ctx.drawImage(sprites.get(id),x*36,y*36,36,36)
      }
    }
  }
  // 同一帧内多次移动只刷新一次。
  function redraw(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(alive)draw()})
  }
  // 根据容器可用面积缩放，不改变格数和像素坐标。
  function layout(){
    const k=Math.max(1,Math.min((view.clientWidth-34)/w,(view.clientHeight-34)/h))*zoom
    grid.style.width=w*k+'px';grid.style.height=h*k+'px'
    op('fit').textContent=Math.round(zoom*100)+'%'
    op('minus').disabled=zoom<=1;op('plus').disabled=zoom>=6
    op('pan').hidden=zoom===1
    if(zoom===1){move=false;syncTool()}
  }
  // 缩放时保留画面中心，避免每次都跳回左上角。
  function magnify(n){
    const x=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth
    const y=(view.scrollTop+view.clientHeight/2)/view.scrollHeight
    zoom=Math.max(1,Math.min(6,n));layout()
    view.scrollLeft=x*view.scrollWidth-view.clientWidth/2
    view.scrollTop=y*view.scrollHeight-view.clientHeight/2
  }
  // 同步当前工具和正在使用的颜色。
  function syncTool(){
    host.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',!move&&b.dataset.tool===tool))
    op('pan').classList.toggle('on',move)
    grid.classList.toggle('be-moving',move)
    const label=move?'拖动画板':tool==='shapes'?shapes[stamp][0]+'印章':tools.find(t=>t[0]===tool)[1]
    $('.be-using').innerHTML=`<i style="--c:${api.colors[color]}"></i>${label} · ${color+1} 号`
  }
  // 色卡用原始编号，不因切换收藏而改变图纸中的颜色。
  function palette(){
    $('.be-all').classList.toggle('on',!favoritesOnly)
    $('.be-only').classList.toggle('on',favoritesOnly)
    const active=shelf.includes(color)
    $('.be-fav').innerHTML=icon('star',19)+(active?'已收藏':'收藏此色')
    $('.be-fav').setAttribute('aria-pressed',active)
    const ids=favoritesOnly?shelf:api.colors.map((_,i)=>i)
    $('.be-colors').innerHTML=ids.length?ids.map(i=>`<button data-ink="${i}" title="${i+1} 号 · ${api.colors[i]}" aria-label="${i+1} 号颜色" aria-pressed="${i===color}" style="--c:${api.colors[i]}"><i></i></button>`).join(''):'<p>点星星收藏喜欢的颜色</p>'
    syncTool()
  }
  // 画笔、橡皮和印章都走这里，改到新格子才进入撤销记录。
  function put(x,y,c=color){
    if(x<0||x>=w||y<0||y>=h||d.grid[y][x]===c)return
    begin();d.grid[y][x]=c;redraw()
  }
  // 点击靠近边缘时将整枚印章平移到板内。
  function printStamp(x,y){
    const shape=shapes[stamp][1],sx=shape[0].length,sy=shape.length
    const ax=Math.max(0,Math.min(w-sx,x-Math.floor(sx/2)))
    const ay=Math.max(0,Math.min(h-sy,y-Math.floor(sy/2)))
    shape.forEach((row,j)=>[...row].forEach((p,i)=>{if(p==='#')put(ax+i,ay+j)}))
  }
  // 用 CSS 实际尺寸换算格点，适配缩放屏幕。
  function pos(e){
    const r=grid.getBoundingClientRect()
    return [Math.floor(w*(e.clientX-r.left)/r.width),Math.floor(h*(e.clientY-r.top)/r.height)]
  }
  grid.onpointerdown=e=>{
    if(drag||!e.isPrimary||e.button!==0)return
    const [x,y]=pos(e)
    if(x<0||y<0||x>=w||y>=h)return
    e.preventDefault();nameInput.blur()
    if(!move&&tool==='eyedropper'){
      const c=d.grid[y][x]
      if(c==null)return api.toast('请点一颗有颜色的豆子')
      color=c;tool='pencil';favoritesOnly=false;palette()
      return
    }
    grid.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x,y,startX:e.clientX,startY:e.clientY,left:view.scrollLeft,top:view.scrollTop}
    if(move)return
    if(tool==='fill')flood(d.grid,x,y,color,put)
    else if(tool==='shapes')printStamp(x,y)
    else put(x,y,tool==='eraser'?null:color)
    if(pending)api.sound('bead')
  }
  grid.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(move){
      view.scrollLeft=drag.left+drag.startX-e.clientX
      view.scrollTop=drag.top+drag.startY-e.clientY
      return
    }
    if(tool!=='pencil'&&tool!=='eraser')return
    const [x,y]=pos(e)
    if(x===drag.x&&y===drag.y)return
    if(x<0||x>=w||y<0||y>=h){drag.x=null;return}
    const c=tool==='eraser'?null:color
    if(drag.x==null)put(x,y,c)
    else stroke(drag.x,drag.y,x,y,(a,b)=>put(a,b,c))
    drag.x=x;drag.y=y
  }
  grid.onpointerup=grid.onpointercancel=grid.onlostpointercapture=e=>{if(drag?.id===e.pointerId)finish()}

  // 印章菜单直接展示即将放入画板的像素轮廓。
  function stamps(){
    const {el,close}=popup(host,api,'选择印章',`<div class="be-stamps">${shapes.map(([name,rows],i)=>`<button data-stamp="${i}"><span style="grid-template-columns:repeat(${rows[0].length},1fr);--c:${api.colors[color]}">${[...rows.join('')].map(v=>v==='#'?'<i></i>':'<u></u>').join('')}</span>${name}</button>`).join('')}</div>`)
    el.querySelectorAll('[data-stamp]').forEach((b,i)=>b.onclick=()=>{stamp=i;tool='shapes';syncTool();close()})
  }
  // 参考图保持独立，只在画板中显示，不会变成拼豆。
  function layers(){
    const {el,close}=popup(host,api,'底稿图层',`
      <input class="be-file" type="file" accept="image/png,image/jpeg,image/webp">
      <button class="be-photo">${ref?`<img alt="当前底稿"><small>更换底稿</small>`:`<span>${icon('upload',32)}<strong>导入线稿或照片</strong><small>在底稿上描出拼豆作品</small></span>`}</button>
      ${ref?`<label class="be-opacity">不透明度<input aria-label="不透明度" type="range" min="0" max="100" value="${Math.round((d.referenceOpacity??.47)*100)}"></label><button class="btn tiny be-drop">移除底稿</button>`:''}`)
    if(ref)el.querySelector('img').src=d.reference
    const file=el.querySelector('.be-file')
    el.querySelector('.be-photo').onclick=()=>file.click()
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return
      file.value=''
      const req=++serial
      try{
        const im=await readPicture(f)
        if(!alive||req!==serial||!el.isConnected)return
        d.reference=referenceUrl(im);ref=im;d.referenceOpacity=.47
        changed=true;persist();close();draw()
      }catch(e){if(alive)api.toast(e.message)}
    }
    if(ref){
      const range=el.querySelector('input[type=range]')
      range.oninput=()=>{d.referenceOpacity=+range.value/100;changed=true;redraw()}
      range.onchange=persist
      el.querySelector('.be-drop').onclick=()=>{delete d.reference;delete d.referenceOpacity;ref=null;changed=true;persist();close();draw()}
    }
  }
  host.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{
    finish();move=false
    const id=b.dataset.tool
    if(id==='image')layers()
    else if(id==='shapes')stamps()
    else tool=id
    syncTool()
  })
  $('.be-all').onclick=()=>{favoritesOnly=false;palette()}
  $('.be-only').onclick=()=>{favoritesOnly=true;palette()}
  $('.be-colors').onclick=e=>{
    const b=e.target.closest('[data-ink]')
    if(!b)return
    color=+b.dataset.ink
    if(tool==='eraser'||tool==='eyedropper')tool='pencil'
    move=false;palette();api.sound('tap')
  }
  $('.be-fav').onclick=()=>{
    const i=shelf.indexOf(color)
    if(i>=0)shelf.splice(i,1)
    else shelf.push(color)
    api.save();palette()
  }
  nameInput.oninput=()=>{changed=true;persist()}
  nameInput.onchange=()=>{nameInput.value=d.name}
  nameInput.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)nameInput.blur()}
  op('minus').onclick=()=>magnify(zoom-.5)
  op('plus').onclick=()=>magnify(zoom+.5)
  op('fit').onclick=()=>magnify(1)
  op('pan').onclick=()=>{move=!move;syncTool()}
  op('undo').onclick=()=>history(undo,redo)
  op('redo').onclick=()=>history(redo,undo)
  op('clear').onclick=async()=>{
    if(await api.confirm('清空画板？','清空后，还可以点撤销找回来。','清空')&&alive){
      begin();d.grid=blank(w,h);finish();draw()
    }
  }
  $('.be-home').onclick=()=>{finish();persist();api.go('studio')}
  // 空网格不会进入预览或生产，防止误触提交。
  function next(handler){
    finish();persist()
    if(!d.grid.some(r=>r.some(v=>v!=null)))return api.toast('先放几颗豆子吧')
    handler(duplicate(d))
  }
  $('.be-preview').onclick=()=>next(v=>api.preview(v))
  $('.be-next').onclick=()=>next(v=>api.submit(v))
  window.addEventListener('keydown',e=>{
    if(!host.isConnected||document.querySelector('[role=dialog],dialog[open]')||e.target===nameInput||!(e.metaKey||e.ctrlKey))return
    if(e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)history(redo,undo);else history(undo,redo)}
  },{signal:ac.signal})
  window.addEventListener('pagehide',()=>{finish();persist()},{signal:ac.signal})
  if(/^data:image\/(png|jpeg|webp);base64,/.test(d.reference||'')){
    const image=new Image(),req=++serial
    image.onload=()=>{if(alive&&req===serial){ref=image;draw()}}
    image.src=d.reference
  }
  const observer=new ResizeObserver(layout)
  observer.observe(view)
  palette();refresh();layout();draw()
  return ()=>{finish();persist();alive=false;ac.abort();observer.disconnect();cancelAnimationFrame(frame)}
}
