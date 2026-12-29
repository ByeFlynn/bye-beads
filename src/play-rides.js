import * as T from 'three'
import {group,flat,front,side,PI,sin,cos,tau,white,ivory,gold,peach,lemon,cherry,pink,plum,sky,blue,mint,grass,wood,spectrum} from './play-kit.js'
import {rider} from './play-riders.js'

// 相邻扇面交替拼成伞，弧形边缘在每根伞骨之间略微下垂。
function canopy(k,p,x,y,z,r,h,colors,n){
  const slices=k.compact?2:6
  for(let i=0;i<n;i++){
    const vertices=[],indices=[]
    for(let j=0;j<=slices;j++){
      const t=j/slices,a=(i+t)*tau/n,u=cos(a),v=sin(a)
      for(let m=0;m<=3;m++){
        const d=r*m/3
        vertices.push(d*u,d*v,h*(1-m/3)**.794-.023*(m/3)**3*sin(PI*t))
        if(j<slices&&m<3){
          const a=j*4+m
          indices.push(a,a+1,a+4,a+1,a+5,a+4)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals()
    k.add(p,g,colors[i%colors.length],[x,y,z],flat,k.compact?0:1)
    g.dispose()
    const a=i*tau/n
    if(!k.compact)k.hose(p,ivory,[[x,y,z+h],[x+r*.667*cos(a),y+r*.667*sin(a),z+.416*h],[x+r*cos(a),y+r*sin(a),z]],.009)
  }
  k.tube(p,ivory,[x,y,z-.021],r*.963,.021,0,flat,r*.931,36)
  k.ring(p,ivory,[x,y,z-.019],r*.966,.017)
  k.ball(p,gold,[x,y,z+h+.031],.045)
}

// 木马朝局部 -X 奔跑，前腿抬起，马尾和鬃毛用一串渐小的椭球表现。
function horse(k,p,x,y,z,size,colors){
  const {ball,bar}=k
  const [mane,saddle]=colors
  const at=(u,v,d)=>[x+u*size,y+v*size,z+d*size]
  const sphere=(c,pos,r,rot=flat)=>ball(p,c,at(...pos),r.map(v=>v*size),0,rot)
  const leg=(a,b,c,r)=>bar(p,c,at(...a),at(...b),r*size)
  sphere(white,[0,0,.018],[.131,.063,.072])
  sphere(white,[-.101,0,.095],[.059,.053,.092],[0,-.36,0])
  sphere(white,[-.149,0,.154],[.068,.061,.065])
  sphere('#ffdec5',[-.202,0,.126],[.047,.046,.037])
  sphere(saddle,[.005,0,.071],[.066,.071,.033])
  sphere(mane,[.146,0,-.014],[.087,.03,.038],[0,.735,0])
  if(!k.compact)for(let i=0;i<4;i++){
    sphere(mane,[-.103+.018*i,0,.187-.033*i],[.034,.049,.03])
  }
  for(const s of [-1,1]){
    const shift=.052*s
    sphere(white,[-.122,s*.034,.208],[.014,.016,.031],[0,.346,0])
    sphere('#482c3c',[-.17,s*.058,.16],[.01,.008,.013])
    if(!k.compact){
      sphere(white,[-.173,s*.065,.165],[.003,.003,.004])
      sphere('#8c5343',[-.228,s*.032,.133],[.009,.004,.006])
      leg([-.115,s*.054,.102],[-.169,s*.061,.134],saddle,.006)
      leg([-.17,s*.059,.132],[-.039,s*.063,.046],gold,.004)
      sphere(gold,[-.117,s*.055,.106],[.012,.009,.011])
    }
    for(const d of [-1,1]){
      const knee=[d*.085+shift,s*.037,-.057],foot=[d*.125+shift,s*.038,-.108+s*d*.023]
      leg([d*.079,s*.037,.017],knee,white,.027)
      leg(knee,foot,white,.018)
      sphere(wood,foot,[.025,.021,.021])
    }
  }
}

// 静态底台与转盘分开，马匹相位错开，杆件与伞面随转盘一起转。
export function carousel(k,root){
  const base=group(root,'旋转木马',-1.657,-2.848,.049)
  const ride=group(base,'木马转盘')
  const {tube,ball,ring}=k
  k.shadow(base,0,0,.019,.711,.692,.257)
  tube(base,cherry,[0,0,.043],.512,.118,1,flat,.512,36)
  tube(base,mint,[0,0,.123],.488,.07,1,flat,.488,36)
  ring(base,lemon,[0,0,.106],.483,.021)
  tube(ride,white,[0,0,.184],.51,.061,1,flat,.509,36)
  tube(ride,sky,[0,0,.493],.091,.611,1)
  for(const z of [.234,.735])tube(ride,gold,[0,0,z],.13,.059)
  const horses=[]
  for(let i=0;i<4;i++){
    const a=i*PI*.5
    const p=group(ride,'跃动木马',.326*sin(a),-.326*cos(a),.427);p.rotation.z=a
    tube(ride,gold,[p.position.x,p.position.y,.502],.017,.655)
    horse(k,p,0,0,0,1,[[wood,cherry],[peach,mint],[blue,gold],[pink,blue]][i])
    horses.push(p)
  }
  canopy(k,ride,0,0,.866,.535,.247,[blue,white,lemon,cherry,white,sky],18)
  tube(ride,lemon,[0,0,.805],.524,.101,1,flat,.526,36)
  ring(ride,white,[0,0,.761],.52,.018)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    ball(ride,i%2?pink:mint,[.531*sin(a),.531*cos(a),.816],.034)
    if(!k.compact)ball(base,i%2?gold:ivory,[.485*sin(a),.485*cos(a),.138],.027)
  }
  function update(time,elapsed){
    const t=Math.max(0,Math.min(1,elapsed/5.538)),angle=time*.273+tau*1.5*t*t*(3-2*t)
    ride.rotation.z=-angle
    for(let i=0;i<horses.length;i++)horses[i].position.z=.426+.052*sin(3.013*angle+i*PI/2)
  }
  return {root:base,update}
}

// 横杆下两根吊绳和座椅共用旋转轴，小朋友的手始终抓在绳上。
export function swing(k,root){
  const base=group(root,'彩豆双人秋千',-3.574,-.75,.055)
  base.rotation.z=-.083
  const {ball,tube,bar,box}=k
  for(const s of [-1,1]){
    const x=.518*s
    for(const v of [-1,1]){
      bar(base,v<0?lemon:grass,[x,.012,1.031],[x,v*.336,.016],.023)
      ball(base,peach,[x,v*.336,.052],[.038,.039,.057])
    }
    ball(base,blue,[x,0,1.048],.048)
  }
  tube(base,gold,[0,0,1.048],.027,1.051,0,side)
  for(let j=0;j<12;j++)tube(base,spectrum[j%9],[(j-5.5)*.081,0,1.048],.032,.074,0,side)
  const seats=[]
  for(const s of [-1,1]){
    const p=group(base,'摇摆座椅',s*.233,0,1.047)
    for(const u of [-1,1]){
      bar(p,ivory,[u*.16,0,0],[u*.16,0,-.746],.008)
      ball(p,peach,[u*.16,0,-.707],.021)
      ball(p,wood,[u*.16,0,-.023],.02)
    }
    box(p,gold,[0,0,-.736],[.329,.194,.041],.019)
    box(p,s<0?cherry:sky,[0,.081,-.639],[.262,.038,.16],.018)
    seats.push(p)
  }
  const child=k.compact?null:rider(k,seats[0],0,'swing')
  if(child)child.root.position.set(0,0,-.712)
  function update(t,elapsed){
    const amp=elapsed<0||elapsed>7?0:sin(Math.min(1,elapsed/.951)*PI*.5)*(1-elapsed/7)
    seats[0].rotation.x=(.175+.803*amp)*sin(t*3.067)
    seats[1].rotation.x=(.117+.375*amp)*sin(t*3.397+.43)
    child?.move(t)
  }
  return {root:base,update}
}

// 小摇马、爬网、太阳伞、玩具车分布在垫子空白处，避开主滑道。
export function extras(k,root){
  const {box,tube,bar,ball,ring}=k
  const p=group(root,'草莓游乐角')
  const x=3.94,y=1.378
  canopy(k,p,x,y,.813,.451,.172,[pink,white,plum,mint,white,lemon],12)
  tube(p,wood,[x,y,.429],.017,.852)
  tube(p,gold,[x,y,.227],.238,.047)
  tube(p,ivory,[x,y,.145],.057,.189)
  if(!k.compact){
    tube(p,peach,[x+.107,y-.057,.309],.036,.112)
    bar(p,cherry,[x+.107,y-.057,.329],[x+.118,y-.077,.423],.008)
    ball(p,white,[x-.11,y-.063,.265],[.063,.041,.015])
  }
  for(const s of [-1,1]){
    const u=3.825+s*.22
    for(const v of [-1,1])bar(p,s===v?grass:peach,[u,-.446+v*.396,.04],[u,-.446,.665],.021)
    ball(p,lemon,[u,-.446,.661],.032)
  }
  for(const v of [-1,1]){
    for(let i=0;i<8;i++){
      const t=i/7
      tube(p,i%2?sky:mint,[3.825,-.446+v*.396*t,.665-.608*t],.015,.45,0,side)
    }
    if(!k.compact)for(let i=-1;i<=1;i++)bar(p,white,[3.825+.097*i,-.446,.655],[3.825+.097*i,-.446+.395*v,.056],.009)
  }
  const horseSeat=group(p,'弹簧木马',-1.271,-.557,.274)
  for(const s of [-1,1]){
    tube(p,wood,[-1.271+s*.126,-.557,.064],.066,.058)
    tube(p,blue,[-1.271+s*.126,-.557,.155],.032,.18)
    if(!k.compact)for(let i=0;i<4;i++)ring(p,i%2?peach:gold,[-1.271+s*.126,-.557,.112+i*.036],.046,.015,flat,0,12)
  }
  horse(k,horseSeat,0,0,.034,1.568,[wood,cherry])
  for(const [u,v,c] of [[-3.114,.141,gold],[3.569,-2.29,lemon]]){
    box(p,c,[u,v,.221],[.209,.191,.051],.025)
    box(p,c,[u,v+.093,.302],[.209,.058,.17],.028)
    for(const s of [-1,1])for(const t of [-1,1])tube(p,wood,[u+s*.067,v+t*.061,.122],.016,.152)
  }
  box(p,blue,[2.982,.029,.13],[.321,.152,.105],.04)
  box(p,sky,[3.061,.029,.222],[.153,.132,.127],.045)
  for(const s of [-1,1])for(const t of [-1,1])tube(p,gold,[2.982+s*.104,.029+t*.083,.098],.042,.023,0,front)
  const kids=[]
  if(!k.compact)for(const [i,u,v,angle] of [[0,-.364,-3.843,.45],[1,-2.202,.483,.726],[2,-.749,.447,-.067]]){
    const kid=rider(k,p,i)
    kid.root.position.set(u,v,.058);kid.root.rotation.z=angle
    k.shadow(p,u,v,.054,.162,.116,.215)
    kids.push(kid)
  }
  return time=>{
    horseSeat.rotation.y=.092*sin(time*2.92)
    kids.forEach(c=>c.move(time))
  }
}
