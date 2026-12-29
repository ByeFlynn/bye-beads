import parkImage from '../assets/park.webp'
// 图纸、成品和海报只在当前设备的画布上生成。
const FONT='"PingFang SC","Microsoft YaHei",sans-serif'
const boardName={circle:'圆形',hex:'六边形',square:'方形'}

// 图纸编号从 1 开始显示，空格不计入用量。
export function counts(d) {
  const tally=new Map()
  let total=0
  for(const row of d.grid) for(const id of row) if(Number.isInteger(id)) {
    tally.set(id,(tally.get(id)||0)+1)
    total++
  }
  return {cols:d.grid[0].length,rows:d.grid.length,total,palette:[...tally].sort((a,b)=>a[0]-b[0])}
}

// 文件名去掉路径符号，作品名称本身不动。
function safeName(name) {
  return String(name||'拼豆乐园').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,72)
}

// 下载后稍等一会再释放链接，给手机浏览器留出读取时间。
export function download(data,name) {
  const link=document.createElement('a')
  const url=typeof data==='string'?data:URL.createObjectURL(data)
  link.href=url
  link.download=safeName(name)
  document.body.append(link)
  link.click()
  link.remove()
  if(typeof data!=='string') setTimeout(()=>URL.revokeObjectURL(url),30000)
}

// 画布按导出像素创建，避开不同设备的缩放差异。
function paper(w,h) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  return canvas.getContext('2d')
}

// 统一处理圆角边缘。
function block(ctx,x,y,w,h,r,color) {
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
  ctx.fillStyle=color
  ctx.fill()
}

// 字太长时从尾部省略，防止名字盖住右侧内容。
function text(ctx,str,x,y,size,color,maxWidth,align='left',weight=700) {
  ctx.font=weight+' '+size+'px '+FONT
  ctx.textBaseline='middle'
  ctx.textAlign=align
  ctx.fillStyle=color
  let line=String(str)
  if(maxWidth && ctx.measureText(line).width>maxWidth) {
    const letters=Array.from(line)
    while(letters.length && ctx.measureText(letters.join('')+'…').width>maxWidth) letters.pop()
    line=letters.join('')+'…'
  }
  ctx.fillText(line,x,y)
}

// 只读取程序打包的本地资源与画布图，不请求外部图片。
async function localImage(url) {
  if(!url) return null
  const im=new Image()
  im.src=url
  await im.decode()
  return im
}

// 每种颜色只画一次豆子，再重复盖到网格的对应位置。
export function beadStamp(c,w) {
  const k=paper(w,w), mid=w*.5
  const face=k.createLinearGradient(0,0,w,w)
  face.addColorStop(0,'#fffa')
  face.addColorStop(.38,'#fff0')
  face.addColorStop(.73,'#0000')
  face.addColorStop(1,'#42160a3b')
  block(k,0,w*.06,w,w*.94,w*.3,c)
  block(k,0,w*.06,w,w*.94,w*.3,'#42160043')
  block(k,w*.009,0,w*.982,w*.916,w*.298,c)
  block(k,w*.009,0,w*.982,w*.916,w*.298,face)
  k.beginPath()
  k.arc(mid,w*.46,w*.15,0,Math.PI*2)
  const hole=k.createLinearGradient(mid,w*.31,mid,w*.61)
  hole.addColorStop(0,'#260e118c')
  hole.addColorStop(.69,'#3b122054')
  hole.addColorStop(1,'#fff8')
  k.fillStyle=hole
  k.fill()
  k.globalCompositeOperation='destination-out'
  k.beginPath()
  k.fillStyle='black'
  k.arc(mid,w*.499,w*.105,0,Math.PI*2)
  k.fill()
  return k.canvas
}

// 每格落在整数像素上，满板时仍保留每颗豆的内孔，空位透明。
export async function saveBeadPNG(d,api) {
  const {cols,rows,total,palette}=counts(d)
  if(!total){api.toast('先放几颗豆子吧');return false}
  const side=Math.max(cols,rows),step=Math.min(128,Math.floor(3840/side))
  let ctx
  try {
    ctx=paper(cols*step,rows*step)
    const stamps=new Map(palette.map(([id])=>[id,beadStamp(api.colors[id],step*2)]))
    for(let y=0;y<rows;y++) {
      for(let x=0;x<cols;x++) {
        const stamp=stamps.get(d.grid[y][x])
        if(stamp)ctx.drawImage(stamp,x*step,y*step,step,step)
      }
      if(cols*rows>12000&&y%60===59)await new Promise(resolve=>setTimeout(resolve,0))
    }
    const out=await new Promise(resolve=>ctx.canvas.toBlob(resolve,'image/png'))
    if(!out)throw Error('生成图片失败')
    download(out,safeName(d.name).slice(0,50)+'-'+cols+'×'+rows+'-拼豆.png')
    api.toast('已生成 '+cols*step+' × '+rows*step+' 像素透明 PNG，请查看下载')
    return true
  } catch {
    api.toast('保存失败，请检查浏览器的下载权限和可用空间')
    return false
  } finally {
    if(ctx)ctx.canvas.width=0
  }
}

// 成品图保留透明背景，装饰只画在外侧，不修改图案数据。
export function piecePNG(d,api,px=1500) {
  const ctx=paper(px,px), {cols,rows}=counts(d)
  const frame=d.decor==='frame', pendant=d.decor==='chain'
  const step=Math.min(px*(frame?.81:.94)/cols,px*(frame?.81:pendant?.746:.94)/rows)
  const w=cols*step,h=rows*step,x=(px-w)/2,y=pendant?px*.232:(px-h)/2
  if(frame) {
    const pad=px*.078
    const colors=['#a86536','#dfa264','#ffe2ad','#c49360','#fff2d9']
    colors.forEach((c,i)=>{
      const r=pad*[1,.947,.75,.59,.55][i]
      block(ctx,x-r,y-r,w+2*r,h+2*r,r*.86,c)
    })
    for(const u of [x-pad*.654,x+w+pad*.654]) for(const v of [y-pad*.654,y+h+pad*.654]) {
      block(ctx,u-pad*.057,v-pad*.057,pad*.114,pad*.114,pad*.057,'#bc7743')
    }
  }
  if(pendant) {
    let first=0
    while(first<rows && !d.grid[first].some(Number.isInteger)) first++
    const anchor=(d.grid[first]||[]).map((id,i)=>Number.isInteger(id)?i:null).filter(i=>i!==null)
      .sort((a,b)=>Math.abs(a+.5-cols/2)-Math.abs(b+.5-cols/2))[0]??0
    const u=Math.min(px*.88,Math.max(px*.12,x+(anchor+.5)*step)), v=y+step*(first+.37)
    const metal=ctx.createLinearGradient(u-px*.09,0,u+px*.09,0)
    ;['#ae642b','#ffd37f','#fff3bf','#ebb761','#b56b33'].forEach((c,i)=>metal.addColorStop(i/4,c))
    ctx.lineWidth=px*.021
    ctx.strokeStyle=metal
    ctx.beginPath()
    ctx.arc(u,px*.122,px*.091,0,Math.PI*2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(u,px*.212)
    ctx.lineTo(x+(anchor+.5)*step,v)
    ctx.stroke()
    block(ctx,u-px*.032,px*.19,px*.064,px*.033,px*.015,'#eab45b')
  }
  const stamps=new Map()
  d.grid.forEach((row,j)=>row.forEach((id,i)=>{
    if(!Number.isInteger(id)) return
    if(!stamps.has(id)) stamps.set(id,beadStamp(api.colors[id],Math.min(600,Math.max(48,Math.ceil(step*1.5)))))
    ctx.drawImage(stamps.get(id),x+i*step,y+j*step,step,step)
  }))
  return ctx.canvas.toDataURL('image/png')
}

// 深豆用白字，浅豆用深字。
function ink(hex) {
  const c=parseInt(hex.slice(1),16)
  return ((c>>16)*.299+((c>>8)&255)*.587+(c&255)*.114)>147?'#30251e':'#fff'
}

// 每张图纸用同一套编号和行列坐标，超大作品会分区打印。
export function charts(d,api) {
  const {cols,rows,total,palette}=counts(d)
  const pages=[]
  for(let top=0;top<rows;top+=40) for(let left=0;left<cols;left+=36) pages.push({top,left})
  for(let i=12;i<palette.length;i+=88) pages.push({swatches:i})
  const number=id=>String(id+1).padStart(2,'0')
  return pages.map((page,index)=>{
    const ctx=paper(1240,1754)
    block(ctx,0,0,1240,1754,0,'white')
    text(ctx,'拼豆乐园   /   '+(page.swatches?'颜色用量表':'拼豆图纸'),68,70,30,'#c35744')
    text(ctx,(index+1)+'  /  '+pages.length,1172,70,26,'#75675c',0,'right')
    text(ctx,d.name,68,143,49,'#352b27',1102)
    text(ctx,[cols+' × '+rows+' 格', (boardName[d.board]||'方形')+'底板',total+' 颗拼豆',palette.length+' 种颜色'].join('     ·     '),68,211,28,'#685648')
    const {top,left}=page
    if(!page.swatches) {
      const h=Math.min(rows-top,40), w=Math.min(cols-left,36)
      const unit=Math.floor(Math.min(996/w,996/h,91)), x=(1240-unit*w)/2,y=817-unit*h/2
      text(ctx,'列 '+(left+1)+' – '+(left+w)+'     行 '+(top+1)+' – '+(top+h),620,264,23,'#705c50',0,'center')
      const axis=Math.min(unit*.58,23)
      for(let i=0;i<w;i++) for(const side of [-1,1]) {
        text(ctx,left+i+1,x+(i+.5)*unit,side<0?y-23:y+h*unit+23,axis,'#544739',0,'center')
      }
      for(let j=0;j<h;j++) {
        for(const side of [-1,1]) text(ctx,top+j+1,side<0?x-27:x+unit*w+27,y+(j+.5)*unit,axis,'#544739',0,'center')
        for(let i=0;i<w;i++) {
          const id=d.grid[top+j][left+i],u=x+i*unit,v=y+j*unit
          if(Number.isInteger(id)) {
            const c=api.colors[id]
            block(ctx,u+1,v+1,unit-2,unit-2,unit*.19,c)
            text(ctx,number(id),u+unit/2,v+unit*.52,Math.min(29,unit*(id>98?.39:.48)),ink(c),0,'center')
          } else if(d.board && !api.boardOK(i+left,j+top,cols,rows,d.board)) {
            block(ctx,u,v,unit,unit,0,'#e8e8e8')
            text(ctx,'×',u+unit/2,v+unit/2,unit*.47,'#aaa',0,'center')
          }
        }
      }
      for(const horizontal of [true,false]) {
        const n=horizontal?h:w
        for(let i=0;i<=n;i++) {
          const px=x+(horizontal?0:i*unit), py=y+(horizontal?i*unit:0)
          const bold=i===0||i===n||((horizontal?top:left)+i)%5===0
          ctx.lineWidth=bold?2:1
          ctx.strokeStyle=bold?'#9a928e':'#d0cbc8'
          ctx.beginPath()
          ctx.moveTo(px,py)
          ctx.lineTo(horizontal?x+w*unit:px,horizontal?py:y+h*unit)
          ctx.stroke()
        }
      }
    }
    const first=page.swatches||0, start=page.swatches?277:1390
    text(ctx,'全图用量   ·   色号  /  色值  /  颗数'+(palette.length>12&&!first?'     更多颜色见附页':''),68,start,24,'#584538')
    palette.slice(first,first+(page.swatches?88:12)).forEach(([id,n],k)=>{
      const u=68+(k%4)*277,v=start+56+Math.floor(k/4)*60
      block(ctx,u,v-18,38,38,8,'#c6bbae')
      block(ctx,u+1,v-17,36,36,7,api.colors[id])
      text(ctx,number(id),u+49,v,23,'#392a24')
      text(ctx,api.colors[id].toUpperCase(),u+95,v,18,'#6e5f55')
      text(ctx,'×'+n,u+260,v,20,'#362820',0,'right')
    })
    text(ctx,'每格放 1 颗同号拼豆，空格留白。色号为乐园色卡序号。现实熨烫请让家长帮忙。',68,1689,23,'#68584d',1104)
    return ctx.canvas.toDataURL('image/jpeg',.96)
  })
}

// 把高分辨率图纸嵌进标准 A4 PDF，离线也能保留中文和色号。
export function chartPDF(jpegs) {
  const data=[],offsets=[0], encoder=new TextEncoder()
  let size=0
  const add=part=>{
    const b=typeof part==='string'?encoder.encode(part):part
    data.push(b)
    size+=b.length
  }
  const section=(n,body)=>{
    offsets[n]=size
    add(n+' 0 obj\n'+body+'\nendobj\n')
  }
  add('%PDF-1.4\n%âãÏÓ\n')
  section(1,'<< /Type /Catalog /Pages 2 0 R >>')
  section(2,'<< /Type /Pages /Count '+jpegs.length+' /Kids ['+jpegs.map((_,i)=>(i*3+3)+' 0 R').join(' ')+'] >>')
  jpegs.forEach((url,i)=>{
    const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0))
    const n=i*3+3
    section(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im '+(n+2)+' 0 R >> >> /Contents '+(n+1)+' 0 R >>')
    const ops='q 595 0 0 842 0 0 cm /Im Do Q\n'
    section(n+1,'<< /Length '+ops.length+' >>\nstream\n'+ops+'endstream')
    offsets[n+2]=size
    add((n+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n')
    add(bytes)
    add('\nendstream\nendobj\n')
  })
  const base=size
  add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
  offsets.slice(1).forEach(o=>add(String(o).padStart(10,'0')+' 00000 n \n'))
  add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+base+'\n%%EOF\n')
  return new Blob(data,{type:'application/pdf'})
}

// 用独立的打印页，避免把按钮和小岛一并印到纸上。
export async function printCharts(pages) {
  const frame=document.createElement('iframe')
  frame.title='拼豆图纸打印'
  frame.style.cssText='position:fixed;left:-120vw;top:0;width:800px;height:1100px;border:0;pointer-events:none'
  document.body.append(frame)
  try {
    const doc=frame.contentDocument
    const style=doc.createElement('style')
    style.textContent='@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0}img{display:block;width:100%;height:100vh;object-fit:contain;break-after:page}img:last-child{break-after:auto}'
    doc.head.append(style)
    await Promise.all(pages.map(url=>{
      const img=doc.createElement('img')
      img.src=url
      doc.body.append(img)
      return img.decode()
    }))
    frame.contentWindow.addEventListener('afterprint',()=>setTimeout(()=>frame.remove(),500),{once:true})
    frame.contentWindow.print()
  } finally {
    setTimeout(()=>frame.remove(),120000)
  }
}

// 把小岛、角色和作品合在同一张打卡明信片上。
export async function makePoster(d,api,park=false) {
  const ctx=paper(1440,1170)
  const [world,avatar,craft]=await Promise.all([localImage(park?parkImage:api.islandImage),localImage(api.avatarImage),localImage(piecePNG(d,api,640))])
  block(ctx,0,0,1440,1170,0,'#fff8e9')
  ctx.save()
  block(ctx,34,34,1372,812,42,'#c0ebda')
  ctx.clip()
  if(world) {
    // 水上乐园取全景，保留中央喷水台。拱门沿用原有的小岛取景。
    const scale=Math.max(1372/world.width,812/world.height)*(park?1:2.95)
    ctx.drawImage(world,720-world.width*scale*(park?.5:.526),park?440-world.height*scale*.5:34,world.width*scale,world.height*scale)
  }
  if(avatar) {
    const h=park?294:421,w=h*avatar.width/avatar.height
    ctx.shadowBlur=16
    ctx.shadowColor='#63361c50'
    ctx.shadowOffsetY=10
    ctx.drawImage(avatar,(park?326:671)-w/2,park?439:299,w,h)
  }
  ctx.restore()
  block(ctx,74,69,256,73,36,'#fffaf1')
  text(ctx,'拼豆乐园',202,107,41,'#df6557',0,'center')
  ctx.save()
  ctx.translate(1147,866)
  ctx.rotate(.083)
  ctx.shadowColor='#793d2d42'
  ctx.shadowBlur=22
  ctx.shadowOffsetY=13
  block(ctx,-209,-213,418,426,31,'white')
  ctx.shadowColor='transparent'
  block(ctx,-189,-193,378,386,22,'#ebf6e8')
  ctx.drawImage(craft,-182,-182,364,364)
  block(ctx,-88,-229,176,53,6,'#ffcb78ee')
  ctx.restore()
  text(ctx,(api.state.player||'小岛居民')+' 的拼豆日记',76,920,40,'#be6953',776)
  text(ctx,d.name,73,1000,70,'#4d3630',776)
  text(ctx,(park?'水上乐园':'彩虹拱门')+'   ·   '+new Date().toLocaleDateString('zh-CN'),76,1093,31,'#886e5a',776)
  return ctx.canvas.toDataURL('image/png')
}

// 意向单只记录工艺信息，并附上按颜色编号的完整图纸。
export async function orderIntent(d,api) {
  const ctx=paper(1240,1754), {cols,rows,total,palette}=counts(d)
  const work=await localImage(piecePNG(d,api,760))
  const dress={frame:'木相框',chain:'金挂环'}[d.decor]||'无'
  block(ctx,0,0,1240,1754,0,'#fff')
  text(ctx,'拼豆乐园   /   实物制作意向单',68,81,37,'#be5846')
  block(ctx,934,48,238,66,29,'#ffeadf')
  text(ctx,'未提交 · 未付款',1053,81,26,'#aa4d37',0,'center')
  text(ctx,d.name,68,190,54,'#443028',1104)
  block(ctx,68,265,1104,724,35,'#fff8ee')
  ctx.drawImage(work,287,295,666,666)
  const lines=[
    ['图案规格',cols+' × '+rows+' 格，'+(boardName[d.board]||'方形')+'底板'],
    ['单件用料',total+' 颗拼豆，'+palette.length+' 种颜色，详见附图'],
    ['装饰参考',dress],
    ['待确认', '制作数量、豆子直径、实物色号、报价与交付方式']
  ]
  lines.forEach(([label,value],i)=>{
    text(ctx,label,78,1093+i*90,28,'#79594b')
    text(ctx,value,302,1093+i*90,29,'#412e27',866)
    block(ctx,70,1135+i*90,1098,2,0,'#efe3d6')
  })
  block(ctx,68,1484,1104,183,27,'#fff1e3')
  text(ctx,'这份意向单仅保存在本机，不代表已下单或付款。',104,1541,31,'#904128')
  text(ctx,'如需制作实物，请家长核对图纸和实物色卡，再与商家商议。',104,1611,27,'#66493c')
  return chartPDF([ctx.canvas.toDataURL('image/jpeg',.96),...charts(d,api)])
}
