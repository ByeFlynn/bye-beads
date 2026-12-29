import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {createFloatStock} from './floatstock.js'
const {PI,sin,cos,min,max}=Math, tau=PI*2
const cream=0xffedce,white=0xfff9e8,wood=0xd9975e,oak=0xf3ba7d,dark=0x925038,honey=0xffc049
const hues=[0xfe91aa,0xef3848,0xff792c,0xffd331,0xa7d453,0x33a064,0x369de2,0x4dd3c3,0x424775,0x9861c7,0xffbc75,0xfff6ef]
const clamp=n=>min(1,max(0,n))
const smooth=n=>clamp(n)**2*(3-2*clamp(n))

// 将木板、塑料件和玻璃分别合批，只给活动零件保留独立关节。
export function createStoreRoom(api) {
  const root=new T.Group(),spots=[],groups=new Map(),textures=[]
  root.name='材料商店 · 暖木小屋'
  let seed=1961
  const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646
  const joint=(p,name,x=0,y=0,z=0,a=0)=>{
    const g=new T.Group()
    g.name=name
    g.position.set(x,y,z)
    g.rotation.z=a
    p.add(g)
    return g
  }
  // 生成木纹、织物和接触阴影，完全离线使用。
  function texture(w,h,draw) {
    const data=new Uint8Array(w*h*4)
    for(let i=0;i<w*h;i++) {
      const [v,a]=draw((i%w)/w,Math.floor(i/w)/h)
      data.set([v,v,v,a],4*i)
    }
    const t=new T.DataTexture(data,w,h)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true
    t.needsUpdate=true
    textures.push(t)
    return t
  }
  const grain=texture(256,256,(u,v)=>{
    const line=v*43+.78*sin(u*tau+v*4)+.25*sin(13*u+v*27)
    return [227+9*sin(v*41)+9*sin(line*tau)+8*rand()-22*max(0,cos(line*PI))**16,255]
  })
  const fabric=texture(256,256,()=>[184+rand()*70,255])
  const shadow=texture(64,64,(x,y)=>[255,226*max(0,1-((x-.5)**2+(y-.5)**2)*4)**2])
  const plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.55})
  const timber=new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.74})
  const textile=new T.MeshStandardMaterial({map:fabric,vertexColors:true,roughness:.94})
  const glass=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.113,depthWrite:false,shininess:86})
  const unlit=new T.MeshBasicMaterial({vertexColors:true})
  const shade=new T.MeshBasicMaterial({map:shadow,vertexColors:true,transparent:true,depthWrite:false,opacity:.59})
  const ray=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.16,blending:T.AdditiveBlending})
  const rgb=new T.Color(),m=new T.Matrix4(),euler=new T.Euler(0,0,0,'ZYX'),q=new T.Quaternion(),pos=new T.Vector3(),scl=new T.Vector3()
  // 倒角处留一点明暗层次，侧面略暗，朝上的平面略亮。
  function add(p,g,c,x,y,z,mat=plain,rot=[0,0,0],scale=[1,1,1]) {
    if(!groups.has(p)) groups.set(p,new Map())
    const byMat=groups.get(p)
    if(!byMat.has(mat)) byMat.set(mat,{v:[],c:[],n:[],i:[],uv:[]})
    const b=byMat.get(mat),base=b.v.length/3
    m.compose(pos.set(x,y,z),q.setFromEuler(euler.set(...rot)),scl.fromArray(scale))
    g.applyMatrix4(m)
    const {position:v,normal:n,uv}=g.attributes
    rgb.set(c)
    for(let j=0;j<v.count;j++) {
      const a=(mat===unlit||mat===ray)?1:min(1,.947+.12*n.getZ(j))
      b.c.push(rgb.r*a,rgb.g*a,rgb.b*a)
      b.v.push(v.getX(j),v.getY(j),v.getZ(j))
      b.n.push(n.getX(j),n.getY(j),n.getZ(j))
      b.uv.push(uv.getX(j),uv.getY(j))
    }
    if(g.index) for(const i of g.index.array) b.i.push(base+i)
    else for(let j=0;j<v.count;j++) b.i.push(base+j)
    g.dispose()
  }
  const box=(p,x,y,z,w,d,h,c,b=.028,mat,rot)=>add(p,new RoundedBoxGeometry(w,d,h,b>.06?2:1,b),c,x,y,z,mat,rot)
  const plank=(p,x,y,z,w,d,h,c=wood,b=.032,rot)=>box(p,x,y,z,w,d,h,c,b,timber,rot)
  const orb=(p,x,y,z,a,b,h,c,rot,mat)=>add(p,new T.SphereGeometry(1,12,8),c,x,y,z,mat,rot,[a,b,h])
  const disc=(p,x,y,z,r,h,c,mat,r2=r,rot)=>add(p,new T.CylinderGeometry(r2,r,h,24).rotateX(PI/2),c,x,y,z,mat,rot)
  const ring=(p,x,y,z,r,t,c,rot,mat)=>add(p,new T.TorusGeometry(r,t,7,32),c,x,y,z,mat,rot)
  const ao=(p,x,y,z,w,d)=>add(p,new T.PlaneGeometry(w,d),0x743315,x,y,z,shade)
  const rope=(p,points,r,c)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),18,r,7),c,0,0,0)
  // 同形状拼豆用实例提交，保留穿孔和内圈的圆角。
  const beanGeometry=new T.LatheGeometry([[1,-.68],[1,.68],[.85,.83],[.48,.83],[.38,.68],[.38,-.68],[.48,-.83],[.85,-.83],[1,-.68]].map(v=>new T.Vector2(...v)),9).rotateX(PI/2)
  const beanMat=new T.MeshStandardMaterial({roughness:.36})
  const beads=new Map()
  function bead(p,x,y,z,r,c,tip=1.4,rot) {
    if(!beads.has(p)) beads.set(p,[])
    const angles=rot||[tip*(rand()-.5)*2,tip*(rand()-.5)*2,rand()*tau]
    m.compose(pos.set(x,y,z),q.setFromEuler(euler.set(...angles)),scl.setScalar(r))
    beads.get(p).push([m.clone(),new T.Color(c).multiplyScalar(.85+.24*rand())])
  }
  // 花盆依尺寸排列长短叶子，脚边补一层柔影。
  function plant(p,x,y,z,size) {
    const f=joint(p,'绿植',x,y,z)
    f.scale.setScalar(size)
    ao(f,0,0,.008,1.21,1)
    disc(f,0,0,.235,.226,.455,cream,plain,.311)
    ring(f,0,0,.448,.297,.028,white)
    disc(f,0,0,.455,.272,.02,0x77442a)
    for(let j=0;j<9;j++) {
      const a=j*2.4,k=j<5?.84:.42,r=j<5?.245:.112
      orb(f,r*cos(a),r*sin(a),j<5?.725:.878,.131,.063,.392,[0x72a34c,0x98bd51,0x568e43][j%3],[0,k,a])
    }
  }

  // 地板逐条铺设，交错接缝并用不同色调的榉木作包边。
  const house=joint(root,'梁柱与木地板')
  plank(house,0,0,-.303,10.46,7.95,.42,0xaf6844,.137)
  for(let i=0;i<18;i++) {
    const x=(i-8.5)*.57,y=-2.63+rand()*5.2
    for(const [a,b] of [[-3.91,y],[y,3.91]]) {
      plank(house,x,(a+b)/2,-.094,.569,b-a-.005,.188,[0xe7aa72,0xe6b07e,0xf0bb83,0xeeb376][(rand()*4)|0],.021)
    }
  }
  plank(house,0,-4.128,-.197,2.32,.51,.228,oak,.064)
  box(house,0,3.89,2.698,10.36,.232,5.4,0xffe4bf,.055)
  plank(house,0,3.711,.731,10.04,.125,1.458,0xc58453)
  plank(house,0,3.582,1.521,10.14,.208,.151)
  plank(house,0,3.577,5.23,10.45,.418,.332,0xb47445,.07)
  for(let j=0;j<24;j++) plank(house,(j-11.5)*.418,3.636,.72,.41,.073,1.425,j%2?wood:0xd29059,.017)
  for(const side of [-1,1]) {
    const x=side*5
    box(house,x,.31,2.67,.206,6.99,5.34,0xffe6c8,.059)
    for(let i=0;i<16;i++) plank(house,x*.97,.257+(i-7.5)*.438,.754,.119,.434,1.505,i%2?wood:0xcf8953,.019)
    plank(house,x*.955,.254,1.507,.173,7.086,.154)
    plank(house,x*.963,.254,.083,.188,7.086,.166,cream)
    plank(house,x,.287,5.257,.392,7.175,.305,0xc78856,.057)
    for(const y of [3.592,-3.165]) {
      plank(house,x*.976,y,2.663,.326,.344,5.344,0xd28e57,.047)
      plank(house,x*.976,y,.211,.395,.414,.42,0xbb7546,.043)
    }
    plank(house,x*.733,2.443,5.202,.263,2.461,.254,0xbc774a,.045)
    // 侧窗的小树与粉蓝天空用自发光色保留晴天的亮度。
    const t=joint(house,'高窗',x*.977,.16,3.166,-side*PI/2)
    box(t,0,-.027,0,2.547,.083,2.179,0xc5ebfc,.03,unlit)
    for(let k=0;k<9;k++) {
      const r=.215+rand()*.155
      orb(t,(k-4)*.258,-.074,-.936+rand()*.22,r,.018,r,[0xe3efb2,0xadd785,0xd0e995][k%3],undefined,unlit)
    }
    for(const a of [-1,1]) {
      box(t,1.31*a,-.137,0,.142,.193,2.329,white)
      box(t,0,-.137,1.12*a,2.863,.274,.153,white)
    }
    box(t,0,-.118,0,.084,.075,2.153,white)
    box(t,0,-.118,0,2.581,.075,.094,white)
    // 两盏吊灯只靠发光灯泡，照明交给房间主场景。
    const lamp=joint(house,'南瓜吊灯',side*3.664,1.546,3.536)
    disc(lamp,0,0,.91,.019,1.463,0x885336)
    disc(lamp,0,0,1.57,.101,.097,dark)
    disc(lamp,0,0,.271,.095,.196,0xd35e22)
    disc(lamp,0,0,.057,.386,.363,0xff812c,plain,.123)
    ring(lamp,0,0,-.118,.369,.028,0xff9c41)
    orb(lamp,0,0,-.195,.173,.173,.189,0xfff8b2,undefined,unlit)
    disc(lamp,0,0,-.131,.346,.012,0xffe599,unlit)
  }
  for(let i=0;i<2;i++)for(let j=0;j<2;j++) box(house,-2.91+i*1.233,-2.616+j*1.176-.29*i,.009,1.119,1.056,.003,0xffecaf,.001,ray,[0,0,-.23])

  // 由两块墙面图纸展示拼豆像素画。
  const designs=[
    ['...1...','..111..','.22222.','3333333','4444444','.66666.','..999..'],
    ['..888..','.83338.','8331338','8111118','.73337.','..777..','.22.22.'],
    ['..111..','.12221.','1233321','2344432','34...43','4.....4','.......'],
    ['..888..','.86668.','8bb8bb8','8bb3bb8','.8bbb8.','..888..','.22.22.']
  ]
  for(const s of [-1,1]) {
    const p=joint(house,'拼豆样板',s*1.381,3.611,4.334)
    plank(p,0,0,0,2.264,.132,1.202,oak,.061)
    box(p,0,-.066,0,2.17,.048,1.114,cream)
    for(const i of [-1,1])for(const j of [-1,1])orb(p,i*.995,-.1,j*.466,.032,.018,.032,dark)
    for(const j of [0,1]) designs[j+(s+1)].forEach((row,y)=>[...row].forEach((c,x)=>{
    if(c!=='.') bead(p,(j-.5)*1.019+(x-3)*.119,-.139,(3-y)*.118,.058,hues[parseInt(c,16)],0,[PI/2,0,0])
    }))
  }

  // 后墙主柜采用四列三层。玻璃盒前侧、侧边和顶部都摆真实拼豆。
  const shelf=joint(root,'彩豆墙',0,2.868,0)
  spots.push({id:'beans',label:'彩豆货架',p:[0,2.18,3.68],walk:[0,1.26],object:shelf})
  // 先陈列当前图纸缺口最大的颜色，其余抽屉按彩虹顺序填满。
  const need=api?.needs?.(api.state.draft)??{}
  const shortage=id=>max(0,(need[id]||0)-(api?.state?.inventory?.[id]||0))
  const requested=Object.keys(need).map(Number).sort((a,b)=>shortage(b)-shortage(a)||need[b]-need[a])
  const bins=[],labels=[],ids=[...new Set([...requested,30,23,16,5,6,56,70,61,75,10,38,14])]
  // 纸签随背包数量更新。三位色号和五位缺口都能在原来的抽屉上读全。
  function swatch(p,index,c) {
    const wanted=need[index]>0,w=wanted?1.069:.706
    box(p,0,-.608,.292,w+.063,.062,.333,0xd8964b,.042)
    box(p,0,-.64,.292,w,.031,.297,white,.03)
    const canvas=document.createElement('canvas')
    canvas.width=wanted?420:275;canvas.height=116
    const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    textures.push(map)
    let last=-1
    const update=()=>{
      const gap=shortage(index)
      if(last===gap)return
      last=gap
      const x=wanted?96:109
      ctx.fillStyle=gap?'#FFF1DD':'#FFF8E5';ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle='#633428';ctx.font='900 85px "Arial Rounded MT Bold",Arial,sans-serif'
      ctx.fillText(String(index+1).padStart(2,'0'),x+19,62,wanted?183:213)
      if(wanted){
        ctx.fillStyle=gap?'#DB6149':'#239577'
        ctx.beginPath();ctx.roundRect(215,11,200,97,25);ctx.fill()
        ctx.fillStyle='#FFFDF0';ctx.font='900 55px "Microsoft YaHei",sans-serif'
        ctx.fillText(gap?'缺 '+gap:'备齐',314,60,175)
      }
      map.needsUpdate=true
    }
    update()
    if(wanted)labels.push(update)
    const mat=new T.MeshBasicMaterial({map})
    add(p,new T.PlaneGeometry(w-.043,.254),white,0,-.659,.292,mat,[PI/2,0,0])
    for(const s of [-1,1])orb(p,s*w*.493,-.665,.292,.019,.012,.019,honey)
  }
  const pop=new T.InstancedMesh(beanGeometry,new T.MeshStandardMaterial({roughness:.32}),5)
  pop.frustumCulled=false
  root.add(pop)
  ao(house,0,2.888,.015,8.27,3.331)
  plank(shelf,0,.591,1.825,6.14,.118,3.127,0xad6a43)
  for(const x of [-3.04,3.04]) {
    plank(shelf,x,0,1.912,.186,1.349,3.103,wood,.079)
    for(const y of [-.457,.457]) plank(shelf,x,y,.179,.216,.229,.348,0xb76f45)
  }
  // 条纹棚顶、把手和金色小扣沿着实木柜的边缘排列。
  plank(shelf,0,0,3.514,6.467,1.395,.12,oak,.048)
  for(const s of [-1,1]){
    plank(shelf,s*3.024,-.686,1.949,.162,.085,3.116,0x54b69c,.037)
    for(const z of [.439,1.491,2.527,3.444])orb(shelf,s*3.026,-.743,z,.042,.029,.042,honey)
    for(let j=0;j<5;j++){
      const a=j*tau/5
      orb(shelf,s*3.08+.141*cos(a),-.912,3.614+.141*sin(a),.098,.045,.098,white)
    }
    orb(shelf,s*3.08,-.949,3.614,.107,.056,.107,honey)
  }
  for(let i=-8;i<=8;i++){
    const c=i%2?0x47c0a8:0xfff6d8,x=i*.383
    box(shelf,x,-.029,3.778,.382,1.585,.129,c,.048,textile,[.211,0,0])
    box(shelf,x,-.795,3.554,.378,.162,.304,c,.118,textile)
    orb(shelf,x,-.806,3.509,.189,.088,.113,c,undefined,textile)
    if(i%2)orb(shelf,x,-.895,3.5,.032,.012,.032,white)
  }
  for(let row=0;row<3;row++) {
    const z=.391+row*1.046
    plank(shelf,0,-.036,z,6.34,1.442,.156,wood,.056)
    plank(shelf,0,-.765,z+.008,6.203,.058,.114,oak,.023)
    plank(shelf,0,-.796,z-.012,6.169,.017,.022,cream,.006)
    for(let col=0;col<4;col++) {
      const index=(2-row)*4+col,color=ids[index],c=api?.colors?.[color]||hues[index]
      const x=0,y=0,h=0,bx=(col-1.5)*1.458
      const p=joint(shelf,'抽屉 · '+(color+1)+' 号',bx,-.035,z+.082)
      bins[index]={object:p,color,p:[bx,2.202,z+.543],walk:[bx*.142,1.08],get amount(){return shortage(color)||100}}
      box(p,x,y,h+.394,1.388,1.196,.776,0xf2f9ff,.09,glass)
      box(p,x,y+.039,h+.315,1.171,.893,.555,c,.06)
      for(const a of [-1,1]){
        box(p,x,y+a*.578,h+.777,1.348,.036,.053,white,.016,glass)
        box(p,x+a*.663,y,h+.777,.044,1.178,.055,white,.018,glass)
        box(p,x+a*.654,y-.584,h+.421,.019,.014,.635,white,.005,glass)
      }
      box(p,x,y-.603,h+.772,1.306,.015,.019,0xffedd7,.008)
      for(const a of [-1,1]) {
        box(p,x+.649*a,y-.59,h+.409,.012,.015,.705,0xffebd7,.005)
        box(p,x+.649*a,y-.007,h+.782,.012,1.153,.012,0xffebd7,.005)
      }
      box(p,x,y-.594,h+.052,1.297,.015,.014,0xffebd7,.005)
      swatch(p,color,c)
      for(let i=0;i<8;i++) {
        const dx=(i-3.5)*.159
        for(let j=0;j<4;j++) bead(p,x+dx+rand()*.035,y-.476+rand()*.04,h+.112+.152*j+rand()*.049,.097,c)
        for(let j=0;j<5;j++) bead(p,x+dx+rand()*.043,y-.297+.177*j,h+.624+.082*rand(),.096,c)
      }
      for(const a of [-1,1]) for(let j=0;j<4;j++) for(let k=0;k<3;k++) bead(p,x+a*.579,y-.288+j*.189,h+.126+k*.168,.092,c)
    }
  }

  // 可抽出的小木柜，颜色抽屉和黄铜圆拉手是一组。
  function cupboard(p,w,n,first) {
    ao(p,0,0,.014,w*1.54,1.871)
    plank(p,0,.022,.733,w,1.061,1.336,wood,.061)
    plank(p,0,-.02,1.409,w+.119,1.204,.155,oak,.057)
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const x=(i-(n-1)*.5)*(w-.133)/n
      const a=(first&&i===1&&j===1)?first:p
      box(a,x,-.545,.471+j*.544,(w-.133)/n-.048,.183,.503,hues[(i+4*j+(first?2:0))%8],.048)
      orb(a,x,-.664,.471+j*.544,.065,.079,.065,oak)
    }
  }
  const parts=joint(root,'底板与配件',-4.116,-.078,0,PI/2)
  const tray=joint(parts,'打开配件抽屉')
  cupboard(parts,3.281,3,tray)
  spots.push({id:'parts',label:'底板配件',p:[-3.912,-.17,2.08],walk:[-2.52,-.87],object:parts})
  plant(parts,-1.281,-.076,1.488,.563)
  for(let i=0;i<3;i++) box(parts,-.446,-.072,1.54+i*.076,.899,.904,.071,i===1?0xffdadd:white,.034)
  for(let j=0;j<8;j++)for(let i=0;i<8;i++)disc(parts,-.446+(i-3.5)*.104,-.072+(j-3.5)*.104,1.765,.027,.082,white)
  for(let i=0;i<2;i++) {
    const x=.47+.679*i
    disc(parts,x,-.016,1.589,.301,.157,cream)
    ring(parts,x,-.016,1.682,.281,.028,oak)
    for(let j=0;j<3;j++)ring(parts,x+.075*cos(j*2.1),-.016+.075*sin(j*2.1),1.694+j*.049,.131,.024,i?0x81cee1:honey,[.19,-.09,j])
  }
  for(const s of [-1,1])plank(tray,s*.469,-.293,1.014,.061,.605,.421,oak)
  plank(tray,0,-.293,.816,1.022,.631,.061,oak)
  for(let j=0;j<5;j++)ring(tray,-.378+.178*j,-.286,.903,.092,.026,honey)
  const jars=joint(house,'窗边彩豆罐',4.119,1.389,0,-1.849)
  cupboard(jars,2.308,3)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.513
    disc(jars,x,-.028,1.794,.221,.597,0xe1fbff,glass)
    disc(jars,x,-.028,2.104,.203,.093,wood,timber)
    ring(jars,x,-.028,2.051,.198,.017,white)
    for(let k=0;k<5;k++)for(let j=0;j<8;j++)bead(jars,x+.133*cos(j*.785+k),-.028+.133*sin(j*.785+k),1.567+.096*k,.069,hues[[1,4,3,6][i]])
  }

  // 圆毯让出中间过道，两个坐墩各有四只短木脚。
  const carpet=joint(house,'羊毛毯',0,-.429,.018)
  carpet.scale.set(1.118,.87,1)
  disc(carpet,0,0,.018,2.136,.062,0x97d6bd,textile)
  ring(carpet,0,0,.042,2.09,.038,0x5cb5a6,undefined,textile)
  ring(carpet,0,0,.051,1.955,.013,0xfce3c7)
  for(let j=0;j<48;j++){
    const a=j*tau/48
    orb(carpet,1.821*cos(a),1.821*sin(a),.052,.035,.037,.006,cream)
  }
  for(const s of [-1,1]) {
    const a=joint(house,'圆坐垫',s*1.268,-.367,.07)
    ao(a,0,0,.007,1.962,1.788)
    for(const x of [-.26,.26])for(const y of [-.24,.24])disc(a,x,y,.099,.074,.18,wood)
    const color=s<0?0x9ec85f:0xf36f64
    const profile=[[0,.14],[.393,.14],[.5,.189],[.556,.33],[.538,.597],[.487,.705],[.378,.753],[0,.759]]
    add(a,new T.LatheGeometry(profile.map(u=>new T.Vector2(...u)),36).rotateX(PI/2),color,0,0,0,textile)
    ring(a,0,0,.661,.507,.016,s<0?0xcbe77d:0xffa593)
    orb(a,0,0,.72,.464,.464,.078,s<0?0xffc473:0xff766b,undefined,textile)
    for(let j=0;j<6;j++){
      const a0=j*tau/6
      orb(a,.145*cos(a0),.145*sin(a0),.793,.143,.075,.019,cream,[0,.052,a0],textile)
    }
    orb(a,0,0,.812,.084,.084,.024,s<0?0xff8367:honey,undefined,textile)
  }
  plant(house,-4.153,-2.644,0,1.12)
  plant(house,4.064,-2.614,0,1.059)
  plant(house,-3.891,2.426,0,1.28)
  plant(house,3.664,2.996,0,1.09)

  // 背包装在矮柜上，可掀起包盖。
  const bag=joint(root,'随身背包',2.956,-.626,0,-.296)
  spots.push({id:'bag',label:'我的背包',p:[2.952,-.705,2.478],walk:[1.96,-1.56],object:bag})
  ao(bag,0,0,.015,2.386,1.854)
  plank(bag,0,0,.48,1.362,1.012,.918)
  plank(bag,0,0,.971,1.556,1.127,.127,oak,.049)
  for(const z of [.307,.703]) {
    plank(bag,0,-.529,z,1.233,.111,.346,oak)
    orb(bag,0,-.62,z,.058,.068,.058,dark)
  }
  for(let j=0;j<4;j++)plank(bag,(j-1.5)*.196,-.53,.954,.133,.085,.034,hues[j])
  const pack=joint(bag,'帆布背包',-.193,.019,1.046,.146)
  box(pack,0,0,.475,.826,.561,.952,0x2aa794,.135,textile)
  box(pack,0,-.276,.284,.658,.194,.307,0xf8a141,.077)
  box(pack,0,-.383,.328,.564,.028,.037,cream)
  rope(pack,[[-.181,.03,.906],[-.129,.036,1.113],[.115,.036,1.113],[.181,.03,.906]],.044,dark)
  const flap=joint(pack,'包盖',0,.262,.954)
  box(flap,0,-.257,.019,.854,.586,.127,0x58d4b7,.056,textile)
  box(flap,0,-.541,-.16,.853,.126,.379,0x52cfae,.062,textile)
  box(flap,0,-.614,-.217,.147,.061,.285,0xba7041,.027)
  orb(flap,0,-.655,-.229,.045,.022,.045,honey)
  for(const s of [-1,1]){
    rope(pack,[[.278*s,.189,.867],[.415*s,.428,.647],[.421*s,.371,.174],[.354*s,.021,.099]],.048,0x246755)
    for(let j=0;j<3;j++)orb(flap,(.16+.089*j)*s,-.606,-.288,.028,.012,.009,white)
  }
  for(let j=0;j<5;j++){
    const a=tau*j/5
    orb(pack,.168+.065*cos(a),-.383,.211+.051*sin(a),.046,.021,.046,white)
  }
  orb(pack,.168,-.411,.211,.041,.024,.041,honey)
  plant(bag,.514,.042,1.039,.42)

  // 补给车的车斗与四轮相连，落豆和盖子各自控制。
  const cart=joint(root,'补给手推车',-2.662,-2.616,0,-.125)
  spots.push({id:'supply',label:'补给小车',p:[-2.695,-2.556,1.58],walk:[-1.468,-2.582],object:cart})
  ao(cart,0,0,.012,2.708,1.614)
  for(const s of [-1,1])for(const t of [-1,1]){
    disc(cart,s*.553,t*.367,.19,.187,.124,0x6f4b41,plain,.187,[PI/2,0,0])
    disc(cart,s*.553,t*.435,.19,.113,.025,0xf47974,plain,.113,[PI/2,0,0])
    orb(cart,s*.553,t*.455,.19,.053,.024,.053,honey)
  }
  box(cart,0,0,.464,1.635,1.008,.25,cream,.084)
  for(const s of [-1,1]){
    box(cart,0,s*.461,.746,1.631,.091,.539,cream,.041)
    box(cart,s*.779,0,.746,.091,.882,.539,cream,.041)
    box(cart,0,s*.462,.991,1.695,.115,.093,0xffb462,.036)
  }
  rope(cart,[[-.72,-.323,.671],[-1.051,-.322,1.278],[-1.12,0,1.325],[-1.051,.322,1.278],[-.72,.323,.671]],.042,wood)
  box(cart,0,-.526,.721,.65,.052,.294,0x66c391,.026)
  for(let i=0;i<3;i++)bead(cart,(i-1)*.17,-.594,.725,.077,hues[i+1],0,[PI/2,0,0])
  for(let j=0;j<4;j++)for(let i=0;i<7;i++)bead(cart,(i-3)*.196,(j-1.5)*.185,.716+rand()*.129,.119,hues[(i+j*3)%8])
  const lid=joint(cart,'补给箱盖',0,.464,1.051)
  box(lid,0,-.462,0,1.69,1.029,.105,oak,.051)
  box(lid,0,-.462,.057,.19,1.027,.028,0xe69065)
  const falling=new T.InstancedMesh(beanGeometry,beanMat,28)
  falling.frustumCulled=false
  for(let i=0;i<28;i++)falling.setColorAt(i,new T.Color(hues[i%8]))
  cart.add(falling)
  const {floatItems,animateStock}=createFloatStock(root,api,{joint,plank,box,orb,disc,ring,rope,add,bead,plain,timber,glass,unlit})
  // 所有静态小件按颜色材质合并，绘制次数不随豆子数量增长。
  for(const [group,items] of groups)for(const [material,b] of items) {
    const g=new T.BufferGeometry()
    for(const [key,list,size] of [['position',b.v,3],['color',b.c,3],['normal',b.n,3],['uv',b.uv,2]]) g.setAttribute(key,new T.Float32BufferAttribute(list,size))
    g.setIndex(b.i)
    const obj=new T.Mesh(g,material)
    obj.castShadow=!material.transparent&&material!==unlit
    obj.receiveShadow=!material.transparent
    group.add(obj)
  }
  for(const [p,list] of beads) {
    const set=new T.InstancedMesh(beanGeometry,beanMat,list.length)
    list.forEach(([matrix,color],i)=>{set.setMatrixAt(i,matrix);set.setColorAt(i,color)})
    p.add(set)
  }
  groups.clear()
  beads.clear()
  // 意向由主程序决定，这里只播放取豆、开包、落豆和封箱。
  function update(time,dt,event={}) {
    const k=event?.active?clamp(event.progress||0):0
    const moving=smooth(k*3.5)*smooth((1-k)*4.5)
    animateStock(time,event?.id,moving)
    for(const refresh of labels)refresh()
    const selected=event?.id==='beans'?(requested.length?0:6):bins.findIndex((b,i)=>event?.id==='bin'+i)
    bins.forEach((b,i)=>{b.object.position.y=-.035-(i===selected ? .674*moving : 0)})
    pop.visible=selected>=0&&moving>.001
    if(pop.visible){
      const b=bins[selected]
      pop.material.color.set(api?.colors?.[b.color]||hues[selected])
      for(let i=0;i<5;i++){
        const f=clamp((k-.14-.048*i)/.604),lift=sin(PI*f)
        pos.set(b.p[0]+(i-2)*.182,2.106-moving*.616-lift*.36,b.p[2]+.291+lift*(.683-.066*i))
        m.compose(pos,q.setFromEuler(euler.set(i*.74+f*4,f*3,i)),scl.setScalar(.124*lift))
        pop.setMatrixAt(i,m)
      }
      pop.instanceMatrix.needsUpdate=true
    }
    tray.position.y=event?.id==='parts'?-.64*moving:0
    flap.rotation.x=event?.id==='bag'?-1.21*moving:0
    const loading=event?.id==='supply'&&k>0
    falling.visible=lid.visible=loading
    if(!loading) return
    lid.rotation.x=-(1-smooth((k-.681)/.24))*1.681
    lid.position.z=1.051+.036*sin(PI*clamp((k-.92)/.08))
    for(let i=0;i<28;i++) {
      const f=clamp((k-i*.016)/.266)
      const z=.9+(1-f*f)*1.57+.064*sin(i*.89)*f
      pos.set((i%7-3)*.198,(Math.floor(i/7)-1.5)*.182,z)
      m.compose(pos,q.setFromEuler(euler.set(i*.62+f*4,2*f,2.1*i)),scl.setScalar(.094*smooth(f*5)))
      falling.setMatrixAt(i,m)
    }
    falling.instanceMatrix.needsUpdate=true
  }
  // 退出内景后释放贴图和实例缓冲。
  function dispose() {
    const geos=new Set(),mats=new Set()
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      if(o.geometry)geos.add(o.geometry)
      if(o.material)mats.add(o.material)
    })
    for(const r of [...geos,...mats,...textures])r.dispose()
    root.removeFromParent()
    root.clear()
  }
  update(0,0)
  return {root,spots,bins,floatItems,update,dispose}
}
