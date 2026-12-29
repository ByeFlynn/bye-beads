import './machines.css'
import {handArchive} from './hand-archive.js'

const shapes = {square:'方形',circle:'圆形',hex:'六边形'}
const rainbow=['#ff676e','#ffb04c','#ffdf54','#77ce82','#43c7c4','#60a6ed','#a186e2','#f889af']
const clamp=x=>Math.max(0,Math.min(1,x))

// 体验包只用基础色，第一次进工坊也能选图、领豆、手工拼。
function trialKits(){
  return [
    ['爱心糖',['.......','.22.22.','2222222','2222222','.22222.','..222..','...2...']],
    ['小花朵',['..33..','.3333.','335533','335533','.3333.','..33..']],
    ['小星星',['...5...','..555..','5555555','.55555.','..555..','.55.55.','.5...5.']]
  ].map(([name,rows])=>({name,category:'入门',source:'工坊体验包',grid:rows.map(row=>[...row].map(c=>c==='.'?null:+c))}))
}
// 每段运动都用缓入缓出，避免机械臂瞬移。
function ease(x){x=clamp(x);return x*x*(3-2*x)}
// 工作台用一份独立图纸，摆动或取走一颗豆时不会改到草稿。
function copy(d){return {...d,grid:d.grid.map(row=>row.slice())}}
// 按行折返拼豆，落点顺序与动画和进度条共用。
function scan(d){
  const result=[]
  d.grid.forEach((row,y)=>{
    for(let i=0;i<row.length;i++){
      const x=y%2?row.length-1-i:i
      if(row[x]!=null)result.push({x,y,id:row[x]})
    }
  })
  return result
}
// 把一个页面分成画面和操作台，手机上自动改成上下排列。
function shell(root,api,isPress){
  root.innerHTML=`<section class="mx-room ${isPress?'mx-hot':'mx-cool'}">
    <div class="mx-stage">
      <div class="mx-badge"><i></i><span></span></div>
      <canvas class="mx-canvas" width="1140" height="810" aria-label="${isPress?'热压定型机':'拼豆工作台'}"></canvas>
      <div class="mx-stagebtn"></div>
    </div>
    <div class="mx-controls"></div>
  </section>`
  const room=root.querySelector('.mx-room')
  return {room,canvas:room.querySelector('canvas'),badge:room.querySelector('.mx-badge span'),
    stagebtn:room.querySelector('.mx-stagebtn'),controls:room.querySelector('.mx-controls')}
}
// 三种底板的缩略图用实际轮廓，便于小朋友看图选择。
function shapeIcon(shape){
  const path=shape==='circle'?'<circle cx="14" cy="14" r="11"/>':shape==='hex'?'<path d="M8 4H20L26 14L20 24H8L2 14Z"/>':'<rect x="3" y="3" width="22" height="22" rx="5"/>'
  return `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true">${path}<path d="M11 11h.1m5.9 0h.1M11 17h.1m5.9 0h.1" stroke-width="3" stroke-linecap="round"/></svg>`
}
// 每种颜色只画一次立体豆粒，后续直接复用离屏画布。
function sprite(color){
  const c=document.createElement('canvas')
  c.width=c.height=72
  const p=c.getContext('2d')
  // 融合前的颗粒有内孔、圆边、高光和投影。
  function disc(x,y,r,f){
    p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.fillStyle=f;p.fill()
  }
  disc(36,39,31,'#482b2059');disc(36,37,31,color);disc(36,37,31,'#3a15293d')
  disc(36,32,30,color)
  const g=p.createRadialGradient(19,10,1,37,34,35)
  g.addColorStop(0,'#ffffff99');g.addColorStop(.54,'#ffffff00');g.addColorStop(1,'#41231940')
  disc(36,32,30,g);disc(36,33,13,'#ffffff54');disc(36,31,12,color);disc(36,31,12,'#341b2b98')
  p.beginPath();p.arc(36,34,25,-2.29,-1.41);p.strokeStyle='#ffffff9c';p.lineWidth=3;p.lineCap='round';p.stroke()
  return c
}
// 在一张画布上绘制机床、彩豆和机械动画，不依赖图片素材。
function machineView(canvas,api,s){
  const c=canvas.getContext('2d'), sprites=new Map()
  const {press,w,h}=s
  const tau=Math.PI*2
  const steel=['#fcfaf1','#cdd4d7','#8e9ca9','#dce0df'], chrome=['#fffdf2','#b9bdc5','#758292','#ebe6df']
  const slate=['#5d7287','#364b63','#45546a'],pearl=['#fffdf6','#f7eee0','#d2bfab']
  const mint=['#9deadd','#42bfa7','#248f83'], honey=['#ffeb8d','#ffb429','#ed8128']
  let t=0,f=0,run=false,box=null
  // 等距配色的渐变可同时用于圆弧和多边形。
  function fill(colors,x,y,u,v){
    if(!Array.isArray(colors))return colors
    const g=c.createLinearGradient(x,y,u,v)
    colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k))
    return g
  }
  // 圆角面板保留一圈柔和的描边。
  function rect(x,y,a,b,r,color,edge,l=1.5){
    c.beginPath();c.roundRect(x,y,a,b,r);c.fillStyle=fill(color,x,y,x,y+b);c.fill()
    if(edge){c.strokeStyle=edge;c.lineWidth=l;c.stroke()}
  }
  // 椭圆用来表现俯视的小灯和零件。
  function dot(x,y,a,b,color,edge,l=1){
    c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fillStyle=fill(color,x,y-b,x,y+b);c.fill()
    if(edge){c.lineWidth=l;c.strokeStyle=edge;c.stroke()}
  }
  // 扶手、管道、反光线都用圆头曲线。
  function path(d,color,width){
    c.lineWidth=width;c.strokeStyle=color;c.stroke(new Path2D(d))
  }
  // 柔光限制在机器局部，以免遮住作品。
  function glow(x,y,r,col){
    const g=c.createRadialGradient(x,y,1,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,'#ffd88a00')
    dot(x,y,r,r,g)
  }
  // 一颗彩豆始终围绕自己的中心缩放。
  function bead(x,y,a,b,col){
    if(!sprites.has(col))sprites.set(col,sprite(col))
    c.drawImage(sprites.get(col),x-a*.57,y-b*.58,a*1.14,b*1.14)
  }
  // 小铆钉用同一组光照方向。
  function bolt(x,y,r=6){
    dot(x,y,r+1,r+1,'#637283');dot(x,y-1,r,r,chrome)
    path(`M${x-r*.43} ${y+1}l${r*.83} -3`,'#475865',1.7)
  }
  // 闪光会在任务完成时从机台周围弹出。
  function star(x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=color
    c.fill(new Path2D('M0 -1Q.12 -.12 .8 0Q.12 .12 0 1Q-.12 .12 -.8 0Q-.12 -.12 0 -1'))
    c.restore()
  }
  // 以图案的真实宽高确定格距，触摸与绘制使用同一副坐标。
  function layout(cx,cy,maxW,maxH){
    const dx=Math.min(maxW/w,maxH/h/.866),dy=dx*.866
    const width=w*dx,height=h*dy
    box={x:cx-width/2,y:cy-height/2,dx,dy,width,height,cx,cy}
  }
  // 方形、圆形、六角形采用同一套可落豆判断。
  function boardPath(extra=0){
    const {cx,cy,width,height}=box,a=width/2+extra,b=height/2+extra
    const p=new Path2D()
    if(s.shape==='circle')p.ellipse(cx,cy,a,b,0,0,tau)
    else if(s.shape==='hex'){
      for(let i=0;i<6;i++){
        const q=i*tau/6
        p.lineTo(cx+a*Math.cos(q),cy+b*Math.sin(q)/.8660254)
      }
      p.closePath()
    }else p.roundRect(cx-a,cy-b,a*2,b*2,Math.min(a,b,10))
    return p
  }
  // 平面模式的大板按格距缓存底稿，机械臂每次只向图层增加新放下的豆子。
  let tiles
  function bigBoard(count,hand,ghost,melt){
    const {x,y,width,height}=box,step=6
    const style=[s.shape,hand,ghost,hand?s.color:''].join('/')
    if(!tiles||tiles.order!==s.order||tiles.style!==style||tiles.count>count){
      const layer=document.createElement('canvas')
      layer.width=w*step;layer.height=h*step
      const g=layer.getContext('2d')
      tiles={order:s.order,style,count:0,layer,g}
      for(const p of s.order){
        const bad=!s.valid(p.x,p.y)
        if(hand||ghost||bad){
          g.fillStyle=bad?'#f44e47aa':api.colors[p.id]+(hand&&p.id===s.color?'cb':'55')
          g.fillRect(p.x*step,p.y*step,5,5)
        }
      }
    }
    const {g,layer}=tiles
    function place(i,j,id){
      const col=api.colors[id]
      if(!sprites.has(col))sprites.set(col,sprite(col))
      g.drawImage(sprites.get(col),i*step,j*step,step,step)
      if(!s.valid(i,j)){
        g.fillStyle='#f8525cbf';g.fillRect(i*step,j*step,step,step)
      }
    }
    if(hand){
      if(tiles.count===0)for(const key of s.taken)place(key%w,Math.floor(key/w),s.work.grid[Math.floor(key/w)][key%w])
      for(const key of s.drops.keys())place(key%w,Math.floor(key/w),s.work.grid[Math.floor(key/w)][key%w])
      s.drops.clear()
    }else for(let i=tiles.count;i<count;i++){
      const p=s.order[i];place(p.x,p.y,p.id)
    }
    tiles.count=count
    c.drawImage(layer,x,y,width,height)
    if(melt>0){
      c.globalAlpha=melt*.6
      c.drawImage(layer,x,y+height/h*.17,width,height)
      c.globalAlpha=1
    }
  }
  // 绘制底板、定位孔、落豆回弹和热压后贴合的边缘。
  function board(melt=0){
    const {x,y,dx,dy,height}=box
    c.save();c.translate(0,6);c.fillStyle='#bba58e';c.fill(boardPath(7));c.restore()
    c.fillStyle=fill(['#fffefa','#fff7de','#e4d8c7'],x,y,x,y+height)
    c.fill(boardPath(7))
    c.strokeStyle='#fffef5';c.lineWidth=3;c.stroke(boardPath(5))
    const count=press||s.stage==='done'?s.order.length:s.placed
    const hand=s.stage==='hand',ghost=!press&&(s.stage==='ready'||s.stage==='short')
    if(w*h>4096)bigBoard(count,hand,ghost,melt)
    else drawCells(count,hand,ghost,melt)
    if(!press&&(s.stage==='done'||hand))drawFocus()
  }
  function drawCells(count,hand,ghost,melt){
    const {x,y,dx,dy}=box
    const rx=Math.min(5,dx*.16),ry=rx*.84
    c.beginPath()
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      if(!s.valid(i,j))continue
      const a=x+(i+.5)*dx,b=y+(j+.5)*dy
      c.moveTo(a+rx,b);c.ellipse(a,b,rx,ry,0,0,tau)
    }
    c.fillStyle='#d4c7b9';c.fill()
    c.save();c.translate(0,-ry*.69);c.fillStyle='#fffefa';c.fill();c.restore()
    for(let k=0;k<s.order.length;k++){
      const {x:i,y:j,id}=s.order[k],a=x+(i+.5)*dx,b=y+(j+.5)*dy
      const bad=!s.valid(i,j),col=api.colors[id]||'#877265'
      const key=j*w+i
      if(hand&&!s.taken.has(key)){
        const selected=id===s.color
        if(selected)c.setLineDash([Math.max(1,dx*.104),Math.max(1,dx*.084)])
        dot(a,b,dx*.412,dy*.412,col+(selected?'b8':'52'),selected?'#774730':'#b899797a',dx*(selected?.049:.028))
        if(selected)c.setLineDash([])
        dot(a,b,dx*.134,dy*.134,'#fff9e5')
        continue
      }
      if(!hand&&k>=count){
        if(ghost||bad)dot(a,b,dx*.434,dy*.434,bad?'#ff574b99':col+'40')
        continue
      }
      const drop=hand&&s.drops.has(key)?clamp((t-s.drops.get(key))/.23):1
      const up=(1-drop)**2
      const hop=hand?1+.23*up+.055*Math.sin(Math.PI*drop):!press&&run&&k===count-1?1+.14*Math.sin(tau*s.pulse/2):1
      if(melt>0)rect(a-dx*.495,b-dy*.5,dx,dy,Math.max(.2,dy*(.47-.32*melt)),col)
      c.globalAlpha=1-.77*melt
      bead(a,b-up*Math.min(42,dy*1.2),dx*hop,dy*hop,col)
      if(drop<1)dot(a,b,dx*(.54+.14*drop),dy*(.54+.14*drop),'transparent','#37bc9b',dx*.056*(1-drop))
      else if(hand)s.drops.delete(key)
      c.globalAlpha=1
      if(bad)rect(a-dx*.5,b-dy*.5,dx,dy,3,'#ec3e3833','#e85040',Math.min(3,dx*.23))
    }
  }
  function drawFocus(){
      const {x,y,dx,dy}=box
      for(const [cell,col] of [[s.focus,'#ffb332'],[s.picked,'#198d88']]){
        if(!cell)continue
        const xx=x+cell.x*dx,yy=y+cell.y*dy
        rect(xx-2,yy-2,dx+4,dy+4,4,'#ffffff15','#fff',6)
        rect(xx-2,yy-2,dx+4,dy+4,4,'#ffffff00',col,3.5)
      }
  }
  // 地面柔影和两边的盆栽把机床放进同一个小岛场景。
  function backdrop(){
    dot(383,476,314,43,'#8b6c5220');dot(385,477,267,33,'#75534c22')
    for(const [x,y,scale] of [[91,406,.89],[656,369,.77]]){
      c.save();c.translate(x,y);c.scale(scale,scale)
      dot(0,3,39,11,'#77603a29')
      rect(-27,-44,54,48,12,['#ffca95','#db825a'],'#c57254')
      rect(-33,-50,66,15,7,['#ffd5a4','#f7a271'])
      for(let i=-2;i<=2;i++){
        c.save();c.translate(i*5,-50);c.rotate(.56*i);dot(0,-20,12,26,i%2?['#b6da6b','#578d5a']:['#7fce99','#3c856b']);c.restore()
      }
      c.restore()
    }
    for(let i=0;i<6;i++)star([97,127,668,73,702,692][i],[115,81,121,243,253,207][i],6+Math.sin(t*1.9+i)*2,'#ffffffba')
  }
  // 机械臂分为两段，末端落点反推肘关节，短距离时伸缩臂会自动收回。
  function arm(x,y,grab){
    const ax=154,ay=238,bx=x,by=y-54
    const u=bx-ax,v=by-ay,dist=Math.max(.001,Math.hypot(u,v))
    const lift=Math.min(131,Math.sqrt(Math.max(0,224*224-dist*dist/4)))
    const ex=(ax+bx)/2+v/dist*lift,ey=(ay+by)/2-u/dist*lift
    // 把长杆的高光放在外侧，转动时保持粗细不变。
    function strut(x1,y1,x2,y2){
      c.save();c.translate(x1,y1);c.rotate(Math.atan2(y2-y1,x2-x1))
      const len=Math.hypot(x2-x1,y2-y1)
      rect(-2,-13,len+4,30,12,chrome,'#697788',2)
      rect(18,-8,Math.max(1,len-36),9,4,'#fff9')
      rect(len*.43,-11,17,26,4,mint,'#387f76')
      c.restore()
    }
    rect(122,224,69,54,14,steel,'#798398',2)
    strut(ax,ay,ex,ey);strut(ex,ey,bx,by)
    for(const [a,b] of [[ax,ay],[ex,ey],[bx,by]]){
      dot(a,b,21,21,steel,'#606f80',2)
      dot(a,b,15,15,honey,'#a76828',1);bolt(a,b,8)
    }
    rect(x-12,by+14,24,21,5,slate)
    rect(x-19,by+25,38,13,5,mint,'#467972')
    for(const a of [-1,1]){
      const j=x+a*(grab?10:16)
      path(`M${x+a*10} ${by+39} L${j} ${by+46}l${-a*4} 8`,'#526175',6)
    }
    if(grab)bead(x,y-4,14,14,api.colors[grab.id])
  }
  // 漏斗里储存分色豆，出口的珠子沿透明管持续下落。
  function funnel(){
    path('M608 97H634Q646 97 646 109V136Q646 147 634 147H595','#8996a4',8)
    path('M608 96H634Q646 96 646 109V136Q646 146 634 146H595','#fbffff',3)
    rect(557,151,55,38,8,steel,'#60717e')
    rect(572,120,25,41,6,'#dfffffb0','#748da4',2)
    if(run)bead(584,133+((t*48)%25),14,14,rainbow[Math.floor(t*2)%8])
    const glass=new Path2D('M530 71Q584 57 638 71L596 136Q586 142 572 136Z')
    c.save();c.clip(glass);c.fillStyle='#bde4ec8a';c.fill(glass)
    for(let j=0;j<6;j++)for(let i=0;i<9;i++){
      bead(536+i*12+(j%2)*4,81+j*10+(run?Math.sin(10*t+i)*2:0),12,12,rainbow[(i+j*3)%8])
    }
    c.restore();c.lineWidth=3;c.strokeStyle='#edfaff';c.stroke(glass)
    dot(584,71,55,12,'#b3d9ec8c','#99b4c6',3)
    dot(584,69,54,11,'#ffffff1a','#fff',3)
    path('M544 83L563 113','#ffffffad',6);rect(566,134,36,11,4,chrome)
    bolt(567,170,5);bolt(602,170,5)
  }
  // 豆宝会眨眼，忙碌时跟着机器轻轻点头。
  function robot(){
    const bob=Math.sin(t*(run?7:2))*2,blink=(t%4.5)<.13
    c.save();c.translate(371,89+bob)
    rect(-18,19,36,38,8,slate);rect(-59,-10,118,23,10,honey,'#cf722b')
    path('M0 -31V-49','#7c8d94',5);dot(0,-49,8,8,run?mint:honey)
    rect(-46,-35,92,70,23,pearl,'#8696a5',2)
    rect(-36,-21,72,41,15,slate)
    for(const j of [-1,1]){
      dot(j*17,-2,4,blink?1:7,'#bafbef');dot(j*25,8,4,2,'#ff9083')
    }
    path('M-5 6Q0 11 5 6','#fff8d9',2.4)
    c.restore()
  }
  // 传送带每颗豆都跟随曲线行走，末端做下坡转弯。
  function conveyor(){
    const belt='M583 188L583 328Q584 377 644 419Q681 440 703 472'
    for(const [color,width] of [['#677381',75],['#d7dadd',69],['#4c5669',54],['#253b50',47]])path(belt,color,width)
    for(let i=0;i<22;i++){
      const d=((i+(run?(t*5)%22:0))%22)/22
      const u=clamp((d-.48)/.52)
      const x=583+119*(u*u*(1.88-.88*u)),y=188+284*d
      c.save();c.translate(x,y);c.rotate(-Math.atan2(119*u*(3.76-2.64*u),145))
      if(i%6===0)rect(-24,-5,48,10,3,chrome)
      else for(let j=-1;j<=1;j++)bead(j*14,0,13,13,rainbow[(i+4)%8])
      c.restore()
    }
    bolt(554,205,5);bolt(611,205,5);bolt(680,487,5)
  }
  // 拼豆工坊上的机械臂跟随当前格子，空闲时回到侧边待命。
  function sorter(){
    rect(111,146,521,349,52,slate,'#657079',3)
    rect(112,119,520,346,46,steel,'#687888',3)
    rect(132,140,484,296,38,slate,'#edf0ee',4)
    rect(157,137,395,302,26,['#87999e','#b0bcc0'],'#69737e',3)
    for(let i=0;i<11;i++){
      rect(162,154+i*25,385,19,8,chrome,'#607683')
      rect(509,154+i*25,23,18,6,mint)
    }
    rect(226,453,278,39,13,slate,'#798796')
    for(let i=0;i<9;i++)rect(240+28.5*i,460,23,24,5,i%3?chrome:honey)
    for(const x of [143,593]){
      rect(x-26,414,56,76,15,steel,'#607288',2)
      bolt(x+2,430);dot(x+2,463,10,10,run?mint:honey,'#697781',2)
    }
    rect(239,99,246,54,18,chrome,'#71818c',2)
    for(let i=0;i<24;i++)bead(253+i*9.6,121,10,10,rainbow[Math.floor(i/3)])
    robot();conveyor();funnel()
    layout(359,288,338,274);board()
    let qx=215,qy=173,grab=null
    if((run||s.stage==='paused')&&s.order.length){
      const a=s.order[Math.max(s.fixed,s.placed-1)],b=s.order[Math.min(s.order.length-1,s.placed)]
      const mix=ease(s.pulse*1.25),step=ease(f/.09)
      const xx=box.x+box.dx*(a.x+.5+(b.x-a.x)*mix)
      const yy=box.y+box.dy*(a.y+.5+(b.y-a.y)*mix)
      qx+=(xx-qx)*step;qy+=(yy-qy)*step-Math.sin(Math.PI*s.pulse)*10
      grab=b
      dot(xx,yy,13,6,'#39282333')
    }
    arm(qx,qy,grab)
  }
  // 热压机依次送入底板、关上透明护门、加热与开仓。
  function heater(){
    const insert=ease(f/.218)-ease((f-.804)/.181)
    const shut=ease((f-.193)/.126)-ease((f-.727)/.101)
    const down=ease((f-.316)/.111)-ease((f-.621)/.1)
    const heat=ease((f-.362)/.073)-ease((f-.669)/.127)
    const melt=ease((f-.379)/.331)
    // 机身侧边的回流管和保温弯头。
    path('M583 199H635Q668 199 668 231V356Q668 379 640 379H600','#75808e',31)
    path('M583 198H635Q668 198 668 230V355Q668 378 640 378H600','#bcc6cf',24)
    path('M583 192H635Q663 192 663 223V350','#f9f9f4',5)
    for(const y of [244,322])rect(650,y,36,16,4,chrome,'#7b838a')
    rect(103,80,517,388,63,slate,'#697080',2)
    rect(103,72,517,376,56,steel,'#677588',3)
    rect(122,96,476,342,39,['#f6f5ee','#b7b9bd','#a4afbb','#dadfdf'],'#fff9',2)
    rect(169,135,384,303,36,['#977160','#493a39','#836b56'],'#707a84',4)
    rect(179,144,365,282,28,['#613e37','#402d2f','#9c6b47'],'#ffa864',3)
    for(let i=0;i<6;i++)rect(195,191+34*i,332,16,6,['#765141','#4d3631'])
    for(const x of [139,583]){
      bolt(x,124,7);bolt(x,385,7)
      dot(x,191,18,18,slate);dot(x,191,14,14,honey);dot(x,191,10,10,'#ffe79c')
      glow(x,191,33+18*heat,'#ff901bdb')
      for(let j=0;j<4;j++)rect(x-10,262+j*14,20,7,4,j<4*f?'#ffbd5b':'#687379')
    }
    // 顶部透明罩里可以看见循环线圈。
    path('M397 65H495Q520 65 520 87','#788596',22)
    path('M397 61H495Q516 61 516 84','#e0e4e7',13)
    rect(494,79,51,14,5,chrome)
    rect(257,28,177,69,31,['#f9fbfcc9','#91afbbac'],'#99a7b0',2)
    for(let i=0;i<3;i++){
      rect(282,48+i*13,128,10,6,heat>.1?honey:chrome)
    }
    rect(266,37,153,44,17,'#e8fbff5c','#fffb')
    rect(247,85,197,20,8,chrome,'#8f949c')
    path('M283 46H340','#fff9',4)
    rect(204,112,302,9,5,'#676f7b')
    for(let i=0;i<19;i++)rect(209+15.5*i,114,13,5,2,i<19*f?'#ffd464':'#b9b0a1')
    // 滑轨缩进时，底板投影也随之收小。
    const y=358-85*insert
    const a=185-24*insert,b=124-16*insert
    rect(146,369,432,133,27,slate,'#536072',3)
    rect(143,348,438,137,25,steel,'#718395',3)
    rect(230,460,266,16,7,slate)
    for(let i=0;i<14;i++)rect(236+i*18.3,464,14,7,3,chrome)
    rect(362-a,y-b,2*a,2*b,16,slate,'#87919c',2)
    rect(362-a+5,y-b-5,2*a-10,2*b,16,chrome,'#fefc')
    for(const x of [362-a+16,362+a-16]){
      bolt(x,y-b+16);bolt(x,y+b-23)
    }
    layout(362,y-6,(a-24)*2,(b-15)*2)
    if(s.stage!=='empty')board(melt)
    // 加热板压下来后变成半透明，保留作品可见性。
    rect(338,146,49,51+down*99,8,chrome,'#634733')
    rect(312,157+down*94,102,37,10,steel,'#65687a',2)
    rect(342,167+down*94,41,13,5,honey,'#9c632a')
    c.save()
    c.globalAlpha=1-down*.76
    rect(221,178+down*30,286,42+down*134,15,['#f8f5e9','#b6bfc4','#838f9a'],'#7b6755',2)
    c.restore()
    const edge=210+down*164
    rect(229,edge,270,9,5,['#fff9b7','#ffad37','#ff7814'])
    if(shut>0){
      const end=145+258*shut
      rect(180,144,363,end-144,14,['#fff6e63d','#ffc27f1f'],'#fff4eaba',2)
      path(`M210 156L218 ${Math.max(156,end-15)}`,'#fffb',4)
      rect(173,end-3,377,16,7,chrome,'#636978')
    }
    if(heat>0){
      c.save();c.globalAlpha=heat*.8
      glow(362,240,218,'#ffad30a3')
      const sweep=(f*8%1)*188+164
      rect(235,sweep,254,8,4,'#fff5a19e')
      for(let i=0;i<4;i++){
        const xx=301+31*i,yy=37-((t*38+i*8)%32)
        c.globalAlpha=heat*(yy/45)
        dot(xx+Math.sin(t*4+i)*5,yy,10+i,11+i,'#fff8e8')
      }
      c.restore()
    }
  }
  // 坐标统一转回画布的设计尺寸，缩放和高清屏都能点准。
  function locate(ev){
    if(!box)return null
    const rect=canvas.getBoundingClientRect()
    const x=Math.floor(((ev.clientX-rect.left)*760/rect.width-box.x)/box.dx)
    const y=Math.floor(((ev.clientY-rect.top)*(s.stage==='hand'?710:540)/rect.height-box.y)/box.dy)
    if(x<0||x>=w||y<0||y>=h)return null
    return {x,y}
  }
  // 只在机器运行或需要呼吸动效时刷新这一帧。
  function draw(now){
    const height=s.stage==='hand'?710:540
    c.setTransform(canvas.width/760,0,0,canvas.height/height,0,0)
    c.clearRect(0,0,760,height);c.lineCap='round';c.lineJoin='round'
    t=now/1000;run=s.stage==='running';f=s.progress
    if(s.stage==='hand'){layout(380,352,716,632);board()}
    else if(s.zoom){layout(380,267,658,430);board()}
    else{backdrop();if(press)heater();else sorter()}
    if(s.stage==='done'&&!s.zoom)for(let i=0;i<10;i++)star(145+44*i,94+14*Math.sin(t*4+i),6+3*Math.sin(t*6+i),'#ffd247')
  }
  return {draw,locate}
}

// 让两台机器共用校验和页面生命周期，离开后立即停止动画与回调。
function mountMachine(root,api,press,params={}){
  const {aligned=false}=params
  const plate=press?api.state.plate:api.state.draft
  const d=plate?.grid?.length&&plate.grid[0]?.length?copy(plate):{name:'',grid:Array.from({length:13},()=>Array(13).fill(null))}
  const w=d.grid[0].length,h=d.grid.length,seq=scan(d),total=seq.length
  const masks={}
  for(const shape of Object.keys(shapes)){
    masks[shape]=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>api.boardOK(x,y,w,h,shape)))
  }
  const s={press,w,h,shape:press&&Object.hasOwn(shapes,d.board)?d.board:'square',work:copy(d),
    order:seq,stage:total?'ready':'empty',progress:0,placed:0,pulse:0,mode:'move',focus:null,picked:null,
    valid:(x,y)=>!!masks[s.shape][y]?.[x],zoom:false,
    taken:new Set(),color:null,drops:new Map(),fixed:0}
  const {room,canvas,badge,controls,stagebtn}=shell(root,api,press)
  const {draw,locate}=machineView(canvas,api,s)
  let stopped=false,busy=false,frame=0,last=0,elapsed=0,nextDraw=0,lastSound=-200
  let history=[],pointer=null
  const archive=!press&&total?handArchive(d.grid):null,trials=!press&&!total?trialKits():[]
  const byKey=new Map(seq.map(p=>[p.y*w+p.x,p]))
  const remaining=new Map()
  let duration=6600,finishAt=0,dirty=false,warning=false
  const icon=(id,n=20)=>api.icon(id,n)
  const deficit=()=>api.shortage(s.work)
  const outside=()=>s.order.reduce((sum,p)=>sum+(s.valid(p.x,p.y)?0:1),0)
  if(aligned&&total&&!press){s.progress=1;s.placed=total;s.stage='done'}
  if(total&&deficit()>0)s.stage='short'
  if(press&&total&&outside())s.stage='bad'
  if(!press&&s.stage==='ready')restoreHand()
  const title=api.esc(String(d.name||'我的拼豆'))
  let image=total?api.thumb(d,124):''
  // 所有行为都由页面本身代理，重绘按钮时不重复注册事件。
  function button(action,label,id,cls='',disabled=false){
    return `<button type="button" data-mx="${action}" class="btn ${cls}" ${disabled||busy?'disabled':''}>${id?icon(id):''}<span>${label}</span></button>`
  }
  // 缩放只影响底板本身，不会离开拼豆工作台。
  function zoomButton(){
    const path=s.zoom?'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6':'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'
    const label=s.zoom?'返回机台':'放大底板'
    return `<button type="button" data-mx="zoom" aria-label="${label}" title="${label}" class="btn tiny"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span>${label}</span></button>`
  }
  // 阶段提示跟随机械动作更新，让孩子看到下一步会发生什么。
  function phase(){
    if(s.stage==='hand')return '手工拼豆'
    if(s.stage==='paused')return '已暂停'
    if(s.stage==='done')return press?'定型完成':'拼豆完成'
    if(s.stage==='running'){
      if(!press)return s.progress<.09?'正在取豆':'正在拼豆'
      const p=s.progress
      return p<.19?'送入底板':p<.32?'关闭护门':p<.43?'压板下降':p<.63?'加热融合':p<.8?'冷却定型':'送出成品'
    }
    if(s.stage==='empty')return press?'等待底板':'等待图纸'
    if(s.stage==='short')return '等待补给'
    if(s.stage==='bad')return '检查底板'
    return press?'等待定型':'准备就绪'
  }
  // 只更新进度数字，避免动画每一帧都重建操作面板。
  function progress(){
    const status=phase(),pct=Math.round(100*(press?s.progress:s.placed/Math.max(total,1)))
    if(badge.textContent!==status)badge.textContent=status
    const fill=controls.querySelector('.mx-bar i')
    if(!fill)return
    fill.style.width=pct+'%'
    const stage=controls.querySelector('.mx-progress strong'),label=controls.querySelector('.mx-progress b')
    const text=press?pct+'%':`${s.placed} / ${total} 颗`
    if(stage.textContent!==status)stage.textContent=status
    if(label.textContent!==text)label.textContent=text
  }
  // 形状可随时试选，排完的豆子保持原位，红色描边表示超出底板。
  function shapeButtons(){
    return `<div class="mx-shapes" role="group" aria-label="选择底板">${Object.entries(shapes).map(([shape,label])=>
      `<button type="button" data-mx="shape-${shape}" aria-pressed="${s.shape===shape}" ${busy?'disabled':''}>${shapeIcon(shape)}${label}</button>`
    ).join('')}</div>`
  }
  // 手工拼好的保留在前面，机械臂从后面第一颗未放的豆子开始。
  function sortRemaining(){
    s.placed=s.taken.size
    s.order=[...s.taken].map(k=>byKey.get(k)).concat(seq.filter(p=>!s.taken.has(p.y*w+p.x)))
    remaining.clear()
    for(const p of s.order.slice(s.placed))remaining.set(p.id,(remaining.get(p.id)||0)+1)
  }
  // 重新选板只恢复这块板的进度，非法位置和重复记录会被丢弃。
  function restoreHand(){
    const row=archive.load(s.shape)
    s.taken=new Set((row?.order||[]).filter(k=>byKey.has(k)&&s.valid(k%w,Math.floor(k/w))))
    sortRemaining()
    s.color=remaining.has(row?.color)?row.color:[...remaining].sort((a,b)=>b[1]-a[1])[0]?.[0]
    s.drops.clear();finishAt=0
  }
  // 连划时合并写入，手指松开或离开页面时再保存。
  function saveHand(){
    if(!dirty||!archive)return
    dirty=false
    if(!archive.save(s.shape,[...s.taken],s.color)&&!warning){
      warning=true;api.toast('设备没有保存这次手工进度')
    }
  }
  // 同步余量，不重建调色板，以便长色卡停在原来的位置。
  function colorStatus(){
    for(const b of controls.querySelectorAll('[data-mx-color]')){
      const id=Number(b.dataset.mxColor),n=remaining.get(id)||0
      b.disabled=!n;b.setAttribute('aria-pressed',String(n>0&&s.color===id))
      b.querySelector('small').textContent=n?'还差 '+n:'完成'
    }
    controls.querySelector('[data-mx="undoHand"]').disabled=!s.placed
    controls.querySelector('[data-mx="start"]').disabled=s.placed===total
    progress()
  }
  // 提示具体颜色，但不替孩子选色或代填。
  function reveal(id){
    const b=controls.querySelector('[data-mx-color="'+id+'"]')
    if(!b)return
    b.scrollIntoView({block:'nearest',inline:'nearest'})
    b.animate?.([{transform:'translateY(0)'},{transform:'translateY(-3px)'},{transform:'translateY(0)'}],{duration:240,iterations:2})
  }
  // 手工只允许往图纸上对应颜色的空位放一颗。
  function put(cell,hint=false){
    if(!cell||!s.valid(cell.x,cell.y)||s.stage!=='hand')return
    const key=cell.y*w+cell.x,p=byKey.get(key)
    if(!p||s.taken.has(key))return
    if(p.id!==s.color){
      if(hint){api.toast('这里用 '+(p.id+1)+' 号豆');reveal(p.id)}
      return
    }
    const now=performance.now()
    s.taken.add(key);s.placed=s.taken.size;s.drops.set(key,now/1000)
    remaining.set(p.id,remaining.get(p.id)-1)
    if(now-lastSound>42){api.sound('bead');lastSound=now}
    if(s.placed===total)finishAt=now+430
    else if(!remaining.get(p.id)){
      reveal([...remaining].find(([,n])=>n>0)[0])
      api.toast('这盒拼好啦，选下一种颜色吧')
    }
    dirty=true;colorStatus()
  }
  // 沿按住的轨迹补齐经过的格子，滑过其他颜色时保留原样。
  function stroke(cell){
    const from=pointer.last
    pointer.last=cell
    if(!cell||!from){put(cell);return}
    const x=cell.x-from.x,y=cell.y-from.y,n=Math.max(Math.abs(x),Math.abs(y))
    for(let i=1;i<=n;i++)put({x:Math.round(from.x+x*i/n),y:Math.round(from.y+y*i/n)})
  }
  // 撤销单颗后保留颜色选择，方便马上放回。
  function undoHand(){
    if(!s.taken.size)return
    const key=[...s.taken].pop(),id=byKey.get(key).id
    s.taken.delete(key);s.drops.delete(key);s.placed=s.taken.size
    s.color=id;remaining.set(id,(remaining.get(id)||0)+1)
    dirty=true;finishAt=0;colorStatus();saveHand();reveal(id)
  }
  // 只有主动选择自动拼豆，才会让机械臂接管。
  function startHand(){
    if(press||!total||busy||outside())return
    if(deficit()){s.stage='short';panel();return}
    s.stage='hand';s.focus=s.picked=null;s.zoom=false
    panel()
    if(s.placed===total)finishAt=performance.now()+430
    else if(s.placed)api.toast('已恢复上次手工进度')
  }
  // 背包、边界和取下的颗粒分别校验，避免少豆的作品进入热压机。
  function panel(){
    const active=s.stage==='running'||s.stage==='paused'
    const done=s.stage==='done',edit=done&&!press,hand=s.stage==='hand'
    const missing=total-s.order.length,out=outside(),short=total?deficit():0
    room.classList.toggle('mx-busy',active)
    room.classList.toggle('mx-ready',edit||hand)
    room.classList.toggle('mx-hand',hand)
    room.classList.toggle('mx-zoomed',s.zoom)
    const height=hand?1065:810
    if(canvas.height!==height)canvas.height=height
    canvas.tabIndex=edit||hand?0:-1
    canvas.setAttribute('aria-label',hand?'手工拼豆，用方向键选择格子，回车放豆':edit?'用方向键选择格子，按回车移动或取下豆粒':'机器动画')
    stagebtn.innerHTML=edit?zoomButton():''
    const safety=`<div class="mx-safety">${icon('shield',24)}<span><strong>这里只是虚拟热压</strong>现实熨烫需要家长陪同，请让大人操作。</span></div>`
    const summary=total?
      `<div class="mx-summary"><img alt="" src="${image}"><div><strong>${title}</strong><small>${w} × ${h} 格 · ${total} 颗${press?' · '+shapes[s.shape]+'底板':''}</small></div>
      <button class="btn circle" type="button" data-mx="preview" title="预览作品" aria-label="预览作品" ${busy||active||!s.order.length?'disabled':''}>${icon('eye',23)}</button></div>`:''
    let body='',actions=''
    if(s.stage==='empty'){
      body=`<div class="mx-note"><span>${icon(press?'truck':'image',36)}</span>
      <h2>${press?'还没有排好的底板':'先来设计一张图纸'}</h2>
      <p>${press?'排好豆子，小车就会把底板送过来。':'选一张喜欢的模板，或画出自己的图案。'}</p></div>`
      actions=press&&api.state.draft?.grid?.some(r=>r.some(i=>i!=null))?
        button('sorter','去拼豆','arrowRight','primary'):button('studio','去创作工坊','brush','primary')
      if(trials.length){
        body='<div class="mx-config"><h3>手工拼豆 · 选个免费体验包</h3><div class="mx-shapes mx-trials">'+trials.map((item,i)=>
          '<button data-mx="trial-'+i+'"><img alt="" src="'+api.thumb(item,104)+'">'+item.name+'</button>').join('')+'</div></div>'+
          '<div class="mx-tip">选一张小图，就能领齐彩豆，开始手工拼。</div>'
        actions=button('studio','去创作工坊选更多图纸','book')
      }
    }else if(s.stage==='short'||s.stage==='bad'){
      body=`<div class="mx-note"><span>${icon('alert',33)}</span><h2>${short?'还差 '+short+' 颗豆子':'换一块底板吧'}</h2>
      <p>${short?'去材料商店免费补齐。':'有 '+out+' 颗豆子在底板外，需要重新拼豆。'}</p></div>`
      actions=short?button('supply','去补齐材料','truck','primary'):button('sorter','返回拼豆工坊','arrowRight','primary')
    }else if(hand){
      const ids=[...new Set(seq.map(p=>p.id))]
      body='<div class="mx-progress"><div><strong></strong><b></b></div><div class="mx-bar"><i></i></div></div>'+
        '<div class="mx-colors" aria-label="选择豆子颜色">'+ids.map(id=>
          '<button data-mx="color" data-mx-color="'+id+'" style="--bean:'+api.colors[id]+'"><i></i><span>'+(id+1)+' 号<small></small></span></button>').join('')+'</div>'+
        '<div class="mx-tip">'+icon('brush',18)+'选好颜色，点按或划过同色虚线圈。</div>'
      actions=button('undoHand','撤销','undo')+button('leaveHand','换板','shapes')+button('start','自动拼豆','robot','mint')
    }else if(active||press&&done){
      body=`<div class="mx-progress"><div><strong></strong><b></b></div><div class="mx-bar"><i></i></div></div>`
      if(!press)actions=s.stage==='running'?button('pause','暂停拼豆','pause'):button('resume','继续拼豆','play','mint')
      else actions=button('wait',done?'正在收藏作品':'定型中，请稍等',done?'check':'flame','primary',true)
    }else if(press){
      body=`<div class="mx-note mx-accept"><span>${icon('check',31)}</span><h2>底板已送达</h2><p>压好后，作品会自动存入画廊。</p></div>`
      actions=button('start','开始热压定型','flame','primary')
    }else{
      let tip=out?`${out} 颗超出边界，换块底板或移回去。`:missing?`缺 ${missing} 颗豆，请撤销或补回。`:
        edit?(s.mode==='erase'?'点一颗豆子取下，随时可以撤销。':s.picked?'再点一个位置，移动或交换。':'点选一颗豆子，再点新位置。'):s.placed?'已拼 '+s.placed+' 颗，可以继续手工或让机器接着拼。':'选好底板，自己动手拼一拼。'
      if(out&&!edit)tip=`${out} 颗会超出边界，试试方形底板。`
      body=`<div class="mx-config"><h3>${edit?'调整底板':'选择底板'}</h3>${shapeButtons()}</div>`
      if(edit){
        body+=`<div class="mx-tools">${button('move','移动','brush',s.mode==='move'?'mint tiny':'tiny')}${button('erase','取下','eraser',s.mode==='erase'?'mint tiny':'tiny')}${button('undo','撤销','undo','tiny',!history.length)}</div>`
      }
      body+=`<div class="mx-tip ${out||missing?'mx-warn':''}" role="status">${icon(out||missing?'alert':'check',18)}<span>${tip}</span></div>`
      if(edit)actions=button('restart','重排','rotate','mx-reset')+(missing?button('fix','补回豆子','check','mint'):button('send','送往热压定型','truck','primary',out>0))
      else actions=button('hand',s.placed?'继续手工':'手工拼豆','grid','primary',out>0)+button('start','自动拼豆','robot','',out>0)
    }
    controls.innerHTML=`${summary}<div class="mx-body">${body}</div>${press?safety:''}<div class="mx-actions">${actions}</div>`
    if(hand)colorStatus()
    else progress()
    draw(performance.now())
  }
  // 编辑前仅保存格子数据，避免反复复制参考图。
  function remember(){
    history.push(s.work.grid.map(row=>row.slice()))
    if(history.length>64)history.shift()
  }
  // 改了底板之后同步重算图纸，预览、缺豆和发货使用同一份结果。
  function refresh(){
    s.order=scan(s.work);s.placed=s.order.length;s.picked=null
    image=api.thumb(s.work,124)
    panel();api.sound('bead')
  }
  // 点击或拖动都允许和已有豆子交换位置，不会静默覆盖。
  function editAt(cell){
    if(!cell||busy||press||s.stage!=='done')return
    const {x,y}=cell,grid=s.work.grid
    if(s.mode==='erase'){
      if(grid[y][x]==null)return
      remember();grid[y][x]=null;refresh();return
    }
    if(!s.picked){
      if(grid[y][x]==null)return
      s.picked=cell;panel();return
    }
    const a=s.picked
    if(a.x===x&&a.y===y){s.picked=null;panel();return}
    if(!s.valid(x,y)){api.toast('请放在底板里面');return}
    remember()
    const saved=grid[y][x];grid[y][x]=grid[a.y][a.x];grid[a.y][a.x]=saved
    refresh()
  }
  // 按颜色清点少了哪些豆，优先放回图纸原来的空位。
  function restore(){
    const left=new Map(),grid=s.work.grid
    s.order.forEach(({id})=>left.set(id,(left.get(id)||0)+1))
    const missing=seq.filter(({id})=>{
      if(!left.get(id))return true
      left.set(id,left.get(id)-1);return false
    })
    const free=new Set()
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(grid[y][x]==null&&s.valid(x,y))free.add(y*w+x)
    if(free.size<missing.length){api.toast('底板空间不够，试试方形底板');return}
    remember()
    const slots=free.values()
    for(const {x,y,id} of missing){
      const k=free.has(y*w+x)?y*w+x:slots.next().value
      free.delete(k)
      grid[Math.floor(k/w)][k%w]=id
    }
    refresh()
  }
  // 开始前再次检查库存，只有成品入库时才会消耗材料。
  function start(){
    if(!total||busy)return
    if(deficit()){s.stage='short';panel();return}
    if(outside()){
      if(press){s.stage='bad';panel()}
      else api.toast('请换一块能放下图案的底板')
      return
    }
    if(!press){
      saveHand();sortRemaining();s.fixed=s.placed
      if(s.fixed===total){complete();return}
      duration=Math.min(13200,3200+(total-s.fixed)*34)
    }
    s.picked=null;s.zoom=false;s.focus=null;s.mode='move';s.progress=0;s.placed=s.fixed
    s.stage='running';s.pulse=0;elapsed=0;last=performance.now();lastSound=-200
    panel()
  }
  // 加锁直到主页面完成跳转，避免双击导致重复送货或入库。
  async function handoff(fn){
    if(busy||stopped)return
    busy=true;panel()
    try{await fn()}catch(err){
      console.error(err)
      if(!stopped)api.toast('没有完成，请再试一次')
    }finally{
      if(!stopped&&room.isConnected){
        busy=false
        if(press&&s.stage==='done'){s.stage=deficit()?'short':'ready';s.progress=0}
        panel()
      }
    }
  }
  // 运行结束后只触发一次状态流转。
  function complete(){
    s.stage='done';s.placed=s.order.length;s.progress=1
    if(!press){
      pointer=null;dirty=false;s.taken.clear();s.drops.clear();archive.save(s.shape,[])
      s.order=seq;s.fixed=0;s.focus=s.picked=null
      api.sound('done');panel();return
    }
    if(plate!==api.state.plate){api.toast('底板已更新，请重新进入');api.go('press');return}
    if(deficit()||outside()){s.stage=deficit()?'short':'bad';panel();return}
    handoff(()=>api.finish(plate))
  }
  // 页面隐藏时机器暂停，回到页面后接着跑。
  function tick(now){
    if(stopped)return
    const dt=Math.max(0,Math.min(100,now-(last||now)));last=now
    if(!document.hidden){
      if(s.stage==='hand'&&finishAt&&now>=finishAt)complete()
      if(s.stage==='running'){
        elapsed+=dt;s.progress=clamp(elapsed/duration)
        if(!press){
          const exact=s.fixed+clamp((s.progress-.09)/.89)*(total-s.fixed)
          const placed=Math.floor(exact)
          if(s.placed!==placed&&elapsed-lastSound>110){api.sound('bead');lastSound=elapsed}
          s.placed=placed;s.pulse=exact-placed
        }
        progress()
        if(s.progress>=1)complete()
      }
      if(!stopped&&now>=nextDraw){
        draw(now)
        nextDraw=now+(s.stage==='running'||s.drops.size?1000/45:1000/16)
      }
    }
    if(!stopped)frame=requestAnimationFrame(tick)
  }
  // 对同一图案进行微调和发货，其他页面只接收副本。
  async function onAction(ev){
    const target=ev.target.closest('[data-mx]')
    if(!target||target.disabled||busy||stopped)return
    const key=target.dataset.mx
    if(key.startsWith('trial-')){
      const trial=trials[+key.slice(6)]
      if(!trial)return
      api.setDraft({...trial,createdAt:Date.now()});api.stock(api.needs(trial),'体验包')
      api.go('sorter',{...params,panel:true,start:'hand'})
      return
    }
    if(key.startsWith('shape-')){
      const value=key.slice(6)
      if(!Object.hasOwn(shapes,value))return
      s.shape=value;s.picked=null;s.focus=null
      if(s.stage==='ready')restoreHand()
      panel();return
    }
    switch(key){
      case 'studio':api.go('studio');break
      case 'sorter':api.go('sorter');break
      case 'preview':api.preview({...copy(s.work),board:s.shape});break
      case 'supply':handoff(()=>api.submit(press?api.state.draft||plate:d));break
      case 'hand':startHand();break
      case 'leaveHand':
        saveHand();sortRemaining();s.stage='ready';s.focus=null;pointer=null;panel();break
      case 'color':
        s.color=Number(target.dataset.mxColor);dirty=true;colorStatus();saveHand();draw(performance.now());break
      case 'undoHand':undoHand();break
      case 'start':if(s.stage==='ready'||s.stage==='hand')start();break
      case 'pause':s.stage='paused';panel();break
      case 'resume':s.stage='running';last=performance.now();panel();break
      case 'zoom':s.zoom=!s.zoom;panel();break
      case 'move':case 'erase':s.mode=key;s.picked=null;panel();break
      case 'undo':if(history.length){s.work.grid=history.pop();refresh()}break
      case 'fix':restore();break
      case 'restart':
        if(history.length&&!await api.confirm('重新拼豆？','会恢复到工坊里的图案。','重新拼豆'))return
        if(stopped||busy)return
        s.work=copy(d);s.order=seq;image=api.thumb(d,124);history=[]
        s.stage='ready';s.progress=0;s.mode='move';s.focus=s.picked=null;s.zoom=false
        restoreHand();panel();break
      case 'send':
        if(s.stage!=='done'||s.order.length!==total||outside())return
        if(deficit()){s.stage='short';panel();return}
        handoff(()=>api.sendToPress(copy(s.work),s.shape));break
    }
  }
  // 捕获单根手指，滑到画布外再松开也不会误删。
  function down(ev){
    if(!['hand','done'].includes(s.stage)||press||busy||!ev.isPrimary||ev.button!==0)return
    const cell=locate(ev)
    if(!cell)return
    s.focus=null
    pointer={id:ev.pointerId,from:cell,last:cell}
    canvas.setPointerCapture(ev.pointerId)
    if(s.stage==='hand')put(cell,true)
  }
  // 拖动时同时标出起点和目标格子，让指尖能看清落点。
  function drag(ev){
    if(!pointer||ev.pointerId!==pointer.id||s.mode!=='move')return
    if(s.stage==='hand'){stroke(locate(ev));return}
    const a=pointer.from,b=locate(ev)
    if(!b||s.work.grid[a.y][a.x]==null||b.x===a.x&&b.y===a.y)return
    pointer.moved=true;s.picked=a;s.focus=b
    draw(performance.now())
  }
  // 同格点击走点选逻辑，跨格拖动直接交换。
  function up(ev){
    if(!pointer||pointer.id!==ev.pointerId)return
    if(s.stage==='hand'){stroke(locate(ev));pointer=null;saveHand();return}
    const {from,moved}=pointer,cell=locate(ev);pointer=null;s.focus=null
    if(!cell){if(moved)s.picked=null;return}
    if(cell.x!==from.x||cell.y!==from.y){
      if(s.mode==='erase'||s.work.grid[from.y][from.x]==null)return
      s.picked=from
    }
    editAt(cell)
  }
  // 键盘方向键也可以逐格定位，回车执行当前工具。
  function keyboard(ev){
    if(!['hand','done'].includes(s.stage)||press)return
    const arrows={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}
    if(!Object.hasOwn(arrows,ev.key)&&!['Enter',' ','Escape'].includes(ev.key))return
    ev.preventDefault()
    if(!s.focus)s.focus={x:0,y:0}
    if(ev.key==='Escape'){s.focus=s.picked=null;panel();return}
    if(ev.key==='Enter'||ev.key===' '){
      if(s.stage==='hand'){put(s.focus,true);saveHand()}
      else editAt({...s.focus})
      return
    }
    const [dx,dy]=arrows[ev.key]
    s.focus.x=Math.max(0,Math.min(w-1,s.focus.x+dx))
    s.focus.y=Math.max(0,Math.min(h-1,s.focus.y+dy))
    draw(performance.now())
  }
  room.addEventListener('click',onAction)
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointermove',drag)
  canvas.addEventListener('pointercancel',()=>{pointer=null;s.focus=null;s.picked=null;saveHand()})
  canvas.addEventListener('keydown',keyboard)
  window.addEventListener('pagehide',saveHand)
  if(params.start==='hand'&&s.stage==='ready'&&!press)startHand()
  else panel()
  frame=requestAnimationFrame(tick)
  // 离开机台时销毁动画，未完成的虚拟热压不会扣材料。
  return ()=>{
    stopped=true;cancelAnimationFrame(frame);room.removeEventListener('click',onAction)
    window.removeEventListener('pagehide',saveHand);saveHand()
  }
}

// 从工坊载入图纸。
export function mountSorter(root,api,params={}){return mountMachine(root,api,false,params)}
// 只接收送达的底板，不能直接把草稿当成成品。
export function mountPress(root,api,params={}){return mountMachine(root,api,true)}
