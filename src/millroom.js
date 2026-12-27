import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const {sin,cos,PI,min,max,sqrt}=Math
const tau=PI*2,zero=[0,0,0],front=[PI/2,0,0],side=[0,PI/2,0]
const ivory='#fff5de',sand='#f2ca93',gold='#ffad28',rose='#f16968',mint='#42c7ac'
const black='#354257',steel='#acb6bf',pale='#dfe4e2',iron='#687683',bronze='#ad7347'
const colors=['#fe5460','#ff9a32','#ffdc4b','#98cf54','#2fc7aa','#4baae8','#846ad6','#fa86b8']
const clamp=v=>max(0,min(1,v))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const vec=p=>new T.Vector3(...p)

// 每个活动部件单独建组，静态零件在组内按材质合成少量网格。
function group(p,name,x=0,y=0,z=0){
  const o=new T.Group();o.name=name;o.position.set(x,y,z)
  if(p)p.add(o)
  return o
}

// 建模临时数据只保留到房间搭好，动画时不重新造网格。
function builder(root){
  const batches=new Map(),cache=new Map()
  const specs=[
    {roughness:.72},
    {metalness:.37,roughness:.285},
    {metalness:.08,roughness:.183,transparent:true,opacity:.21,depthWrite:false},
    {roughness:.37,emissive:'#ffab49',emissiveIntensity:.82}
  ]
  const mats=specs.map(opts=>new T.MeshStandardMaterial({vertexColors:true,...opts}))
  const rgb=new T.Color(),matrix=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler()
  const v=new T.Vector3(),n=new T.Vector3(),scale=new T.Vector3(),normal=new T.Matrix3()
  // 重复出现的基础轮廓只创建一次。
  function geo(key,fn){
    if(!cache.has(key))cache.set(key,fn())
    return cache.get(key)
  }
  // 用顶点色处理小范围遮光，减少手机端材质数量。
  function add(parent,g,color,pos,rot=zero,kind=0,dim=[1,1,1]){
    if(!batches.has(parent))batches.set(parent,[])
    const parts=batches.get(parent)
    const part=parts[kind]??={points:[],normal:[],tint:[],idx:[]}
    const {position:a,normal:b}=g.attributes
    const first=part.points.length/3
    matrix.compose(v.fromArray(pos),q.setFromEuler(e.set(rot[0],rot[1],rot[2],rot[3]||'XYZ')),scale.fromArray(dim))
    normal.getNormalMatrix(matrix);rgb.set(color)
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(matrix)
      n.fromBufferAttribute(b,i).applyNormalMatrix(normal)
      const k=min(1,.936+n.z*.16)
      part.points.push(v.x,v.y,v.z);part.normal.push(n.x,n.y,n.z)
      part.tint.push(rgb.r*k,rgb.g*k,rgb.b*k)
    }
    if(g.index){for(const i of g.index.array)part.idx.push(first+i)}
    else for(let i=0;i<a.count;i++)part.idx.push(first+i)
  }
  // 盒子的大轮廓用软圆角，地砖和细线少做分段。
  function box(p,col,pos,d,b=.026,kind=0,rot=zero){
    const key='b'+d.join()+'-'+b
    const g=geo(key,()=>b===0?new T.BoxGeometry(...d):new RoundedBoxGeometry(...d,b>.09?3:1,b))
    add(p,g,col,pos,rot,kind)
  }
  // 圆柱的高度沿着 Z 轴。
  function tube(p,col,pos,r,h,kind=0,rot=zero,r2=r){
    const sides=r>.21?32:r>.06?18:12
    const g=geo('t'+[r,h,sides,r2],()=>new T.CylinderGeometry(r2,r,h,sides).rotateX(PI/2))
    add(p,g,col,pos,rot,kind)
  }
  // 圆形装饰、盆栽叶子和机械轴帽。
  function ball(p,col,pos,r,kind=0,rot=zero){
    const dim=Array.isArray(r)?r:[r,r,r],count=max(...dim)>.29?24:10
    add(p,geo('s'+count,()=>new T.SphereGeometry(1,count,count/2+1)),col,pos,rot,kind,dim)
  }
  // 管路保留圆滑的转弯。
  function hose(p,col,points,r,kind=1){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),points.length*4,r,9,false)
    add(p,g,col,zero,zero,kind);g.dispose()
  }
  // 罐口、按键和拼豆的圆形滚边。
  function ring(p,col,pos,r,t,kind=1,rot=zero){
    add(p,geo('r'+[r,t],()=>new T.TorusGeometry(r,t,8,32)),col,pos,rot,kind)
  }
  // 真正有孔的彩豆，外缘高光和内孔都留了倒角。
  function beanGeo(detail){
    return geo('bead'+detail,()=>new T.LatheGeometry([[.43,-.38],[.5,-.29],[.5,.29],[.44,.38],[.245,.38],[.18,.294],[.18,-.37],[.43,-.38]].map(([x,y])=>new T.Vector2(x,y)),detail).rotateX(PI/2))
  }
  // 货架上的示例图不需要单独动画。
  function bean(p,col,pos,d,rot=zero){add(p,beanGeo(9),col,pos,rot,0,[d,d,d])}
  // 透明度渐变的椭圆投影贴住地面，避免出现漂浮感。
  const shadows=new Map()
  function shadow(p,x,y,z,w,h,alpha=.21){
    if(!shadows.has(p))shadows.set(p,[])
    shadows.get(p).push([x,y,z,w,h,alpha])
  }
  // 每组静态阴影一次绘制，不需要逐帧重算阴影贴图。
  function shadowMesh(p,defs){
    const vs=[],cs=[],faces=[]
    for(const [x,y,z,w,h,alpha] of defs){
      const offset=vs.length/3
      for(const [r,a] of [[.002,1],[.58,.81],[.83,.35],[1,0]]){
        for(let k=0;k<32;k++){
          vs.push(x+cos(k*tau/32)*w*r,y+sin(k*tau/32)*h*r,z)
          cs.push(.127,.052,.021,alpha*a)
        }
      }
      for(let j=0;j<3;j++)for(let k=0;k<32;k++){
        const i=offset+32*j+k,l=offset+32*j+(k+1)%32
        faces.push(i,i+32,l+32,i,l+32,l)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,4));g.setIndex(faces)
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
    m.name='柔和接触阴影';m.renderOrder=-2;p.add(m)
  }
  // 生成静态网格并释放建模临时对象。
  function bake(){
    for(const [p,parts] of batches)parts.forEach(({points,normal,tint,idx},i)=>{
      const g=new T.BufferGeometry()
      for(const [key,data] of [['position',points],['normal',normal],['color',tint]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
      g.setIndex(idx);g.computeBoundingSphere()
      const obj=new T.Mesh(g,mats[i]);obj.name=p.name+' · '+['彩釉','磨砂钢','玻璃','暖光'][i]
      obj.receiveShadow=i!==2;obj.castShadow=i!==2&&i!==3
      p.add(obj)
    })
    for(const [p,defs] of shadows)shadowMesh(p,defs)
    batches.clear();shadows.clear()
    for(const g of cache.values())g.dispose()
    cache.clear()
  }
  return {box,tube,ball,ring,hose,shadow,bean,beanGeo,bake}
}

// 展示架上的小图纸用立起来的有孔豆子排成。
function sample(b,p,x,y,z,style,size=1){
  const art=[
    ['...y...','..yyy..','.yyryy.','..yyy..','...g...','.g.gg..','..gg...'],
    ['bb...bb','byb.byb','bbbkbbb','..bkb..','.ybkby.','.b...b.','.......'],
    ['.......','.rr.rr.','rpppppr','rpppprr','.rpprr.','..rrr..','...r...']
  ][style%3]
  const pal={r:'#f05355',y:'#ffca25',g:'#58b854',b:'#558be7',k:black,p:'#fa91a5','.':ivory}
  const o=group(p,'拼豆小画框',x,y,z);o.rotation.x=-.16;o.scale.setScalar(size)
  b.box(o,[gold,mint,rose][style%3],[0,0,0],[.617,.068,.617],.032)
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)b.bean(o,pal[art[j][i]],[(i-3)*.076,-.067,(3-j)*.076],.074,front)
}

// 用陶盆、多肉植物和木头作温暖点缀。
function plant(b,p,x,y,z,k=1){
  const o=group(p,'窗边绿植',x,y,z);o.scale.setScalar(k)
  b.shadow(o,0,0,.009,.365,.295)
  b.tube(o,'#d98158',[0,0,.173],.15,.335,0,zero,.227)
  b.ring(o,'#ffab76',[0,0,.33],.217,.027,0)
  b.tube(o,'#895537',[0,0,.328],.201,.018)
  for(let i=0;i<10;i++){
    const a=i*tau/10
    b.ball(o,['#88ba5c','#45a475','#9ecd70'][i%3],[.136*cos(a),.136*sin(a),.483+i%3*.041],[.079,.095,.242],0,[0,.63+i%2*.315,a,'ZYX'])
  }
  b.ball(o,'#87c65c',[0,0,.6],[.095,.086,.24])
}

// 柔光只画在靠墙的平面，手机不需要再算四盏额外的灯。
function softLight(parent,x,y,z,width,height,strength){
  const g=new T.RingGeometry(.001,1,32,8),pos=g.getAttribute('position')
  const rgb=[]
  for(let i=0;i<pos.count;i++){
    const r=Math.hypot(pos.getX(i),pos.getY(i))
    rgb.push(1,.71,.309,Math.max(0,1-r*r)**3)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,4))
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:strength,depthWrite:false,blending:T.AdditiveBlending})
  const light=new T.Mesh(g,mat);light.name='暖色光晕'
  light.rotation.x=PI/2;light.scale.set(width,height,1)
  light.position.set(x,y,z);parent.add(light)
  return light
}

// 房间采用前方敞开的玩具屋，梁下吊灯不会遮住机台。
function shell(b,root,hot){
  const {box,tube,ball,ring,shadow,hose}=b
  const room=group(root,'窗景与车间')
  const sage=hot?'#cfcea4':'#bcddcf'
  box(room,'#8f776d',[0,0,-.31],[10.23,7.84,.411],.117)
  box(room,'#d6b799',[0,0,-.212],[10.21,7.83,.261],.087)
  box(room,'#a59488',[0,0,-.077],[10.083,7.711,.124],.042)
  for(let i=0;i<8;i++)for(let j=0;j<6;j++){
    box(room,['#c7c5c2','#cecbc8','#c8c8c8','#d1cbc4'][(i+j*3)%4],[(i-3.5)*1.25,(j-2.5)*1.2666,-.033],[1.239,1.257,.066],.014)
  }
  // 水磨石的细碎斑点用同一张三角形网格，保持固定随机种子。
  const flakes=new T.BufferGeometry(),pts=[],cols=[]
  let seed=133
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<2060;i++){
    const x=random()*9.95-4.975,y=random()*7.55-3.775,r=random()*.018+.006
    const c=new T.Color(['#ede8df','#ada9a5','#aca9a8','#efefef'][i%4])
    for(let k=0;k<3;k++){
      const a=k*tau/3+i
      pts.push(x+cos(a)*r,y+sin(a)*r,.002);cols.push(c.r,c.g,c.b)
    }
  }
  flakes.setAttribute('position',new T.Float32BufferAttribute(pts,3));flakes.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  flakes.computeVertexNormals()
  const floor=new T.Mesh(flakes,new T.MeshLambertMaterial({vertexColors:true}));floor.receiveShadow=true;room.add(floor)
  box(room,sage,[0,3.79,2.688],[10.115,.262,5.411],.059)
  for(const s of [-1,1]){
    const d=s<0?5.08:3.16
    box(room,sage,[s*4.965,3.8-d*.5,2.647],[.24,d,5.307],.044)
    box(room,'#aaa197',[s*4.882,3.8-d*.5,.622],[.22,d,1.25],.028)
    box(room,ivory,[s*4.923,3.8-d,2.681],[.314,.241,5.383],.037)
    box(room,ivory,[s*4.923,3.79-d*.5,5.278],[.358,d+.2,.231],.048)
    box(room,'#b19b8a',[s*4.92,1.05,.18],[.23,5.61,.366],.042)
  }
  for(let i=0;i<10;i++){
    const x=i-4.5
    box(room,'#c4b7a6',[x,3.619,.66],[.986,.127,1.273],.023)
    for(const a of [-1,1])tube(room,steel,[x+.403*a,3.54,1.16],.029,.026,1,front)
  }
  box(room,'#a58b77',[0,3.542,.103],[9.73,.148,.215],.025)
  box(room,ivory,[0,3.555,1.321],[9.747,.187,.087],.022)
  box(room,ivory,[0,3.731,5.286],[10.22,.358,.263],.046)
  box(room,'#f2e2bf',[0,3.494,4.956],[9.74,.159,.145],.034)
  box(room,ivory,[0,2.61,5.084],[9.813,.117,.149],.036)
  for(const x of [-4.45,-1.574,1.574,4.45])box(room,ivory,[x,3.013,5.085],[.125,.979,.115],.015)
  for(const x of [-3.895,-1.321,1.321,3.895]){
    tube(room,iron,[x,2.622,4.842],.026,.398,1)
    tube(room,'#f1e5d4',[x,2.622,4.607],.252,.216,0,zero,.096)
    ring(room,'#ffe3a3',[x,2.622,4.491],.234,.022,3)
    ball(room,'#fff5bb',[x,2.622,4.483],[.132,.132,.108],3)
    softLight(room,x,3.648,4.11,1.03,1.216,.176)
    softLight(room,x,2.415,4.46,.33,.3,.268)
  }
  // 蓝天窗景没有外部贴图，远山和白云都是圆润的实体。
  const sky=group(room,'晴天小窗',-3.282,3.523,2.943)
  box(sky,'#a6dafa',[0,0,0],[2.167,.07,2.159],.027)
  for(const [x,z,r] of [[-.697,-.868,.31],[.578,-.887,.37],[-.143,-.966,.304]]){
    ball(sky,'#95c980',[x,-.045,z],[r*1.51,.024,r])
  }
  for(const [x,z] of [[-.527,.523],[.557,.247]]){
    for(let i=-1;i<=1;i++)ball(sky,'#fffdf4',[x+i*.185,-.057,z+(i?0:.073)],[.196,.04,i?.089:.162])
  }
  for(const k of [-1,0,1]){
    box(sky,ivory,[1.072*k,-.094,0],[k?.132:.075,.147,2.238],.024)
    box(sky,ivory,[0,-.094,k*1.068],[2.269,.147,k?.148:.076],.024)
  }
  box(sky,'#fff5e2',[0,-.156,-1.085],[2.445,.396,.147],.039)
  plant(b,sky,-.776,-.225,-1.012,.704)
  // 后墙的像素画和一路通到机台的弯管。
  for(let i=0;i<2;i++)sample(b,room,2.34+1.09*i,3.485,3.742,i+1,1.32)
  hose(room,steel,[[-4.55,3.451,.6],[-4.55,3.451,1.53],[-4.478,3.451,1.598],[-3.636,3.451,1.598],[-1.654,3.451,1.598],[-1.47,3.451,1.48],[-1.47,3.451,.342]],.044)
  // 机床地面有圆角的黄线轮廓，前方留出操作位置。
  for(const s of [-1,1]){
    box(room,hot?'#f7b839':'#4fc8aa',[s*2.271,.418,.009],[.103,3.579,.014],.007)
    box(room,hot?'#f7b839':'#4fc8aa',[0,.417+s*1.746,.009],[4.578,.102,.014],.007)
  }
  for(let i=0;i<7;i++)box(room,'#7d7367',[3.815,-2.682+i*.41,.012],[.051,.216,.012],.005)
  for(const s of [-1,1])box(room,'#7d7367',[3.815+s*.074,.051,.012],[.061,.265,.012],.005,0,[0,0,s*.588])
  shadow(room,0,.144,.018,3.172,2.119,.266)
  shadow(room,0,.041,.019,2.488,1.753,.328)
  for(const x of [-1.41,1.179])shadow(room,x,-.772,.018,.63,.616,.312)
  for(let i=-4;i<=4;i++)shadow(room,i,3.483,.017,1.241,.361,.186)
  // 工具柜和灭火器。
  const cabinet=group(room,'维修小柜',-4.034,hot?1.184:1.808,0)
  shadow(cabinet,0,0,.009,1.072,.829)
  box(cabinet,steel,[0,0,.649],[1.296,1.113,1.127],.071,1)
  box(cabinet,ivory,[0,0,1.243],[1.394,1.182,.142],.054)
  for(let i=0;i<3;i++){
    box(cabinet,pale,[0,-.569,.342+i*.337],[1.163,.091,.314],.022,1)
    box(cabinet,iron,[0,-.627,.407+i*.337],[.412,.086,.062],.023,1)
    const x=(i-1)*.392
    tube(cabinet,colors[i*2],[x,0,1.481],.146,.321,0,zero,.17)
    ring(cabinet,ivory,[x,0,1.634],.163,.014,0)
    for(let j=0;j<3;j++)beanP(x,j,i)
  }
  // 工具杯里露出几颗彩豆。
  function beanP(x,j,i){b.bean(cabinet,colors[i*2],[x+(j-1)*.072,0,1.678],.096)}
  for(const s of [-1,1])for(const k of [-1,1])ball(cabinet,black,[s*.51,k*.401,.117],.111)
  const fire=group(room,'红色灭火器',-4.46,hot?.264:.876,0)
  shadow(fire,0,0,.011,.323,.264)
  tube(fire,'#c34735',[0,0,.393],.168,.723);ball(fire,'#e45040',[0,0,.726],[.17,.17,.107])
  tube(fire,'#d7332e',[0,0,.416],.17,.379)
  box(fire,ivory,[0,-.165,.391],[.152,.022,.268],.009)
  box(fire,iron,[0,0,.855],[.301,.098,.083],.023,1)
  hose(fire,black,[[0,0,.831],[-.154,0,.824],[-.232,0,.683],[-.187,0,.249]],.029)
  plant(b,room,-4.171,-1.153,.011,1.44)
}

// 给台面做独立控制器，屏幕与灯珠都能响应操作。
function consoleDesk(b,root,hot){
  const o=group(root,'机械控制台',2.719,.158,0)
  const {box,tube,shadow,ring}=b
  shadow(o,0,0,.016,.936,.772)
  box(o,iron,[0,0,.104],[1.104,.99,.201],.065,1)
  box(o,pale,[0,0,.73],[1.058,.927,1.22],.1,1)
  const panel=group(o,'倾斜控制面板',0,-.189,1.38)
  panel.rotation.x=.47
  box(panel,steel,[0,0,0],[1.129,1.053,.213],.071,1)
  box(panel,black,[-.159,.103,.109],[.526,.431,.069],.03)
  box(panel,'#265466',[-.159,.103,.151],[.469,.361,.042],.021)
  for(let i=0;i<4;i++)box(panel,'#91ecce',[-.326+i*.106,.028+i*.029,.182],[.063,.095+i*.058,.011],.005)
  tube(panel,gold,[.281,.19,.137],.123,.084,1)
  tube(panel,'#e45449',[.281,.19,.2],.104,.084)
  ring(panel,iron,[.286,-.216,.13],.103,.025)
  tube(panel,black,[.286,-.216,.169],.091,.116)
  for(let i=0;i<3;i++)tube(panel,[mint,gold,rose][i],[-.346+.16*i,-.257,.125],.049,.081)
  for(let i=0;i<5;i++)box(o,iron,[.301-.151*i,-.465,.408],[.082,.034,.19],.014,1)
  b.hose(o,iron,[[-.382,.129,.949],[-.684,.128,.944],[-.791,.129,.807],[-.797,.142,.315]],.055)
  return o
}

// 左右层板里分别摆成品和分类料盒，让孩子一眼看出货架的作用。
function shelf(b,root,hot){
  const o=group(root,hot?'成品小展架':'彩豆材料架',3.412,2.678,0)
  const {box,tube,shadow,ball}=b
  shadow(o,0,0,.012,1.682,.98,.25)
  for(const i of [-1,1])for(const j of [-1,1]){
    tube(o,steel,[i*1.199,j*.42,1.368],.057,2.602,1)
    ball(o,iron,[i*1.199,j*.42,.116],.113)
    ball(o,gold,[i*1.199,j*.42,2.662],.068)
  }
  for(let k=0;k<4;k++){
    const z=.27+k*.777
    box(o,hot?steel:sand,[0,0,z],[2.529,1.054,.103],.047,hot?1:0)
    box(o,ivory,[0,-.524,z],[2.483,.055,.066],.023)
    for(let i=0;i<3;i++){
      const x=(i-1)*.749,c=colors[(i+k*3)%8]
      if(k===3&&i===2){plant(b,o,x,0,z+.053,.939);continue}
      if(hot&&k>0){sample(b,o,x,-.153,z+.367,(i+k)%3);continue}
      box(o,c,[x,0,z+.25],[.641,.79,.387],.047)
      box(o,'#fff4de',[x,-.402,z+.244],[.313,.034,.121],.014)
      box(o,c,[x,-.425,z+.243],[.141,.018,.041],.008)
      box(o,ivory,[x,0,z+.458],[.653,.79,.058],.025)
      for(let r=0;r<4;r++)for(let t=0;t<4;t++)b.bean(o,c,[x+(r-1.5)*.14,(t-1.5)*.156,z+.512],.136)
    }
  }
  return o
}

// 板面都以 z=0 为基准，六角板最宽处在左右两端，和格子校验一致。
function boardGeometry(shape,w,h){
  if(shape==='square')return new RoundedBoxGeometry(w+.095,h+.095,.12,2,.047).translate(0,0,-.06)
  const outline=new T.Shape()
  if(shape==='circle')outline.absellipse(0,0,w*.5+.026,h*.5+.026,0,tau,false,0)
  else{
    const x=w*.5+.029,y=h*.5+.026
    outline.moveTo(x,0)
    for(const [u,v] of [[.5,1],[-.5,1],[-1,0],[-.5,-1],[.5,-1]])outline.lineTo(u*x,v*y)
    outline.closePath()
  }
  return new T.ExtrudeGeometry(outline,{depth:.08,bevelSegments:3,bevelSize:.02,bevelThickness:.02,curveSegments:32}).translate(0,0,-.1)
}

// 三种板型共用定位柱和拼豆实例，换板只重建外壳。
function makeBoard(b,o,api,hot){
  const d=hot?api.state.plate:api.state.draft
  let grid=d?.grid?.map(row=>row.slice())||Array.from({length:15},()=>Array(15).fill(null))
  const h=grid.length,w=grid[0].length,step=min(2.461/w,2.301/h)
  let shape=hot?(d?.board||'square'):'square'
  const board=group(o,'实际拼豆底板'),filled=[],cells=[]
  const base=new T.Mesh(boardGeometry(shape,w*step,h*step),new T.MeshStandardMaterial({color:ivory}))
  base.name='底板外壳';base.receiveShadow=base.castShadow=true
  const pegGeo=new T.CylinderGeometry(.152,.176,.35,8).rotateX(PI/2)
  const pins=new T.InstancedMesh(pegGeo,new T.MeshStandardMaterial({color:'#e6d7bd'}),w*h)
  const mat=new T.MeshStandardMaterial({roughness:.34})
  const beads=new T.InstancedMesh(b.beanGeo(w*h>640?8:14).clone(),mat,w*h)
  const matrix=new T.Matrix4(),rgb=new T.Color()
  pins.name='底板定位柱';beads.name='真实色号 · 拼豆阵列'
  pins.receiveShadow=beads.receiveShadow=true
  beads.castShadow=true;beads.frustumCulled=false
  board.add(base,pins,beads)
  // 由主程序判断每格能否使用，按逐行折返顺序排好定位柱。
  function placePins(){
    cells.length=0
    for(let j=0;j<h;j++)for(let k=0;k<w;k++){
      const i=j%2?w-1-k:k
      if(api.boardOK&&!api.boardOK(i,j,w,h,shape))continue
      const x=(i-(w-1)*.5)*step,y=((h-1)*.5-j)*step
      pins.setMatrixAt(cells.length,matrix.makeScale(step,step,step).setPosition(x,y,.175*step))
      cells.push({x,y,i,j})
    }
    pins.count=cells.length;pins.instanceMatrix.needsUpdate=true
    pins.boundingSphere=null;pins.boundingBox=null
  }
  // 布局单独保存，手动移动实物时不改工坊原稿。
  function redraw(next,placed=[]){
    if(next!==undefined){
      if(!Array.isArray(next)||next.length!==h||next.some(row=>row?.length!==w))return false
      grid=next.map(row=>row.slice())
    }
    filled.length=0
    const order=placed.length?new Map(placed.map((key,i)=>[key,i])):null
    // 手工拼好的按落豆顺序排在前面，后面仍按逐行折返的顺序运行。
    const keys=order?cells.slice().sort((a,b)=>(order.get(a.j*w+a.i)??w*h)-(order.get(b.j*w+b.i)??w*h)):cells
    for(const {x,y,i,j} of keys){
      const id=grid[j][i]
      if(id==null)continue
      const color=api.colors[id]||mint
      beads.setMatrixAt(filled.length,matrix.makeScale(step*.989,step*.989,step).setPosition(x,y,.389*step))
      beads.setColorAt(filled.length,rgb.set(color))
      filled.push({x,y,color,key:j*w+i})
    }
    beads.count=filled.length;beads.instanceMatrix.needsUpdate=true
    if(beads.instanceColor)beads.instanceColor.needsUpdate=true
    beads.boundingSphere=null;beads.boundingBox=null
    return true
  }
  // 换回原板型时从完整布局重建，保留因临时越界而隐藏的格子。
  function setShape(next){
    if(!['square','circle','hex'].includes(next))return false
    if(next===shape)return true
    shape=next
    base.geometry.dispose()
    base.geometry=boardGeometry(shape,w*step,h*step)
    placePins();redraw()
    return true
  }
  placePins();redraw()
  return {beads,pins,filled,step,setShape,redraw}
}

// 金属机身、滑台、脚垫和进料导轨都是实心几何。
function bench(b,o,hot){
  const {box,tube,ring}=b
  for(const sign of [-1,1]){
    for(const v of [-1,1])tube(o,black,[sign*1.297,v*1.074,.108],.153,.188)
    box(o,iron,[sign*1.613,0,.561],[.383,2.851,.922],.118,1)
    for(let i=0;i<11;i++){
      tube(o,i%3?steel:mint,[sign*1.461,-1.193+i*.234,1.016],.078,.341,1,side)
    }
    box(o,pale,[sign*1.638,.006,1.061],[.126,2.733,.156],.046,1)
  }
  box(o,iron,[0,0,.23],[3.143,2.875,.205],.091,1)
  box(o,hot?steel:'#96bac3',[0,0,.613],[3.212,2.933,.799],.156,1)
  box(o,black,[0,0,.956],[2.812,2.657,.166],.079,1)
  box(o,pale,[0,-1.456,.748],[2.875,.126,.209],.048,1)
  box(o,iron,[0,-1.477,.429],[1.732,.072,.24],.03,1)
  for(let i=-6;i<=6;i++)box(o,black,[i*.124,-1.522,.428],[.063,.031,.176],.015)
  for(const i of [-1,1]){
    for(const x of [1.132,1.509]){
      tube(o,iron,[i*x,-1.522,.739],.078,.032,1,front)
      tube(o,steel,[i*x,-1.548,.741],.054,.031,1,front)
    }
    ring(o,iron,[i*1.193,-1.45,.423],.095,.022,1,front)
    tube(o,i<0?mint:gold,[i*1.193,-1.484,.423],.077,.045,0,front)
  }
}

// 圆角钢梁使用连续拱形截面，正面边缘带一圈倒角。
function arch(b,o){
  const path=new T.Shape()
  path.moveTo(-2.071,.129);path.lineTo(-2.071,3.096)
  path.quadraticCurveTo(-2.071,3.686,-1.491,3.686)
  path.lineTo(1.491,3.686);path.quadraticCurveTo(2.071,3.686,2.071,3.096)
  path.lineTo(2.071,.129);path.lineTo(1.611,.129);path.lineTo(1.611,2.892)
  path.quadraticCurveTo(1.611,3.154,1.342,3.154)
  path.lineTo(-1.342,3.154);path.quadraticCurveTo(-1.611,3.154,-1.611,2.892)
  path.lineTo(-1.611,.129);path.closePath()
  const geo=new T.ExtrudeGeometry(path,{depth:1.195,bevelEnabled:true,bevelSize:.062,bevelThickness:.066,bevelSegments:4,curveSegments:10}).rotateX(PI/2)
  const frame=new T.Mesh(geo,new T.MeshStandardMaterial({color:'#adb3b8',roughness:.28,metalness:.46}))
  frame.position.y=1.202;frame.name='热压机 · 整体拱架';frame.castShadow=frame.receiveShadow=true
  o.add(frame)
  for(const s of [-1,1]){
    b.box(o,iron,[s*1.855,.596,.153],[.685,1.502,.277],.074,1)
    b.box(o,black,[s*1.862,.594,2.89],[.564,1.317,.033],.014,1)
    for(const z of [.521,1.782,2.726])b.tube(o,iron,[s*1.85,-.072,z],.054,.048,1,front)
    b.tube(o,bronze,[s*1.843,-.081,2.277],.132,.065,1,front)
    b.tube(o,gold,[s*1.843,-.124,2.277],.095,.065,3,front)
    b.ring(o,pale,[s*1.843,-.147,2.277],.107,.012,1,front)
    softLight(o,s*1.843,-.166,2.277,.309,.309,.44)
    b.box(o,pale,[s*1.697,-.071,1.482],[.035,.027,2.283],.012,1)
    b.box(o,iron,[s*1.861,-.073,1.056],[.163,.047,.511],.019,1)
    for(let i=0;i<3;i++)b.box(o,[bronze,gold,rose][i],[s*1.861,-.104,.927+i*.136],[.099,.026,.073],.009)
    b.box(o,'#d18a52',[s*1.535,.489,1.861],[.052,.837,1.953],.021,1)
  }
  b.box(o,iron,[0,.614,3.112],[1.649,.843,.153],.057,1)
  b.tube(o,steel,[-.239,.569,3.79],.498,.118,1)
  b.tube(o,'#d2f3f5',[-.239,.569,4.132],.446,.64,2)
  b.ring(o,ivory,[-.239,.569,4.451],.442,.024,1)
  b.ring(o,pale,[-.239,.569,3.875],.444,.018,1)
  b.box(o,'#fff9ed',[-.461,.191,4.191],[.037,.028,.398],.012,2)
  b.box(o,'#fff9ed',[-.415,.159,4.264],[.019,.028,.236],.008,2)
  b.tube(o,iron,[-.239,.569,4.058],.157,.433,1)
  b.hose(o,pale,[[.083,.568,4.281],[.723,.568,4.281],[.944,.568,4.157],[.976,.568,3.784]],.078)
  b.tube(o,iron,[.977,.569,3.804],.163,.169,1)
  b.hose(o,steel,[[-2.066,.703,2.339],[-2.356,.704,2.339],[-2.491,.704,2.193],[-2.491,.703,.421],[-2.378,.699,.309],[-1.864,.688,.309]],.089)
  for(const z of [.684,1.466,1.987])b.tube(o,iron,[-2.49,.703,z],.119,.09,1)
}

// 抽屉送入之后压头下降，加热时灯亮、孔隙缩小，再开仓推出成品。
function press(b,o,api){
  bench(b,o,true);arch(b,o)
  const {box,tube,hose}=b
  const tray=group(o,'进出仓滑动托盘',0,-.474,1.342)
  box(tray,steel,[0,0,-.222],[2.802,2.621,.193],.092,1)
  box(tray,gold,[0,0,-.142],[2.636,2.436,.082],.034)
  const {beads,pins,step}=makeBoard(b,tray,api,true)
  const upper=group(o,'热压块',0,.447,2.672)
  box(upper,steel,[0,0,.15],[2.742,2.434,.304],.099,1)
  box(upper,iron,[0,0,-.016],[2.652,2.399,.119],.056,1)
  box(upper,gold,[0,0,-.083],[2.588,2.369,.042],.018,3)
  for(const i of [-1,1])tube(upper,pale,[i*1.14,-1.218,.136],.064,.052,1,front)
  box(upper,iron,[0,-1.218,.149],[.774,.058,.146],.031,1)
  for(let i=-3;i<=3;i++)box(upper,gold,[i*.092,-1.254,.151],[.058,.021,.078],.009,3)
  tube(upper,iron,[0,0,.361],.451,.161,1)
  tube(upper,pale,[0,0,.467],.329,.128,1)
  const piston=group(o,'压力活塞',0,.466,3.172)
  tube(piston,steel,[0,0,-.5],.233,1.043,1)
  for(const s of [-1,1])tube(piston,iron,[s*.767,.151,-.506],.067,1.203,1)
  hose(o,black,[[-.341,.688,3.13],[-.767,.843,2.983],[-1.123,1.022,2.659],[-1.188,1.211,1.623]],.039)
  const lamp=new T.PointLight(0xff7822,0,3.92,1.7)
  lamp.position.set(0,-.874,1.632);o.add(lamp)
  const heat=new T.Mesh(new RoundedBoxGeometry(2.592,2.36,.044,1,.017),new T.MeshBasicMaterial({color:'#ffad28'}))
  heat.position.z=-.112;upper.add(heat)
  const glow=softLight(upper,0,-1.269,-.106,1.78,.436,.307)
  const veil=new T.Mesh(new T.BoxGeometry(3.047,.047,1.733),new T.MeshStandardMaterial({color:'#ffcc70',transparent:true,opacity:.15,depthWrite:false}))
  veil.position.set(0,-.866,2.202);o.add(veil)
  const steam=[]
  const mist=new T.SphereGeometry(1,9,7)
  for(let i=0;i<10;i++){
    const puff=new T.Mesh(mist,new T.MeshBasicMaterial({color:'#fff4d7',transparent:true,depthWrite:false,opacity:0}))
    o.add(puff);steam.push(puff)
  }
  // 所有阶段都按同一进度计算，暂停和恢复不会偏离原图。
  return (time,p)=>{
    const inside=ease(p/.18)-ease((p-.816)/.184)
    const guard=ease((p-.142)/.129)-ease((p-.702)/.119)
    const down=ease((p-.249)/.165)-ease((p-.579)/.157)
    const hot=ease((p-.265)/.129)-ease((p-.676)/.141)
    tray.position.y=-.474+inside*.914
    upper.position.z=2.631-down*(1.134-min(.19,step*.52))
    piston.scale.z=max(.05,3.189-upper.position.z-.421)
    veil.visible=guard>.01;veil.scale.z=guard;veil.position.z=3.073-.866*guard
    lamp.intensity=.41+hot*(5.143+.62*sin(p*80))
    glow.material.opacity=.126+.544*hot
    heat.material.color.setRGB(1,.316+hot*.489,.026+hot*.177)
    const fuse=ease((p-.371)/.306)
    beads.scale.z=1-.318*fuse;pins.scale.z=1-.267*fuse
    for(let i=0;i<steam.length;i++){
      const k=(p*6.1+i*.31)%1,cloud=steam[i]
      cloud.visible=hot>.01
      cloud.position.set((i%5-2)*.393+sin(k*6+i)*.106,-.879-.085*sin(k*4),1.42+k*1.384)
      cloud.scale.setScalar(.087+.193*k)
      cloud.material.opacity=hot*sin(k*PI)*.132
    }
  }
}

// 传送带沿工作台左侧循环进料，头尾滚轴跟着传送带同步转动。
function conveyor(b,o){
  const {box,tube,hose,shadow}=b
  const belt=group(o,'进料流水线',-2.749,-.067,0)
  shadow(belt,0,0,.012,.928,2.364)
  box(belt,iron,[0,0,.985],[.968,3.963,.231],.103,1)
  box(belt,'#2da49f',[0,0,1.123],[.791,3.963,.163],.079)
  const rollers=[]
  for(const s of [-1,1]){
    box(belt,pale,[s*.442,0,1.141],[.092,4.067,.215],.043,1)
    for(const k of [-1,1]){
      tube(belt,iron,[s*.355,k*1.715,.51],.084,.909,1)
      tube(belt,steel,[s*.355,k*1.715,.071],.132,.119,1)
      tube(belt,gold,[s*.439,k*1.556,1.269],.051,.415)
    }
    box(belt,gold,[s*.439,0,1.467],[.073,3.176,.084],.031)
    const roll=group(belt,'滚筒',0,s*1.976,1.071)
    tube(roll,steel,[0,0,0],.129,.899,1,side)
    for(let i=0;i<4;i++){
      const a=i*PI/2
      box(roll,iron,[0,.125*cos(a),.125*sin(a)],[.798,.018,.018],.005)
    }
    rollers.push(roll)
  }
  const beads=[]
  for(let i=0;i<18;i++){
    const row=group(belt,'输送中的豆子')
    for(let j=0;j<4;j++)b.bean(row,colors[(i%9+j%2)%8],[(j-1.5)*.167,0,0],.166)
    beads.push(row)
  }
  // 透明球罐内分层摆放彩豆，出口留出可看见的落豆空间。
  const jar=group(belt,'彩虹储豆罐',0,1.295,0)
  for(let j=0;j<8;j++){
    const z=-.443+.127*j,r=sqrt(.612**2-z*z)
    for(let l=0;l<(j===7?4:1);l++){
      const rr=r-.126*l,n=max(1,Math.floor(tau*rr/.127))
      for(let i=0;i<n;i++){
        const a=tau*i/n+.13*j
        b.bean(jar,colors[(j+5)%8],[rr*cos(a),rr*sin(a),2.82+z],.135,[.479*sin(i*j),cos(i)*1.068,a])
      }
    }
  }
  b.ball(jar,'#eafffe',[0,0,2.82],.721,2)
  for(const [start,len,r] of [[.613,.527,.027],[.38,.167,.021],[2.318,.391,.017]]){
    const line=Array.from({length:7},(_,i)=>{
      const a=start+i*len/6
      return [.713*cos(a),-.438*sin(a),2.82+.571*sin(a)]
    })
    hose(jar,'#fffbf6',line,r,2)
  }
  tube(jar,pale,[0,0,3.516],.276,.091,1)
  tube(jar,iron,[0,0,3.58],.116,.091,1)
  hose(jar,steel,[[0,0,3.612],[0,.053,3.824],[-.069,.296,3.941],[-.168,.668,3.888],[-.173,.82,3.531],[-.183,.83,.428]],.067)
  tube(jar,rose,[0,0,2.172],.451,.132)
  tube(jar,mint,[0,0,2.008],.161,.211,0,zero,.389)
  tube(jar,pale,[0,0,1.866],.141,.098,1)
  tube(jar,'#ceffff',[0,0,1.604],.109,.422,2)
  for(const s of [-1,1]){
    tube(jar,steel,[s*.474,0,1.591],.063,1.119,1)
    tube(jar,rose,[s*.474,0,1.751],.082,.547)
    tube(jar,iron,[s*.472,0,2.119],.093,.154,1)
  }
  const falling=group(jar,'落豆')
  b.bean(falling,gold,[0,0,0],.151)
  return p=>{
    const walk=p*4
    beads.forEach((row,i)=>row.position.set(0,1.844-((i/18+walk)%1)*3.699,1.276))
    rollers.forEach(o=>o.rotation.x=walk*28.896)
    falling.position.z=1.796-(p*31%1)*.419
  }
}

// 两节机械臂按肩、肘、腕的空间坐标转动，夹爪始终垂直底板。
function armRig(b,o){
  const {box,ball,tube,ring}=b
  const shoulder=new T.Vector3(1.421,1.452,1.713)
  box(o,steel,[1.417,1.439,.783],[.852,.826,1.428],.122,1)
  tube(o,black,[1.421,1.452,1.411],.393,.156)
  tube(o,ivory,[1.421,1.452,1.534],.333,.146)
  // 每段杆件以自己的起点为铰链，长度可以轻微伸缩。
  function link(name){
    const p=group(o,name)
    box(p,ivory,[0,0,.5],[.261,.267,.939],.071)
    box(p,steel,[0,-.123,.5],[.194,.049,.674],.018,1)
    box(p,iron,[0,.116,.5],[.103,.083,.843],.024)
    for(const t of [.214,.786])tube(p,iron,[0,-.146,t],.044,.028,1,front)
    return p
  }
  // 轴帽分层，用橙色让正在移动的关节更醒目。
  function pivot(name,k){
    const p=group(o,name);p.scale.setScalar(k)
    tube(p,iron,zero,.218,.372,1,front)
    tube(p,ivory,[0,-.073,0],.249,.294,0,front)
    tube(p,gold,[0,-.217,0],.206,.102,0,front)
    tube(p,steel,[0,-.263,0],.126,.048,1,front)
    ring(p,iron,[0,-.289,0],.079,.012,1,front)
    return p
  }
  const upper=link('合金大臂'),lower=link('合金前臂')
  const fixed=pivot('肩轴',1.114),elbow=pivot('肘轴',1),wrist=pivot('腕轴',.853)
  fixed.position.copy(shoulder)
  const claw=group(o,'分豆夹具')
  tube(claw,steel,[0,0,-.152],.122,.226,1)
  tube(claw,rose,[0,0,-.281],.182,.124)
  tube(claw,mint,[0,0,-.391],.129,.106)
  const jaws=[]
  for(const s of [-1,1]){
    const jaw=group(claw,'灵巧夹指',s*.083,0,-.415)
    box(jaw,mint,[s*.038,0,-.061],[.067,.093,.167],.023,0,[0,-s*.534,0])
    box(jaw,pale,[s*.063,0,-.216],[.056,.084,.194],.022,1,[0,s*.235,0])
    tube(jaw,steel,[s*.08,-.01,-.126],.048,.089,1,front)
    jaws.push(jaw)
  }
  const v=new T.Vector3(),mid=new T.Vector3(),w=new T.Vector3()
  const across=new T.Vector3(),normal=new T.Vector3(),basis=new T.Matrix4()
  // 本地 Z 轴指向下一节，保留螺钉朝前。
  function adjust(p,a,end){
    v.subVectors(end,a)
    p.position.copy(a);p.scale.z=v.length()
    v.normalize()
    across.set(v.z,0,-v.x).normalize()
    normal.crossVectors(v,across)
    p.quaternion.setFromRotationMatrix(basis.makeBasis(across,normal,v))
  }
  // 肘部沿肩腕中点向上拱起，尽量不挡住画板。
  return (x,y,tip,pinch)=>{
    w.set(x,y,tip+.723)
    mid.lerpVectors(shoulder,w,.5)
    const rise=sqrt(max(.309,2.451-.166*w.distanceToSquared(shoulder)))
    mid.z+=rise;mid.x+=.286
    adjust(upper,shoulder,mid);adjust(lower,mid,w)
    elbow.position.copy(mid);wrist.position.copy(w);claw.position.copy(w)
    jaws[0].rotation.y=pinch*.286;jaws[1].rotation.y=-pinch*.286
  }
}

// 按图纸逐行折返落豆，机头伸到画板的实际格子再松开夹爪。
function sorter(b,o,api){
  bench(b,o,false)
  const runBelt=conveyor(b,o),arm=armRig(b,o)
  const plate=group(o,'倾斜工作台',-.107,-.093,1.454)
  plate.rotation.x=.152
  b.box(plate,steel,[0,0,-.229],[2.784,2.564,.218],.087,1)
  b.box(plate,black,[0,0,-.129],[2.626,2.458,.077],.036)
  const model=makeBoard(b,plate,api,false)
  const {step,beads,filled}=model
  const tilt=plate.rotation.x,center=plate.getWorldPosition(new T.Vector3()).toArray()
  const tip=new T.Mesh(b.beanGeo(15).clone(),new T.MeshStandardMaterial({color:gold,roughness:.28}))
  tip.name='即将落下的豆子';tip.scale.setScalar(step);o.add(tip)
  // 格子中心投影到带倾角的机台上。
  function coord(cell){
    return [plate.position.x+cell.x,plate.position.y+cell.y*cos(tilt)-step*.389*sin(tilt),plate.position.z+cell.y*sin(tilt)+step*.389*cos(tilt)]
  }
  let route,stops,distance,dense,progress=0,manual=false,fixed=0
  // 待机时夹爪收在右后侧，俯视拼豆时不会挡住左上角。
  const rest=[1.863,1.775,2.064]
  // 跨越大面积空白格时分配更多时间，密集图纸则沿行平顺移动。
  function plan(){
    route=filled.slice(fixed).map(coord);distance=0
    stops=route.map(([x,y,z],i)=>{
      const prior=route[max(0,i-1)]
      distance+=max(step,.077,Math.hypot(x-prior[0],y-prior[1],z-prior[2]))
      return distance
    })
    dense=ease((route.length-66)/191)
  }
  plan()
  // 用累计里程找当前落豆位置，暂停和恢复都能回到同一格。
  function locate(target){
    let lo=0,hi=stops.length
    while(lo<hi){
      const m=(lo+hi)>>>1
      if(stops[m]<=target)lo=m+1
      else hi=m
    }
    return lo
  }
  // 以当前进度恢复机头和豆子，换板不会提前显示成品。
  function run(time,p){
    if(manual)return
    progress=p
    runBelt(p)
    const amount=clamp((p-.078)/.844)*distance
    const count=locate(amount),start=stops[count-1]||0
    const fraction=count===route.length?1:(amount-start)/(stops[count]-start)
    beads.count=fixed+count
    const motion=ease(p/.078)-ease((p-.922)/.078)
    const current=route[min(count,route.length-1)]||rest
    const last=route[max(0,count-1)]||rest
    const glide=dense*(1-ease(((stops[count]||amount)-start-.167)/.527))
    const phase=ease(fraction/.744)*(1-glide)+fraction*glide
    const x=rest[0]+(last[0]+(current[0]-last[0])*phase-rest[0])*motion
    const y=rest[1]+(last[1]+(current[1]-last[1])*phase-rest[1])*motion
    const z=rest[2]+(last[2]+(current[2]-last[2])*phase-rest[2])*motion
    const lift=(.073+(.116-.109*dense)*sin(PI*fraction))*motion
    arm(x,y,z+lift,motion*(1-ease((fraction-.692)/.287))*(1-dense*.94))
    tip.visible=count<route.length&&p>0
    if(tip.visible){
      tip.position.set(x,y,z+lift*(1-ease((fraction-.743)/.257)))
      tip.rotation.x=tilt*motion
      tip.material.color.set(filled[fixed+count].color)
    }
  }
  // 外部只需关心格子，不必重建房间或碰底层的实例网格。
  function setShape(shape){
    if(!model.setShape(shape))return false
    fixed=0
    plan();run(0,progress)
    return true
  }
  // 手调结束后直接更新当前进度的实物和后续机械臂轨迹。
  function redraw(grid){
    if(!model.redraw(grid))return false
    fixed=0
    plan();run(0,progress)
    return true
  }
  // 手工和自动共用同一批实体豆子，只把还没放好的格子交给机械臂。
  function arrange(placed,byHand=false){
    model.redraw(undefined,placed)
    const keys=new Set(placed)
    fixed=filled.filter(cell=>keys.has(cell.key)).length
    manual=false;plan();run(0,0)
    manual=byHand
    return {beads,plate}
  }
  return {run,board:{center,step,tilt,setShape,redraw,arrange}}
}

// 两间机器房共用门口、控制台和走道，只有主机与货架内容不同。
export function createMillRoom(api,isPress){
  const root=group(null,isPress?'热压定型间':'拼豆工坊')
  const b=builder(root)
  shell(b,root,isPress)
  const machine=group(root,isPress?'热压定型机':'拼豆工作台',-.118,.337,0)
  const consoleUnit=consoleDesk(b,root,isPress),rack=shelf(b,root,isPress)
  const {run,board}=isPress?{run:press(b,machine,api),board:null}:sorter(b,machine,api)
  const spots=[
    {id:'run',label:isPress?'开始定型':'手工拼豆',p:[-.15,-1.05,1.548],walk:[-.12,-2.112],object:machine},
    {id:'manual',label:isPress?'定型控制台':'手动微调',p:[2.721,-.107,1.939],walk:[2.643,-1.542],object:consoleUnit},
    {id:'shelf',label:isPress?'成品展示架':'材料架',p:[3.57,2.38,3.254],walk:[4.122,.151],object:rack}
  ]
  b.bake()
  let previous=0
  // 动画由房间的统一时间线驱动，暂停时保留所有零件的姿态。
  function update(time=0,dt=0,event={}){
    const p=clamp(event?.progress||0)
    if(event?.id==='run')previous=p
    run(time,previous)
    const tap=event?.active?sin(p*PI):0
    rack.position.y=2.678-(event?.id==='shelf'?tap*.216:0)
    consoleUnit.rotation.x=event?.id==='manual'?tap*.046:0
  }
  update()
  // 同一张材质和实例几何只释放一次，反复进出房间不累积资源。
  function dispose(){
    const used=new Set()
    root.traverse(child=>{
      if(!child.isMesh)return
      used.add(child.geometry);used.add(child.material)
      if(child.isInstancedMesh)child.dispose()
    })
    for(const obj of used)obj.dispose()
  }
  return {root,spots,board,update,dispose}
}
