import * as T from 'three'
import {group,playKit,flat,front,PI,sin,cos,tau,white,lemon,pink,gold} from './play-kit.js'
import {castle} from './play-castle.js'
import {slides} from './play-slide.js'
import {carousel,swing,extras} from './play-rides.js'

// 粉色软垫铺到栅栏内侧。每件设施脚下都有独立的圆形落脚区，弯道在中间留出空地。
function floor(k,p){
  const aqua='#afead9',rose='#ffc5d4',sand='#ffe6cc'
  k.tube(p,rose,[0,0,.015],4.823,.037,1,flat,4.823,96)
  const circles=[
    [-1.657,-2.848,1.152,sand],[-1.657,-2.848,.993,aqua],[-1.657,-2.848,.701,rose],
    [1.779,-2.376,1.752,aqua],[1.779,-2.376,1.608,rose],
    [-3.574,-.75,.887,'#ffadcd'],[-1.271,-.557,.414,aqua],[2.611,1.651,.655,aqua],[3.94,1.378,.537,sand],
    [3.79,-.446,.638,sand]
  ]
  circles.forEach(([x,y,r,c],j)=>k.tube(p,c,[x,y,.034+j*.0006],r,.003,1,flat,r,48))
  const main=new T.Shape()
  main.moveTo(-2.804,3.297)
  main.bezierCurveTo(-3.674,2.886,-3.69,1.311,-2.454,.744)
  main.bezierCurveTo(-1.766,.45,-.462,.502,.558,.562)
  main.bezierCurveTo(1.213,.647,1.357,1.869,1.157,2.968)
  main.bezierCurveTo(.954,3.885,-1.45,3.954,-2.804,3.297)
  k.shape(p,aqua,main,0,0,.037,.005,1,flat)
  if(k.compact)return
  const path=new T.Shape()
  path.moveTo(-1.361,-1.325)
  path.bezierCurveTo(-.616,-1.487,-.112,-1.149,.863,-.991)
  path.bezierCurveTo(.359,-1.673,-.024,-2.837,.199,-3.584)
  path.bezierCurveTo(.597,-4.289,1.381,-4.054,1.744,-4.279)
  path.bezierCurveTo(.675,-4.764,-1.052,-4.514,-1.636,-4.072)
  path.bezierCurveTo(-.011,-3.554,-.507,-1.727,-1.361,-1.325)
  k.shape(p,aqua,path,0,0,.043,.002,1,flat)
  // 把少量小花排在色块接缝附近，花蕊有微微隆起的高光。
  for(const [x,y] of [[-2.756,-1.625],[-2.468,-1.893],[-2.995,.505],[-.282,-.545],[-.04,-.723],[.719,.33],[.583,.122],[.994,.021],[3.175,-.66],[3.522,2.183],[-.522,-4.233]]){
    for(let i=0;i<5;i++){
      const a=i*tau/5
      k.ball(p,i%2?white:lemon,[x+.051*cos(a),y+.051*sin(a),.054],[.035,.032,.015])
    }
    k.ball(p,gold,[x,y,.067],[.031,.031,.026])
  }
}

export function createPlayground(compact=false){
  const root=group(null,'彩虹游乐场')
  const k=playKit(compact)
  floor(k,root)
  const house=castle(k,root)
  const slide=slides(k,root),ride=carousel(k,root),seats=swing(k,root),other=extras(k,root)
  const spots=[
    {key:'slide',p:[1.986,.305,.956],object:slide.root},
    {key:'carousel',p:[-1.657,-2.848,.605],object:ride.root},
    {key:'swing',p:[-3.574,-.75,.675],object:seats.root},
    {key:'balls',p:[1.779,-2.376,.238],object:slide.pool}
  ]
  const last={slide:-100,carousel:-100,swing:-100,balls:-100}
  let clock=0
  function play(key){
    if(!Object.hasOwn(last,key))return false
    last[key]=clock
    return true
  }
  function update(t=0){
    clock=t
    slide.update(t-last.slide,t-last.balls)
    ride.update(t,t-last.carousel)
    seats.update(t,t-last.swing)
    other(t)
  }
  k.bake()
  house.traverse(m=>{if(m.isMesh)m.name='彩虹拼豆城堡 · '+(m.material.roughness===.52?'拼豆外墙':'装饰')})
  update(0)
  return {root,update,play,spots}
}
