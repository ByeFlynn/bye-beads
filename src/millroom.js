import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {builder,group} from './model-kit.js'
import {createPress} from './press.js'
import {denseBoard} from './dense-board.js'
import {millHelper,workLights,petrol,teal,brass,navy,blue,honey,badge} from './mill-style.js'

const {sin,cos,PI,min,max,sqrt}=Math
const tau=PI*2,zero=[0,0,0],front=[PI/2,0,0],side=[0,PI/2,0]
const ivory='#fff5de',sand='#f2ca93',gold='#ffad28',rose='#f16968',mint='#42c7ac'
const black='#354257',steel='#acb6bf',pale='#dfe4e2',iron='#687683',bronze='#ad7347'
const colors=['#fe5460','#ff9a32','#ffdc4b','#98cf54','#2fc7aa','#4baae8','#846ad6','#fa86b8']
const clamp=v=>max(0,min(1,v))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}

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
    const tile=hot?['#c7c5c2','#cecbc8','#c8c8c8','#d1cbc4']:['#f6dec7','#eec69c','#f5d4af','#eacba9']
    box(room,tile[(i+j*3)%4],[(i-3.5)*1.25,(j-2.5)*1.2666,-.033],[1.239,1.257,.066],.014)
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
    box(room,hot?'#aaa197':'#bd8662',[s*4.882,3.8-d*.5,.622],[.22,d,1.25],.028)
    box(room,ivory,[s*4.923,3.8-d,2.681],[.314,.241,5.383],.037)
    box(room,ivory,[s*4.923,3.79-d*.5,5.278],[.358,d+.2,.231],.048)
    box(room,'#b19b8a',[s*4.92,1.05,.18],[.23,5.61,.366],.042)
  }
  for(let i=0;i<10;i++){
    const x=i-4.5
    box(room,hot?'#c4b7a6':i%2?'#efb679':'#eaae72',[x,3.619,.66],[.986,.127,1.273],.023)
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
    if(!hot){
      tube(room,brass,[x,2.622,4.762],.089,.118,1)
      ring(room,honey,[x,2.622,4.715],.1,.019)
      tube(room,ivory,[x,2.622,4.577],.255,.148,0,zero,.128)
    }
    tube(room,hot?'#f1e5d4':Math.abs(x)>3?teal:rose,[x,2.622,4.607],.252,.216,0,zero,.096)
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
  box(o,hot?iron:petrol,[0,0,.104],[1.104,.99,.201],.065,1)
  box(o,hot?pale:teal,[0,0,.73],[1.058,.927,1.22],.1,1)
  if(!hot){
    box(o,petrol,[0,-.434,.659],[.897,.132,.772],.058)
    box(o,ivory,[0,-.468,.678],[.826,.112,.683],.05)
    badge(b,o,rose,0,-.534,.767,.181,true)
    for(let i=-2;i<=2;i++)tube(o,navy,[i*.106,-.527,.475],.027,.021,0,front)
  }
  const panel=group(o,'倾斜控制面板',0,-.189,1.38)
  panel.rotation.x=.47
  box(panel,hot?steel:ivory,[0,0,0],[1.129,1.053,.213],.071,hot?1:0)
  if(!hot){
    box(panel,honey,[0,0,-.081],[1.168,1.101,.157],.073,1)
    for(const s of [-1,1])for(const k of [-1,1])tube(panel,brass,[s*.489,k*.44,.108],.022,.021,1)
    for(let j=0;j<9;j++){
      const a=.58*(j-4)
      box(panel,petrol,[.286+.155*sin(a),-.216+.155*cos(a),.112],[.016,.046,.012],0,0,[0,0,-a])
    }
    box(panel,honey,[.287,-.16,.23],[.016,.061,.013],.005)
  }
  box(panel,black,[-.159,.103,.109],[.526,.431,.069],.03)
  box(panel,'#265466',[-.159,.103,.151],[.469,.361,.042],.021)
  for(let i=0;i<4;i++)box(panel,'#91ecce',[-.326+i*.106,.028+i*.029,.182],[.063,.095+i*.058,.011],.005)
  tube(panel,gold,[.281,.19,.137],.123,.084,1)
  tube(panel,'#e45449',[.281,.19,.2],.104,.084)
  ring(panel,iron,[.286,-.216,.13],.103,.025)
  tube(panel,black,[.286,-.216,.169],.091,.116)
  for(let i=0;i<3;i++)tube(panel,[mint,gold,rose][i],[-.346+.16*i,-.257,.125],.049,.081)
  if(hot)for(let i=0;i<5;i++)box(o,iron,[.301-.151*i,-.465,.408],[.082,.034,.19],.014,1)
  b.hose(o,iron,[[-.382,.129,.949],[-.684,.128,.944],[-.791,.129,.807],[-.797,.142,.315]],.055)
  return o
}

// 左右层板里分别摆成品和分类料盒，让孩子一眼看出货架的作用。
function shelf(b,root,hot){
  const o=group(root,hot?'成品小展架':'彩豆材料架',3.412,2.678,0)
  const {box,tube,shadow,ball}=b
  shadow(o,0,0,.012,1.682,.98,.25)
  for(const i of [-1,1])for(const j of [-1,1]){
    tube(o,hot?steel:petrol,[i*1.199,j*.42,1.368],.057,2.602,1)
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
  const surface=w*h>1600?denseBoard(board,w,h,step,api.colors):null
  let beads,pins
  const matrix=new T.Matrix4(),rgb=new T.Color()
  board.add(base)
  if(!surface){
    const pegGeo=new T.CylinderGeometry(.152,.176,.35,8).rotateX(PI/2)
    pins=new T.InstancedMesh(pegGeo,new T.MeshStandardMaterial({color:'#e6d7bd'}),w*h)
    beads=new T.InstancedMesh(b.beanGeo(w*h>640?8:14).clone(),new T.MeshStandardMaterial({roughness:.34}),w*h)
    pins.name='底板定位柱';beads.name='真实色号 · 拼豆阵列'
    pins.receiveShadow=beads.receiveShadow=true
    beads.castShadow=true;beads.frustumCulled=false
    board.add(pins,beads)
  }
  const byKey=new Array(w*h)
  // 由主程序判断每格能否使用，按逐行折返顺序排好定位柱。
  function placePins(){
    cells.length=0;byKey.fill(null)
    for(let j=0;j<h;j++)for(let k=0;k<w;k++){
      const i=j%2?w-1-k:k
      if(api.boardOK&&!api.boardOK(i,j,w,h,shape))continue
      const x=(i-(w-1)*.5)*step,y=((h-1)*.5-j)*step
      pins?.setMatrixAt(cells.length,matrix.makeScale(step,step,step).setPosition(x,y,.175*step))
      const key=j*w+i
      byKey[key]={x,y,i,j,key}
      cells.push(byKey[key])
    }
    if(!pins)return
    pins.count=cells.length;pins.instanceMatrix.needsUpdate=true
    pins.boundingSphere=null;pins.boundingBox=null
  }
  // 布局单独保存，手动移动实物时不改工坊原稿。
  let fixed=0
  function redraw(next,placed=[]){
    if(next!==undefined){
      if(!Array.isArray(next)||next.length!==h||next.some(row=>row?.length!==w))return false
      grid=next.map(row=>row.slice())
    }
    filled.length=0
    // 先按手工顺序入队，再沿板面折返补入剩余格子，不给整幅大图排序。
    const used=new Uint8Array(w*h)
    function append(cell){
      if(!cell||used[cell.key])return
      const id=grid[cell.j][cell.i]
      if(id==null)return
      cell.id=id;cell.color=api.colors[id]||mint
      if(beads){
        beads.setMatrixAt(filled.length,matrix.makeScale(step*.989,step*.989,step).setPosition(cell.x,cell.y,.389*step))
        beads.setColorAt(filled.length,rgb.set(cell.color))
      }
      used[cell.key]=1
      filled.push(cell)
    }
    for(const key of placed)append(byKey[key])
    fixed=filled.length
    if(surface&&!hot){
      // 大图让宽夹头一次覆盖一条窄带。一个工作循环只横扫约十八次，避免每秒左右跳动几十次。
      const band=Math.ceil(h/18)
      for(let j=0;j<h;j+=band){
        const end=min(h,j+band),center=step*(h-j-end)*.5
        for(let k=0;k<w;k++){
          const x=j/band%2?w-1-k:k
          for(let y=j;y<end;y++){
            const cell=byKey[y*w+x]
            if(cell){cell.track=center;append(cell)}
          }
        }
      }
    }else for(const cell of cells)append(cell)
    if(surface){surface.rebuild(cells,filled,fixed);return true}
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
  function setCount(count){
    if(surface)surface.setCount(count)
    else beads.count=count
  }
  function fuse(f){
    if(surface)return surface.fuse(f)
    beads.scale.z=1-.318*f
    pins.scale.z=1-.267*f
  }
  function swap(a,c,copy){
    grid[a.y][a.x]=copy[a.y][a.x];grid[c.y][c.x]=copy[c.y][c.x]
    surface.swap(a.y*w+a.x,c.y*w+c.x)
  }
  return {beads,surface,filled,step,setShape,redraw,setCount,fuse,get fixed(){return fixed},swap}
}

// 金属机身、滑台、脚垫和进料导轨都是实心几何。
function bench(b,o){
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
  box(o,teal,[0,0,.613],[3.212,2.933,.799],.156,1)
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

// 室内托盘装入玩家的真实拼豆底板，合模高度跟随实际豆粒尺寸。
function press(b,o,api){
  const model=createPress({room:true})
  o.add(model.root)
  const {fuse,step}=makeBoard(b,model.tray,api,true)
  return (time,progress)=>{
    fuse(model.update(time,progress,step))
  }
}

// 传送带沿工作台左侧循环进料，头尾滚轴跟着传送带同步转动。
function conveyor(b,o){
  const {box,tube,hose,shadow}=b
  const belt=group(o,'进料流水线',-2.749,-.067,0)
  shadow(belt,0,0,.012,.928,2.364)
  box(belt,petrol,[0,0,.985],[.968,3.963,.231],.103,1)
  box(belt,navy,[0,0,1.123],[.791,3.963,.163],.079)
  const rollers=[]
  for(const s of [-1,1]){
    box(belt,ivory,[s*.442,0,1.141],[.092,4.067,.215],.043)
    for(let j=-3;j<=3;j++){
      tube(belt,brass,[s*.488,j*.585,1.12],.046,.033,1,side)
      tube(belt,navy,[s*.506,j*.585,1.12],.024,.011,1,side)
    }
    for(const k of [-1,1]){
      tube(belt,iron,[s*.355,k*1.715,.51],.084,.909,1)
      tube(belt,steel,[s*.355,k*1.715,.071],.132,.119,1)
      tube(belt,gold,[s*.439,k*1.556,1.269],.051,.415)
    }
    box(belt,teal,[s*.439,0,1.467],[.073,3.176,.084],.031)
    box(belt,'#fff1a0',[s*.439,0,1.505],[.034,3.069,.018],.008,3)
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
    for(let j=0;j<4;j++)b.bean(row,colors[(Math.floor(i*.5)+j)%8],[(j-1.5)*.174,0,0],.162)
    box(row,petrol,[0,0,-.064],[.759,.182,.026],.011)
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
  tube(jar,teal,[0,0,3.516],.329,.118,1,zero,.272)
  b.ring(jar,honey,[0,0,3.465],.32,.034,1)
  tube(jar,brass,[0,0,3.58],.164,.121,1)
  tube(jar,navy,[0,0,3.659],.13,.056,1)
  b.ring(jar,brass,[0,0,2.251],.448,.052,1)
  b.ring(jar,ivory,[0,0,2.107],.425,.033)
  for(let j=0;j<13;j++){
    const a=j*tau/13
    b.ball(jar,ivory,[.451*cos(a),.451*sin(a),2.175],.033)
  }
  for(const [u,v,d] of [[-.32,.257,.093],[-.168,.392,.046],[.42,.256,.037]]){
    const y=-sqrt(.72**2-u*u-v*v)
    b.ball(jar,'#fffef5',[u,y,2.82+v],[d,d*.42,d*.663],2,[0,.54,0])
  }
  hose(jar,steel,[[0,0,3.612],[0,.053,3.824],[-.069,.296,3.941],[-.168,.668,3.888],[-.173,.82,3.531],[-.183,.83,.428]],.067)
  tube(jar,rose,[0,0,2.172],.451,.132)
  tube(jar,mint,[0,0,2.008],.161,.211,0,zero,.389)
  tube(jar,pale,[0,0,1.866],.141,.098,1)
  tube(jar,'#ceffff',[0,0,1.604],.109,.422,2)
  for(const s of [-1,1]){
    tube(jar,steel,[s*.474,0,1.591],.063,1.119,1)
    tube(jar,teal,[s*.474,0,1.751],.082,.547)
    for(const z of [1.467,2.037])tube(jar,honey,[s*.474,0,z],.101,.078,1)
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
  box(o,petrol,[1.417,1.439,.783],[.852,.826,1.428],.122,1)
  tube(o,black,[1.421,1.452,1.411],.393,.156)
  tube(o,ivory,[1.421,1.452,1.534],.333,.146)
  // 每段杆件以自己的起点为铰链，长度可以轻微伸缩。
  function link(name,c){
    const p=group(o,name)
    box(p,c,[0,0,.5],[.321,.307,.934],.091)
    box(p,ivory,[0,-.117,.5],[.294,.121,.83],.059)
    box(p,petrol,[0,-.164,.5],[.181,.054,.594],.026,1)
    box(p,navy,[0,-.186,.5],[.116,.029,.541],.014)
    box(p,'#ffe596',[0,-.203,.5],[.052,.018,.352],.008,3)
    for(const t of [.26,.74])tube(p,honey,[0,-.197,t],.034,.023,1,front)
    for(const s of [-1,1]){
      b.hose(p,brass,[[s*.106,.033,.081],[s*.188,.019,.244],[s*.19,.018,.753],[s*.11,.022,.933]],.029)
      for(const t of [.327,.673])tube(p,navy,[s*.19,.018,t],.039,.041)
    }
    return p
  }
  // 轴帽分层，用橙色让正在移动的关节更醒目。
  function pivot(name,k){
    const p=group(o,name);p.scale.setScalar(k)
    tube(p,petrol,zero,.248,.391,1,front)
    tube(p,ivory,[0,-.073,0],.259,.324,0,front)
    tube(p,brass,[0,-.232,0],.223,.097,1,front)
    tube(p,honey,[0,-.286,0],.191,.039,0,front)
    tube(p,petrol,[0,-.302,0],.137,.048,1,front)
    ring(p,ivory,[0,-.326,0],.108,.012,0,front)
    badge(b,p,'#ffed87',0,-.327,0,.074,false,3)
    for(let i=0;i<6;i++){
      const a=i*tau/6
      tube(p,brass,[.165*sin(a),-.306,.165*cos(a)],.016,.012,1,front)
    }
    return p
  }
  const upper=link('合金大臂',blue),lower=link('合金前臂',teal)
  const fixed=pivot('肩轴',1.114),elbow=pivot('肘轴',1),wrist=pivot('腕轴',.853)
  fixed.position.copy(shoulder)
  const claw=group(o,'分豆夹具')
  tube(claw,petrol,[0,0,-.152],.122,.226,1)
  tube(claw,rose,[0,0,-.281],.183,.132)
  ring(claw,honey,[0,0,-.222],.169,.024,1)
  ring(claw,ivory,[0,0,-.338],.147,.024)
  tube(claw,teal,[0,0,-.391],.129,.106)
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
    mid.z+=rise;mid.x+=.61
    adjust(upper,shoulder,mid);adjust(lower,mid,w)
    elbow.position.copy(mid);wrist.position.copy(w);claw.position.copy(w)
    jaws[0].rotation.y=pinch*.286;jaws[1].rotation.y=-pinch*.286
  }
}

// 按图纸逐行折返落豆，机头伸到画板的实际格子再松开夹爪。
function sorter(b,o,api){
  bench(b,o)
  const runBelt=conveyor(b,o),arm=armRig(b,o),lights=workLights(b,o)
  const plate=group(o,'倾斜工作台',-.107,-.093,1.454)
  plate.rotation.x=.152
  b.box(plate,petrol,[0,0,-.229],[2.784,2.564,.218],.087,1)
  b.box(plate,black,[0,0,-.129],[2.626,2.458,.077],.036)
  const model=makeBoard(b,plate,api,false)
  const {step,beads,filled,surface}=model
  const tilt=plate.rotation.x,center=plate.getWorldPosition(new T.Vector3()).toArray()
  const tip=new T.Mesh(b.beanGeo(15).clone(),new T.MeshStandardMaterial({color:gold,roughness:.28}))
  tip.name='即将落下的豆子';tip.scale.setScalar(step);o.add(tip)
  // 格子中心投影到带倾角的机台上。
  function coord(cell){
    const y=cell.track??cell.y
    return [plate.position.x+cell.x,plate.position.y+y*cos(tilt)-step*.389*sin(tilt),plate.position.z+y*sin(tilt)+step*.389*cos(tilt)]
  }
  let route,stops,distance,dense,progress=0,manual=false,fixed=0
  // 待机时夹爪收在右后侧，俯视拼豆时不会挡住左上角。
  const rest=[.867,1.546,2.075]
  // 跨越大面积空白格时分配更多时间，密集图纸则沿行平顺移动。
  function plan(){
    route=filled.slice(fixed).map(coord);distance=0
    stops=route.map(([x,y,z],i)=>{
      const prior=route[max(0,i-1)]
      distance+=max(surface?step*.12:max(step,.077),Math.hypot(x-prior[0],y-prior[1],z-prior[2]))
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
    model.setCount(fixed+count)
    lights(filled.length?(fixed+count)/filled.length:0)
    const motion=ease(p/.078)-ease((p-.922)/.078)
    const current=route[min(count,route.length-1)]||rest
    const last=route[max(0,count-1)]||rest
    const glide=dense*(1-ease(((stops[count]||amount)-start-.167)/.527))
    const phase=ease(fraction/.744)*(1-glide)+fraction*glide
    const x=rest[0]+(last[0]+(current[0]-last[0])*phase-rest[0])*motion
    const y=rest[1]+(last[1]+(current[1]-last[1])*phase-rest[1])*motion
    const z=rest[2]+(last[2]+(current[2]-last[2])*phase-rest[2])*motion
    const lift=(.073+(surface?0:.116-.109*dense)*sin(PI*fraction))*motion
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
    fixed=model.fixed
    manual=false;plan();run(0,0)
    manual=byHand
    return {beads,plate,surface}
  }
  function swap(a,c,grid){
    if(surface&&progress===1)model.swap(a,c,grid)
    else redraw(grid)
  }
  return {run,board:{center,step,tilt,lift:surface?.769:.65,setShape,redraw,arrange,swap}}
}

// 两间机器房共用门口、控制台和走道，只有主机与货架内容不同。
export function createMillRoom(api,isPress){
  const root=group(null,isPress?'热压定型间':'拼豆工坊')
  const b=builder()
  shell(b,root,isPress)
  const helper=isPress?null:millHelper(b,root)
  const machine=group(root,isPress?'热压定型机':'拼豆工作台',-.118,isPress?.759:.337,0)
  const consoleUnit=consoleDesk(b,root,isPress),rack=shelf(b,root,isPress)
  const {run,board}=isPress?{run:press(b,machine,api),board:null}:sorter(b,machine,api)
  const spots=[
    {id:'run',label:isPress?'开始定型':'手工拼豆',p:[-.15,-1.05,1.548],walk:[-.12,-2.112],object:machine},
    {id:'manual',label:isPress?'定型控制台':'手动微调',p:[2.721,-.107,1.939],walk:[2.643,-1.542],object:consoleUnit},
    {id:'shelf',label:isPress?'成品展示架':'材料架',p:isPress?[4.25,2.76,3.254]:[3.57,2.38,3.254],walk:[4.122,.151],object:rack}
  ]
  b.bake()
  let previous=0
  // 动画由房间的统一时间线驱动，暂停时保留所有零件的姿态。
  function update(time=0,dt=0,event={}){
    const p=clamp(event?.progress||0)
    if(event?.id==='run')previous=p
    run(time,previous)
    helper?.(time,previous)
    const tap=event?.active?sin(p*PI):0
    rack.position.y=(isPress?3.093:2.678)-(event?.id==='shelf'?tap*.216:0)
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
