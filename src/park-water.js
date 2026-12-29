import * as T from 'three'

const {PI,sin,cos}=Math
const tau=2*PI
// 池水和外海按各自的模型坐标计算水纹，缩放小岛时不改变浪花的大小。
export function waterSurface(geometry,sea=false){
  const clock={value:0}
  const material=new T.MeshPhongMaterial({color:0xffffff,shininess:50,specular:0x666666,
    transparent:!sea,opacity:sea?1:.893,depthWrite:true})
  material.customProgramCacheKey=()=>sea?'bay-water':'pool-water'
  material.onBeforeCompile=shader=>{
    shader.uniforms.tide=clock
    shader.vertexShader='varying vec2 surface;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      surface=position.xy;
    `)
    shader.fragmentShader=`
      varying vec2 surface;
      uniform float tide;
      vec2 bend(vec2 uv,float t){
        uv+=.32*vec2(sin(uv.y*1.41-t),cos(uv.x*.94+t*.734));
        uv+=.29*vec2(sin(dot(uv,vec2(1.26,1.54))+t*.62),cos(dot(uv,vec2(-1.54,1.27))+t*.4));
        return uv;
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float t=tide;
      vec2 waves=surface+vec2(.13*sin(surface.x*2.13+surface.y*1.96+t*.5),.096*cos(surface.x*3.03-surface.y+t*.47));
      vec2 a=bend(waves*vec2(4.9,6.9),t);
      vec2 w=bend(a*1.586,-t*.85);
      float depth=sin(a.x)*sin(a.y)+.54*cos(w.x+w.y)+.27*sin(w.y*2.-t*.831);
      float light=pow(1.-min(1.,abs(sin(w.x)*cos(w.y)+.32*sin(w.x+w.y))),9.);
      float glint=smoothstep(1.41,1.766,depth)*(.5+.5*cos(4.6*w.x+3.3*w.y));
      vec3 blue=${sea?'vec3(.153,.485,.669)':'vec3(.072,.622,.945)'};
      float r=length(surface);
      ${sea?`
        blue=mix(blue,vec3(.073,.362,.576),smoothstep(4.5,10.,r));
        blue+=.15*(1.-smoothstep(4.9,5.46,r));
      `:`
        blue=mix(vec3(.136,.736,.59),blue,smoothstep(1.28,1.66,r));
        blue+=.075*cos(surface.x*3.2-surface.y*.67+sin(a.x)*.293);
        blue*=.79+.21*smoothstep(1.451,1.781,r);
      `}
      float wide=sin(.37*a.y+.22*a.x+t*.17)*.5+.5;
      diffuseColor.rgb=(blue+vec3(.029,.066,.071)*depth+wide*.065)*.93+light*vec3(.071,.106,.125);
      totalEmissiveRadiance+=glint*vec3(.93,1.21,1.25)+.023*light;
    `)
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.receiveShadow=true;mesh.name=sea?'海湾波光':'浅水池 · 跃动水纹'
  mesh.renderOrder=1
  return {mesh,clock}
}

// 喷泉水柱是抛物线圆管，水珠按重力轨迹逐滴落下。近景保留透明的水柱边缘。
export function waterEffects(root,compact,swimmers){
  const jets=[],points=[],foam=[],pulses=[]
  function jet(x,y,z,ex,ey,ez,height,thickness){
    jets.push({x,y,z,ex,ey,ez,height,thickness})
    if(ez<.25)foam.push([ex,ey])
  }
  for(let i=0;i<8;i++){
    const a=tau*(i+.13)/8,d=i%2?.66:1.07
    jet(.042*cos(a),.042*sin(a),2.217,d*cos(a),d*sin(a),i%2?1.967:.15,i%2?.29:.463,.022)
  }
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++)jet(s*.744,.05,1.078,s*(1.22-.13*i*i),.05+i*.495,.15,.346,.014)
    for(let i=0;i<3;i++)jet(.47*s,(i-1)*.237,1.79,.61*s,(i-1)*.325,.15,.02,.011)
    jet(.39+s*.647,3.69,.948,.39+s*.232,3.655,.23,.577,.012)
  }
  jet(.39,3.69,1.384,.39,3.25,.15,.393,.017)
  function sample(v,j,t,boost){
    const rise=j.height*boost
    const lift=Math.sqrt(rise)+Math.sqrt(Math.max(0,j.z+rise-j.ez))
    v.set(j.x+(j.ex-j.x)*t,j.y+(j.ey-j.y)*t,j.z+(2*Math.sqrt(rise)-lift*t)*lift*t)
    return v
  }
  // 横截面始终垂直于水流方向，水柱向末梢收细。
  const sides=compact?4:7,steps=compact?14:27,verts=[],indices=[]
  for(const j of jets){
    const start=verts.length/3
    for(let k=0;k<=steps;k++)for(let i=0;i<sides;i++){
      verts.push(0,0,0)
      if(k===steps)continue
      const a=start+k*sides+i,b=start+k*sides+(i+1)%sides
      indices.push(a,b,a+sides,b,b+sides,a+sides)
    }
  }
  const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(verts,3)
  pos.setUsage(T.DynamicDrawUsage);g.setAttribute('position',pos);g.setIndex(indices)
  const spray=new T.Mesh(g,new T.MeshPhongMaterial({color:0xafeaff,emissive:0x497ea4,shininess:85,
    transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false}))
  spray.name='流动水柱';spray.frustumCulled=false;spray.renderOrder=2;root.add(spray)
  const v=new T.Vector3(),tangent=new T.Vector3(),binormal=new T.Vector3(),axis=new T.Vector3()
  function streams(boost){
    let count=0
    for(const j of jets){
      axis.set(j.ey-j.y,j.x-j.ex,0).normalize()
      for(let k=0;k<=steps;k++){
        const t=k/steps
        sample(v,j,t,boost)
        sample(tangent,j,t+.001,boost).sub(v).normalize()
        binormal.crossVectors(tangent,axis)
        const r=j.thickness*(1.11-t*.81)
        for(let i=0;i<sides;i++){
          const a=r*cos(i*tau/sides),b=r*sin(i*tau/sides)
          pos.setXYZ(count++,v.x+a*axis.x+b*binormal.x,v.y+a*axis.y+b*binormal.y,v.z+a*axis.z+b*binormal.z)
        }
      }
    }
    pos.needsUpdate=true;g.computeVertexNormals()
  }
  streams(1)
  function batch(geo,mat,size,name){
    const m=new T.InstancedMesh(geo,mat,size)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.renderOrder=3;m.name=name
    root.add(m);return m
  }
  // 预留连续点击时所有水花和涟漪的最大数量，避免超过实例缓冲区。
  const centers=[...swimmers,...foam,[-.645,-1.683],[2.39,-.87],[-1.987,1.799]]
  const density=compact?6:16,maxSplashes=compact?0:6
  const dropCount=jets.length*density+(centers.length-swimmers.length)*4+maxSplashes*16
  const drops=batch(new T.IcosahedronGeometry(1,compact?0:1),new T.MeshPhongMaterial({
    color:0xc7f3ff,emissive:0x80afcb,shininess:78,transparent:true,opacity:.817,depthWrite:false
  }),dropCount,'飞溅水珠')
  const waves=batch(new T.RingGeometry(.942,1,compact?20:44),new T.MeshBasicMaterial({
    color:0xbdf4ff,blending:T.AdditiveBlending,transparent:true,opacity:.49,depthWrite:false
  }),(centers.length+maxSplashes)*2,'环形涟漪')
  for(let i=0;i<centers.length;i++)points.push([centers[i],i<swimmers.length?.304:.184])
  const bubbles=batch(new T.SphereGeometry(1,compact?9:22,compact?7:15),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 n;
      void main(){
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      void main(){
        vec3 v=normalize(n);
        float rim=pow(1.-max(.0,v.z),1.83);
        float speck=smoothstep(.945,.992,dot(v,normalize(vec3(-.43,.568,.69))));
        speck+=.68*smoothstep(.988,.999,dot(v,normalize(vec3(.44,-.735,.46))));
        vec3 tint=.74+.25*cos(vec3(.81,2.76,4.95)+11.*v.z+3.3*v.y);
        gl_FragColor=vec4(tint+speck,clamp(.071+.87*rim+speck,0.,1.));
      }`
  }),compact?12:38,'彩色泡泡')
  const node=new T.Object3D()
  function put(m,x,y,z,rx,ry=rx,rz=rx){
    node.position.set(x,y,z);node.scale.set(rx,ry,rz);node.updateMatrix()
    m.setMatrixAt(m.count++,node.matrix)
  }
  function splash(x,y,time){
    pulses.push({x,y,time})
    if(pulses.length>maxSplashes)pulses.shift()
  }
  let lastBoost=1
  function update(time,boost=1,extra=false){
    if(boost!==lastBoost){streams(boost);lastBoost=boost}
    drops.count=waves.count=bubbles.count=0
    for(let k=0;k<jets.length;k++){
      const j=jets[k]
      for(let i=0;i<density;i++){
        const f=(i/density+time*(.645+.045*(k%5))+k*.323)%1
        sample(v,j,f,boost)
        const r=j.thickness*(.61+.673*sin(k+i*4)**2)
        put(drops,v.x+.018*sin(11*i)*f,v.y+.015*cos(3*k+i)*f,v.z,r,r,r*(1+.87*f))
      }
    }
    for(let i=0;i<points.length;i++){
      const [[x,y],r]=points[i]
      for(let j=0;j<2;j++){
        const f=(time*.868+i*.32+j*.5)%1
        put(waves,x,y,.16+j*.0005,.025+r*f,.028+r*f*.957,1)
      }
      if(i>=swimmers.length)for(let j=0;j<4;j++){
        const f=(time*2.646+j*.25+i*.654)%1,a=5.41*j+i
        put(drops,x+.161*f*cos(a),y+.161*f*sin(a),.15+.265*f*(1-f),.018*(1.04-f))
      }
    }
    for(let i=pulses.length-1;i>=0;i--){
      const {x,y,time:start}=pulses[i],p=(time-start)*1.204
      if(p>1){pulses.splice(i,1);continue}
      for(let k=0;k<2;k++)put(waves,x,y,.162,(.65-.12*k)*p,(.65-.12*k)*p,1)
      for(let j=0;j<16;j++){
        const a=j*2.4,f=p*(1+.12*j)
        if(f>1)continue
        const r=.036*(1-f*f)
        put(drops,x+f*.422*sin(a),y+f*.422*cos(a),.15+f*(1-f)*(1.131+.587*sin(j)),r,r,r*1.203)
      }
    }
    const n=compact?12:extra?38:19
    for(let i=0;i<n;i++){
      const f=(time*(.122+.008*(i%7))+i*.618)%1,a=2.4*i
      const r=(.047+.079*sin(13.4*i)**2)*Math.min(1,6*f,6*(1-f))
      if(i%3===0)put(bubbles,4.14-f*(1.61+.62*cos(a))+.17*sin(time+i)*f,.78+.954*f*sin(a),.94+f*1.54,r)
      else put(bubbles,(3.04+.55*cos(i))*cos(a)+.232*sin(time*.92+i),2.85*sin(a),.154+f*(2.481+.375*cos(i)),r)
    }
    for(const m of [drops,waves,bubbles])m.instanceMatrix.needsUpdate=true
  }
  return {update,splash}
}
