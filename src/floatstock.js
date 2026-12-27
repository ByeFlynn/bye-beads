import * as T from 'three'
const {PI,sin,cos}=Math, face=[PI/2,0,0]
const ivory=0xfff7df,apricot=0xf4b875,honey=0xffb538,brass=0xcc853f,walnut=0x8f5032,mint=0x36bca6,coral=0xff7954
const palette=[0x422e40,0xfff6da,0xfa7673,0xffb1c7,0xffab47,0xffda56,0x8dcc65,0x30ba92,0x63c6eb,0x4778c6,0x9072cb]

// 展品分前后两档错开。每件都有自己的拾取组，吊绳不挤占点击区域。
export function createFloatStock(root,api,kit) {
  const {joint,plank,box,orb,disc,ring,rope,add,bead,plain,timber,glass,unlit}=kit
  const floatItems=[],frames=[]
  const gold=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.29})
  const color=id=>api?.colors?.[id]||palette[id]

  // 横梁朝向入口。两侧小灯只做亮边，不增加实时光源。
  function mount(label,p,walk,stock,accent,span) {
    const [x,y,z]=p,stand=joint(root,label+' · 吊架',x,y,z,Math.atan2(-x,y+2.26))
    const object=joint(stand,label),id='float'+floatItems.length,top=5.26-z
    floatItems.push({id,label,object,p,walk,stock})
    frames.push({id,object})
    plank(stand,0,0,top,span*2+.19,.15,.15,apricot)
    for(const a of [-1,1]){
      disc(stand,a*(span+.025),0,top+.131,.039,.126,brass,gold)
      orb(stand,a*(span+.025),-.075,top,.024,.016,.024,honey,undefined,gold)
    }
    disc(stand,0,0,top-.124,.139,.117,accent,plain,.081)
    disc(stand,0,0,top-.186,.116,.018,0xffecb0,unlit)
    return {stand,object,span,top,accent}
  }

  // 盒子和瓶子悬在包边木托上，左右两根细绳承重。
  function tray({stand,span,top,accent},height) {
    for(const side of [-1,1]){
      const x=side*span
      disc(stand,x,0,(height+top)*.5,.012,top-height,walnut)
      disc(stand,x,0,height+.085,.033,.135,honey,gold)
      orb(stand,x,0,height+.184,.046,.046,.046,accent)
    }
    disc(stand,0,0,height,span+.032,.087,apricot,timber)
    disc(stand,0,0,height+.056,span-.048,.03,ivory)
    ring(stand,0,0,height-.034,span+.017,.018,brass,undefined,gold)
    ring(stand,0,0,height+.044,span-.005,.013,0xffe798,undefined,unlit)
    ring(stand,0,0,height+.073,span-.095,.009,accent)
    for(let i=0;i<11;i++) {
      const a=(i-5)*.228
      orb(stand,(span+.034)*sin(a),-(span+.034)*cos(a),height,.016,.016,.016,i%2?ivory:accent)
    }
  }

  // 钥匙扣和底板直接挂在金属钩上，下端可以自由摆动。
  function hook({stand,top,accent},end) {
    disc(stand,0,0,(top+end)/2,.013,top-end,walnut)
    disc(stand,0,0,end+.072,.036,.115,honey,gold)
    orb(stand,0,0,end+.153,.049,.049,.049,accent)
    ring(stand,0,0,end,.052,.013,honey,[PI/2,0,PI/2],gold)
  }

  const key=mount('爱心钥匙扣',[-2.08,-1.81,3.16],[-1.28,-2.16],{'钥匙扣':1,'挂环':1},coral,.173)
  hook(key,.505)
  const heart=key.object
  ring(heart,0,0,.345,.127,.022,brass,face,gold)
  ring(heart,0,-.018,.35,.125,.014,0xffdb7f,face,gold)
  ring(heart,0,0,.189,.058,.014,honey,[PI/2,0,PI/2],gold)
  ring(heart,0,0,.101,.043,.014,honey,face,gold)
  const design=['.rr.rr.','rpppwwr','rppwppr','.rpppr.','..rpr..','...r...']
  design.forEach((row,j)=>[...row].forEach((v,i)=>{
    if(v==='.')return
    const x=(i-3)*.098,z=.091-j*.098
    box(heart,x,.043,z,.099,.028,.099,0xff8282,.011)
    bead(heart,x,-.009,z,.05,{r:0xf23359,p:0xff839f,w:ivory}[v],0,face)
  }))
  // 小珠子把挂环和心形串起来。
  bead(heart,0,0,.066,.049,honey,0,face)
  orb(heart,.136,-.018,.236,.046,.046,.046,mint)
  ring(heart,.124,-.012,.302,.034,.01,honey,face,gold)

  // 透明翻盖略向后打开，分隔板前倾，接近水平看也能分辨六格颜色。
  const ids=[2,4,5,6,8,10]
  const boxSet=mount('彩豆收纳盒',[-3.96,-2.92,2.48],[-1.27,-2.93],{'收纳盒':1,...Object.fromEntries(ids.map(id=>[id,20]))},honey,.611)
  tray(boxSet,-.578)
  const caddy=joint(boxSet.object,'六色豆格',0,0,-.061)
  caddy.rotation.x=1.09
  const lid=joint(caddy,'透明盒盖',0,.355,.098)
  box(caddy,0,0,-.119,1.022,.726,.069,ivory,.03)
  for(const s of [-1,1]) {
    box(caddy,s*.496,0,0,.041,.728,.229,ivory,.017)
    box(caddy,0,s*.348,0,1.002,.03,.229,ivory,.014)
    box(caddy,s*.164,0,0,.022,.715,.219,ivory,.01)
    box(lid,s*.496,-.35,.016,.035,.721,.061,0xffcea7,.014)
    box(lid,0,-.35+s*.348,.016,1.015,.035,.061,0xffcea7,.014)
    box(caddy,s*.329,.355,.099,.155,.054,.049,honey,.017)
  }
  box(lid,0,-.35,.014,.988,.699,.035,0xb8edff,.016,glass)
  box(lid,0,-.692,.023,.185,.065,.099,honey,.025)
  box(caddy,0,0,0,.974,.023,.22,ivory,.01)
  box(caddy,0,0,.107,.989,.688,.028,0xd7f7ff,.009,glass)
  ids.forEach((id,i)=>{
    const x=(i%3-1)*.326,y=i<3?.173:-.173
    box(caddy,x,y,-.095,.303,.312,.025,color(id),.009)
    for(let a=0;a<4;a++)for(let b=0;b<3;b++) {
      if(a===3&&b===1)continue
      bead(caddy,x+(a-1.5)*.073,y+(b-1)*.093,-.043,.036,color(id),.77)
      if(a<3)bead(caddy,x+(a-1)*.097,y+(b-1)*.098,.044+.006*sin(i+3*a+b),.048,color(id),.55)
    }
  })

  // 豆瓶保留真实空心豆和软木塞，瓶口系双色丝带。
  const jarSet=mount('海盐豆瓶',[2.12,-1.84,2.48],[1.73,-2.12],{7:50,8:50},mint,.392)
  tray(jarSet,-.533)
  const jar=jarSet.object,plug=joint(jar,'软木塞',0,0,.336)
  const profile=[[0,-.371],[.213,-.371],[.252,-.35],[.27,-.311],[.27,.131],[.241,.187],[.167,.228],[.163,.299],[.193,.304],[.193,.347],[.133,.347],[.133,.226]]
  add(jar,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),32).rotateX(PI/2),0xbcf3ff,0,0,0,glass)
  for(let j=0;j<4;j++){
    const a=j*PI/2+.61
    orb(jar,.269*cos(a),.269*sin(a),.018,.004,.012,.086,0xe8ffff,[0,0,a],glass)
    orb(jar,.269*cos(a),.269*sin(a),-.101,.004,.012,.022,0xe8ffff,[0,0,a],glass)
  }
  for(const [r,z] of [[.234,-.352],[.258,-.313],[.179,.324]])ring(jar,0,0,z,r,.012,0xe4fcff,undefined,glass)
  disc(plug,0,0,.017,.133,.159,0xcf8549,timber,.153)
  disc(plug,0,0,.083,.164,.062,apricot,timber)
  ring(plug,0,0,.058,.152,.009,honey,undefined,gold)
  disc(jar,0,0,.265,.17,.065,coral)
  for(const a of [-1,1]) {
    orb(jar,.063*a,-.177,.272,.083,.028,.044,coral,[0,-.37*a,0])
    box(jar,.047*a,-.183,.209,.048,.028,.13,coral,.01,plain,[.31,-.54*a,0])
  }
  orb(jar,0,-.197,.267,.042,.032,.046,honey,undefined,gold)
  for(let layer=0;layer<5;layer++)for(let b=0;b<20;b++) {
    const r=b<13?.196:b<19?.098:0
    const a=b*2*PI/(b<13?13:6)+layer*.301
    bead(jar,r*cos(a),r*sin(a),-.303+layer*.096+.009*cos(a),.047,color((layer*20+b)%4<2?7:8),1.34)
  }

  // 底板的空针和花样都有立体厚度，示范豆随板一起摆动。
  const boardSet=mount('方形底板',[3.94,-2.90,3.14],[1.89,-2.89],{'方形底板':1},honey,.182)
  hook(boardSet,.742)
  const board=boardSet.object
  box(board,0,.012,0,1.071,.089,1.071,0xffb04d,.043)
  box(board,0,-.037,0,1.018,.039,1.018,ivory,.018)
  rope(board,[[-.389,0,.5],[-.22,0,.618],[0,0,.711],[.22,0,.618],[.389,0,.5]],.015,brass)
  for(const a of [-1,1])orb(board,.39*a,-.056,.505,.028,.027,.028,honey,undefined,gold)
  const flower=['...rrr...','...rpr...','.rrryrrr.','.rpyyypr.','.rrryrrr.','...rpr...','.gggrrgg.','..ggggg..','....g....']
  flower.forEach((row,j)=>[...row].forEach((v,i)=>{
    const x=(i-4)*.104,z=(4-j)*.104
    add(board,new T.CylinderGeometry(.014,.02,.071,8),0xffe7bc,x,-.089,z,plain,[PI,0,0])
    if(v!=='.')bead(board,x,-.104,z,.05,{r:0xff6751,p:0xffb4a6,y:0xffcc2f,g:0x59b976}[v],0,face)
  }))

  // 每件略有不同步。领取时商品靠近并展开，等进度结束再归位。
  function animateStock(time,id,progress) {
    frames.forEach(({id:code,object},i)=>{
      const pick=id===code?progress:0,phase=time*(.82+i*.067)+i*2.17
      const hanging=object===heart||object===board
      object.rotation.z=(object===jar?time*.48:.312*sin(phase))+.16*pick
      object.rotation.y=(hanging?.057:.023)*cos(phase*1.28)+.084*pick
      object.position.z=hanging?.009*sin(phase*2):.029*sin(phase)+.116*pick
      object.position.y=-(hanging?.13:.227)*pick
      object.scale.setScalar(1+pick*(hanging?.09:.079))
      if(hanging) {
        // 以吊环为支点，避免轻摆时脱钩。
        const length=object===heart?.466:.702
        object.rotation.x=-.065*cos(phase*.94)-.238*pick
        object.position.x=-length*object.scale.x*sin(object.rotation.y)
        object.position.y=length*object.scale.x*sin(object.rotation.x)*cos(object.rotation.y)
        object.position.z=length*(1-object.scale.x*cos(object.rotation.x)*cos(object.rotation.y))
      }
    })
    lid.rotation.x=-1.56-.077*sin(time*.76)-.72*(id===boxSet.id?progress:0)
    plug.position.z=.336+.138*(id===jarSet.id?progress:0)
  }
  return {floatItems,animateStock}
}
