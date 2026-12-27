import * as T from 'three'
// 三层云团按实际远近排布。相机向前穿过时，近云先从画面两边散开。
export function cloudPass(renderer){
  const field=new T.Scene(),camera=new T.PerspectiveCamera(53.13,1,.045,40)
  const ball=new T.SphereGeometry(1,28,21)
  const chalk=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 n; varying vec3 pos;
      void main(){
        n=normalMatrix*normal;pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 n; varying vec3 pos;
      void main(){
        vec3 v=normalize(n);
        float l=dot(v,normalize(vec3(-.48,.69,.49)));
        float f=sin(pos.x*16.+sin(pos.z*19.))*cos(pos.y*18.);
        float light=smoothstep(-.8,.9,l+.045*f);
        vec3 c=mix(vec3(.69,.765,.865),vec3(1.,.986,.948),light);
        float rim=pow(1.-max(v.z,0.),1.78);
        c=mix(c,vec3(1.,.94,.894),.44*rim);
        c+=.024*sin(pos.y*3.+pos.x*1.7);
        gl_FragColor=vec4(c,1.);
      }`
  })
  const banks=[]
  let seed=134
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  // 每朵云用不同大小的团块，中心厚实，外缘留一些透气的小云絮。
  function bank(x,y,z,size){
    const group=new T.Group(),d=9-z
    for(let i=0;i<21;i++){
      const puff=new T.Mesh(ball,chalk)
      const a=random()*6.283,r=i===0?0:Math.sqrt(random())
      const scale=i===0?.7:.20+.40*random()*(1-.31*r)
      puff.position.set(Math.cos(a)*r,Math.sin(a)*r*.59,(random()-.5)*.4)
      puff.scale.set(scale*1.18,scale,scale*.87)
      group.add(puff)
    }
    group.scale.setScalar(size*d)
    field.add(group);banks.push({group,x,y,z,d})
  }
  for(const side of [-1,1]){
    bank(.45*side,.28,0,.305);bank(.35*side,-.37,.1,.25)
    bank(.29*side,.06*side,1.6,.265)
    bank(.098*side,.29*side,2.2,.27)
    bank(.225*side,-.21*side,3.83,.34)
    bank(.108*side,.014*side,4.6,.215)
  }
  const rt=new T.WebGLRenderTarget(1,1)
  const overlay=new T.Scene()
  const veil=new T.ShaderMaterial({
    uniforms:{clouds:{value:rt.texture},fog:{value:1},delta:{value:new T.Vector2()}},
    transparent:true,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 v; uniform sampler2D clouds; uniform float fog;uniform vec2 delta;
      void main(){
        vec2 dir=vec2(.0,1.);
        vec4 c=texture2D(clouds,v)*.26;
        for(int i=1;i<=16;i++){
          c+=texture2D(clouds,v+dir*(.45+float(i)*.34)*delta)*(.04625);
          dir=mat2(-.737,.676,-.676,-.737)*dir;
        }
        vec3 milk=mix(vec3(.83,.922,.998),vec3(1.,.969,.87),smoothstep(.2,1.2,v.y+.38*(1.-v.x)));
        float a=c.a+(1.-c.a)*fog;
        vec3 color=(c.rgb+milk*(1.-c.a)*fog)/max(a,.001);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        gl_FragColor=vec4(color+grain*.019,a);
      }`
  })
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),veil)
  screen.frustumCulled=false;overlay.add(screen)
  // 云缘通过低分辨率的柔光层合成，不给下方的建筑做模糊处理。
  function draw(t,W,H){
    const a=W/H,span=Math.min(860,Math.round(W*.64))
    rt.setSize(span,Math.round(span/a));camera.aspect=a;camera.updateProjectionMatrix()
    camera.position.z=9-6.52*t
    for(const {group,x,y,d,z} of banks){
      group.position.set(x*d*(a+3.42*t*t+.59*t),y*d*(1+1.73*t*t+.24*t),z)
      group.rotation.z=x*(.24+t*.45)
      group.visible=camera.position.z>z-.1
    }
    veil.uniforms.delta.value.set(1/rt.width,1/rt.height)
    veil.uniforms.fog.value=(1-T.MathUtils.smoothstep(t,.03,.87))*.98
    renderer.setRenderTarget(rt);renderer.setClearColor(0x000000,0);renderer.clear()
    renderer.render(field,camera)
    renderer.setRenderTarget(null);renderer.setClearColor(0x000000,1)
    renderer.render(overlay,camera)
  }
  return {draw}
}
