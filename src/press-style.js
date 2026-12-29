import * as T from 'three'
import {builder} from './model-kit.js'

const {PI,cos,sin}=Math
export const front=[PI/2,0,0],side=[0,PI/2,0],flat=[0,0,0]
export const steel='#bcb8b9',silver='#e9e4df',iron='#776c6c',rubber='#52474a',brass='#d88943'
export const milk='#fff8e8',gold='#ffae18',teal='#3ac6c4',pink='#ff8399',red='#ef5545',lit='#fff1a4'
const palette=['#f74454','#ff7837','#ffbc24','#fbe34a','#a4da43','#3ac593','#36b7d6','#507ede','#8655c3','#eb55a1','#f74454']
const colors=palette.map(c=>new T.Color(c))
export function rainbow(t){
  const u=(t-Math.floor(t))*10,i=Math.floor(u)
  return colors[i].clone().lerp(colors[i+1],u-i)
}

// 摄影棚的长条柔光在弧面上随视角移动。玻璃只在边缘和反光处加深，能透视柜中拼豆。
function finish(glass){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:glass?.2:.34,metalness:glass?.08:.54,
    transparent:glass,opacity:glass?.226:1,depthWrite:!glass})
  m.customProgramCacheKey=()=>glass?'press-glass':'press-steel'
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewDir=normalize(vViewPosition);
      vec3 r=reflect(-viewDir,normal);
      float edge=pow(1.-max(0.,dot(normal,viewDir)),3.);
      float strip=1.-smoothstep(.02,.105,abs(r.y-.46-.14*r.x));
      float rim=1.-smoothstep(.025,.19,abs(r.x+.72));
      float beam=(1.-smoothstep(.024,.064,abs(r.x-.82)))*smoothstep(-.52,.15,r.y);
      float windowLight=smoothstep(.2,.8,r.y)*.46+strip*.42+rim*.53+beam*.25;
      ${glass?`
        outgoingLight=mix(vec3(.32,.41,.56),vec3(.073,.095,.156),edge)+windowLight*.92;
        diffuseColor.a=clamp(.128+.68*edge+windowLight*.41,0.,.87);
      `:`
        vec3 sky=mix(vec3(.27,.122,.063),vec3(.48,.54,.68),smoothstep(-.72,.35,r.y));
        float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(8.223,78.83)))*3434.21);
        outgoingLight+=diffuseColor.rgb*(sky*.415+.045*grain)+
          (windowLight*.87+edge*.32)*(.125+.43*diffuseColor.rgb)*vec3(1.,.96,.96);
      `}
      #include <opaque_fragment>
    `)
  }
  return m
}

// 门边、展柜和托盘分开实例化，同组的数百颗拼豆只需一次绘制。
export function pressKit(island){
  const b=builder([
    new T.MeshStandardMaterial({vertexColors:true,roughness:.45}),
    finish(false),finish(true),new T.MeshBasicMaterial({vertexColors:true})
  ])
  const batches=new Map(),stamp=new T.Object3D(),rgb=new T.Color()
  function bead(p,col,pos,d,rot=flat,h=d){
    if(!batches.has(p))batches.set(p,[])
    batches.get(p).push({col,pos,d,rot,h})
  }
  function bake(){
    // 全岛视角下每颗豆只有几个像素，减少周向分段和内壁面数。
    const outline=[[.45,-.38],[.5,-.29],[.5,.29],[.44,.38],[.19,.38],[.19,-.38],[.45,-.38]]
    const geo=island?new T.LatheGeometry(outline.map(pt=>new T.Vector2(...pt)),6).rotateX(PI/2):b.beanGeo(12).clone()
    const mat=new T.MeshStandardMaterial({roughness:.35})
    for(const [parent,list] of batches){
      const dots=new T.InstancedMesh(geo,mat,list.length)
      dots.name='彩虹拼豆 · '+parent.name
      list.forEach(({col,pos,d,rot,h},i)=>{
        stamp.position.fromArray(pos)
        stamp.rotation.set(...rot);stamp.scale.set(d,d,h);stamp.updateMatrix()
        dots.setMatrixAt(i,stamp.matrix);dots.setColorAt(i,rgb.set(col))
      })
      dots.receiveShadow=true;dots.castShadow=true;parent.add(dots)
    }
    batches.clear()
    b.bake()
  }
  return {...b,bead,bake}
}

// 圆角矩形的薄板用平面轮廓挤出，保留足够大的四角弧度。
export function slab(b,p,col,pos,[w,d,h],radius,kind=1,bevel=.016){
  const x=w/2-bevel,y=d/2-bevel,r=Math.min(x,y,radius)
  const s=new T.Shape()
  s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-PI/2,0)
  s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,PI/2)
  s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,PI/2,PI)
  s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,PI,PI*1.5)
  const g=new T.ExtrudeGeometry(s,{depth:h-bevel*2,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:5})
  g.translate(0,0,-h/2+bevel)
  b.add(p,g,col,pos,flat,kind);g.dispose()
}

// 小面积暖色光晕叠在灯芯外面，不给整座岛增加灯源。
export function halo(p,x,y,z,w,h,opacity=.48,color='#ff862c'){
  const geo=new T.PlaneGeometry(w,h,12,10),a=geo.attributes.uv,data=[],c=new T.Color(color)
  for(let i=0;i<a.count;i++){
    const u=a.getX(i)*2-1,v=a.getY(i)*2-1
    data.push(c.r,c.g,c.b,Math.max(0,1-u*u)**3*Math.max(0,1-v*v)**3)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(data,4))
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,depthWrite:false,transparent:true,opacity,
    blending:T.AdditiveBlending,side:T.DoubleSide}))
  m.userData.noShadow=true;m.rotation.x=PI/2;m.position.set(x,y,z);m.renderOrder=3
  m.name='柔光';p.add(m)
  return m
}

// 等距绕边排豆，避免转角处挤在一起。
export function piping(b,p,x,y,z,w,d,step,offset=0){
  const countX=Math.round(w/step),countY=Math.round(d/step)
  for(const s of [-1,1]){
    for(let i=0;i<countX;i++)
      b.bead(p,rainbow(i/countX+offset),[x+s*(i/countX-.5)*w,y-s*d/2,z],step,flat,step*1.7)
    for(let j=0;j<countY;j++)
      b.bead(p,rainbow(j/countY+offset),[x+s*w/2,y+s*(j/countY-.5)*d,z],step,flat,step*1.7)
  }
}

// 轮阀手柄和轴套在同一个局部坐标系中，可转到机身任一面。
export function wheel(b,p,c,x,y,z,r,rot=front){
  const o=new T.Group();o.name='轮阀';p.add(o);o.position.set(x,y,z);o.rotation.set(...rot)
  b.tube(o,iron,[0,0,-r*.39],r*.73,r*.47,1)
  b.tube(o,steel,[0,0,-r*.13],r*.26,r*.65,1)
  for(let i=0;i<3;i++){
    const a=i*PI*2/3
    b.box(o,c,[r*.45*cos(a),r*.45*sin(a),0],[.92*r,.15*r,.19*r],.009,0,[0,0,a])
  }
  b.ring(o,c,[0,0,0],r*.86,r*.16,0)
  b.tube(o,silver,[0,0,.033],r*.21,.051,1)
}
