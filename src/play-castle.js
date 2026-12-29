import * as T from 'three'
import {group,front,flat,PI,sin,cos,tau,white,ivory,gold,peach,lemon,cherry,pink,plum,sky,blue,mint,grass,wood} from './play-kit.js'

// 拱洞从墙脚贯穿到内侧。每层拱券有不同的半径和进深，门内也能看出彩虹。
function arch(k,p,c,x,y,z,outer,top,inner,rise,d){
  const a=new T.Shape()
  a.moveTo(-outer,0)
  if(top){
    a.lineTo(-outer,top);a.lineTo(outer,top)
  }else{
    a.lineTo(-outer,rise);a.absarc(0,rise,outer,PI,0,true)
  }
  a.lineTo(outer,0);a.lineTo(inner,0);a.lineTo(inner,rise)
  a.absarc(0,rise,inner,0,PI,false);a.lineTo(-inner,0);a.closePath()
  k.shape(p,c,a,x,y+d,z,d)
}

// 真正有孔的拼豆沿拱顶弧长等距排列。
function edge(k,p,c,x,y,z,r,h,d){
  if(k.compact)return
  const n=Math.floor((2*h+PI*r)/d)
  for(let i=0;i<=n;i++){
    const t=(2*h+PI*r)*i/n
    const a=Math.max(0,Math.min(PI,(t-h)/r))
    const u=-r*cos(a),v=t<h?t:t>h+PI*r?2*h+PI*r-t:h+r*sin(a)
    k.bean(p,c,[x+u,y,z+v],d,front)
  }
}

// 尖顶用多层彩色四棱台拼合，圆塔用多边形，所有层共享同一条锥面。
function roof(k,p,x,y,z,r,h,colors,round=false){
  const {tube,box,ball}=k
  const n=round?(k.compact?10:26):4,unit=round?r:r*1.414
  if(round)tube(p,white,[x,y,z-.022],r+.027,.076,1)
  else box(p,white,[x,y,z-.029],[2*r+.061,2*r+.061,.098],.044,1)
  const slices=colors.length
  colors.forEach((c,i)=>{
    const t=i/slices,d=h/slices
    tube(p,c,[x,y,z+h*t+d*.5],unit*(1-.948*t),d+.002,1,[0,0,round?0:PI/4],unit*(1-.948*(t+1/slices)),n)
  })
  if(!k.compact&&!round){
    for(const u of [-1,1])for(const v of [-1,1])k.bar(p,ivory,[x+u*r,y+v*r,z],[x,y,z+h],.015)
  }
  ball(p,gold,[x,y,z+h+.033],.053)
}

// 小窗的蓝色内壁缩进窗台，外圈用奶油色豆子包边。
function windowArch(k,p,x,y,z,r,h,c=white){
  const {box}=k
  const a=new T.Shape()
  a.moveTo(-r,0);a.lineTo(-r,h);a.absarc(0,h,r,PI,0,true);a.lineTo(r,0);a.closePath()
  k.shape(p,'#436aa6',a,x,y,z,.023,0)
  arch(k,p,c,x,y-.05,z,r+.046,0,r,h,.054)
  box(p,ivory,[x,y-.031,z],[2*r+.123,.112,.046],.018)
  if(k.compact)return
  box(p,sky,[x,y-.024,z+h*.48],[r*1.69,.016,h*.95],.008)
  box(p,white,[x,y-.044,z+(h+r)*.5],[.022,.031,h+r],.009)
  box(p,white,[x,y-.044,z+h*.88],[2*r,.028,.019],.008)
}

function tower(k,p,x,y,z,w,h,color,cap,round=false){
  const {box,tube}=k,r=w/2
  const stages=round?[h]:[h*.649,h*.351]
  let base=z
  for(const section of stages){
    const step=base===z?0:.062,width=r-step,face=y-width
    const open=width*.48
    const top=section-open-.103
    arch(k,p,color,x,face,base,width,section,open,top,w*.226)
    box(p,color,[x,y+width*.413,base+section*.5],[width*2,width*1.159,section],.026,1)
    box(p,'#8f5d68',[x,face+w*.217,base+section*.454],[open*2.01,.028,section*.912],0)
    arch(k,p,white,x,face-.046,base,open+.053,0,open,top,.085)
    if(!k.compact){
      arch(k,p,pink,x,face+.056,base,open+.008,0,open-.022,top,.057)
      arch(k,p,peach,x,face+.112,base,open+.009,0,open-.044,top,.036)
      box(p,ivory,[x,face+.081,base+.021],[open*2,.249,.049],.018)
      for(const s of [-1,1]){
        const pane=group(p,'塔楼 · 侧窗',x+width*s,y,base+.089)
        pane.rotation.z=s*PI/2
        windowArch(k,pane,0,0,0,width*.316,Math.min(section*.35,.294))
      }
    }
    base+=section
    box(p,white,[x,y,base],[2*width+.113,2*width+.113,.083],.039,1)
    box(p,mint,[x,y,base+.047],[2*width+.061,2*width+.061,.041],.02,1)
    if(!k.compact&&section>.584){
      for(const s of [-1,1])tube(p,ivory,[x+s*(width+.008),y-width,base-.048],.041,.166,1)
    }
  }
  roof(k,p,x,y,base+.088,r*(round?1.032:.926),w*(round?1.111:.875),cap,round)
}

// 中央礼堂由空心拱门、山墙、左右两片屋瓦和顶部的糖果色塔楼组成。
function palace(k,p){
  const {box,ball}=k,z=1.456,y=.684,h=1.129,r=.956
  arch(k,p,'#fff2e9',0,y,z,r,h,.222,.292,.271)
  for(const s of [-1,1]){
    box(p,ivory,[s*.848,1.426,z+h*.5],[.201,1.477,h],.042,1)
    if(!k.compact){
      const flank=group(p,'礼堂 · 侧墙',s*.953,1.192,z+.181)
      flank.rotation.z=s*PI/2
      windowArch(k,flank,0,0,0,.182,.363,lemon)
      arch(k,flank,white,0,-.036,0,.308,0,.24,.361,.065)
      arch(k,flank,pink,0,-.025,0,.36,0,.303,.361,.045)
    }
  }
  box(p,'#ed9762',[0,1.997,z+h*.5],[1.84,.304,h],.049,1)
  box(p,'#8a4d45',[0,1.106,z+.35],[.654,.03,.735],.016)
  for(let i=0;i<3;i++)arch(k,p,[grass,lemon,cherry][i],0,y+.132+i*.074,z+.017,.281,0,.201-i*.032,.236,.097)
  const bands=[blue,sky,grass,lemon,peach,cherry]
  for(let i=0;i<bands.length;i++){
    const a=.221+i*.091,s=bands[i]
    arch(k,p,s,0,y-.131+i*.012,z,a+.092,0,a,.292,.163)
    edge(k,p,s,0,y-.139+i*.012,z+.022,a+.046,.27,.06)
    box(p,s,[0,y-.337+i*.104,z+.04],[.526,.11,.028],.008,1)
  }
  const gable=new T.Shape()
  gable.moveTo(-.963,0);gable.lineTo(0,.556);gable.lineTo(.963,0);gable.closePath()
  k.shape(p,'#fff2e9',gable,0,2.123,z+h-.012,1.439)
  for(const s of [-1,1]){
    box(p,sky,[s*.491,1.411,z+h+.301],[1.191,1.596,.104],.051,1,[0,s*.515,0])
    box(p,plum,[s*.491,.622,z+h+.313],[1.178,.142,.114],.046,1,[0,s*.515,0])
    box(p,white,[s*.498,.56,z+h+.297],[1.16,.099,.071],.032,1,[0,s*.515,0])
    box(p,blue,[s*.996,1.393,z+h+.031],[.136,1.613,.094],.032,1)
    box(p,cherry,[s*.716,1.73,z+h+.256],[.527,.542,.084],.033,1,[0,s*.515,0])
  }
  windowArch(k,p,0,.553,2.391,.113,.127)
  box(p,pink,[0,1.366,2.906],[1.077,1.125,.219],.064,1)
  for(const [i,c] of [sky,white,plum,blue].entries())box(p,c,[0,1.365,2.985+i*.064],[1.312-i*.033,1.252-i*.033,.107],.05,1)
  roof(k,p,0,1.365,3.241,.549,.67,[ivory,lemon,peach,peach,lemon,lemon,peach,gold])
  if(!k.compact)for(const s of [-1,1])ball(p,gold,[s*.902,.547,2.645],.043)
}

function rail(k,p,x,y,z,w){
  k.box(p,ivory,[x,y,z+.102],[w,.052,.038],.017)
  k.box(p,gold,[x,y,z+.124],[w+.03,.039,.022],.009)
  const n=Math.max(2,Math.round(w/.158))
  if(!k.compact)for(let i=0;i<=n;i++){
    const a=x+(i/n-.5)*w
    k.tube(p,white,[a,y,z+.071],.021,.143)
    k.ball(p,i%2?gold:white,[a,y,z+.147],.029)
  }
}

// 绕到背面能看到城堡的彩窗、垂花栏杆和门廊。
function rear(k,p){
  const {box,ball,tube}=k
  const back=group(p,'城堡 · 后花廊',0,2.138,0)
  back.rotation.z=PI
  box(back,white,[0,-.014,1.06],[3.394,.151,.084],.042,1)
  box(back,mint,[0,-.013,.977],[3.424,.158,.061],.021,1)
  box(back,white,[0,-.014,1.519],[1.963,.149,.109],.051,1)
  for(const s of [-1,1]){
    for(const x of [.766,1.288])windowArch(k,back,s*x,.141,.223,.142,.326)
    box(back,sky,[s*1.57,.026,.483],[.144,.222,.948],.067,1)
    windowArch(k,back,s*.42,-.048,1.826,.19,.31)
    arch(k,back,s===1?pink:blue,s*.42,-.088,1.826,.298,0,.241,.314,.069)
    box(back,white,[s*.42,-.108,1.751],[.661,.213,.109],.051,1)
    for(let i=-2;i<=2;i++){
      const u=s*.42+i*.115
      ball(back,i%2?mint:grass,[u,-.192,1.834],[.079,.07,.074])
      if(i%2)continue
      for(let j=0;j<5;j++){
        const a=j*tau/5
        ball(back,s===1?white:pink,[u+.035*cos(a),-.253,1.866+.035*sin(a)],.028)
      }
      ball(back,gold,[u,-.279,1.866],.027)
    }
  }
  const g=new T.Shape()
  g.moveTo(-.278,0);g.lineTo(-.278,.392);g.absarc(0,.392,.278,PI,0,true);g.lineTo(.278,0);g.closePath()
  k.shape(back,blue,g,0,.113,.114,.123)
  for(const [i,c] of [white,lemon,peach,pink].entries()){
    arch(k,back,c,0,-.044,.103,.326+i*.047,0,.278+i*.047,.392,.154)
  }
  box(back,sky,[0,-.015,.416],[.025,.025,.597],.011)
  for(const s of [-1,1])ball(back,gold,[s*.076,-.022,.414],.031)
  tube(back,white,[0,-.027,2.741],.154,.069,1,front)
  tube(back,sky,[0,-.069,2.741],.117,.022,1,front)
  box(back,white,[0,-.086,2.741],[.22,.016,.018],.008)
  box(back,white,[0,-.086,2.741],[.018,.016,.22],.008)
}

export function castle(k,root){
  const p=group(root,'彩虹拼豆城堡',-1.054,1.166,.044)
  const {box,tube,ball}=k
  k.shadow(p,0,.885,.007,2.477,1.74,.242)
  box(p,'#ffbb63',[0,.989,.036],[3.522,2.117,.08],.038,1)
  box(p,ivory,[0,1.774,.49],[3.343,.392,.95],.074,1)
  const fronts=[[-1.317,.366,.196,lemon],[-.631,.319,.194,'#c9eaac'],[.273,.59,.427,sky],[1.254,.391,.203,lemon]]
  for(const [x,r,a,c] of fronts){
    const h=a>.4?.432:.373
    arch(k,p,c,x,0,.064,r,.891,a,h,.356)
    arch(k,p,a>.4?pink:white,x,-.051,.065,a+.064,0,a,h,.1)
    if(!k.compact)edge(k,p,a>.4?pink:white,x,-.061,.089,a+.031,h-.023,.054)
    for(const s of [-1,1])box(p,c,[x+s*(a+.045),.989,.514],[.087,1.414,.879],.034,1)
    box(p,a>.4?'#f19762':'#73639a',[x,1.563,.479],[2*a,.041,.858],.018)
    for(let j=0;j<5;j++)box(p,[lemon,peach,mint,sky,pink][j],[x,.31+j*.214,.084],[2*a,.212,.026],0,1)
  }
  for(const s of [-1,1]){
    box(p,ivory,[s*1.599,1.002,.526],[.167,1.994,.904],.072,1)
    tube(p,pink,[s*1.624,.068,.516],.129,.933,1)
    tube(p,gold,[s*1.624,.068,.092],.152,.163,1)
    tube(p,lemon,[s*1.624,.068,.953],.143,.206,1)
    if(!k.compact){
      for(const y of [.734,1.401]){
        const side=group(p,'城楼下的彩窗',s*1.691,y,.233)
        side.rotation.z=s*PI/2;windowArch(k,side,0,0,0,.137,.247)
      }
    }
  }
  box(p,white,[0,.978,.983],[3.536,2.118,.112],.055,1)
  box(p,mint,[0,.978,1.052],[3.484,2.088,.047],.023,1)
  box(p,peach,[0,1.231,1.237],[2.046,1.667,.372],.076,1)
  box(p,ivory,[0,1.137,1.443],[2.259,1.707,.092],.042,1)
  for(const x of [-.681,.681]){
    arch(k,p,lemon,x,.178,1.061,.344,.337,.174,.117,.309)
    arch(k,p,white,x,.131,1.061,.21,0,.174,.117,.08)
    box(p,'#ba654d',[x,.385,1.202],[.339,.047,.323],.016)
    box(p,peach,[x,.17,1.432],[.747,.223,.088],.039,1)
    for(const s of [-1,1])ball(p,pink,[x+s*.298,.124,1.477],.044)
  }
  for(let j=0;j<6;j++)box(p,[mint,sky,plum,pink,lemon,peach][j],[0,-.01+j*.086,1.078+j*.067],[.554,.155,.087],.025,1)
  rail(k,p,-.33,-.049,1.054,1.158);rail(k,p,.811,-.049,1.054,.294)
  tower(k,p,-1.332,.352,1.074,.694,1.325,lemon,[peach,lemon,pink,pink,'#ff68ac'])
  tower(k,p,1.257,1.565,1.074,.705,1.043,peach,[blue,blue,sky,lemon,peach,cherry,cherry],true)
  tower(k,p,1.326,.379,1.074,.519,.428,'#ffb973',[blue,lemon,pink],true)
  palace(k,p)
  if(!k.compact)rear(k,p)
  return p
}
