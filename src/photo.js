import './photo.css'
import {beadStamp, saveBeadPNG} from './export.js'
import {convert, drawPicture, samplePicture} from './photo-palette.js'

// 仅从当前设备解码静态图片，不把文件传到网络。
export async function readPicture(file) {
  if (!file || file.size > 15 * 1024 * 1024) throw Error('请选择 15 MB 以内的图片')
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) throw Error('请选择 JPG、PNG 或 WebP 图片')
  const src = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw Error()
    return image
  } catch { throw Error('图片没能打开，换一张试试吧') }
  finally { URL.revokeObjectURL(src) }
}

// 只在草稿中附带经过缩小、取景后的底稿，原始文件不会随草稿保存。
export function referenceUrl(image, w = image.naturalWidth, h = image.naturalHeight, crop = false) {
  const canvas = document.createElement('canvas')
  const scale = 560 / Math.max(w, h)
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  drawPicture(canvas.getContext('2d'), image, canvas.width, canvas.height, crop)
  return canvas.toDataURL('image/webp', .83)
}

// 初次打开即可试调参数，示例也走与上传照片相同的取色和排豆流程。
async function example(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 640
  const ctx = canvas.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, 640)
  sky.addColorStop(0, '#66c5ef')
  sky.addColorStop(.68, '#b6ebe7')
  sky.addColorStop(1, '#fcf0bd')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 640, 640)
  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2)
    ctx.fill()
  }
  oval(511, 109, 75, 75, '#ffde61')
  for (const [x, y] of [[105,127],[538,181],[15,300]]) {
    oval(x, y, 98, 29, '#fff9ef')
    oval(x-31, y-13, 42, 39, '#fff9ef')
    oval(x+18, y-28, 43, 42, '#fff9ef')
  }
  oval(95,610,520,220,'#58bf8a')
  oval(560,635,480,210,'#8ccd67')
  oval(256,682,530,174,'#b4dc69')
  oval(313,571,133,27,'#70b769')
  for(const [x,y,r,c] of [[132,486,12,'#ffe172'],[50,538,15,'#ff8ca3'],[561,514,18,'#fff5d1'],[495,590,13,'#ff8399'],[121,620,20,'#fff5d1']]) {
    for(let t = 0; t < 6; t++) oval(x+1.5*r*Math.cos(t*Math.PI/3), y+1.5*r*Math.sin(t*Math.PI/3),r,r,c)
    oval(x,y,r,r,'#ff9e3d')
  }
  ctx.drawImage(image,-60,-60,760,760)
  return canvas
}

const looks = {
  normal: ['原彩', 0, 0, 30, 52, 0],
  pop: ['鲜明', 22, 15, 52, 25, 1],
  soft: ['奶油', -16, -18, 16, 40, 18],
  retro: ['复古', -25, 12, 40, 78, 35]
}
const sliders = [
  ['limit','颜色上限',2,100],
  ['detail','细节增强',0,100],
  ['blend','渐变混色',0,100],
  ['saturation','饱和度',-100,70],
  ['contrast','对比度',-50,50]
]
const valid = n => Number.isInteger(n) && n >= 8 && n <= 240
const clamp = n => Math.max(8,Math.min(240,Math.round(n)))

function linkIcon(locked) {
  return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" aria-hidden="true"><path d="M9 7H7a5 5 0 0 0 0 10h2m6 0h2a5 5 0 0 0 0-10h-2 ${locked ? 'M8 12h8' : 'M11 3l1 4m0 10 1 4'}"/></svg>`
}

function markup(icon) {
  return `<section class="be-lab">
    <header class="ph-head">
      <button class="btn be-home" title="返回图纸库">${icon('grid',18)}<span>图纸库</span></button>
      <h2>图片变拼豆</h2>
      <input class="be-file" type="file" accept="image/png,image/jpeg,image/webp" aria-label="上传图片">
      <button class="btn mint be-photo" title="选择 JPG、PNG、WebP，最大 15 MB">${icon('upload',20)}<span>上传图片</span></button>
      <button class="btn be-download" disabled>${icon('download',20)}<span>保存 PNG</span></button>
      <button class="btn primary be-accept" disabled><span>应用到画板</span>${icon('arrowRight',18)}</button>
    </header>
    <div class="ph-work">
      <section class="ph-stage">
        <header class="ph-toolbar">
          <div class="ph-source">${icon('image',19)}<span>正在准备示例</span></div>
          <div class="ph-tabs" aria-label="预览方式">
            <button data-view="original">原图</button>
            <button data-view="split">对比</button>
            <button data-view="beads">拼豆</button>
          </div>
        </header>
        <div class="ph-mat">
          <div class="ph-scroll"><div class="ph-center">
            <div class="ph-frame">
              <canvas class="ph-original" aria-label="原图"></canvas>
              <canvas class="ph-result" aria-label="拼豆预览"></canvas>
              <div class="ph-split"><i>${icon('arrowLeft',13)}${icon('arrowRight',13)}</i></div>
              <input class="ph-divider" type="range" min="0" max="100" value="35" aria-label="拖动分隔线对比原图和拼豆">
            </div>
          </div></div>
          <div class="ph-zoom">
            <button aria-label="缩小预览" data-zoom="minus">${icon('minus',16)}</button>
            <button aria-label="复原大小" data-zoom="fit">100%</button>
            <button aria-label="放大预览" data-zoom="plus">${icon('plus',16)}</button>
          </div>
          <div class="ph-drop">${icon('upload',30)}松开鼠标，导入图片</div>
        </div>
        <footer class="ph-stats">
          <strong class="ph-count" aria-live="polite"></strong>
          <div class="ph-swatches"></div>
        </footer>
      </section>
      <aside class="ph-settings">
        <header><h3>${icon('grid',19)}拼豆盘</h3>
          <button class="ph-reset">${icon('rotate',16)}恢复默认</button></header>
        <div class="ph-sizes">${[32,64,120,180,240].map(n=>`<button data-n="${n}" aria-label="长边 ${n} 格">${n}</button>`).join('')}</div>
        <div class="be-dims">
          <label>宽<input type="number" min="8" max="240" inputmode="numeric" value="64"></label>
          <button class="be-lock"></button>
          <label>高<input type="number" min="8" max="240" inputmode="numeric" value="64"></label>
        </div>
        <p class="ph-range" role="alert" hidden>宽和高请填写 8 到 240 的整数</p>
        <div class="ph-layout">
          <div class="ph-tabs">
            <button data-crop="false">完整显示</button>
            <button data-crop="true">居中裁切</button>
          </div>
          <label><input class="ph-alpha" type="checkbox" checked>透明留空</label>
        </div>
        <h3>${icon('brush',19)}色彩与细节</h3>
        <div class="ph-looks">${Object.entries(looks).map(([id,[label]])=>`<button data-look="${id}"><i></i>${label}</button>`).join('')}</div>
        <div class="ph-sliders">${sliders.map(([id,label,min,max])=>`<label>${label}<input data-adjust="${id}" type="range" min="${min}" max="${max}"><output></output></label>`).join('')}</div>
        <small class="ph-note">${icon('shield',15)}图片仅在本机处理，可拖入或粘贴</small>
      </aside>
    </div>
  </section>`
}

// 贴图尺寸取整数倍，预览和导出共用相同的豆子，调色时仅重绘拼豆层。
function renderBeads(canvas, grid, colors, stamps) {
  const w = grid[0].length, h = grid.length
  const size = Math.min(48, Math.floor(1920 / Math.max(w,h)))
  const ctx = canvas.getContext('2d',{willReadFrequently:true})
  if (canvas.width !== w*size || canvas.height !== h*size) {
    canvas.width = w * size
    canvas.height = h * size
  } else ctx.clearRect(0,0,canvas.width,canvas.height)
  if (stamps.size && stamps.values().next().value.width !== size) stamps.clear()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const id = grid[y][x]
    if (id == null) continue
    if (!stamps.has(id)) stamps.set(id, beadStamp(colors[id],size))
    ctx.drawImage(stamps.get(id), x * size, y * size)
  }
}

export function mountPhoto(root, api, initialPicture) {
  root.innerHTML = markup(api.icon)
  const host = root.firstElementChild
  const $ = s => host.querySelector(s), all = s => host.querySelectorAll(s)
  const [width,height] = all('.be-dims input')
  const file = $('.be-file'), apply = $('.be-accept'), download = $('.be-download')
  const frame = $('.ph-frame'), view = $('.ph-scroll'), divider = $('.ph-divider')
  const original = $('.ph-original'), result = $('.ph-result')
  const beads = document.createElement('canvas')
  const stamps = new Map(), ac = new AbortController()
  let image, design, samples, sampled, req = 0, pending = 0, busy = false, saving = false
  let name, ratio, look, locked, crop, zoom = 1, mode = 'split', isDemo = true

  function selected(selector, predicate) {
    all(selector).forEach(b => b.setAttribute('aria-pressed', predicate(b)))
  }
  // 缩小时先滤除像素间的重复细纹，放大时直接从完整拼豆层重采样。
  function display() {
    const scale = Math.min(1, frame.clientWidth * devicePixelRatio / beads.width)
    result.width = Math.max(1, Math.round(beads.width * scale))
    result.height = Math.max(1, Math.round(beads.height * scale))
    const ctx = result.getContext('2d', {willReadFrequently:true})
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(beads,0,0,result.width,result.height)
  }
  function layout() {
    const w = +width.value, h = +height.value
    if (!valid(w) || !valid(h)) return
    const scale = Math.max(0, Math.min((view.clientWidth-44)/w, (view.clientHeight-44)/h)) * zoom
    frame.style.width = w * scale + 'px'
    frame.style.height = h * scale + 'px'
    $('[data-zoom=fit]').textContent = Math.round(zoom * 100) + '%'
    $('[data-zoom=minus]').disabled = zoom <= 1
    $('[data-zoom=plus]').disabled = zoom >= 6
    frame.classList.toggle('is-zoomed', zoom > 1)
    if(design) display()
  }
  function magnify(k) {
    const x = (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth
    const y = (view.scrollTop + view.clientHeight / 2) / view.scrollHeight
    zoom = Math.min(6, Math.max(1, k))
    layout()
    view.scrollLeft = x * view.scrollWidth - view.clientWidth/2
    view.scrollTop = y * view.scrollHeight - view.clientHeight/2
  }
  $('[data-zoom=fit]').onclick = () => magnify(1)
  $('[data-zoom=plus]').onclick = () => magnify(zoom * 1.5)
  $('[data-zoom=minus]').onclick = () => magnify(zoom / 1.5)
  function separate() {
    frame.style.setProperty('--split', divider.value + '%')
  }
  function compare(next) {
    mode = next
    selected('[data-view]', b => b.dataset.view === mode)
    frame.dataset.view = mode
    frame.classList.toggle('split',mode === 'split')
    separate()
  }
  all('[data-view]').forEach(b => b.onclick = () => compare(b.dataset.view))
  divider.oninput = separate
  // 对比时可拖动分隔线，放大后可从其两侧平移观察每一颗豆。
  let drag
  frame.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    const split = mode === 'split' && (zoom === 1 || !!e.target.closest('.ph-split'))
    if (!split && zoom === 1) return
    e.preventDefault()
    frame.setPointerCapture(e.pointerId)
    drag = {id:e.pointerId, split, x:e.clientX + view.scrollLeft, y:e.clientY + view.scrollTop}
    frame.onpointermove(e)
  }
  frame.onpointermove = e => {
    if (e.pointerId !== drag?.id) return
    if (drag.split) {
      const box = frame.getBoundingClientRect()
      divider.value = (e.clientX - box.left) * 100 / box.width
      separate()
    } else {
      view.scrollLeft = drag.x - e.clientX
      view.scrollTop = drag.y - e.clientY
    }
  }
  frame.onlostpointercapture = () => {drag = null}

  function status() {
    apply.disabled = busy || !design || !!pending
    download.disabled = saving || apply.disabled
    host.setAttribute('aria-busy', busy || !!pending)
  }
  function render() {
    pending = 0
    const w = +width.value, h = +height.value
    if (!image || !valid(w) || !valid(h)) return status()
    try {
      const key = [w,h,crop].join('-')
      if (sampled !== key) {
        samples = samplePicture(image, w, h, crop)
        const scale = 1600 / Math.max(w,h)
        original.width = Math.round(w * scale)
        original.height = Math.round(h * scale)
        drawPicture(original.getContext('2d'),image,original.width,original.height,crop)
        sampled = key
        layout()
      }
      const options = {transparent:$('.ph-alpha').checked, warmth:looks[look][5]}
      for(const [id] of sliders) options[id] = +$('[data-adjust='+id+']').value
      const {grid,count} = convert(samples,w,h,api.colors,options)
      renderBeads(beads,grid,api.colors,stamps)
      display()
      const ids = api.colors.map((_,i) => i).filter(i => count[i]).sort((a,b) => count[b]-count[a])
      const total = count.reduce((sum,n) => sum+n,0)
      $('.ph-count').textContent = total ? w+' × '+h+'　'+total.toLocaleString('zh-CN')+' 颗 · '+ids.length+' 色' : '图案为空，试试取消透明留空'
      $('.ph-swatches').innerHTML = ids.slice(0,10).map(id => `<i style="--c:${api.colors[id]}" title="${id+1} 号 · ${count[id]} 颗"></i>`).join('')
      design = total ? {name,grid} : null
    } catch {
      design = null
      $('.ph-count').textContent = '转换失败，请更换图片或降低尺寸'
    }
    status()
  }
  function schedule() {
    const w = +width.value, h = +height.value
    const ok = valid(w) && valid(h)
    $('.ph-range').hidden = ok
    selected('[data-n]', b => ok && +b.dataset.n === Math.max(w,h))
    selected('[data-crop]', b => b.dataset.crop === String(crop))
    selected('[data-look]', b => b.dataset.look === look)
    for(const input of all('[data-adjust]')) {
      input.style.setProperty('--position', ((input.value-input.min)/(input.max-input.min)*100)+'%')
      input.nextElementSibling.textContent = input.value + (input.dataset.adjust === 'limit' ? ' 色' : '')
    }
    design = null
    if (!pending && ok && image) pending = requestAnimationFrame(render)
    status()
  }
  function setLock(v) {
    locked = v
    const lock = $('.be-lock')
    lock.setAttribute('aria-pressed', locked)
    lock.setAttribute('aria-label', lock.title = locked ? '解锁宽高比例' : '锁定原图比例')
    lock.innerHTML = linkIcon(locked)
  }
  function resize(source) {
    if (locked && valid(+source.value)) {
      if (source === width) {
        height.value = clamp(width.value / ratio)
        if (width.value / ratio > 240) width.value = clamp(240 * ratio)
      } else {
        width.value = clamp(height.value * ratio)
        if (height.value * ratio > 240) height.value = clamp(240 / ratio)
      }
    }
    schedule()
  }
  function preset(n) {
    if (locked && ratio) {
      width.value = ratio >= 1 ? n : clamp(n * ratio)
      height.value = ratio >= 1 ? clamp(n / ratio) : n
    } else width.value = height.value = n
    schedule()
  }
  function toning(id) {
    look = id
    const [,saturation,contrast,detail,blend] = looks[id]
    for(const [k,v] of Object.entries({saturation,contrast,detail,blend})) $('[data-adjust='+k+']').value = v
    schedule()
  }
  function reset() {
    setLock(true)
    crop = false
    $('.ph-alpha').checked = true
    $('[data-adjust=limit]').value = api.colors.length
    toning('normal')
    preset(isDemo ? 64 : 120)
    magnify(1)
    divider.value = 35
    compare('split')
  }
  $('.ph-reset').onclick = reset
  width.oninput = () => resize(width)
  height.oninput = () => resize(height)
  $('.be-lock').onclick = () => {
    setLock(!locked)
    if (locked) preset(valid(Math.max(+width.value,+height.value)) ? Math.max(+width.value,+height.value) : 120)
  }
  all('[data-n]').forEach(b => b.onclick = () => preset(+b.dataset.n))
  all('[data-crop]').forEach(b => b.onclick = () => {crop = b.dataset.crop === 'true'; schedule()})
  all('[data-look]').forEach(b => b.onclick = () => toning(b.dataset.look))
  all('[data-adjust],.ph-alpha').forEach(b => b.oninput = schedule)

  async function open(f) {
    const serial = ++req
    busy = true
    status()
    try {
      const next = await (f ? readPicture(f) : example(api.avatarImage))
      if (serial !== req) return
      image = next
      sampled = null
      isDemo = !f
      const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height
      ratio = w / h
      name = f ? f.name.replace(/\.[^.]+$/,'').slice(0,20) || '我的图片' : '晴天小岛主'
      $('.ph-source span').textContent = f ? name + ' · ' + w + ' × ' + h : '示例 · ' + name
      $('.be-photo span').textContent = f ? '更换图片' : '上传图片'
      reset()
    } catch (error) {
      if (serial !== req) return
      if (!image) $('.ph-source span').textContent = '请上传图片'
      if (f) api.toast(error.message)
    } finally {
      if (serial === req) {busy = false; status()}
    }
  }
  $('.be-home').onclick = () => api.go('studio',{panel:true,show:'library'})
  $('.be-photo').onclick = () => file.click()
  file.onchange = () => {
    const f = file.files[0]
    file.value = ''
    if (f) open(f)
  }
  host.ondragover = e => {
    e.preventDefault()
    host.classList.add('dragging')
  }
  host.ondragleave = e => {if(!host.contains(e.relatedTarget)) host.classList.remove('dragging')}
  host.ondrop = e => {
    e.preventDefault()
    host.classList.remove('dragging')
    const f = e.dataTransfer.files[0]
    if (f) open(f)
  }
  window.addEventListener('paste',e => {
    const f = e.clipboardData?.files[0]
    if (f) {e.preventDefault(); open(f)}
  }, {signal:ac.signal})
  download.onclick = async () => {
    if (download.disabled) return
    saving = true
    status()
    try {await saveBeadPNG(design,api)}
    finally {saving = false; status()}
  }
  apply.onclick = () => {
    if (apply.disabled) return
    api.openDesign({...design, category:'图片', source:'图片导入', referenceOpacity:0,
      reference:referenceUrl(image,+width.value,+height.value,crop)}, {photo:true})
  }
  const observer = new ResizeObserver(layout)
  observer.observe(view)
  ratio = 1
  reset()
  open(initialPicture)
  return () => {
    req++
    ac.abort()
    cancelAnimationFrame(pending)
    observer.disconnect()
  }
}
