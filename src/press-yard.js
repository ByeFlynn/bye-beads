import * as T from 'three'
import {group} from './model-kit.js'
import {front,flat,side,steel,silver,iron,rubber,brass,milk,gold,teal,pink,red,lit,rainbow,slab,halo,piping} from './press-style.js'

const {sin,cos,PI}=Math
const art={
  cat:['k.....k','ko...ok','koooook','koooook','kokwkok','kwwpwwk','.kwwwk.','..kkk..'],
  bunny:['.ww.ww.','.wp.pw.','.wp.pw.','.wwwww.','wwwwwww','wkwwwkw','wpwkwpw','.wwwww.','..ppp..'],
  flower:['..rrr..','.rryrr.','rryyyrr','.rryrr.','..rrr..','...g.gg','gg.ggg.','.ggg...','...g...'],
  heart:['.rr.rr.','rprrrrr','rprrrrr','rrrrrrr','.rrrrr.','..rrr..','...r...'],
  star:['....k....','...kyk...','...kyk...','kkkyyykkk','.kyyyyyk.','..kyyyk..','..kykyk..','.kkk.kkk.'],
  bird:['..ww...','.wwww..','.wkwwo.','owwwww.','.wyywww','..www..','..o.o..'],
  hill:['wwwwwyy','wwwwwyy','wwwgwww','wggggww','ggggggb','gggbbbb','bbbbbbb'],
  note:['......nnn','..nnnnnnn','..nnn...n','..n.....n','..n.....n','..n...nnn','nnn...nnn','nnn......','nn.......']
}
const ink={o:'#ff8e28',k:'#522f48',n:'#6050bd',p:pink,r:red,w:milk,b:'#448fe3',g:'#6bc849',y:'#ffce34'}

// 小样既能平放在台阶上，也能竖立在玻璃隔板上。
function motif(b,p,name,x,y,z,d,up=false,framed=false){
  const map=art[name],w=map[0].length,h=map.length
  if(framed)b.box(p,milk,[x,y+(up?d*.45:0),z-(up?0:d*.4)],[(w+.56)*d,up?d*.58:(h+.56)*d,up?(h+.56)*d:d*.61],.016)
  map.forEach((line,j)=>[...line].forEach((key,i)=>{
    const u=(i-w*.5+.5)*d,v=(h*.5-.5-j)*d
    if(key==='.'&&!framed)return
    const col=framed&&(i===0||j===0||i===w-1||j===h-1)?rainbow((i+j)/15+.248):ink[key]||milk
    b.bead(p,col,[x+u,y+(up?0:v),z+(up?v:0)],d,up?front:flat)
  }))
}

// 岛上演示样品是一块有彩虹边框的音符拼板。
export function showpiece(b,tray){
  slab(b,tray,milk,[0,0,-.063],[2.321,2.321,.12],.076,0)
  const sample=group(tray,'音符样品')
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    let col=milk
    const edge=Math.max(Math.abs(i),Math.abs(j))
    if(edge===6)col=rainbow(.535+Math.atan2(j,i)/(PI*2))
    if(edge<=4)col=ink[art.note[4-j][4+i]]||milk
    if((i+3)**2+(j+3)**2<2)col=red
    if((i+3)**2+(j-3)**2<2)col=gold
    b.bead(sample,col,[i*.134,j*.134,.052],.134)
  }
  return sample
}

// 玻璃柜用两层透明隔板和四根独立立柱，灯线沿上沿与柜脚布置。
function showcase(b,p,x,y,angle,w,tall){
  const o=group(p,tall?'立体拼豆展柜':'迷你作品展柜',x,y)
  const {box,shadow}=b,d=tall?1.063:.946,h=tall?2.086:1.836,step=(h-.35)*.5
  o.rotation.z=angle
  shadow(o,0,0,.01,w*.77,d*.856,.35)
  slab(b,o,iron,[0,0,.116],[w+.123,d+.123,.195],.086)
  slab(b,o,brass,[0,0,.264],[w+.086,d+.086,.07],.073)
  slab(b,o,'#f7ddae',[0,0,.324],[w,d,.07],.073)
  slab(b,o,'#d4eeff',[0,0,h],[w,d,.073],.048,2)
  box(o,'#e6eeff',[0,0,(h+.339)/2],[w-.073,d-.057,h-.339],.028,2)
  box(o,'#daeaff',[0,0,.35+step],[w-.063,d-.039,.055],.023,2)
  for(const s of [-1,1]){
    for(const u of [-1,1]){
      const a=s*w/2,c=u*d/2
      box(o,steel,[a,c,(h+.274)/2],[.072,.072,h-.17],.025,1)
      for(const z of [.213,h])box(o,steel,[a,c,z],[.175,.173,.203],.05,1)
    }
    for(const z of [.226,h]){
      box(o,brass,[0,s*d*.5,z],[w,.074,.139],.02,1)
      box(o,brass,[s*w*.5,0,z],[.074,d,.139],.02,1)
    }
    box(o,lit,[0,s*(d*.5-.024),h-.1],[w-.138,.034,.036],.01,3)
    box(o,'#ffbda5',[0,s*(d*.5+.038),.294],[w-.171,.038,.021],.009,3)
    box(o,silver,[0,s*(d*.5-.049),.35+step],[w-.111,.042,.018],.006,1)
  }
  piping(b,o,0,0,.161,w-.096,d-.077,.096,.263)
  piping(b,o,0,0,h+.053,w-.142,d-.077,.096,.049)
  halo(o,0,-d/2,h-.135,w*1.34,.42,.57)
  halo(o,0,-d/2,.315,w*1.38,.481,.61,'#ff6549')
  for(const [j,line] of (tall?[['heart','hill','flower','star'],['flower','bunny','bird','cat']]:[['bird','heart','hill','flower'],['bunny','cat','bird']]).entries()){
    const spacing=(w-.17)/line.length
    line.forEach((name,i)=>{
      const a=spacing*(i+.5-line.length/2),size=Math.min(spacing/(art[name][0].length+.81),step/(art[name].length+1.08))
      const z=.402+j*step
      motif(b,o,name,a,i%2?.007:-.079,z+size*(art[name].length-1)/2,size,true,j===0&&name!=='star')
      box(o,i%2?milk:'#fac576',[a,0,z-.043],[spacing*.88,.36,.062],.024)
    })
  }
}

// 后方的小仓库沿用主机的金属压边和彩豆装饰。
function annex(b,p){
  const o=group(p,'备料小屋',-3.114,1.502)
  const {box,tube,shadow}=b
  shadow(o,0,0,.012,2.12,1.87,.31)
  box(o,'#f3d3a4',[0,.279,1.121],[3.034,2.198,2.225],.156)
  for(const s of [-1,1]){
    box(o,'#f3d3a4',[s*1.172,-.951,1.086],[.695,.845,2.169],.119)
    box(o,lit,[s*.998,-1.378,1.118],[.066,.054,.648],.026,3)
    for(const z of [.34,1.654])tube(o,steel,[s*1.346,-1.37,z],.044,.042,1,front)
  }
  box(o,'#f8dbb7',[0,-.981,1.882],[2.817,.803,.725],.105)
  box(o,'#c18756',[0,-.83,.87],[1.848,.093,1.416],.068)
  for(const z of [.222,.872]){
    box(o,'#ffc45c',[0,-1.137,z],[1.806,.69,.135],.057)
    for(let i=0;i<5;i++){
      const x=(i-2)*.334
      box(o,rainbow(.11+i*.221),[x,-1.174,z+.216],[.309,.437,.291],.044)
      box(o,milk,[x,-1.398,z+.232],[.126,.024,.047],.009)
    }
  }
  box(o,brass,[0,-1.378,1.836],[1.37,.068,.109],.029,1)
  box(o,lit,[0,-1.429,1.836],[1.206,.055,.053],.019,3)
  halo(o,0,-1.479,1.832,2.081,.58,.72)
  slab(b,o,iron,[0,0,2.246],[3.159,2.889,.218],.227)
  piping(b,o,0,0,2.254,3.125,2.857,.101,.14)
  slab(b,o,steel,[0,0,2.405],[3.234,2.985,.122],.238)
  for(let i=-2;i<=2;i++)box(o,iron,[i*.55,0,2.469],[.014,2.479,.007],0,1)
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      tube(o,steel,[i*.622,s*1.314,2.606],.026,.284,1)
      tube(o,steel,[s*1.399,i*.586,2.606],.026,.284,1)
    }
    tube(o,silver,[0,s*1.314,2.749],.034,2.817,1,side)
    tube(o,silver,[s*1.399,0,2.749],.034,2.647,1,front)
  }
}

function planter(b,p,x,y,c,k=1){
  const o=group(p,'花箱',x,y);o.scale.setScalar(k)
  const {box,ball,shadow}=b
  shadow(o,0,0,.008,.659,.535,.36)
  box(o,c,[0,0,.201],[.957,.692,.398],.077)
  box(o,milk,[0,0,.371],[1,.732,.106],.041)
  box(o,'#78513e',[0,0,.424],[.886,.605,.043],.021)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    ball(o,['#b1cb4e','#82ac4e','#569357'][i%3],[.294*cos(a),.157*sin(a),.551+i%3*.032],[.096,.088,.24],0,[0,.746,i*PI/6,'ZYX'])
  }
  for(let i=-1;i<=1;i++){
    const x=.296*i,z=.868-(i?i<0?.091:.157:0)
    b.tube(o,'#79a157',[x,0,.634],.021,.409)
    for(let j=0;j<5;j++)ball(o,i?pink:milk,[x+.086*cos(j*PI*.4),-.109,z+.086*sin(j*PI*.4)],.067)
    ball(o,gold,[x,-.148,z],.058)
  }
}

function carts(b,p){
  const {box,tube,shadow,ball,hose}=b
  for(const [i,c] of [gold,pink,teal].entries()){
    const o=group(p,'带轮收纳箱',-4.358+i*.662,-3.026)
    shadow(o,0,0,.01,.482,.39,.32)
    box(o,c,[0,0,.392],[.623,.585,.547],.084)
    box(o,rubber,[0,0,.639],[.584,.563,.051],.023)
    box(o,c,[0,0,.721],[.635,.594,.128],.059)
    box(o,milk,[0,0,.797],[.262,.171,.034],.015)
    box(o,silver,[0,-.304,.636],[.197,.029,.092],.014,1)
    for(const s of [-1,1]){
      tube(o,rubber,[s*.178,-.246,.11],.104,.118,0,front)
      tube(o,steel,[s*.178,-.311,.11],.051,.024,1,front)
      ball(o,s<0?pink:gold,[s*.096,-.297,.361],.053)
    }
    for(let j=0;j<5;j++)tube(o,rainbow(j/5),[.313,.123*cos(j*1.257),.388+.123*sin(j*1.257)],.049,.022,0,side)
  }
  tube(p,milk,[-4.833,-2.663,.823],.046,1.599)
  tube(p,pink,[-4.833,-2.663,1.569],.343,.149,0,front)
  const spiral=Array.from({length:43},(_,i)=>{
    const t=i*.377,r=.013+i*.0069
    return [-4.833+r*cos(t),-2.734,1.569+r*sin(t)]
  })
  hose(p,milk,spiral,.03,0)
}

function bulbs(b,p,start,end,sag,count){
  const steps=[]
  for(let i=0;i<=count;i++){
    const k=i/count
    const pt=start.map((x,j)=>x+(end[j]-x)*k)
    pt[2]-=4*sag*k*(1-k)
    steps.push(pt)
    if(i>0&&i<count){
      const [x,y,z]=pt
      b.tube(p,brass,[x,y,z-.028],.033,.084,1)
      b.ball(p,lit,[x,y,z-.107],[.069,.069,.086],3)
      halo(p,x,y-.026,z-.103,.458,.461,.549)
    }
  }
  b.hose(p,iron,steps,.012)
}

// 庭院的高度与岛上原有道路、人物脚底对齐。
export function pressYard(b,root,island){
  const {box,tube,ball}=b
  slab(b,root,'#cfa677',[0,0,.154],[10.528,7.32,.307],.825,0,.063)
  slab(b,root,'#ebc69b',[0,0,.304],[10.487,7.279,.076],.802,0,.026)
  const p=group(root,'定型工坊庭院',0,0,.35)
  const tiles=['#f0d1a4','#f4d7b1','#eac8a0','#f5dcb9','#f5d3ae','#f0cdae']
  for(let i=-6;i<=6;i++)for(let j=-4;j<=4;j++){
    if(Math.abs(i)===6&&Math.abs(j)===4)continue
    const under=Math.abs(i-1)<3&&j>=-2&&j<3
    box(p,under?['#c5b0a0','#c7b6a8'][Math.abs(i+j)%2]:tiles[Math.abs(i*31+j*23+i*j*19)%6],
      [i*.802,j*.802,-.044],[.799,.799,.098],.018)
  }
  if(island){
    // 岛上左侧留出平台安放原有的送件员，右侧台阶朝向小路。
    slab(b,root,'#eaca9f',[-2.096,-4.312,.141],[1.184,1.516,.438],.229,0,.052)
    b.shadow(p,-2.048,-4.526,.017,.532,.471,.43)
  }
  const stairX=island?-.033:-.611,stairWidth=island?2.788:3.511
  for(let i=0;i<3;i++)
    box(root,'#efd0a6',[stairX,-4.281+i*.262,.054+i*.056],[stairWidth,.313,.113+i*.112],.036)
  for(const s of [-1,1]){
    box(root,'#eabe8c',[stairX+s*(stairWidth/2+.093),-3.987,.218],[.214,.967,.237],.069,0,[.323,0,0])
    ball(root,gold,[stairX+s*(stairWidth/2+.093),-4.391,.216],.093)
    for(let i=-1;i<=1;i++){
      tube(p,gold,[s*5.021,-2.019+i*.763,.224],.036,.444)
      tube(p,iron,[s*5.021,-2.019+i*.763,.031],.061,.064,1)
      tube(p,gold,[s*5.021,2.009+i*.737,.217],.036,.436)
    }
    for(const y of [-2.019,2.009])tube(p,gold,[s*5.021,y,.444],.042,1.576,0,front)
  }
  annex(b,p)
  showcase(b,p,-3.58,-1.375,1.192,2.463,true)
  showcase(b,p,4.091,-.752,1.343,2.638,false)
  carts(b,p)
  planter(b,p,-1.956,-1.151,pink,.79)
  planter(b,p,-4.316,-.426,pink,.69)
  planter(b,p,-2.376,-3.143,gold,.684)
  planter(b,p,4.006,-2.447,teal,.963)
  planter(b,p,4.128,1.432,pink,.795)
  for(const [i,key] of ['cat','flower','heart','star'].entries()){
    const o=group(p,'已定型的样品',-1.446+i*1.341,-3.046)
    o.rotation.z=[-.09,.094,-.069,.157][i]
    motif(b,o,key,0,0,.085,i===3?.114:.119,false,i!==3)
  }
  tube(p,steel,[-4.958,-2.407,1.116],.036,2.23,1)
  ball(p,gold,[-4.958,-2.407,2.254],.092)
  bulbs(b,p,[-4.958,-2.407,2.21],[-4.292,.052,2.57],.147,6)
  bulbs(b,p,[2.057,-2.001,.529],[3.814,-2.449,.727],.339,6)
  b.shadow(p,.479,0,.01,3.348,2.945,.36)
}
