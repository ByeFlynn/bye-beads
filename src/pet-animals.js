import * as T from 'three'
import {builder,group} from './model-kit.js'

const {sin,cos,PI}=Math
const ivory='#FFF5DE',cocoa='#55312E'
const styles={
  cat:['三花猫',ivory,'#DA8654','#9B5841',1],
  kitten:['白桃小猫','#FFFAEF','#FFCEAE','#F8BD99',.938],
  dog:['焦糖小狗','#FFF7E6','#CA7638','#AD5E31',.945],
  bunny:['棉花兔','#FFF9F0','#FFE9C4','#F2B993',1]
}

// 耳尖略带弧度，内耳留出和外轮廓同宽的奶白色沿边。
function catEar(b,o,s,c){
  const path=new T.Shape()
  path.moveTo(-.069,-.035);path.quadraticCurveTo(0,.198,.034,.097)
  path.lineTo(.074,-.033);path.quadraticCurveTo(.006,-.062,-.069,-.035)
  const g=new T.ExtrudeGeometry(path,{depth:.027,curveSegments:5,bevelSize:.015,bevelThickness:.018,bevelSegments:2})
  b.add(o,g,c,[s*.124,.012,.12],[PI/2,s*.17,0,'ZYX'])
  b.add(o,g,'#F89892',[s*.126,-.028,.134],[PI/2,s*.17,0,'ZYX'],0,[.59,.66,.39])
  g.dispose()
}

// 头顶色块贴在球面上，保留围着鼻梁的白毛和两侧耳朵不同的毛色。
function fur(b,o,coat,left,right,kind,compact){
  const dog=kind==='dog'
  const unit=new T.SphereGeometry(1,compact?16:28,compact?10:18)
  b.add(o,unit,coat,[0,0,0],[0,0,0],0,[.204,.18,.181])
  unit.dispose()
  if(kind==='bunny')return
  // 沿球冠展开斑纹，色块边缘与额头保持相同的间距。
  for(const s of [-1,1]){
    if(kind==='kitten'){
      b.ball(o,right,[.043*s,-.114,.133],[.02,.049,.028],0,[.591,0,0])
      continue
    }
    const axis=new T.Vector3(s*(dog?.676:.589),dog?-.724:-.474,dog?.165:.651).normalize()
    const cap=new T.SphereGeometry(1,compact?12:24,compact?4:7,0,2*PI,0,dog?.661:.612)
    cap.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis))
    b.add(o,cap,s<0?left:right,[0,0,0],[0,0,0],0,[.208,.184,.185])
    cap.dispose()
  }
}

// 地图远景把脸、四肢与尾巴合批，近景保留头部、耳、眼睛和前后脚的独立动作。
export function makeAnimal(b,parent,kind='cat',compact=false){
  const [name,coat,spot,tip,scale]=styles[kind]||styles.cat
  const dog=kind==='dog',bunny=kind==='bunny',cat=!dog&&!bunny
  const root=group(parent,name),pose=group(root,'呼吸和步态')
  const head=group(pose,'脸颊',0,-.127,.373)
  const ears=compact?head:group(head,'耳朵')
  const eyes=compact?head:group(head,'眼睛',0,0,-.009)
  const tail=group(pose,'尾巴',0,.227,.19)
  const feet=[]
  pose.scale.setScalar(scale)
  b.shadow(root,0,.001,.011,.249*scale,.316*scale,.32)
  b.ball(pose,dog?spot:coat,[0,.051,.211],[.167,.238,.193])
  b.ball(pose,coat,[0,-.072,.174],[.153,.131,.157])
  if(kind==='cat'){
    b.ball(pose,spot,[-.104,.113,.239],[.085,.127,.115])
    b.ball(pose,tip,[.09,.136,.245],[.09,.111,.115])
  }
  for(const side of [-1,1])for(const end of [-1,1]){
    const foot=group(pose,'爪子',side*(end>0?.129:.096),end>0?.146:-.118,.147)
    if(end>0)b.ball(foot,dog?spot:coat,[0,0,.002],[.074,.1,.114])
    else b.ball(foot,coat,[0,0,-.027],[.053,.061,.113])
    b.ball(foot,coat,[0,-.042,-.102],[.059,.086,.045])
    if(!compact)for(const s of [-1,1])b.ball(foot,'#F4CDAC',[s*.017,-.119,-.11],[.0035,.006,.009])
    feet.push({foot,side,end})
  }
  if(bunny){
    b.ball(tail,coat,[.033,.059,.052],.087)
    for(const s of [-1,1]){
      b.ball(ears,coat,[s*.074,.021,.201],[.057,.042,.164],0,[-.092,s*.217,0])
      b.ball(ears,'#F7A6AB',[s*.078,-.009,.214],[.029,.017,.12],0,[-.092,s*.217,0])
    }
  }else{
    const pts=dog?[[0,0,0],[.063,.082,.037],[.087,.127,.129],[.066,.091,.196],[.015,.066,.204]]:
      [[0,0,0],[-.109,.079,.028],[-.213,.081,.084],[-.279,.033,.14],[-.286,-.022,.198]]
    b.hose(tail,spot,pts,.033,0)
    b.ball(tail,cat?tip:spot,pts.at(-1),.034)
    if(dog)for(const s of [-1,1]){
      b.ball(ears,tip,[s*.171,-.017,.017],[.082,.091,.139],0,[.174,s*-.305,0])
      b.ball(ears,spot,[s*.167,.001,.089],[.061,.061,.079],0,[0,-.302*s,0])
    }
    else for(const s of [-1,1])catEar(b,ears,s,kind==='kitten'?coat:s<0?spot:tip)
  }
  fur(b,head,coat,spot,tip,kind,compact)
  for(const s of [-1,1]){
    const z=compact?-.009:0
    b.ball(eyes,cocoa,[s*.078,-.174,z],[.022,.015,.024])
    b.ball(eyes,'#FFFFFF',[s*.078-.006,-.188,z+.01],.0065)
    b.ball(head,dog?coat:'#FFF4E1',[s*.026,-.167,-.056],[.058,.037,.042])
    if(!dog)b.ball(head,'#FAABAC',[s*.121,-.141,-.049],[.029,.009,.014],0,[0,0,s*.573])
    if(!compact){
      b.hose(head,cocoa,[[0,-.205,-.054],[s*.008,-.208,-.066],[s*.023,-.207,-.069],[s*.034,-.203,-.063]],.004,0)
      if(cat)for(const a of [-1,1]){
        b.hose(head,cocoa,[[s*.133,-.14,-.048],[s*.175,-.142,-.048+a*.014],[s*.227,-.122,-.048+a*.03]],.0029,0)
      }
    }
  }
  b.ball(head,dog?cocoa:'#995445',[0,-.208,-.044],[dog?.026:.017,.014,.013])
  if(dog)b.ball(head,'#FB8083',[0,-.193,-.081],[.018,.015,.026])
  b.tube(pose,bunny?'#F890AC':dog?'#70C3BA':'#E9816B',[0,-.061,.24],.148,.036)
  b.ball(pose,'#FFBA46',[0,-.197,.218],.026)

  // 头会轻轻摆动，行走时对角的两只脚同时向前迈步。
  function update(time,speed=0,nod=0){
    const phase=time*(dog?3.3:2.8)
    const stride=time*16
    pose.position.z=.005*sin(phase)+Math.abs(sin(stride))*.019*speed
    head.rotation.x=-.107+.054*sin(phase*.66)+nod*.72
    head.rotation.y=.08*sin(phase*.76)
    head.rotation.z=.172*sin(phase*.57)*(1-nod)
    if(compact)return
    tail.rotation.x=sin(phase*1.44)*.357
    tail.rotation.z=cos(phase*(dog?2.765:1.35))*(dog?.89:.45)
    if(!compact){
      const blink=Math.max(0,1-Math.abs(time%3.53-1.074)/.087)
      eyes.scale.z=1-.935*blink
      ears.rotation.y=.077*sin(phase*1.3)+.117*blink
    }
    for(const {foot,side,end} of feet){
      const a=side*end*sin(stride)*speed
      foot.rotation.x=.43*a;foot.position.z=.147+Math.max(0,a)*.048
    }
  }
  return {root,pose,update}
}

// 用独立构建器导出单只宠物，便于摆在主岛或单独展示。
export function createAnimal(kind){
  const b=builder(),animal=makeAnimal(b,null,kind)
  b.bake()
  return animal
}
