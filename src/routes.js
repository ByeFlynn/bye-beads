// 道路来自 Blender 原工程的草莓环路，车辆与步行共用。
export const nodes=[],stops={}
const edges=[]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
// 相邻路标双向连通。
function link(a,b){edges[a].push(b);edges[b].push(a)}
// 新路标可选接在上一段路后面。
function node(x,y,prev){
  const i=nodes.push([x,y])-1
  edges.push([])
  if(prev!=null)link(prev,i)
  return i
}
for(let i=0;i<100;i++){
  const a=i*Math.PI*.02
  node(3.26*Math.cos(a),3.26*Math.sin(a),i?i-1:null)
}
link(99,0)
// 按贝塞尔曲线细分岔路。
function branch(i,b,c,d){
  const a=nodes[i],list=[i]
  for(let j=1;j<=36;j++){
    const t=j/36,s=1-t
    const point=a.map((v,k)=>s**3*v+3*s*s*t*b[k]+3*s*t*t*c[k]+t**3*d[k])
    i=node(...point,i);list.push(i)
  }
  return list
}
const west=branch(50,[-6.34,.083],[-9.84,-.47],[-11.85,-.782])
const east=branch(0,[8.1,-.39],[9.67,-.583],[11.875,-.25])
const south=branch(70,[-1.26,-4.451],[-1.58,-6.344],[-1.971,-7.462])
const north=branch(25,[.012,5.108],[.149,7.51],[.428,9.863])
const left=branch(south[36],[-2.92,-7.528],[-4.225,-8.877],[-5.251,-6.628])
const right=branch(south[36],[-.814,-7.368],[1.437,-7.905],[3.548,-6.855])
Object.assign(stops,{studio:left[36],press:right[32],sorter:9,shop:40,plaza:23,arch:north[15],red:west[7],blue:east[14],guide:76})
// 每次只找当前出发点到目的地之间的最短路。
export function route(from,to){
  const costs=nodes.map(()=>Infinity),prev=[],open=new Set([from])
  costs[from]=0
  while(open.size){
    let next
    for(const i of open)if(next==null||costs[i]<costs[next])next=i
    open.delete(next)
    if(next===to)break
    for(const i of edges[next]){
      const d=costs[next]+dist(nodes[i],nodes[next])
      if(d<costs[i]){costs[i]=d;prev[i]=next;open.add(i)}
    }
  }
  const path=[]
  for(let i=to;i!=null;i=prev[i])path.unshift(i)
  return {path,length:costs[to]}
}

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const blend=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
const direction=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const angleDiff=a=>Math.atan2(Math.sin(a),Math.cos(a))
// 把当前点投影到最近的实际路段，改目标时不用跳回上一个路标。
function fromPosition(pos,at,to){
  if(dist(pos,nodes[at])<.00001)return route(at,to).path
  let near=Infinity,first=at,last=at
  for(let i=0;i<nodes.length;i++){
    const p=nodes[i]
    for(const j of edges[i]){
      if(j<i)continue
      const q=nodes[j],dx=q[0]-p[0],dy=q[1]-p[1]
      const t=clamp(((pos[0]-p[0])*dx+(pos[1]-p[1])*dy)/(dx*dx+dy*dy),0,1)
      const d=dist(pos,blend(p,q,t))
      if(d<near){near=d;first=i;last=j}
    }
  }
  const a=route(first,to),b=route(last,to)
  return dist(pos,nodes[first])+a.length<=dist(pos,nodes[last])+b.length?a.path:b.path
}

// 用实际米数查找两个采样点之间的位置，不按路标个数估计进度。
function locate(steps,s){
  let lo=0,hi=steps.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(steps[mid].s<=s)lo=mid
    else hi=mid
  }
  const a=steps[lo],b=steps[hi],t=clamp((s-a.s)/(b.s-a.s),0,1)
  return {p:blend(a.p,b.p,t),at:t<.5?a.at:b.at,v2:a.v2+(b.v2-a.v2)*t}
}

// 平滑的是同一条粉路上的相邻点，交叉口只切掉很短的一段尖角。
function track(pos,at,to,vehicle,brake){
  const path=fromPosition(pos,at,to)
  const raw=[{p:pos,s:0,at,v2:0}]
  for(const id of path){
    const a=raw[raw.length-1],d=dist(a.p,nodes[id])
    if(d>.00001)raw.push({p:nodes[id],s:a.s+d,at:id,v2:0})
  }
  if(raw.length===1)return null
  const length=raw[raw.length-1].s,steps=[],n=Math.max(4,Math.ceil(length/.055))
  const radius=vehicle?.94:.65
  for(let i=0;i<=n;i++){
    const s=length*i/n,center=locate(raw,s)
    const r=Math.min(radius,s,length-s)
    const p=center.p.slice()
    for(let k=1;k<=6;k++){
      const a=locate(raw,s-r*k/6).p,b=locate(raw,s+r*k/6).p
      // 中心权重大些，避免贴着路边走。
      const w=(7-k)/49
      p[0]+=(a[0]+b[0]-2*center.p[0])*w
      p[1]+=(a[1]+b[1]-2*center.p[1])*w
    }
    const prev=steps[steps.length-1]
    if(!prev||dist(p,prev.p)>.000001)steps.push({p,s:prev?prev.s+dist(p,prev.p):0,at:center.at,v2:0})
  }
  const end=steps[steps.length-1].s
  // 根据弯度限速，再从终点向前推算每段的安全刹车距离。
  for(let i=steps.length-2;i>=0;i--){
    const current=steps[i],next=steps[i+1],s=current.s
    const a=locate(steps,Math.max(0,s-.15)).p,b=locate(steps,Math.min(end,s+.15)).p
    let curve=0
    if(i&&dist(a,current.p)>.001&&dist(current.p,b)>.001){
      curve=Math.abs(angleDiff(direction(current.p,b)-direction(a,current.p)))*2/(dist(a,current.p)+dist(current.p,b))
    }
    const limit=(vehicle?7.8:5.9)/Math.max(.001,curve)
    current.v2=Math.min(limit,next.v2+2*brake*.94*(next.s-s))
  }
  return {steps,end,to}
}

// 小人和两种车都用“秒、米、弧度”。朝向连续累加，跨过正负 π 也不反跳。
export function traveller(start,kind=0){
  const vehicle=kind!==0,accel=vehicle?7.8:6.65,brake=vehicle?9.6:8.1
  const spin=vehicle?4.35:5.5
  let at=start,pos=nodes[at].slice(),angle=kind===1?Math.PI/2:kind===2?-Math.PI/2:0
  let speed=0,distance=0,turn=0,s=0,road=null,done=null,pending=null,offset=0,wanted=0
  let center=pos,normal=angle,lean=0,axis=0
  // 当前位置朝前看一小段，提前顺着弧线打方向。
  function heading(r,m){
    const a=locate(r.steps,Math.max(0,m-.071)).p
    const b=locate(r.steps,Math.min(r.end,m+.118+speed*.12)).p
    return direction(a,b)
  }
  // 中途换方向时保留车速，只有大角度掉头才先沿原路刹停。
  function move(to,cb){
    if(!nodes[to])return
    if(lean){center=pos;lean=0}
    done=cb
    if(road?.to===to){pending=null;return}
    const plan=track(center,at,to,vehicle,brake)
    if(road&&speed>.03&&(!plan||plan.end<speed*speed/(2*brake)||Math.abs(angleDiff(heading(plan,0)-angle))>.62)){
      pending=to;return
    }
    pending=null;road=plan;s=0
    if(!road){
      at=to;speed=0;turn=0
      const fn=done;done=null;fn?.()
    }
  }
  // 朝向先加速，再按剩余转角收住，起步时不横着滑。
  function steer(goal,dt){
    const error=angleDiff(goal-angle)
    const steerRate=vehicle?31:45
    const allowed=Math.min(spin,Math.sqrt(1.65*steerRate*Math.abs(error)))
    const target=clamp(error*13,-allowed,allowed)
    turn+=clamp(target-turn,-steerRate*dt,steerRate*dt)
    angle+=turn*dt
  }
  // 接近其他人时轻靠道路一侧，路口的转弯本身仍沿中心线计算。
  function yieldSide(target){wanted=target}
  // 站在路中的小向导会退到路肩，等车经过后回到原地。
  function stepAside(dt,car){
    if(vehicle)return
    if(road){
      wanted=car?(Math.cos(car.angle-angle)>0?.259:-.259):0
      return
    }
    if(car&&lean<.001){
      const line=direction(nodes[at],nodes[edges[at][0]])
      axis=line+(Math.cos(line-car.angle)>0?0:Math.PI)
    }
    const before=lean,limit=car?.311:0
    lean+=clamp(limit-lean,-dt*1.27,dt*1.27)
    if(before===lean)return
    pos=[center[0]+lean*Math.cos(axis),center[1]+lean*Math.sin(axis)]
    distance+=Math.abs(lean-before)
  }
  // 更新一小步，低帧率时也不跨过终点或突然旋转。
  function advance(dt,maxSpeed){
    const prev=pos
    const goal=heading(road,s)
    steer(goal,dt)
    const remain=road.end-s
    const error=Math.abs(angleDiff(goal-angle))
    const align=clamp((.40+Math.min(.43,speed*.18)-error)/.34,0,1)
    const cap=Math.sqrt(Math.max(0,locate(road.steps,s).v2))
    // 提前一个积分步看制动速度，最后几厘米也能把车稳稳停住。
    const safe=Math.max(cap*.31,cap-brake*.94*dt)
    const wish=pending!=null?0:Math.min(maxSpeed,safe)*align
    const next=speed+clamp(wish-speed,-brake*dt,accel*dt)
    const ds=Math.min(remain,(speed+next)*.5*dt)
    s+=ds;speed=next
    const point=locate(road.steps,s)
    center=point.p;at=point.at
    const tangent=heading(road,s)
    normal+=angleDiff(tangent-normal)*Math.min(1,dt*9)
    const space=Math.max(.074,.35-dist(center,nodes[at]))
    const lateral=clamp(wanted,-space,space)*clamp((road.end-s)/.78,0,1)
    offset+=clamp(lateral-offset,-dt*.77,dt*.77)
    pos=[center[0]+offset*Math.cos(normal),center[1]+offset*Math.sin(normal)]
    distance+=dist(prev,pos)
    if(pending!=null&&(speed<=.001||s>=road.end)){
      const target=pending;pending=null;road=null;speed=0
      move(target,done);return
    }
    if(s<road.end-.000001)return
    speed=0
    if(Math.abs(offset)>.001||Math.abs(turn)>.048||error>.016)return
    at=road.to;pos=center=nodes[at].slice();turn=0;road=null;offset=wanted=0
    const fn=done;done=null;fn?.()
  }
  // 每次按最多 1/100 秒积分，单帧回调不会重复触发。
  function tick(dt,maxSpeed=vehicle?4.2:3.3){
    if(!(dt>0)||!Number.isFinite(dt)||!road)return
    const n=Math.ceil(dt*100),step=dt/n
    for(let i=0;i<n&&road;i++)advance(step,Math.max(0,maxSpeed))
  }
  // 让车队在合流前知道谁正走在自己的前面。
  function ahead(meters){
    return road?locate(road.steps,Math.min(road.end,s+meters)).p:pos
  }
  return {move,tick,ahead,yieldSide,stepAside,get at(){return at},get pos(){return pos},get angle(){return angle},
    get speed(){return speed},get distance(){return distance},get turn(){return turn},get moving(){return !!road}}
}

const loadTime=.94,unloadTime=.91
const ease=t=>t*t*(3-2*t)
// 两辆车在工坊接力时，一辆停在门口，另一辆靠弯道后方。
function bay(type,site,hero){
  if(site==='studio')return type===1?left[22]:left[31]
  const n=stops[site]
  if(hero&&dist(hero.pos,nodes[n])<.72){
    if(site==='sorter')return 5
    if(site==='shop')return 44
    if(site==='press')return right[27]
  }
  return n
}

// 车辆各有独立的任务和装卸时间，等待交接时不会提前装车。
export function fleet(api,hero=null){
  const queue=[]
  const trucks=['red','blue'].map((key,i)=>({key,name:i?'薄荷号':'樱桃号',type:i+1,body:traveller(stops[key],i+1),phase:'空闲',job:null,wait:0,load:0}))
  // 允许取货时才启动装载计时。
  function beginLoad(t){
    if(t.job.canLeave&&!t.job.canLeave()){t.phase='等待装货';return}
    t.phase='装货中';t.wait=loadTime;api.sound('unload')
  }
  // 交给离提货点最近的同型空车。
  function assign(){
    for(const j of [...queue]){
      const idle=trucks.filter(t=>t.type===j.type&&t.phase==='空闲')
      const t=idle.sort((a,b)=>route(a.body.at,j.from).length-route(b.body.at,j.from).length)[0]
      if(!t)continue
      queue.splice(queue.indexOf(j),1)
      t.job=j;t.phase='前往装货点'
      t.body.move(bay(t.type,j.src,hero),()=>beginLoad(t))
    }
  }
  // 同向且取货条件一致的请求合并装车。
  function add(type,src,dest,goods,cb,canLeave){
    const from=stops[src],to=stops[dest]
    const jobs=trucks.filter(t=>['前往装货点','等待装货','装货中'].includes(t.phase)).map(t=>t.job).concat(queue)
    const old=jobs.find(j=>j.type===type&&j.from===from&&j.to===to&&j.canLeave===canLeave)
    if(old){old.callbacks.push(cb);return}
    queue.push({type,from,to,src,dest,goods,callbacks:[cb],canLeave});assign()
  }
  // 同向跟车时保留间距；迎面交会时各自向右靠。
  function cruise(t,limit){
    const a=t.body,b=trucks[2-t.type].body
    let side=0
    const close=dist(a.pos,b.pos)
    if(close<3&&a.moving){
      const ahead=dist(a.ahead(.42),b.pos)<close-.08
      const other=dist(b.ahead(.42),a.pos)<close-.08
      if(ahead&&other||ahead&&!b.moving){
        side=-.226;limit=Math.min(limit,2.35)
      }else if(ahead&&b.moving){
        limit=Math.min(limit,Math.max(0,(close-.99)*2.6)+b.speed*.68)
      }
    }
    if(hero){
      const d=dist(a.pos,hero.pos)
      if(d<1.74&&a.moving){
        side=-.217;limit=Math.min(limit,2.42+.6*d)
      }
    }
    a.yieldSide(side)
    return limit
  }
  // 装卸期间用平滑曲线给出货物高度，回到泊位后才重新接活。
  function tick(dt,maxSpeed=4.2){
    if(!(dt>0)||!Number.isFinite(dt))return
    if(hero){
      const peer=trucks.find(t=>(t.body.moving||hero.moving)&&dist(t.body.pos,hero.pos)<1.74)
      hero.stepAside?.(dt,peer?.body)
    }
    const limits=trucks.map(t=>cruise(t,maxSpeed))
    for(const [i,t] of trucks.entries()){
      if(t.body.moving){t.body.tick(dt,limits[i]);continue}
      if(t.phase==='等待装货'){beginLoad(t);continue}
      if(t.wait<=0)continue
      t.wait=Math.max(0,t.wait-dt)
      if(t.phase==='装货中')t.load=ease(1-t.wait/loadTime)
      if(t.phase==='卸货中')t.load=ease(t.wait/unloadTime)
      if(t.wait>0)continue
      if(t.phase==='装货中'){
        t.phase='运输中';api.sound('truck')
        t.body.move(bay(t.type,t.job.dest,hero),()=>{t.phase='到达卸货点';t.wait=.14})
      }else if(t.phase==='到达卸货点'){
        t.phase='卸货中';t.wait=unloadTime;api.sound('unload')
      }else{
        const j=t.job
        t.phase='返回泊位';t.job=null
        t.body.move(stops[t.key],()=>{t.phase='空闲';assign()})
        for(const fn of j.callbacks)fn?.()
      }
    }
  }
  return {trucks,queue,add,tick}
}
