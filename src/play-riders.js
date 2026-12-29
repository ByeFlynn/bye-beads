import {group,front,PI,sin,cos,white,lemon,gold,cherry,pink,grass,mint,blue,wood} from './play-kit.js'

// 每个孩子有独立的头、双臂和鞋子。坐姿把重心落在坐垫上，两只手分开抓住秋千绳。
export function rider(k,p,style=0,pose='stand'){
  const {ball,tube,bar,hose}=k
  const skin='#ffc497',hair=['#733627','#593229','#7f3926','#a45b30'][style%4]
  const shirt=[cherry,lemon,blue,mint][style%4]
  const sitting=pose!=='stand'
  const base=group(p,'玩耍的小朋友')
  const hips=sitting?.059:.183
  tube(base,shirt,[0,0,hips+.083],.079,.149,0,[0,0,0],.06,14)
  ball(base,'#417bc3',[0,.002,hips],[.084,.065,.058])
  tube(base,white,[0,0,hips+.144],.056,.021)
  ball(base,white,[0,-.071,hips+.103],[.036,.013,.028])
  ball(base,gold,[0,-.083,hips+.104],.014)
  const head=group(base,'笑脸',0,-.011,hips+.272)
  ball(head,hair,[0,.031,.008],[.157,.139,.166])
  ball(head,skin,[0,-.028,-.017],[.135,.128,.132])
  const arms=[]
  for(const s of [-1,1]){
    ball(head,skin,[s*.129,-.045,-.039],[.028,.021,.035])
    ball(head,'#3a2126',[s*.047,-.149,-.024],[.012,.009,.022])
    ball(head,white,[s*.047-.003,-.157,-.016],.0049)
    ball(head,'#fb8670',[s*.086,-.125,-.047],[.024,.008,.013],0,[.13,0,s*.637])
    ball(head,hair,[s*.119,-.028,.037],[.038,.066,.09],0,[0,-s*.319,0])
    if(style%2===0)ball(head,hair,[s*.121,.094,-.042],[.052,.072,.107],0,[0,-s*.19,0])
    else ball(head,hair,[s*.129,.056,.079],.065)
    const arm=group(base,'短袖',s*.056,0,hips+.121)
    const end=pose==='swing'?[s*.103,-.035,.037]:sitting?[s*.068,-.105,.052]:[s*.087,-.033,-.074]
    const mid=end.map(v=>v*.47)
    bar(arm,shirt,[0,0,0],mid,.032)
    bar(arm,skin,mid,end,.019)
    ball(arm,skin,end,[.023,.021,.027])
    arms.push(arm)
    const knee=sitting?[s*.044,-.099,hips]:[s*.049,0,hips-.074]
    const foot=sitting?[s*.047,pose==='swing'?-.108:-.185,pose==='swing'?hips-.068:hips-.004]:[s*.054,-.006,.039]
    bar(base,'#417bc3',[s*.037,0,hips],knee,.04)
    bar(base,skin,knee,foot,.027)
    ball(base,wood,foot,[.038,.052,.032])
    ball(base,white,[foot[0],foot[1]-.004,foot[2]-.022],[.04,.052,.013])
  }
  for(let i=-1;i<=1;i++)ball(head,hair,[i*.049,-.113,.074],[.056,.033,.059],0,[0,i===1?-.61:.65,0])
  ball(head,'#b13e3d',[0,-.144,-.072],[.027,.012,.021])
  hose(head,'#7a292a',[[-.03,-.141,-.061],[0,-.154,-.072],[.03,-.141,-.061]],.005)
  if(style===1||style===3){
    const cap=style===1?pink:grass
    ball(head,cap,[0,.002,.112],[.166,.151,.086])
    ball(head,cap,[0,-.115,.093],[.146,.089,.018])
    ball(head,white,[0,.002,.204],.021)
  }
  function move(t){
    head.rotation.y=.082*sin(t*1.72+style)
    head.rotation.z=sitting?0:.164*sin(t*.952+style)
    if(!sitting){
      arms[1].rotation.y=-.926-.564*sin(t*3.061+style*2.153)
      arms[0].rotation.y=.084+.235*cos(t*2.28+style)
    }
  }
  return {root:base,move}
}
