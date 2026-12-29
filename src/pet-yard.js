import * as T from 'three'
import {group} from './model-kit.js'
import {paw} from './pet-house.js'

const {sin,cos,PI}=Math,tau=PI*2
const mint='#71D7C0',ivory='#FFF8DB',pink='#FF9EAD',coral='#FF7160',gold='#FFBD4A',oak='#C97443'

// 沿样条线法向铺石路，交错的粉爪印顺着弯道走到台阶前。
function path(b,p,compact){
  const curve=new T.CatmullRomCurve3([
    [.567,-1.586],[.683,-2.017],[.691,-2.487],[.337,-3.33],[-.256,-3.995],[-.798,-4.236]
  ].map(([x,y])=>new T.Vector3(x,y,.021)))
  const n=compact?18:56,vs=[],idx=[]
  for(let i=0;i<=n;i++){
    const u=i/n,v=curve.getPointAt(u),t=curve.getTangentAt(u)
    const w=.486*(u<.851?1:Math.sqrt(Math.max(0,1-((u-.851)/.149)**2)))
    for(const f of [-1,-.951,.951,1])vs.push(v.x+t.y*f*w,v.y-t.x*f*w,Math.abs(f)===1?.004:.029)
    if(i===0)continue
    for(let k=0;k<3;k++){
      const j=i*4+k
      idx.push(j-4,j-3,j+1,j-4,j+1,j)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(idx);g.computeVertexNormals()
  b.add(p,g,'#FFD8B5',[0,0,0]);g.dispose()
  for(let j=0;j<8;j++){
    const u=(j+.56)/9,v=curve.getPointAt(u),t=curve.getTangentAt(u)
    const s=j%2?1:-1
    paw(b,p,v.x+s*t.y*.172,v.y-s*t.x*.172,.035,.212,pink,Math.atan2(t.x,-t.y)+s*.181)
  }
}

// 奶油花盆和多肉种在门边和屋角，绿叶围成一圈。
function plant(b,p,x,y,r,flower=false){
  b.shadow(p,x,y,.011,r*1.585,r*1.541,.22)
  b.tube(p,'#ED8B85',[x,y,r*.491],r*.754,r*.963,0,undefined,r)
  b.ring(p,'#FFB9AD',[x,y,r*.935],r,.106*r,0)
  b.tube(p,'#935331',[x,y,r*.956],r*.936,.019)
  for(let i=0;i<7;i++){
    const a=i*2.397,k=i<5?.594:.21
    b.ball(p,['#5DA059','#B4CF5A','#7CBC68'][i%3],[x+k*r*cos(a),y+k*r*sin(a),r*(i<5?1.219:1.391)],
      [r*.279,r*.218,r*.641],0,[0,i<5?.961:.325,a,'ZYX'])
  }
  if(flower){
    for(let j=0;j<5;j++)b.ball(p,ivory,[x+.051*cos(j*tau/5),y+.051*sin(j*tau/5),r*2.032],.038)
    b.ball(p,gold,[x,y,r*2.073],.036)
  }
}

// 每片伞布按同心圆逐圈压弯，顶珠和伞脚固定在同一根木杆上。
function parasol(b,p){
  const x=2.411,y=-1.233
  b.shadow(p,x+.098,y+.08,.009,.616,.476,.148)
  b.tube(p,oak,[x,y,.5],.029,1.013)
  b.tube(p,'#DC7763',[x,y,.042],.097,.079)
  for(let j=0;j<12;j++){
    const a=j*tau/12
    const vs=[],tri=[]
    for(let i=0;i<=6;i++)for(let k=0;k<=4;k++){
      const r=Math.min(1,i/5),angle=a+k/4*tau/12
      vs.push(.516*r*cos(angle),.516*r*sin(angle),1.126-.162*r*r-.053*r+(k===0||k===4?.009*r:0)-(i===6?.06:0))
      if(i*k>0){
        const n=i*5+k
        tri.push(n-6,n-1,n,n-6,n,n-5)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setIndex(tri);g.computeVertexNormals()
    b.add(p,g,[pink,ivory,'#FFD6C7',ivory][j%4],[x,y,0]);g.dispose()
  }
  b.ball(p,gold,[x,y,1.142],.047)
}

export const bowl=[3.576,-.47],slideX=-3.123
export const slideZ=t=>.096+.605*(1+cos(t*PI))*.5
export const slideY=t=>-.692-t*1.238

// 让滑道和小猫取同一截面的高度，入口与末端都自然放缓。
function slide(b,p,compact){
  const x=slideX,n=compact?9:24
  const side=new T.Shape(),path=[]
  for(let i=0;i<=n;i++){
    const t=i/n,y=slideY(t),z=slideZ(t)
    if(i)side.lineTo(y,z)
    else side.moveTo(y,z)
    path.push([x,y,z+.058])
  }
  for(let i=n;i>=0;i--)side.lineTo(slideY(i/n),slideZ(i/n)-.082)
  side.closePath()
  const g=new T.ExtrudeGeometry(side,{depth:.472,bevelThickness:.018,bevelSize:.016,bevelSegments:2})
  b.add(p,g,mint,[x-.236,0,0],[PI/2,0,PI/2,'ZYX']);g.dispose()
  b.shadow(p,x,-1.156,.01,.467,1.082,.268)
  for(const s of [-1,1]){
    const a=x+s*.248
    const rail=path.filter((_,j)=>j%3===0).map(([,y,z])=>[a,y,z])
    rail.unshift([a,-.154,.071],[a,-.522,.706])
    b.hose(p,pink,rail,.066,0)
    b.ball(p,pink,rail.at(-1),.066)
  }
  for(let j=0;j<3;j++)b.box(p,'#FFC7B2',[x,-.247-j*.139,.127+.206*j],[.474,.153,.059],.02)
}

function food(b,p,compact){
  const [x,y]=bowl
  b.shadow(p,x,y,.01,.555,.514,.23)
  b.tube(p,'#88CDE9',[x,y,.046],.428,.093)
  b.tube(p,pink,[x,y,.148],.34,.139,0,undefined,.278)
  b.ring(p,'#FFBDAC',[x,y,.224],.263,.03,0)
  b.tube(p,'#914524',[x,y,.224],.247,.016)
  if(!compact)for(let k=0;k<8;k++)b.ball(p,ivory,[x+.312*cos(tau*k/8),y+.312*sin(tau*k/8),.149],.023)
}

export function petYard(b,p,compact){
  path(b,p,compact)
  slide(b,p,compact);food(b,p,compact)
  const snacks=group(p,'小饼干',...bowl,.228)
  for(let i=0;i<(compact?11:37);i++){
    const r=.213*Math.sqrt(i/(compact?11:37)),a=i*2.4
    b.ball(snacks,['#BD592D','#CF7734','#A6452F'][i%3],[r*cos(a),r*sin(a),(1-r*3.76)*.047],compact?.052:.034)
  }
  const ball=group(p,'绒线小球')
  b.ball(ball,coral,[0,0,0],.127)
  if(!compact)for(let j=0;j<3;j++)b.ring(ball,[ivory,'#FFE08E','#F5AD79'][j],[0,0,0],.123,.009,0,[j*.998,.389,0])
  if(!compact){
    parasol(b,p)
    for(const [x,y,r,f] of [[-1.052,-1.226,.152,1],[-.583,-1.249,.131,1],[1.329,-1.182,.144,0],[-2.193,.761,.207,1],[2.269,1.543,.178,1],[.65,2.562,.197,0]])plant(b,p,x,y,r,f)
    b.ring(p,coral,[-2.994,-2.349,.072],.188,.06,0)
    b.ring(p,'#FFA365',[-2.994,-2.349,.095],.188,.038,0)
  }
  return {ball,snacks}
}
