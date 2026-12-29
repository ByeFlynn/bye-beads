// 在本地按图纸的实际比例绘制，底稿、预览和取色使用相同的取景区域。
export function drawPicture(ctx, image, width, height, crop = false) {
  const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height
  const factor = (crop ? Math.max : Math.min)(width / w, height / h)
  const dw = w * factor, dh = h * factor
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh)
}

// 每一格取四个样本，透明边缘按覆盖率加权，避免混入透明区域的黑色。
export function samplePicture(image, width, height, crop) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  drawPicture(ctx, image, canvas.width, canvas.height, crop)
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const out = new Uint8ClampedArray(width * height * 4)
  const stride = canvas.width * 4
  for(let y = 0; y < height; y++) for(let x = 0; x < width; x++) {
    const i = (y * width + x) * 4
    const a = 2 * (y * stride + x * 4), b = a + 4, c = a + stride, d = c + 4
    const total = rgba[a+3] + rgba[b+3] + rgba[c+3] + rgba[d+3]
    if (!total) continue
    out[i+3] = total / 4
    for (let j = 0; j < 3; j++) {
      out[i+j] = (rgba[a+j] * rgba[a+3] + rgba[b+j] * rgba[b+3] +
                  rgba[c+j] * rgba[c+3] + rgba[d+j] * rgba[d+3]) / total
    }
  }
  return out
}

// 在感知均匀的 Oklab 空间里比较颜色。查表只做输入线性化，不削减颜色精度。
const linear = Float32Array.from({length:256}, (_, i) => {
  const v = i / 255
  return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
})

function oklab(out, i, r, g, b) {
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b)
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b)
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
  out[i]   = .2104542553 * l + .793617785 * m - .0040720468 * s
  out[i+1] = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s
  out[i+2] = .0259040371 * l + .7827717662 * m - .808675766 * s
}

function difference(l, a, b) {
  return .89 * l * l + a * a + b * b
}

// 在亮度排序的色卡上从最接近的两个候选向两边扫描。
// 亮度差本身已经超出最优距离时，就不必再计算其余候选的色差。
function nearest(l, a, b, palette, ids) {
  let lo = 0, hi = ids.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (palette[3 * ids[mid]] < l) lo = mid + 1
    else hi = mid
  }
  let best = Infinity, id = -1
  for (let step = 1; step >= -1; step -= 2) {
    for (let i = step === 1 ? lo : lo-1; i >= 0 && i < ids.length; i += step) {
      const k = ids[i] * 3, delta = l - palette[k]
      if (.89 * delta * delta > best) break
      const cost = difference(delta, a - palette[k+1], b - palette[k+2])
      if (cost < best) {best = cost; id = ids[i]}
    }
  }
  return id
}

// 逐步合并最相似且替换代价最小的颜色，兼顾大色块与面积很小的点睛色。
function simplify(ids, palette, pixels, limit) {
  const freq = new Uint32Array(ids.length)
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i+3]) freq[nearest(pixels[i], pixels[i+1], pixels[i+2], palette, ids)]++
  }
  const choices = ids.filter(id => freq[id])
  while (choices.length > limit) {
    let min = Infinity, remove, merge
    for (const id of choices) {
      const k = id * 3, weight = freq[id] ** .8
      for (const other of choices) {
        if (other === id) continue
        const j = other * 3
        const penalty = weight * difference(palette[k] - palette[j], palette[k+1] - palette[j+1], palette[k+2] - palette[j+2])
        if (penalty < min) {min = penalty; remove = id; merge = other}
      }
    }
    freq[merge] += freq[remove]
    choices.splice(choices.indexOf(remove), 1)
  }
  return choices
}

// 锐化只增强明暗边缘，并在图纸和透明区域的边缘停止，避免产生黑边。
function tune(samples, w, h, options) {
  const pixels = new Float32Array(samples.length)
  const light = new Float32Array(w * h)
  const {transparent, contrast, saturation, detail, warmth} = options
  for (let i = 0; i < samples.length; i += 4) {
    if (transparent && samples[i+3] < 96) continue
    const a = transparent ? 1 : samples[i+3] / 255
    oklab(pixels, i, linear[samples[i]] * a + 1-a, linear[samples[i+1]] * a + 1-a, linear[samples[i+2]] * a + 1-a)
    pixels[i+3] = 1
    light[i/4] = pixels[i]
  }
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) {
    const k = y * w + x, i = k * 4
    if (!pixels[i+3]) continue
    let l = light[k], delta = 0
    if (x > 0 && pixels[i-1]) delta += l - light[k-1]
    if (x < w-1 && pixels[i+7]) delta += l - light[k+1]
    if (y > 0 && pixels[i-4*w+3]) delta += l - light[k-w]
    if (y < h-1 && pixels[i+4*w+3]) delta += l - light[k+w]
    const edge = Math.min(.12, Math.max(-.12, delta * detail / 250))
    pixels[i] = l + (l - .6) * contrast / 100 + edge
    pixels[i+1] *= 1 + saturation / 100
    pixels[i+2] = pixels[i+2] * (1 + saturation / 100) + warmth / 1000
  }
  return pixels
}

// 每隔一行反向传递余差。限制单颗影响，避免高饱和区出现连续杂点。
function place(pixels, w, h, palette, ids, blend) {
  const grid = Array.from({length:h}, () => Array(w).fill(null))
  const count = new Uint32Array(palette.length / 3)
  for (let y = 0; y < h; y++) {
    const step = y % 2 ? -1 : 1
    for (let x = step === 1 ? 0 : w-1; x >= 0 && x < w; x += step) {
      const i = 4 * (y * w + x)
      if (!pixels[i+3]) continue
      const id = nearest(pixels[i], pixels[i+1], pixels[i+2], palette, ids)
      count[id]++
      grid[y][x] = id
      if (!blend) continue
      const next = x + step >= 0 && x + step < w
      const prior = x - step >= 0 && x - step < w
      for (let j = 0; j < 3; j++) {
        const error = Math.max(-.1, Math.min(.1, pixels[i+j] - palette[3 * id+j])) * blend / 1600
        if (next) pixels[i+j+step*4] += 7 * error
        if (y < h-1) {
          pixels[i+j+w*4] += 5 * error
          if (prior) pixels[i+j+(w-step)*4] += 3 * error
          if (next) pixels[i+j+(w+step)*4] += error
        }
      }
    }
  }
  return {grid, count}
}

// 编号始终对应实际材料商店里的颜色，空格不占用颜色或豆子。
export function convert(samples, w, h, colors, options) {
  const palette = new Float32Array(colors.length * 3)
  const ids = colors.map((color, id) => {
    const rgb = Number.parseInt(color.slice(1), 16)
    oklab(palette, id * 3, linear[rgb >>> 16], linear[(rgb >>> 8) & 255], linear[rgb & 255])
    return id
  })
  ids.sort((a,b) => palette[a*3] - palette[b*3])
  const pixels = tune(samples, w, h, options)
  const chosen = options.limit < ids.length ? simplify(ids, palette, pixels, options.limit) : ids
  return place(pixels, w, h, palette, chosen, options.blend)
}
