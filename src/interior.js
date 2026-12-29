import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const {PI,sin,cos}=Math,turn=PI*2
const butter='#FFEDC4',oak='#A25934',honey='#E29A54',brass='#FFC860',milk='#FFFAE7'
const rooms={
  studio:['创作工坊','#D94D58','#FC7E72','#FFE2BD','#FBC590','心','花'],
  shop:['材料商店','#1F927F','#52C8AB','#FFE4C1','#DA975A','花','星'],
  sorter:['拼豆工坊','#387ABD','#6ABEE2','#BCDDCF','#C1B5A1','星','齿'],
  press:['热压定型机','#D35C2E','#FFA045','#CFCEA4','#C9B5A0','火','心']
}
const stamps={
  心:['.rrr.rrr.','rrwrrrrrr','rwrrrrrrr','rrrrrrrrr','.rrrrrrr.','..rrrrr..','...rrr...','....r....'],
  花:['...ppp...','...pwp...','..ppppp..','pppyyyppp','pwpywypwp','pppyyyppp','..ppppp..','...pwp...','...ppp...'],
  星:['....y....','...yyy...','...ywy...','yyyyyyyyy','.yyyyyyy.','..yyyyy..','..yyyyy..','.yyy.yyy.','.yy...yy.'],
  齿:['...bbb...','.b.bbb.b.','bbbbbbbbb','.bbbybbb.','.bbywybb.','.bbbybbb.','bbbbbbbbb','.b.bbb.b.','...bbb...'],
  火:['....r....','....rr...','...rrr...','.r.rrrr..','.rrrrrrr.','rrrryrrrr','rrryyyrrr','.ryywyyrr','..ryyyr..']
}

// 同一扇门上的木板、金属件和装饰共用一次绘制，转动时只改门轴。
function carpentry(){
  const groups=new Map(),cache=new Map(),used=new Set()
  const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.73})
  const light=new T.MeshBasicMaterial({vertexColors:true})
  const v=new T.Vector3(),n=new T.Vector3(),rgb=new T.Color(),rot=new T.Euler()
  used.add(solid);used.add(light)
  // 相同大小的圆角构件只建模一次。
  function shape(key,make){
    if(!cache.has(key))cache.set(key,make())
    return cache.get(key)
  }
  // 坐标按房间的高度轴 Z 处理，给木件下缘留一点暖色阴影。
  function add(p,g,c,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,lit=false){
    if(!groups.has(p))groups.set(p,[])
    const slots=groups.get(p),b=slots[+lit]??={v:[],n:[],c:[],i:[]}
    const a=g.attributes.position,normal=g.attributes.normal,offset=b.v.length/3
    rgb.set(c);rot.set(rx,ry,rz,'ZYX')
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i);v.set(v.x*sx,v.y*sy,v.z*sz)
      n.fromBufferAttribute(normal,i);n.set(n.x/sx,n.y/sy,n.z/sz).normalize()
      if(rx||ry||rz){v.applyEuler(rot);n.applyEuler(rot)}
      const f=lit?1:Math.min(1,.94+n.z*.149)
      b.v.push(x+v.x,y+v.y,z+v.z);b.n.push(n.x,n.y,n.z)
      b.c.push(rgb.r*f,rgb.g*f,rgb.b*f)
    }
    if(g.index)for(const i of g.index.array)b.i.push(offset+i)
    else for(let i=0;i<a.count;i++)b.i.push(offset+i)
  }
  // 主体用小圆角，远处接缝用普通木块控制面数。
  function box(p,c,x,y,z,w,d,h,r=.023,ry=0,lit=false){
    const g=shape('木'+[w,d,h,r],()=>r?new RoundedBoxGeometry(w,d,h,r>.09?3:1,r):new T.BoxGeometry(w,d,h))
    add(p,g,c,x,y,z,1,1,1,0,ry,0,lit)
  }
  // 软叶、铆钉和灯罩都来自同一颗椭球。
  function ball(p,c,x,y,z,w,d=w,h=w,ry=0,lit=false){
    const high=w>.09
    const g=shape('圆'+high,()=>new T.SphereGeometry(1,high?12:8,high?7:4))
    add(p,g,c,x,y,z,w,d,h,0,ry,0,lit)
  }
  // 按圆管剖面旋出豆孔，内侧朝玻璃，正面轻微倒角。
  function bead(p,c,x,y,z){
    const g=shape('豆',()=>new T.LatheGeometry([[.035,-.021],[.035,.016],[.031,.021],[.014,.021],[.011,.017],[.011,-.021]]
      .map(pair=>new T.Vector2(...pair)),9).rotateX(PI/2))
    add(p,g,c,x,y,z,1,1,1,y<0?PI/2:-PI/2)
  }
  // 实心拱面，逐层缩小就能拼出带台阶的窗框。
  function arch(p,c,x,y,z,w,h,depth){
    const g=shape('拱'+[w,h,depth],()=>{
      const r=w/2,s=new T.Shape()
      s.moveTo(-r,0);s.lineTo(-r,h-r);s.absarc(0,h-r,r,PI,0,true)
      s.lineTo(r,0);s.closePath()
      return new T.ExtrudeGeometry(s,{depth,curveSegments:14,bevelSegments:2,bevelThickness:.012,bevelSize:.012})
    })
    add(p,g,c,x,y+depth/2,z,1,1,1,PI/2)
  }
  // 玻璃窗、门牌和远景只用本地画布绘制。
  function picture(w,h,draw){
    const el=document.createElement('canvas')
    el.width=w;el.height=h;draw(el.getContext('2d'),w,h)
    const map=new T.CanvasTexture(el)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const mat=new T.MeshBasicMaterial({map,alphaTest:.24})
    used.add(map);used.add(mat);return mat
  }
  // 里外各自朝向看画的人，文字从屋内看也不会反转。
  function card(p,mat,x,y,z,w,h,side=-1){
    const g=new T.PlaneGeometry(w,h),m=new T.Mesh(g,mat)
    m.rotation.set(PI/2,0,side===-1?0:PI,'ZYX')
    m.position.set(x,y,z);p.add(m);used.add(g)
  }
  // 用同一条细圆绳串起小灯和三角布旗。
  function cord(p,c,points,r){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),22,r,6,false)
    add(p,g,c,0,0,0);g.dispose()
  }
  function banner(p,c,x,y,z,angle){
    const g=shape('三角小旗',()=>{
      const flag=new T.Shape()
      flag.moveTo(-.178,0);flag.lineTo(.178,0)
      flag.lineTo(.022,-.244);flag.quadraticCurveTo(0,-.272,-.022,-.244);flag.closePath()
      return new T.ExtrudeGeometry(flag,{depth:.016,bevelSegments:2,bevelThickness:.006,bevelSize:.006})
    })
    add(p,g,c,x,y,z,1,1,1,PI/2,angle)
  }
  // 小灯的暖光只在灯泡周围衰减，避免给每一颗灯都单独加点光源。
  let glow
  function halo(p,x,y,z,size){
    if(!glow){
      const map=picture(96,96,ctx=>{
        const radial=ctx.createRadialGradient(48,48,0,48,48,48)
        radial.addColorStop(0,'#FFF2A9');radial.addColorStop(.28,'#FFD88883')
        radial.addColorStop(.58,'#FFBC5633');radial.addColorStop(1,'#FFAA3200')
        ctx.fillStyle=radial;ctx.fillRect(0,0,96,96)
      }).map
      glow=new T.SpriteMaterial({map,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:.56})
      used.add(glow)
    }
    const sprite=new T.Sprite(glow)
    sprite.position.set(x,y,z);sprite.scale.setScalar(size);p.add(sprite)
  }
  // 合并静态几何，墙、顶不向室内投射整块黑影。
  function seal(){
    for(const [parent,entries] of groups)entries.forEach((b,index)=>{
      const g=new T.BufferGeometry()
      for(const [attr,key] of [['position','v'],['normal','n'],['color','c']])g.setAttribute(attr,new T.Float32BufferAttribute(b[key],3))
      g.setIndex(b.i);g.computeBoundingSphere()
      const mesh=new T.Mesh(g,index?light:solid)
      mesh.name=parent.name+(index?' · 透光装饰':' · 木作')
      mesh.userData.noShadow=true
      parent.add(mesh);used.add(g)
    })
    for(const g of cache.values())g.dispose()
    cache.clear();groups.clear()
  }
  // 只有临时布景拥有的资源在离开房间时释放。
  function dispose(){for(const o of used)o.dispose();used.clear()}
  return {box,ball,bead,arch,picture,card,cord,banner,halo,seal,dispose}
}

// 晴空、云层和远山延伸到门外，开着门从里面回望也能看见小岛。
function view(ctx,w,h){
  const sky=ctx.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,'#74C6F1');sky.addColorStop(.65,'#FFF4D6');sky.addColorStop(1,'#C5EBB5')
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
  for(let j=0;j<4;j++)for(let i=0;i<22;i++){
    const y=[.36,.71,.84,.94][j]*h
    ctx.fillStyle=['#FFFFFFBB','#B8DCA4','#8FC98C','#76AE78'][j]
    ctx.beginPath();ctx.arc(i*w/20,y+sin(i*.78)*.095*h,h*(.08+.042*sin(6.7*i+j)),0,turn);ctx.fill()
  }
  ctx.fillStyle='#90C977';ctx.fillRect(0,h*.9,w,h*.1)
  ctx.fillStyle='#FFEDA8';ctx.beginPath();ctx.arc(w*.69,h*.264,h*.093,0,turn);ctx.fill()
  ctx.strokeStyle='#598EA2';ctx.lineCap='round';ctx.lineWidth=w*.008
  for(const [x,y] of [[.39,.275],[.53,.189]]){
    ctx.beginPath();ctx.moveTo((x-.062)*w,(y-.025)*h)
    ctx.quadraticCurveTo((x-.017)*w,(y-.028)*h,x*w,y*h)
    ctx.quadraticCurveTo((x+.013)*w,(y-.031)*h,(x+.054)*w,(y-.038)*h);ctx.stroke()
  }
}

// 门口的半圆窗用同一片透光玻璃，窗框和横档是独立实体。
function glass(ctx,w,h){
  ctx.beginPath();ctx.arc(w/2,w/2,w/2,PI,turn);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.clip()
  const g=ctx.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#73BDDA');g.addColorStop(.69,'#D6F3E8');g.addColorStop(1,'#FFF1BF')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#FFFFFF45'
  for(const [x,d] of [[.21,.08],[.37,.215]]){
    ctx.beginPath();ctx.moveTo((x+.3)*w,0);ctx.lineTo((x+.3+d)*w,0)
    ctx.lineTo((x-.2+d)*w,h);ctx.lineTo((x-.2)*w,h);ctx.fill()
  }
  ctx.strokeStyle='#FFFFFFAD';ctx.lineWidth=7
  ctx.beginPath();ctx.arc(w/2,w/2,w/2-19,3.33,4.38);ctx.stroke()
}

// 固定窗里的小景用圆润树冠和天空，内外共用一套轮廓。
function windowView(ctx,w,h){
  ctx.beginPath();ctx.arc(w/2,w/2,w/2,PI,turn);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.clip()
  view(ctx,w,h)
}

// 字牌由画布描边，四角的铜钉另外装在实木底座。
function lettering(k,title){
  return k.picture(1024,206,(ctx,w,h)=>{
    ctx.font='900 146px "PingFang SC","Microsoft YaHei",sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
    ctx.strokeStyle='#FFFCEC';ctx.lineWidth=17
    ctx.strokeText(title,w/2,h*.52,w*.94)
    ctx.fillStyle='#7F4028';ctx.fillText(title,w/2,h*.52,w*.94)
  })
}

// 每扇门用真有孔的小彩豆嵌一枚主题图案。
function emblem(k,p,x,y,z,name){
  const rows=stamps[name],colors={y:'#FFBE28',b:'#3E8FD8',w:milk,r:'#E6424E',p:'#F57E9C'}
  const step=.0708
  for(let j=0;j<rows.length;j++)for(let i=0;i<9;i++){
    const c=colors[rows[j][i]]
    if(!c)continue
    const a=x+(i-4)*step,b=z+((rows.length-1)*.5-j)*step
    k.bead(p,c,a,y,b)
  }
}

// 上方磨砂拱窗，下方榫接木板，门的两面都有把手和收边。
function wing(k,p,s,style,transom){
  const {box,ball,arch,card}=k,[,tone,base]=style
  const x=-s*.726
  box(p,tone,x,0,1.842,1.457,.158,3.657,.045)
  for(const side of [-1,1]){
    const a=side
    box(p,base,x,a*.083,1.835,1.332,.036,3.51,.021)
    for(let j=0;j<5;j++)box(p,j%2?base:tone,x+(j-2)*.25,a*.103,.808,.244,.043,1.218,.011)
    box(p,tone,x,a*.121,.82,1.105,.071,1.086,.035)
    box(p,butter,x,a*.152,.82,1.022,.043,1.006,.024)
    box(p,base,x,a*.182,.82,.932,.054,.906,.024)
    for(let j=-1;j<=1;j++)box(p,tone,x+j*.247,a*.21,.82,.013,.008,.823,.003)
    for(const u of [-1,1])for(const h of [.442,1.181])ball(p,brass,x+u*.379,a*.215,h,.024,.016,.024)
    box(p,tone,x,a*.102,1.584,1.332,.05,.208,.022)
    box(p,brass,x,a*.134,1.559,1.305,.025,.027,.009)
    arch(p,tone,x,a*.113,1.819,1.157,1.579,.061)
    arch(p,butter,x,a*.154,1.875,1.057,1.473,.042)
    arch(p,oak,x,a*.184,1.951,.919,1.318,.021)
    card(p,transom,x,a*.211,2.612,.875,1.267,a)
    box(p,butter,x,a*.217,2.818,.889,.056,.049,.014)
    box(p,butter,x,a*.217,3.033,.054,.056,.451,.013)
    emblem(k,p,x,a*.236,2.39,style[s<0?5:6])
    box(p,honey,x,a*.18,1.877,1.145,.154,.081,.032)
    const knob=-s*1.155
    ball(p,oak,knob,a*.158,1.557,.147,.06,.147)
    ball(p,brass,knob,a*.207,1.557,.128,.044,.128)
    ball(p,oak,knob,a*.253,1.557,.058,.086,.058)
    ball(p,'#FFA93C',knob,a*.325,1.557,.104,.106,.104)
    ball(p,'#FFF5B8',knob-.027,a*.414,1.594,.028,.012,.026)
  }
  for(const z of [.414,1.94,3.252]){
    box(p,oak,0,0,z,.081,.184,.231,.031)
    box(p,brass,0,0,z,.098,.193,.157,.03)
  }
}

// 灯泡是自发光色，玻璃外层有四根黄铜护栏。
function lantern(k,p,x,y,z,side){
  const {box,ball}=k
  box(p,oak,x,y,z+.238,.18,.122,.293,.036)
  box(p,honey,x,y+side*.162,z+.325,.095,.368,.087,.026)
  const d=y+side*.29
  ball(p,brass,x,d,z+.272,.053,.05,.087)
  box(p,oak,x,d,z+.181,.325,.293,.091,.039)
  box(p,brass,x,d,z+.135,.269,.249,.041,.013)
  box(p,'#FFF2AA',x,d,z-.04,.215,.21,.342,.056,0,true)
  for(const i of [-1,1])for(const j of [-1,1])box(p,'#C78239',x+.113*i,d+.101*j,z-.037,.021,.022,.341,.007)
  box(p,oak,x,d,z-.225,.287,.258,.063,.019)
  ball(p,brass,x,d,z-.293,.046,.046,.059)
  k.halo(p,x,d+side*.145,z-.05,1.15)
}

// 半圆窗台上种一小排叶子和糖果色花朵。
function flowerBox(k,p,x,y,z,side,accent){
  const {box,ball}=k
  box(p,oak,x,y,z,1.684,.318,.315,.05)
  box(p,honey,x,y+side*.048,z,1.627,.296,.243,.031)
  box(p,butter,x,y,z+.15,1.73,.374,.093,.032)
  for(let i=0;i<9;i++){
    const a=x+(i-4)*.169,b=z+.245+.036*cos(i*1.44)
    ball(p,i%2?'#78BF64':'#539957',a,y,b,.128,.117,.159,.43*cos(2*i))
    ball(p,'#AED35F',a-.036,y+.085*side,b+.034,.054,.055,.122,-.41)
    if(i%2)continue
    for(let j=0;j<5;j++)ball(p,i%4?milk:accent,a+.061*cos(j*turn/5),y+side*.12,b+.086+.061*sin(j*turn/5),.043,.034,.047)
    ball(p,brass,a,y+side*.147,b+.086,.042)
  }
}

// 护墙板延到前门，分别补上三套原有房间侧墙结束的位置。
function enclosure(k,root,ceiling,id,style){
  const {box}=k,[,,,wall,panel]=style
  const mill=id==='sorter'||id==='press'
  box(root,wall,0,4.11,2.722,10.56,.139,5.74,0)
  for(const s of [-1,1]){
    const end=id==='studio'?-1.46:id==='shop'?-3.173:s<0?-1.28:.64
    const len=end+3.919,y=end-len/2
    box(root,wall,5.187*s,0,2.715,.189,8.23,5.742,0)
    box(root,wall,5.013*s,y,2.707,.247,len+.085,5.533,.025)
    if(id==='studio'){
      box(root,wall,5.015*s,1.165,4.936,.247,5.454,1.181,.026)
      box(root,butter,4.912*s,-2.693,4.281,.21,2.277,.213,.038)
      box(root,style[2],4.907*s,-2.693,4.44,.22,2.267,.107,.025)
      for(let j=0;j<5;j++)box(root,j%2?panel:'#EFB37C',4.844*s,-2.646+(j-2)*.396,1.182,.112,.389,.428,.016)
    }else{
      const count=Math.ceil(len/.5)
      for(let j=0;j<count;j++)box(root,panel,4.854*s,end-(j+.5)*len/count,.69,.106,len/count-.009,1.371,.016)
    }
    box(root,mill?butter:honey,4.802*s,y,1.414,.144,len,.108,.019)
    box(root,butter,4.788*s,y,.104,.137,len,.194,.016)
    box(root,oak,4.796*s,-3.664,2.671,.215,.227,5.369,.035)
    box(root,butter,4.817*s,-1.873,5.313,.339,4.104,.213,.039)
    // 两侧墙上的装饰条留在最外圈，不占用商品和机器的走道。
    if(len>1.5){
      const z=id==='studio'?3.81:4.25
      box(root,honey,s*4.828,y,z,.128,len*.79,.123,.024)
      for(let j=-1;j<=1;j++){
        const a=y+j*len*.24
        box(root,butter,s*4.813,a,z-.425,.139,.39,.577,.036)
        box(root,[style[1],brass,style[2]][j+1],s*4.742,a,z-.425,.041,.286,.458,.02)
        k.ball(root,milk,s*4.715,a,z-.425,.019,.087,.087)
      }
    }
  }
  // 天花与墙身略有搭接，旋转到角落时也没有亮缝。
  box(ceiling,'#FFE6BE',0,0,5.594,10.623,8.41,.249,0)
  for(let j=-6;j<=6;j++)box(ceiling,j%2?'#FFDAAB':'#FFE4BA',j*.796,0,5.472,.791,8.085,.055,.009)
  for(const y of [-3.659,-1.581,1.482,3.521])box(ceiling,honey,0,y,5.357,10.13,.213,.208,.035)
  for(const s of [-1,1])box(ceiling,honey,s*4.847,0,5.384,.243,7.899,.212,.036)
  box(ceiling,butter,0,0,5.389,.239,7.85,.194,.025)
}

// 吊带挂在横梁下方。两段垂弧在中间收束，避开正对入口的铭牌。
function garland(k,p,id,style){
  const shop=id==='shop',studio=id==='studio'
  const y=studio?3.32:shop?3.29:3.13
  const h=studio?5.092:5.067
  const colors=[style[2],'#FFB651','#70CFB6','#FF9487','#76B6DD','#F79DB0']
  for(const s of [-1,1]){
    const from=studio||shop?0:.177,span=4.674-from
    const depth=studio?.51:shop?.39:.575
    const arc=u=>[s*(from+span*u),y-.112*sin(PI*u),h-depth*sin(PI*u)-(studio?.489*u:0)]
    k.cord(p,oak,Array.from({length:13},(_,j)=>arc(j/12)),.017)
    for(let i=1;i<=13;i++){
      const u=i/14,[x,b,z]=arc(u),slope=s*(depth*PI*cos(PI*u)+(studio?.489:0))/span
      if(i%2){
        const c=colors[(Math.floor(i/2)+(s<0?3:0))%colors.length]
        k.banner(p,c,x,b,z-.01,slope)
        k.ball(p,milk,x-.087*slope,b-.032,z-.096,.025,.009,.025,0,true)
      }else{
        k.box(p,oak,x,b,z-.045,.047,.048,.079,.014)
        k.ball(p,'#FFF2AF',x,b,z-.126,.059,.06,.078,0,true)
        k.halo(p,x,b-.079,z-.126,.505)
      }
    }
    k.ball(p,honey,s*(from+span),y,h-(studio?.489:0),.071)
  }
  if(studio)for(const s of [-1,1])k.halo(p,s*2.148,2.342,3.241,.97)
  if(shop)for(const s of [-1,1])k.halo(p,s*3.664,1.364,3.336,1.179)
}

// 门外和屋内都做压条、灯和小窗，门扇向外推，不占进屋通道。
export function createInterior(id,api){
  const k=carpentry(),{box,ball,arch,card,picture}=k
  const style=rooms[id]||rooms.studio,[title,tone,base,wall,panel]=style
  const root=new T.Group(),ceiling=new T.Group(),porch=new T.Group(),doors=[]
  root.name=title+' · 四面围合';ceiling.name='屋顶与顶棚';porch.name='门廊与外景'
  root.add(ceiling,porch)
  enclosure(k,root,ceiling,id,style)
  garland(k,root,id,style)
  const nameplate=lettering(k,title),sideGlass=picture(360,410,windowView),transom=picture(280,405,glass)
  const doorY=-3.94
  // 超宽屏在前廊能看到门面两侧，额外延伸墙体以覆盖画幅。
  for(const side of [-1,1]){
    box(porch,wall,side*10.35,doorY,3.15,10.2,.19,6.36,0)
    box(porch,honey,side*10.35,doorY-.11,1.382,10.2,.18,.14,.018)
    box(porch,butter,side*10.35,doorY-.11,.18,10.2,.15,.35,.013)
  }
  box(root,wall,0,doorY,4.681,10.557,.276,1.836,.025)
  box(root,butter,0,doorY,3.777,3.371,.435,.195,.034)
  box(root,oak,0,doorY,.009,3.236,.441,.029,.01)
  box(root,brass,0,doorY,.027,2.916,.086,.011,.004)
  for(const s of [-1,1]){
    box(root,wall,3.421*s,doorY,1.885,3.716,.276,3.8,.024)
    box(root,butter,s*1.56,doorY,1.84,.209,.446,3.704,.031)
    box(root,honey,s*1.562,doorY,3.622,.312,.517,.163,.035)
    box(root,honey,s*1.565,doorY,.178,.254,.478,.356,.022)
    const leaf=new T.Group()
    leaf.name=s<0?'左扇木门':'右扇木门'
    leaf.position.set(s*1.455,doorY,0);root.add(leaf)
    wing(k,leaf,s,style,transom);doors.push(leaf)
    for(const side of [-1,1]){
      const p=side<0?porch:root,y=doorY+side*.148
      for(let j=0;j<9;j++)box(p,j%2?panel:honey,s*(1.842+j*.385),y,.672,.378,.076,1.37,.012)
      box(p,honey,s*3.301,y+side*.047,1.373,3.323,.154,.143,.021)
      box(p,butter,s*3.301,y+side*.071,.109,3.348,.135,.219,.026)
      box(p,oak,s*1.739,y+side*.023,2.476,.087,.112,2.04,.023)
      box(p,butter,s*1.733,y+side*.087,2.476,.052,.06,1.973,.018)
      lantern(k,p,s*2.092,y+side*.071,2.678,side)
      const x=s*3.326
      arch(p,honey,x,y+side*.063,1.673,1.608,1.949,.13)
      arch(p,butter,x,y+side*.142,1.732,1.499,1.824,.08)
      arch(p,oak,x,y+side*.189,1.826,1.345,1.633,.027)
      card(p,sideGlass,x,y+side*.221,2.632,1.303,1.576,side)
      box(p,butter,x,y+side*.242,2.612,.076,.062,1.61,.021)
      box(p,butter,x,y+side*.242,2.745,1.31,.062,.074,.021)
      box(p,honey,x,y+side*.199,1.763,1.793,.381,.149,.033)
      flowerBox(k,p,x,y+side*.195,1.529,side,base)
      box(p,butter,s*4.566,y+side*.064,2.667,.178,.174,5.355,.042)
      for(let j=0;j<4;j++){
        const z=4.518-.075*j
        ball(p,[tone,base,brass,butter][j],s*(2.056+.438*j),y+side*.065,z,.117,.065,.116)
      }
    }
  }
  for(const side of [-1,1]){
    const p=side<0?porch:root,y=doorY+side*.158
    box(p,oak,0,y+side*.049,3.716,3.699,.273,.13,.035)
    box(p,butter,0,y+side*.129,3.714,3.563,.197,.102,.039)
    for(const s of [-1,1])box(p,oak,s*.909,y+side*.092,4.484,.088,.086,.532,.026)
    box(p,tone,0,y+side*.171,4.079,3.011,.193,.766,.151)
    box(p,butter,0,y+side*.234,4.083,2.849,.147,.642,.119)
    card(p,nameplate,0,y+side*.31,4.087,2.387,.481,side)
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const a=j*turn/5
        ball(p,base,1.254*s+.067*cos(a),y+side*.312,4.089+.067*sin(a),.05,.036,.052)
      }
      ball(p,brass,1.254*s,y+side*.355,4.089,.045,.025,.045)
    }
    box(p,honey,0,y,4.77,10.185,.29,.19,.039)
  }
  // 条纹檐篷和圆角踏步延伸到镜头外，开门前整屏都是有质感的前廊。
  for(let j=-10;j<=10;j++){
    const c=j%2?base:butter
    box(porch,c,j*.471,-4.373,4.909,.465,.815,.164,.065)
    box(porch,c,j*.471,-4.738,4.729,.463,.163,.343,.081)
  }
  box(porch,oak,0,-7.12,-.193,18.475,6.398,.243,0)
  for(let i=-10;i<=10;i++)for(let j=0;j<4;j++)
    box(porch,[honey,'#F8C593','#F0B980','#E3A376'][Math.abs(i+j)%4],i*.661,-4.358-j*.577,-.071,.656,.568,.131,0)
  box(porch,tone,0,-4.731,.012,2.523,.884,.032,.015)
  box(porch,base,0,-4.731,.032,2.392,.771,.022,.009)
  for(let j=-8;j<=8;j++)for(const s of [-1,1])ball(porch,butter,j*.132,-4.731+.32*s,.046,.032,.029,.006)
  const far=picture(1200,420,view)
  card(porch,far,0,-10.261,5.321,38.6,11.94,1)
  k.seal()
  root.traverse(o=>{if(o.isMesh)o.userData.noShadow=true})
  // 主相机统一控制进门节奏，门轴停在两侧，中央始终是直行通路。
  function update(time,dt,open=0){
    const p=Math.max(0,Math.min(1,open)),a=p*PI*.605
    // 外摆铰链先让开门套，再沿两侧推出，把手也不会挡住进门的人。
    for(let i=0;i<2;i++){
      const sign=i*2-1
      doors[i].rotation.z=sign*a
      doors[i].position.x=sign*(1.455+.138*p*p)
      doors[i].position.y=doorY-.303*sin(p*PI/2)
    }
  }
  return {root,ceiling,update,dispose:k.dispose}
}
