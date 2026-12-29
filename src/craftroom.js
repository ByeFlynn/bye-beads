import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const {sin,cos,PI}=Math,TAU=2*PI
const straw='#F1BC71',vanilla='#FFF5DF',paper='#FFFCF3',warm='#F7D5A1',maple='#D69359',oak='#B1683E',walnut='#8D502E'
const pink='#F28D9E',petal='#FFC2C5',cherry='#E6474F',mint='#45BDA1',ocean='#478BD5',gold='#FFBC39'
const colors=[cherry,'#FA8250','#FFD246','#87C75A',mint,'#62B4DE','#8065C8','#EF88B3']
const heart=['..RR...RR..','.RPPR.RPPR.','RPPPPPPPPPR','RPPWWWWWPPR','RPPWWWWWPPR','.RPPWWWPPR.','..RPPWPPR..','...RPPPR...','....RPR....','.....R.....']
const origin=[0,0,0],unit=[1,1,1]

// 房间以桌、柜、画架分别合批，点到实物也能找到对应的互动区域。
function group(parent,name,x=0,y=0,z=0,angle=0){
  const g=new T.Group()
  g.name=name;g.position.set(x,y,z);g.rotation.z=angle
  if(parent)parent.add(g)
  return g
}

// 共用圆角零件，组装完只保留最后显示的几何体。
function modelKit(){
  const bins=new Map(),cache=new Map(),textures=[],materials=[],geometries=[]
  const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:.61})
  const normal=new T.Vector3(),point=new T.Vector3(),color=new T.Color()
  const euler=new T.Euler(),rotation=new T.Quaternion()
  materials.push(wood)
  // 只让相同大小的零件共用基础网格。
  function part(id,create){
    if(!cache.has(id))cache.set(id,create())
    return cache.get(id)
  }
  // 将颜色和朝下的柔和阴影写入顶点，减少材料切换。
  function add(p,geo,c,pos,rot=origin,scale=unit){
    if(!bins.has(p))bins.set(p,{v:[],n:[],i:[],c:[]})
    const b=bins.get(p),index=b.v.length/3
    color.set(c)
    rotation.setFromEuler(euler.set(...rot,'ZYX'))
    const {position:vertices,normal:normals}=geo.attributes
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i)
      point.set(point.x*scale[0],point.y*scale[1],point.z*scale[2]).applyQuaternion(rotation)
      b.v.push(point.x+pos[0],point.y+pos[1],point.z+pos[2])
      normal.fromBufferAttribute(normals,i)
      normal.set(normal.x/scale[0],normal.y/scale[1],normal.z/scale[2]).normalize().applyQuaternion(rotation)
      b.n.push(normal.x,normal.y,normal.z)
      const f=Math.min(1,.958+.189*normal.z)
      b.c.push(color.r*f,color.g*f,color.b*f)
    }
    if(geo.index){for(const i of geo.index.array)b.i.push(index+i)}
    else for(let i=0;i<vertices.count;i++)b.i.push(index+i)
  }
  // 只有主体木件使用较细的倒角，小抽屉和拼豆使用更轻的网格。
  function box(p,c,x,y,z,w,d,h,b=.028,rot){
    const g=part('木块'+[w,d,h,b],()=>new RoundedBoxGeometry(w,d,h,b>.084?2:1,b))
    add(p,g,c,[x,y,z],rot)
  }
  // 圆球可以独立拉长为叶片、花瓣或小把手。
  function ball(p,c,x,y,z,r,rot){
    const dims=typeof r==='number'?[r,r,r]:r
    const n=Math.max(...dims)>.2?16:10
    add(p,part('球'+n,()=>new T.SphereGeometry(1,n,n/2+1)),c,[x,y,z],rot,dims)
  }
  // 花盆、圆凳和定位柱从同一根竖直轴成型。
  function cyl(p,c,x,y,z,r,h,top=r,rot,n=18){
    const g=part('柱'+[top/r,n],()=>new T.CylinderGeometry(top/r,1,1,n).rotateX(PI/2))
    add(p,g,c,[x,y,z],rot,[r,r,h])
  }
  // 拼豆保留真正的孔洞和内壁，俯视画板时仍然有厚度。
  function bead(p,c,x,y,z,r=.059,h=.095,rot){
    const g=part('豆',()=>new T.LatheGeometry([[.9,-.5],[1,-.37],[1,.37],[.91,.5],[.456,.5],[.36,.386],[.36,-.5],[.9,-.5]].map(v=>new T.Vector2(...v)),10).rotateX(PI/2))
    add(p,g,c,[x,y,z],rot,[r,r,h])
  }
  // 整条弧线都使用圆截面，适合做彩虹和窗框。
  function tube(p,c,pts,r){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),pts.length*2,r,7,false)
    add(p,g,c,origin);g.dispose()
  }
  // 本地画布生成柔和阴影、木纹和窗外景色，无需外部贴图。
  function texture(w,h,draw){
    const cv=document.createElement('canvas')
    cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h)
    const map=new T.CanvasTexture(cv)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    textures.push(map)
    return map
  }
  // 薄贴面只用于有细纹的平面，实体和轮廓仍是三维模型。
  function plane(p,map,x,y,z,w,h,rot=origin,opacity=1,unlit=false){
    const g=new T.PlaneGeometry(w,h)
    const Mat=unlit?T.MeshBasicMaterial:T.MeshLambertMaterial
    const mat=new Mat({map,transparent:opacity<1,opacity,depthWrite:opacity>=1,alphaTest:opacity>=1?.1:0})
    const m=new T.Mesh(g,mat)
    m.position.set(x,y,z);m.rotation.set(...rot);m.receiveShadow=!unlit;p.add(m)
    geometries.push(g);materials.push(mat)
    return m
  }
  const ao=texture(128,128,ctx=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#582b16');g.addColorStop(.48,'#6c381a9a');g.addColorStop(1,'#7b3d1a00')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  })
  // 家具和地面之间留一圈接触阴影，即使关闭实时阴影也不会显得悬浮。
  function shade(p,x,y,z,w,h,alpha=.29){
    return plane(p,ao,x,y,z+.004,w,h,origin,alpha,true)
  }
  // 每个独立的可动组最终只绘制一份实体网格。
  function seal(){
    for(const [p,b] of bins){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.v,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
      g.setIndex(b.i);g.computeBoundingSphere()
      const mesh=new T.Mesh(g,wood)
      mesh.name=p.name+' · 木作与配件'
      mesh.receiveShadow=true;mesh.castShadow=true
      p.add(mesh);geometries.push(g)
    }
    for(const g of cache.values())g.dispose()
    cache.clear();bins.clear()
  }
  // 释放本次进入画室生成的贴图和缓冲区。
  function dispose(){
    for(const item of [...textures,...geometries,...materials])item.dispose()
  }
  return {box,ball,cyl,bead,add,tube,texture,plane,shade,seal,dispose,materials}
}

// 让随机木纹和桌上的散豆每次进屋都停在相同位置。
function randomSeed(){
  let n=7261
  return ()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296}
}

// 釉陶盆配成组的椭圆叶片，可缩放为桌上盆栽或落地绿植。
function plant(k,p,x,y,z,s=1,bloom=false){
  const {cyl,ball,shade}=k
  shade(p,x,y,z,.89*s,.74*s)
  cyl(p,'#C37650',x,y,z+.145*s,.145*s,.29*s,.207*s)
  cyl(p,'#EA966C',x,y,z+.273*s,.223*s,.066*s)
  cyl(p,'#724123',x,y,z+.309*s,.195*s,.014*s)
  for(let j=0;j<9;j++){
    const a=j*2.4,d=(j<6?.174:.081)*s
    ball(p,['#629548','#88B856','#AECF68'][j%3],x+d*cos(a),y+d*sin(a),z+(j<6?.47:.56)*s,
      [.105*s,.073*s,(j<6?.248:.27)*s],[0,j<6?.89:.31,a])
  }
  if(bloom)for(let j=0;j<5;j++){
    const a=TAU*j/5
    ball(p,j%2?pink:petal,x+.105*s*cos(a),y+.095*s*sin(a),z+.758*s,.103*s)
  }
  if(bloom)ball(p,gold,x,y,z+.819*s,.094*s)
}

// 靠墙相框用像素色块画出花、云山、小心心和灿烂太阳。
function frame(k,p,x,y,z,s,kind=0){
  const {box,ball,cyl}=k
  box(p,kind%2?maple:vanilla,x,y,z,s,.101,s*.891,.032)
  box(p,kind===1?'#A5DDF3':paper,x,y-.054,z,.83*s,.029,.707*s,.014)
  if(kind===1){
    for(const side of [-1,1]){
      // 用立体小三角拼出蓝山、绿坡和山顶积雪。
      const mountain=new T.Shape()
      mountain.moveTo(-.236*s,0);mountain.lineTo(.236*s,0);mountain.lineTo(0,.364*s);mountain.closePath()
      const g=new T.ShapeGeometry(mountain)
      k.add(p,g,side<0?'#55866E':'#648DBB',[x+side*.159*s,y-.085-side*.006,z-.263*s],[PI/2,0,0])
      k.add(p,g,vanilla,[x+side*.159*s,y-.095-side*.006,z-.007*s],[PI/2,0,0],[.296,.296,1])
      g.dispose()
      ball(p,vanilla,x+side*.198*s,y-.074,z+.165*s,[.102*s,.019,.048*s])
    }
    ball(p,gold,x,y-.084,z+.172*s,.069*s)
  }else if(kind===2){
    cyl(p,gold,x,y-.092,z,.183*s,.053,.183*s,[PI/2,0,0],18)
    for(const side of [-1,1])ball(p,'#683B2A',x+.074*side*s,y-.12,z+.007*s,.023*s)
    for(let i=0;i<8;i++){
      const t=i*TAU/8
      box(p,'#F19D3B',x+.253*s*sin(t),y-.083,z+.253*s*cos(t),.038*s,.029,.089*s,.012,[0,t,0])
    }
  }else{
    const rows=kind===0?['.RR.RR.','RRRRRRR','RRRRRRR','.RRRRR.','..RRR..','...R...']:['..OOO..','.OYYYO.','.OYRYO.','..OOO..','GG.G.GG','.GGGGG.','...G...']
    rows.forEach((line,j)=>[...line].forEach((v,i)=>{
      if(v!=='.')box(p,({O:'#FF983A',R:cherry,Y:gold,G:mint})[v],x+(i-3)*s*.087,y-.084,z+(2.66-j)*s*.087,.088*s,.031,.088*s,.009)
    }))
  }
}

// 窗外是渐变天空和几层幼圆树冠，窗格与拱顶在实景前方。
function windowScene(k,p,x,y,z,angle,width,height,sky){
  const {box,cyl,tube,plane,ball}=k
  const q=group(p,'半圆拱窗',x,y,z,angle)
  q.scale.set(width/2.1,1,height/2.26)
  plane(q,sky,0,-.023,1.13,2.1,2.26,[PI/2,0,0],1,true)
  const pts=[]
  for(let i=0;i<=18;i++)pts.push([1.035*cos(i*PI/18),-.086,1.218+1.033*sin(i*PI/18)])
  tube(q,vanilla,pts,.077)
  for(const s of [-1,1])box(q,vanilla,1.035*s,-.089,.609,.153,.137,1.232,.035)
  box(q,vanilla,0,-.083,1.08,.074,.109,2.227,.021)
  box(q,vanilla,0,-.077,1.089,2.112,.107,.085,.024)
  box(q,vanilla,0,-.103,-.037,2.364,.391,.136,.039)
  cyl(q,straw,0,-.18,.055,.085,.124,.11)
  ball(q,'#8EBA54',0,-.18,.184,[.099,.099,.108])
}

// 铺木板、装护墙板和山墙，前沿留低墙，让镜头始终看得见桌面。
function shell(k,root,random){
  const {box,ball,add,texture,plane,shade}=k
  const room=group(root,'拼豆工坊 · 暖木阁楼')
  box(room,vanilla,0,0,-.263,10.62,8.01,.313,.094)
  box(room,walnut,0,0,-.121,10.3,7.79,.147,.049)
  for(let i=0;i<20;i++)box(room,[warm,'#DE9F69',maple][i%3],(i-9.5)*.514,0,-.073,.507,7.79,.134,.016)
  const floor=texture(1536,1152,(ctx,w,h)=>{
    const board=w/20
    for(let i=0;i<20;i++){
      const x=i*board
      ctx.fillStyle=['#F4C58E','#EAB67E','#F2BD84','#EFB880','#F3C18C'][i%5]
      ctx.fillRect(x,0,board+1,h)
      ctx.fillStyle='#99512C69';ctx.fillRect(x,0,2,h)
      ctx.fillStyle='#FFE9B9A0';ctx.fillRect(x+2,0,1,h)
      for(let j=0;j<33;j++){
        const base=x+5+random()*(board-10),a=random()*h
        ctx.strokeStyle=j%2?'#9D512916':'#FFEBBB42';ctx.lineWidth=.4+random()*1.45
        ctx.beginPath();ctx.moveTo(base,a)
        ctx.bezierCurveTo(base+7,a-81,base-6,a-156,base,a-277);ctx.stroke()
      }
      for(let j=0;j<3;j++){
        const a=(j+.15+random()*.7)*h/3
        ctx.fillStyle='#97532C55';ctx.fillRect(x,a,board,1.6)
        ctx.fillStyle='#FFEBC599';ctx.fillRect(x,a+2,board,1.1)
      }
    }
    const shade=ctx.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#813D2485');shade.addColorStop(.32,'#B6753600');shade.addColorStop(1,'#FFE9B22E')
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
    const edge=ctx.createLinearGradient(0,0,w,0)
    edge.addColorStop(0,'#88402185');edge.addColorStop(.14,'#A6552300');edge.addColorStop(.86,'#A6552300');edge.addColorStop(1,'#88402188')
    ctx.fillStyle=edge;ctx.fillRect(0,0,w,h)
  })
  plane(room,floor,0,0,0,10.25,7.735)
  box(room,'#FBD4BF',0,3.896,2.176,10.225,.264,4.36,.047)
  for(let i=0;i<26;i++)box(room,i%2?warm:'#F2C28A',(i-12.5)*.382,3.731,.672,.377,.113,1.34,.013)
  box(room,'#DA8E59',0,3.635,1.352,9.948,.156,.119,.023)
  box(room,vanilla,0,3.627,.095,9.981,.166,.187,.024)
  const triangle=new T.Shape()
  triangle.moveTo(-5.082,0);triangle.lineTo(5.082,0);triangle.lineTo(0,1.378);triangle.closePath()
  const gable=new T.ExtrudeGeometry(triangle,{depth:.247,bevelEnabled:false})
  add(room,gable,'#FDE2B7',[0,4.008,4.251],[PI/2,0,0]);gable.dispose()
  box(room,vanilla,0,3.66,4.278,10.254,.372,.221,.044)
  box(room,vanilla,0,3.676,4.89,.188,.245,1.292,.036)
  const sky=texture(320,344,(ctx,w,h)=>{
    ctx.beginPath();ctx.arc(w/2,w/2,w/2,PI,2*PI);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.clip()
    const grad=ctx.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#8DD7FF');grad.addColorStop(.8,'#F7F2C8')
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
    for(let j=0;j<3;j++)for(let i=0;i<8;i++){
      ctx.fillStyle=['#D5EBA6','#AACC73','#75B878'][j]
      ctx.beginPath();ctx.arc(i*58,h+13*j,45+random()*90,0,TAU);ctx.fill()
    }
    for(const [x,y] of [[67,115],[201,71],[297,163]])for(let j=0;j<3;j++){
      ctx.fillStyle='#FFFFF8';ctx.beginPath();ctx.arc(x+j*21,y,j===1?25:16,0,TAU);ctx.fill()
    }
  })
  for(const s of [-1,1]){
    const angle=s*.262
    box(room,vanilla,s*2.586,3.729,4.951,5.557,.534,.232,.055,[0,angle,0])
    for(let i=0;i<10;i++){
      const x=(i+.5)*.532
      box(room,i%2?pink:'#F89AA5',s*x,3.729,5.878-x*.268,.559,.678,.212,.054,[0,angle,0])
    }
    box(room,'#FFEDD0',s*5.003,1.205,2.127,.247,5.34,4.272,.061)
    box(room,vanilla,s*5.008,1.233,4.285,.398,5.565,.241,.058)
    box(room,pink,s*5.005,1.211,4.432,.44,5.604,.134,.041)
    for(let i=0;i<14;i++)box(room,i%2?warm:'#F4CA93',s*4.856,-1.252+i*.366,.709,.149,.364,1.417,.018)
    box(room,maple,s*4.794,1.064,1.442,.178,5.208,.126,.028)
    box(room,vanilla,s*4.993,-1.451,2.137,.354,.327,4.337,.049)
    box(room,warm,s*4.982,-2.596,.443,.237,2.267,.886,.056)
    box(room,vanilla,s*4.982,-2.623,.914,.356,2.345,.151,.038)
    box(room,vanilla,s*4.982,-3.742,.488,.373,.345,.99,.046)
    windowScene(k,room,s*3.51,3.735,2.31,0,1.977,1.772,sky)
    windowScene(k,room,s*4.862,.444,1.625,-s*PI/2,2.81,2.17,sky)
    plant(k,room,s*4.61,.951,1.656,.624)
    shade(room,s*3.6,2.875,.002,3.227,2.145,.49)
  }
  box(room,pink,0,3.731,5.848,.487,.759,.337,.161)
  box(room,maple,0,-3.918,-.13,2.047,.38,.183,.049)
  // 门口铺一张波点软毯，留出从入口到桌边的通道。
  const rug=texture(640,512,(ctx,w,h)=>{
    ctx.translate(w/2,h/2);ctx.scale(1,h/w)
    for(const [r,c] of [[319,'#CC6472'],[308,'#FFE0CA'],[302,'#F69BA7']]){
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill()
    }
    ctx.strokeStyle='#FFE4CD';ctx.setLineDash([12,9]);ctx.lineWidth=3
    ctx.beginPath();ctx.arc(0,0,288,0,TAU);ctx.stroke()
    for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
      const x=(i+j%2*.5)*66,y=j*66
      if(x*x+y*y>267*267)continue
      ctx.fillStyle='#FFD6C9';ctx.beginPath();ctx.arc(x,y,9.8,0,TAU);ctx.fill()
    }
  })
  plane(room,rug,-.069,-.392,.013,5.557,4.699)
  shade(room,0,.002,.014,5.625,3.989,.53)
  ball(room,petal,0,3.421,4.271,[.241,.061,.121])
}

// 窗间有三层作品架，亮色瓶盖对应不同颜色的豆子。
function displayShelf(k,room){
  const {box,cyl,ball,tube}=k
  for(let j=0;j<3;j++){
    const z=1.186+j*1.04
    box(room,oak,0,3.361,z,4.448,.526,.109,.038)
    box(room,maple,0,3.11,z+.02,4.489,.086,.117,.031)
    for(const s of [-1,1])box(room,maple,s*1.785,3.4,z-.137,.112,.37,.188,.019)
  }
  frame(k,room,-1.132,3.414,1.667,.923,1)
  frame(k,room,-.103,3.404,1.593,.779,0)
  plant(k,room,.773,3.351,1.244,.939,true)
  cyl(room,vanilla,1.639,3.338,1.417,.162,.367,.109)
  ball(room,gold,1.639,3.338,1.667,[.322,.245,.221])
  for(let j=-1;j<2;j++)ball(room,paper,1.639+.163*j,3.128,1.701,.043)
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.533,c=colors[i],z=2.283
    cyl(room,c,x,3.375,z+.274,.223,.549,.223,origin,24)
    cyl(room,vanilla,x,3.375,z+.341,.226,.177,.226,origin,24)
    cyl(room,c,x,3.375,z+.613,.24,.122,.24,origin,24)
    cyl(room,vanilla,x,3.375,z+.557,.204,.043)
    ball(room,c,x,3.143,z+.341,.045)
    ball(room,'#FFF4D8',x-.135,3.198,z+.181,[.019,.012,.069])
  }
  for(let j=0;j<4;j++){
    const r=.465-.086*j,pts=[]
    for(let i=0;i<=16;i++)pts.push([-1.578+r*cos(i*PI/16),3.35,3.357+r*sin(i*PI/16)])
    tube(room,[cherry,gold,mint,ocean][j],pts,.05)
  }
  for(let i of [-1,1])ball(room,vanilla,-1.578+i*.387,3.31,3.383,[.16,.122,.092])
  frame(k,room,-.555,3.399,3.692,.783,2)
  frame(k,room,.398,3.41,3.698,.799,3)
  frame(k,room,1.226,3.41,3.644,.671,1)
  plant(k,room,1.892,3.312,3.324,.735)
}

// 彩笔罐和颜料盘都带一点手工摆放的角度。
function cup(k,p,x,y,z,s,c){
  const {cyl,ball}=k
  cyl(p,c,x,y,z+.201*s,.144*s,.399*s,.194*s)
  cyl(p,vanilla,x,y,z+.406*s,.204*s,.045*s)
  cyl(p,walnut,x,y,z+.427*s,.169*s,.012*s)
  for(let i=0;i<6;i++){
    const a=i*2.4,d=.138*s,h=(.373+.057*(i%3))*s
    const x1=x+cos(a)*d,y1=y+sin(a)*d
    cyl(p,colors[i],x1,y1,z+.391*s+h/2,.024*s,h,.025*s,[0,.236,a],9)
    ball(p,i%2?oak:colors[i],x1+.055*s*cos(a),y1+.055*s*sin(a),z+.408*s+h,[.031*s,.031*s,.065*s],[0,.235,a])
  }
}

// 画架上逐颗拼出粉红心形，整块板可以绕支架轻摆。
function easel(k,p){
  const {box,bead,shade}=k
  shade(p,0,.15,.009,2.418,1.376,.39)
  for(const s of [-1,1])box(p,maple,s*.43,.114,1.253,.114,.132,2.496,.034,[-.117,-.158*s,0])
  box(p,oak,0,.473,.959,.127,.139,2.065,.025,[.363,0,0])
  box(p,oak,0,.061,.461,1.224,.118,.114,.027)
  const plate=group(p,'爱心画架 · 拼豆示范',0,0,1.569)
  plate.rotation.x=-.226
  box(plate,oak,0,0,0,1.691,.12,1.865,.037)
  box(plate,paper,0,-.064,0,1.619,.074,1.794,.027)
  box(plate,maple,0,-.05,-.941,1.864,.342,.115,.04)
  box(plate,maple,0,.003,.96,.367,.196,.204,.037)
  box(plate,oak,0,.061,1.113,.134,.114,.194,.024)
  heart.forEach((line,j)=>[...line].forEach((v,i)=>{
    if(v!=='.')bead(plate,v==='R'?'#D82D3A':v==='P'?'#FF7390':'#FFC5D0',(i-5)*.126,-.127,(4.5-j)*.126,.062,.074,[PI/2,0,0])
  }))
  return plate
}

// 图纸书柜按色系排列，抽出的一本图册露出内页。
function bookcase(k,p){
  const {box,ball,shade}=k
  shade(p,0,-.026,.01,3.145,1.679,.52)
  box(p,oak,0,.386,1.104,2.307,.132,2.195,.038)
  for(const s of [-1,1])box(p,maple,s*1.12,0,1.1,.135,.928,2.192,.037)
  for(let j=0;j<4;j++)box(p,j===3?warm:maple,0,0,.129+j*.69,2.386,.978,.125,.044)
  const album=group(p,'蓝色图册',-.275,-.009,1.581)
  for(let j=0;j<2;j++)for(let i=0;i<9;i++){
    const x=(i-4)*.224,z=.894+j*.69,h=.458+(i*3+j)%5*.043
    const highlighted=i===3&&j===1
    const shelf=highlighted?album:p,dx=highlighted?0:x,zz=highlighted?.002:z
    const c=highlighted?ocean:colors[(i+3*j)%8]
    box(shelf,c,dx,-.055,zz+h/2,.211,.681,h,.024)
    box(shelf,straw,dx,-.397,zz+.078,.204,.023,.036,.008)
    box(shelf,vanilla,dx,-.398,zz+h-.114,.112,.024,.14,.009)
    box(shelf,paper,dx,-.055,zz+h,.175,.543,.015,.006)
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*.689
    box(p,[mint,'#F2A541',cherry][i],x,0,.462,.658,.835,.473,.048)
    box(p,vanilla,x,-.42,.519,.308,.023,.119,.014)
    ball(p,'#D38643',x,-.453,.378,[.069,.049,.056])
  }
  plant(k,p,-.831,-.054,2.262,.951,true)
  frame(k,p,.039,-.112,2.575,.694,0)
  cup(k,p,.832,.019,2.266,.792,'#7CCCCC')
  return album
}

// 右边的彩色抽屉用来存草图，点击时抽屉连同画纸一起打开。
function drawers(k,p){
  const {box,ball,shade}=k
  shade(p,0,.051,.007,2.697,1.895,.45)
  box(p,oak,0,.038,.651,2.069,1.138,1.30,.075)
  box(p,maple,0,0,1.326,2.223,1.285,.159,.06)
  const drawer=group(p,'薄荷草稿抽屉',-.481,-.155,.983)
  for(let i=0;i<4;i++){
    const front=i===2?drawer:p,x=i===2?0:(i%2-.5)*.973,z=i===2?0:.398+Math.floor(i/2)*.583
    const y=i===2?-.413:-.578
    box(front,[gold,petal,mint,'#7DA5D8'][i],x,y,z,.913,.115,.502,.034)
    box(front,vanilla,x,y-.058,z+.057,.384,.025,.144,.018)
    ball(front,walnut,x,y-.092,z-.118,[.109,.064,.059])
  }
  box(drawer,warm,0,.008,-.135,.899,.788,.099,.022)
  for(let i=0;i<4;i++)box(drawer,paper,0,-.022,-.069+i*.026,.756,.627,.023,.008,[0,0,.024*i])
  for(let i=0;i<4;i++){
    box(p,[pink,straw,mint,paper][i],-.412,.018,1.437+i*.063,.928,.776,.061,.017,[0,0,-.041*i])
  }
  box(p,'#FDA849',-.443,.005,1.67,.716,.108,.062,.018,[0,0,.237])
  cup(k,p,.497,.234,1.405,.917,pink)
  return drawer
}

// 立拍相机的镜头有一层层压圈，照片从顶部的狭槽里升起。
function photoStation(k,p){
  const {box,ball,cyl,shade,tube,bead}=k,face=[PI/2,0,0]
  shade(p,0,0,.009,3.12,1.925,.48)
  for(const s of [-1,1])for(const t of [-1,1])cyl(p,'#C47B47',s*.74,t*.335,.219,.078,.42,.11)
  box(p,'#349F96',0,0,.844,1.907,1.055,1.104,.106)
  box(p,'#71D3BC',0,-.518,.845,1.835,.105,.983,.071)
  for(const s of [-1,1]){
    box(p,'#A6E8CE',s*.441,-.582,.843,.832,.064,.873,.043)
    ball(p,oak,s*.195,-.64,.849,.071)
  }
  box(p,oak,0,0,1.362,2.143,1.207,.161,.071)
  box(p,warm,0,0,1.433,2.196,1.249,.118,.062)
  shade(p,0,0,1.496,2.086,1.065,.42)
  const body=group(p,'蜜桃相机',-.1,.056,2.023)
  box(body,'#E26E74',0,0,0,1.597,.727,1.081,.164)
  box(body,'#FF9D9B',0,-.074,.015,1.61,.697,1.007,.174)
  box(body,vanilla,0,-.138,.151,1.612,.588,.734,.148)
  box(body,'#B75A54',0,-.411,-.287,1.339,.042,.03,.014)
  for(const s of [-1,1]){
    box(body,'#DB8959',s*.787,-.027,.073,.128,.13,.136,.039)
    for(let j=0;j<4;j++)ball(body,'#FFD4AB',s*(.481+.054*j),-.425,-.341,.017)
  }
  const lens=group(body,'蓝晶镜头',-.101,0,.003)
  for(const [r,y,c] of [[.44,-.433,'#EF9776'],[.395,-.494,paper],[.355,-.548,'#4E4861'],[.309,-.602,'#86B9C4'],[.274,-.652,'#334A66'],[.221,-.701,'#16354E']]){
    cyl(lens,c,0,y,0,r,.081,r,face,44)
  }
  ball(lens,'#376083',0,-.728,0,[.202,.071,.202])
  ball(lens,'#9FE5ED',-.074,-.79,.07,[.058,.012,.061])
  ball(lens,paper,-.051,-.803,.12,[.032,.007,.031])
  ball(lens,'#81BCCA',.101,-.785,-.053,[.022,.012,.022])
  box(body,'#76463F',.487,-.428,.271,.373,.111,.223,.056)
  box(body,'#8AC7DB',.487,-.49,.271,.295,.041,.161,.035)
  box(body,'#E3FAFC',.411,-.517,.289,.057,.018,.113,.014,[0,.419,0])
  cyl(body,cherry,-.56,-.07,.552,.117,.089)
  cyl(body,'#FFA381',-.56,-.07,.599,.112,.028)
  box(body,'#EF8F81',0,.096,.528,.874,.206,.095,.034)
  box(body,'#693B3B',0,.083,.579,.803,.074,.011,.004)
  const photo=group(body,'显影中的风景照',0,.078,.807)
  box(photo,paper,0,0,0,.715,.035,.647,.015)
  box(photo,'#9BDFFF',0,-.024,.043,.64,.018,.489,.008)
  ball(photo,'#FFD555',.157,-.049,.15,[.079,.018,.079])
  for(let i=0;i<3;i++)ball(photo,paper,-.177+i*.059,-.059,.123,[.068,.017,i===1?.059:.031])
  for(const s of [-1,1]){
    const pts=[[s*.307,-.18],[s*.139,.056],[-s*.131,-.18]]
    const hill=new T.Shape(pts.map(a=>new T.Vector2(...a)))
    const g=new T.ShapeGeometry(hill)
    k.add(photo,g,s<0?'#87C27E':'#42A892',[0,-.056-s*.007,0],face)
    g.dispose()
  }
  for(let i=0;i<4;i++)box(body,colors[i],.432+i*.063,-.432,-.081,.063,.041,.282,.008)
  const flash=group(body,'闪光灯',-.588,-.451,.268)
  box(flash,'#CB8566',0,0,0,.232,.066,.163,.042)
  box(flash,'#FFF8C8',0,-.044,0,.171,.021,.113,.021)
  tube(body,walnut,[[.807,-.054,.088],[.955,-.105,.052],[.959,-.137,-.42],[.841,-.139,-.53],[.794,-.139,-.236]],.02)
  for(let i=0;i<4;i++)bead(body,colors[6-i],.978,-.146,-.099*i,.053,.099)
  return {photo,body,lens}
}

// 用带着少许木节的贴面和缝线桌垫分出作画区与材料区。
function deskFinish(k,p){
  const wood=k.texture(1024,610,(ctx,w,h)=>{
    const rand=randomSeed()
    ctx.fillStyle='#F2BA7C';ctx.fillRect(0,0,w,h)
    for(let i=0;i<197;i++){
      const y=rand()*h,x=rand()*w
      ctx.lineWidth=rand()*1.4+.23;ctx.strokeStyle=i%2?'#98501E20':'#FFF2CD4D'
      ctx.beginPath();ctx.moveTo(x-590,y)
      ctx.bezierCurveTo(x-339,y-7,x-143,y+17,x+155,y);ctx.stroke()
    }
    for(const [x,y] of [[816,574],[41,214],[401,28]]){
      for(let j=1;j<=4;j++){
        ctx.beginPath();ctx.strokeStyle='#874A1924'
        ctx.ellipse(x,y,9*j,2.45*j,-.03,0,TAU);ctx.stroke()
      }
    }
  })
  k.plane(p,wood,0,0,1.2386,3.529,2.046)
  const mat=k.texture(768,768,(ctx,w,h)=>{
    ctx.beginPath();ctx.roundRect(0,0,w,h,47);ctx.clip()
    ctx.fillStyle='#74C8B3';ctx.fillRect(0,0,w,h)
    for(let i=0;i<20;i++){
      ctx.fillStyle='#FFEFD426';ctx.fillRect(0,39*i,w,19);ctx.fillRect(39*i,0,19,h)
    }
    ctx.strokeStyle='#378571';ctx.lineWidth=9;ctx.stroke()
    ctx.setLineDash([10,8]);ctx.lineWidth=3;ctx.strokeStyle='#FFFFEB'
    ctx.beginPath();ctx.roundRect(13,13,w-26,h-26,40);ctx.stroke()
  })
  k.plane(p,mat,0,-.028,1.2399,1.966,1.859)
}

// 实木画案上的底板有定位柱、拼到一半的花和点击后落下的几颗豆。
function desk(k,p,random){
  const {box,ball,cyl,bead,shade}=k
  for(const s of [-1,1])for(const j of [-1,1]){
    const x=s*1.503,y=j*.781
    box(p,maple,x,y,.553,.233,.219,1.104,.04)
    shade(p,x,y,.018,.67,.62,.43)
  }
  box(p,oak,0,0,.932,3.273,1.813,.261,.055)
  box(p,'#EBA765',0,0,1.117,3.613,2.136,.216,.084)
  box(p,'#F3BE81',0,0,1.21,3.585,2.097,.056,.026)
  for(const s of [-1,1]){
    box(p,warm,s*.738,-.913,.914,1.384,.142,.245,.022)
    ball(p,oak,s*.738,-1.005,.92,[.097,.05,.048])
  }
  deskFinish(k,p)
  const board=group(p,'示范花朵与展示底板')
  shade(board,0,-.039,1.238,2.676,2.271,.32)
  box(board,'#DC9A54',0,-.028,1.269,1.756,1.674,.086,.042)
  box(board,vanilla,0,-.028,1.339,1.772,1.68,.107,.049)
  const design=['....YYY....','.YYYWWWYYY.','.YYWWWWWYY.','.YWWKWWKWY.','..YWRWWRWY.','.YYWWKKWYY.','.YYYWWWYYY.','....YYY....','.GG..M..GG.','..GGGMGGG..','.....M.....']
  const falling=[]
  for(let j=0;j<11;j++)for(let i=0;i<11;i++){
    const x=(i-5)*.139,y=(5-j)*.139-.028,s=design[j][i]
    if(s==='.'){cyl(board,'#E9CCA1',x,y,1.42,.03,.067,.027,origin,9);continue}
    const c=({Y:'#FFBB31',W:vanilla,K:'#643441',R:'#F48389',G:'#85BF55',M:mint})[s]
    if(j===0||j===1&&i===2){
      const drop=group(board,'落到板上的彩豆',x,y,1.449)
      bead(drop,c,0,0,0,.068,.118);falling.push(drop)
    }else bead(board,c,x,y,1.449,.068,.118)
  }
  // 实物料盒和画盘都能取色，位置以活动底板中心为原点。
  const wells=[],picks=[2,16,5,6,7,8]
  box(p,vanilla,-1.312,-.381,1.328,.758,1.039,.166,.04)
  for(let i=0;i<6;i++){
    const x=-1.312+(i%2-.5)*.357,y=-.381+(Math.floor(i/2)-1)*.328,c=colors[i]
    wells.push({x,y:y+.028,z:.211,id:picks[i],tray:true})
    box(p,c,x,y,1.421,.322,.296,.078,.025)
    for(let gx=0;gx<3;gx++)for(let gy=0;gy<3;gy++)bead(p,c,x+(gx-1)*.096,y+(gy-1)*.092,1.5+random()*.027,.044,.089)
  }
  cup(k,p,-1.39,.629,1.235,.989,'#62B6BC')
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    bead(p,colors[i%8],-1.262+.268*cos(a),.441+.196*sin(a),1.285,.049,.092)
  }
  cyl(p,vanilla,1.339,.478,1.284,.365,.09,.407,origin,32)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    const x=1.339+.241*cos(a),y=.478+.241*sin(a)
    wells.push({x,y:y+.028,z:.058,id:picks[i]})
    ball(p,colors[i],x,y,1.339,[.091,.095,.029])
  }
  for(let i=0;i<3;i++)box(p,paper,1.322,-.399,1.26+.028*i,.669,.724,.027,.012,[0,0,-.114*i])
  for(let i=0;i<2;i++){
    const x=1.232+i*.144
    cyl(p,i?ocean:cherry,x,-.395,1.383,.033,.69,.033,[PI/2,0,-.333],9)
    cyl(p,warm,x-.129,-.768,1.383,.033,.102,.007,[PI/2,0,-.333],9)
    cyl(p,i?ocean:cherry,x-.148,-.823,1.383,.009,.025,.001,[PI/2,0,-.333],9)
    cyl(p,straw,x+.088,-.14,1.383,.036,.045,.036,[PI/2,0,-.333],9)
  }
  return {falling,board,wells}
}

// 三脚软凳放在通道外侧，凳面是一朵粉花。
function stool(k,p,x,y,scale){
  const {ball,cyl,shade}=k
  shade(p,x,y,.017,1.547*scale,1.227*scale,.41)
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    cyl(p,maple,x+.282*scale*cos(a),y+.282*scale*sin(a),.222*scale,.061*scale,.435*scale,.074*scale,[0,-.203,a])
    ball(p,pink,x+.285*scale*cos(a),y+.285*scale*sin(a),.475*scale,[.264*scale,.264*scale,.142*scale])
  }
  ball(p,gold,x,y,.488*scale,[.266*scale,.266*scale,.15*scale])
}

// 两只吊灯只用发光灯泡表现亮度，场景照明交给外层控制。
function lamp(k,p,x){
  const {cyl,ball}=k
  const q=group(p,'搪瓷吊灯',x,2.494,4.336)
  boxHanger(k,p,x)
  cyl(q,walnut,0,0,-.347,.018,.704)
  cyl(q,'#AC5930',0,0,-.702,.092,.163)
  cyl(q,'#F49335',0,0,-.873,.383,.264,.129,origin,32)
  cyl(q,'#E37E2C',0,0,-1.016,.398,.058,.398,origin,32)
  ball(q,vanilla,0,0,-1.066,[.145,.145,.12])
  const g=new T.SphereGeometry(.139,16,10),m=new T.MeshBasicMaterial({color:'#FFF7BD'})
  const bulb=new T.Mesh(g,m);bulb.position.z=-1.071;q.add(bulb)
  k.materials.push(g,m)
  return q
}

// 吊灯横臂与背后的木梁相连。
function boxHanger(k,p,x){
  k.box(p,maple,x,3.181,4.339,.103,1.488,.13,.029)
}

// 所有互动点都给出落脚位置，留出从前门直走过去的空间。
export function createCraftRoom(api){
  const k=modelKit(),root=group(null,'创作工坊 · 室内')
  const random=randomSeed()
  shell(k,root,random)
  const display=group(root,'作品展示架')
  displayShelf(k,display)
  const lights=[lamp(k,display,-2.148),lamp(k,display,2.148)]
  const table=group(root,'中央创作桌',.051,.143,0)
  const {falling,board,wells}=desk(k,table,random)
  // 坐下时收起示范板，空出桌心给玩家真实的草稿。
  const deskArea={
    center:[table.position.x,table.position.y-.028,1.31],width:1.772,depth:1.68,wells,
    activate(enabled){board.visible=!enabled}
  }
  const library=group(root,'图纸书柜',-3.398,2.101,0,.168)
  const album=bookcase(k,library)
  const holder=group(root,'爱心画架',-3.564,-1.966,0,.366)
  const plate=easel(k,holder)
  const booth=group(root,'照片拼豆工位',3.42,1.819,0,-.297)
  const camera=photoStation(k,booth)
  const cabinet=group(root,'我的草稿',3.527,-1.042,0,-.264)
  const drawer=drawers(k,cabinet)
  stool(k,display,2.692,.678,.795)
  stool(k,display,-.139,2.043,.934)
  plant(k,display,4.328,3.025,0,1.435)
  plant(k,display,2.632,3.021,0,1.038,true)
  plant(k,display,-4.298,-.653,0,1.243)
  plant(k,display,4.235,-2.931,0,1.38,true)
  plant(k,display,-4.357,-3.013,0,.932)
  plant(k,display,-1.589,2.841,0,1.139,true)
  // 画架边收好成卷的草图，入口和书柜前保留可走的通道。
  k.box(display,maple,-4.272,-.037,.245,.816,.595,.49,.048)
  for(let i=0;i<4;i++){
    const x=-4.467+i*.142,h=.36+.103*(i%3)
    k.cyl(display,vanilla,x,-.024,.488+h/2,.072,h,.072,[0,(i-1.5)*.1,0],14)
    k.cyl(display,colors[i],x,-.024,.653,.074,.066,.074,[0,(i-1.5)*.1,0],14)
    k.cyl(display,oak,x+(i-1.5)*.05*h,-.024,.488+h,.043,.012,.043,origin,11)
  }
  const spots=[
    {id:'draw',label:'开始创作',p:[0,-.204,1.723],walk:[0,-1.549],object:table},
    {id:'library',label:'图纸库',p:[-3.433,1.873,3.047],walk:[-3.49,-.102],object:library},
    {id:'photo',label:'照片拼豆',p:[3.323,1.715,3.236],walk:[2.382,.114],object:booth},
    {id:'drafts',label:'我的草稿',p:[3.445,-.942,2.253],walk:[2.531,-2.176],object:cabinet}
  ]
  k.seal()
  // 只移动有反馈的零件，不会给主角和房间添加额外的计时器。
  function update(time=0,dt=0,event={}){
    const p=Math.max(0,Math.min(1,event?.progress||0))
    const id=event?.active?event.id:''
    const pulse=sin(PI*p)
    plate.rotation.y=.032*sin(time*1.1)
    camera.photo.position.z=.807+(id==='photo'?.143*pulse:.016*sin(time*1.4))
    camera.photo.rotation.y=.09*sin(time*1.22)
    camera.body.rotation.x=id==='photo'?.092*pulse:0
    camera.lens.position.y=id==='photo'?-.134*pulse:0
    album.position.y=-.009-(id==='library'?.513*pulse:0)
    album.rotation.x=id==='library'?.397*pulse:0
    drawer.position.y=-.155-(id==='drafts'?.722*pulse:0)
    for(let i=0;i<lights.length;i++)lights[i].rotation.y=.033*sin(1.243*time+i*1.732)
    for(let i=0;i<falling.length;i++){
      const t=Math.max(0,Math.min(1,(p-.104*i)*1.73))
      const a=id==='draw'?sin(PI*t):0
      const b=falling[i]
      b.position.z=1.449+a*(.634+.126*i)
      b.rotation.x=.872*a
      b.rotation.z=TAU*a
    }
  }
  return {root,spots,desk:deskArea,update,dispose:k.dispose}
}
