import {builder,group} from './model-kit.js'

const {sin,cos,PI}=Math
const cream='#fff3d6',mint='#50c7b4',navy='#284c61',brass='#f5ae4d',blue='#63b5ec',coral='#ff7376'
const hues=[coral,'#ff9951','#ffdf56','#95d766',mint,blue,'#a486ea','#fa88b8']
const face=[PI*.5,0,0]

// 以底板中心为原点，夹爪、料斗和输送带继续沿原来轨迹工作。
export function createMillYard(){
  const b=builder(),root=group(null,'彩豆装配台',5.473,4.482,0)
  root.rotation.z=-.405
  // 挡板做成两层釉面，拱起的彩虹灯环绕取豆区。
  for(const x of [-1.74,1.74]){
    b.box(root,navy,[x,2.058,1.3],[.402,.442,2.11],.096)
    b.box(root,mint,[x,2.07,1.776],[.301,.466,1.46],.074)
    b.box(root,brass,[x,2.074,2.58],[.399,.5,.25],.063,1)
  }
  b.box(root,mint,[0,2.191,1.85],[3.56,.247,1.777],.095)
  b.box(root,'#288e94',[0,2.173,2.496],[3.68,.354,.453],.122)
  b.box(root,cream,[0,2.146,2.636],[3.61,.418,.312],.105)
  for(let i=0;i<25;i++){
    b.bean(root,hues[Math.floor(i*8/25)],[.134*(i-12),1.916,2.625],.129,face)
  }
  for(let k=0;k<3;k++){
    const arc=Array.from({length:16},(_,i)=>{
      const a=PI*(.104+.792*i/15)
      return [(1.39-k*.147)*cos(a),2.196,2.379+(1.134-k*.145)*sin(a)]
    })
    b.hose(root,[coral,brass,blue][k],arc,.079,0)
  }
  for(let i=0;i<13;i++){
    const a=.413+i*.193
    b.ball(root,cream,[1.395*cos(a),2.124,2.379+1.143*sin(a)],.046,3)
  }
  const bot=group(root,'豆宝 · 巡视',.064,1.639,1.923)
  b.box(bot,cream,[0,0,0],[1.06,.824,.774],.21)
  b.box(bot,blue,[0,-.292,0],[.995,.292,.592],.129)
  b.box(bot,navy,[0,-.381,.012],[.883,.211,.463],.099)
  const eyes=group(bot,'豆宝 · 眨眼',0,-.489,.041)
  for(const i of [-1,1]){
    b.tube(bot,brass,[i*.521,0,.02],.179,.146,1,[0,PI/2,0])
    b.tube(bot,mint,[i*.591,0,.02],.122,.043,0,[0,PI/2,0])
    b.ball(eyes,'#e8fffa',[i*.171,0,.0],[.047,.041,.091],3)
    b.ball(bot,coral,[i*.293,-.482,-.036],[.058,.014,.029])
  }
  b.hose(bot,cream,[[-.062,-.487,-.061],[0,-.493,-.089],[.062,-.487,-.061]],.016,0)
  b.tube(bot,brass,[0,0,.45],.031,.194,1)
  b.ball(bot,coral,[0,0,.577],.105)
  // 透明进料塔和右方漏斗用不同色号区分。
  const x=-1.942,y=.624
  b.tube(root,navy,[x,y,1.21],.319,1.64)
  b.tube(root,mint,[x,y,1.688],.355,1.395)
  b.tube(root,cream,[x,y,2.523],.339,1.15,2)
  b.tube(root,brass,[x,y,2.024],.373,.161,1)
  b.tube(root,mint,[x,y,3.084],.381,.15)
  b.ball(root,cream,[x,y,3.151],[.327,.327,.145])
  b.ball(root,brass,[x,y,3.312],.085,1)
  b.hose(root,brass,[[x,y,2.87],[x-.202,.86,2.994],[x-.165,1.513,3.05],[-1.656,2.04,2.75]],.059,1)
  for(let k=0;k<6;k++)for(let i=0;i<8;i++){
    const a=i*PI/4+k*.42
    b.bean(root,hues[(i+2*k)%8],[x+.214*cos(a),y+.215*sin(a),2.182+.137*k],.151,[1.12*sin(a),.93*cos(a),a])
  }
  for(const z of [2.226,2.991])b.ring(root,brass,[1.414,1.627,z],z<2.5?.21:.498,.042)
  // 两侧保险杠、指示条和落豆口，保留正面出料抽屉。
  for(const [u,s] of [[-1.302,-1],[1.804,1]]){
    b.box(root,mint,[u,-1.223,.667],[.777,.434,.644],.126)
    b.box(root,cream,[u,-1.238,.901],[.808,.438,.185],.081)
    b.box(root,navy,[u,-1.44,.628],[.571,.101,.271],.048)
    for(let i=0;i<3;i++)b.ball(root,[coral,brass,cream][i],[u+(i-1)*.154,-1.488,.64],.062,i===2?3:0)
    b.box(root,brass,[u+s*.302,-1.333,1.014],[.104,.154,.049],.022,1)
  }
  b.box(root,cream,[.108,-1.363,.846],[2.225,.211,.238],.068)
  for(let i=0;i<16;i++)b.bean(root,hues[i>>1],[.1+(i-7.5)*.128,-1.463,.85],.123,face)
  b.box(root,mint,[.118,-1.447,.479],[1.492,.153,.327],.068)
  b.box(root,brass,[.118,-1.54,.485],[.871,.106,.099],.042,1)
  b.shadow(root,.15,.16,.24,2.62,2.281,.43)
  b.bake()
  return {root,update(t){
    bot.rotation.z=-.17+.165*sin(t*1.7)
    bot.position.z=1.935+.026*sin(t*3)
    eyes.scale.z=1-.934*Math.pow(Math.max(0,sin(t*1.94)),159)
  }}
}
