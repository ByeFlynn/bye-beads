import * as T from 'three'

// 超大图仅上传格子的顺序、色号和手工状态。镜头拉近后按像素画出倒角、内孔和定位柱。
export function denseBoard(board,w,h,step,colors){
  const data=new Uint8Array(w*h*4)
  const layout=new T.DataTexture(data,w,h)
  layout.needsUpdate=true
  const shades=new Uint8Array(colors.length*4)
  for(let i=0;i<colors.length;i++){
    const c=parseInt(colors[i].slice(1),16)
    shades.set([c>>16,c>>8,c,255],4*i)
  }
  const palette=new T.DataTexture(shades,colors.length,1)
  palette.needsUpdate=true
  const uniforms={
    layoutMap:{value:layout},palette:{value:palette},size:{value:new T.Vector2(w,h)},
    count:{value:0},hand:{value:false},selected:{value:-1},heat:{value:0}
  }
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 grid;
      uniform vec2 size;
      void main(){
        grid=vec2(uv.x,1.-uv.y)*size;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 grid;
      uniform sampler2D layoutMap,palette;
      uniform bool hand;
      uniform float heat,count,selected;
      void main(){
        vec4 t=floor(texelFetch(layoutMap,ivec2(grid),0)*255.+.5);
        vec2 uv=fract(grid)-.5;
        float d=length(uv);
        float aa=clamp(.55*length(fwidth(grid)),.002,.095);
        float detail=smoothstep(2.3,8.,1./max(.0001,length(fwidth(grid))));
        if(t.a<.5)discard;
        float rank=t.r+t.g*256.;
        bool full=t.b>0.&&(hand?t.a>1.5:rank<=count);
        vec3 col=texelFetch(palette,ivec2(max(0.,t.b-1.),0.),0).rgb;
        vec3 base=vec3(1.,.96,.862);
        float peg=length(uv-vec2(.012,.042));
        vec3 ink=mix(base,vec3(.755,.627,.475),1.-smoothstep(.168-aa,.168+aa,peg));
        float pin=length(uv+vec2(.016,.018));
        ink=mix(ink,vec3(.936,.856,.732),1.-smoothstep(.152-aa,.152+aa,pin));
        ink=mix(ink,vec3(1.,.978,.908),1.-smoothstep(.107-aa,.107+aa,pin));
        vec3 distant=mix(base,vec3(.893,.823,.745),.13);
        if(full){
          float edge=mix(d,max(abs(uv.x),abs(uv.y)),heat*.93);
          float hole=mix(.177,.078,heat);
          float height=dot(uv,vec2(-.55,-.83));
          vec3 body=col*(.96+height*.22);
          body*=1.-.31*smoothstep(.406,.485,edge);
          body+=vec3(.24)*smoothstep(.34,.47,edge)*smoothstep(.06,.46,height);
          body+=vec3(.47)*max(0.,1.-length((uv+vec2(.18,.327))*vec2(6.,13.)));
          body*=.58+.42*smoothstep(hole,hole+.064,d);
          body+=.25*smoothstep(.02,.17,-height)*(1.-smoothstep(hole,hole+.058,d));
          vec3 core=mix(col*vec3(.53,.46,.44),ink*.69,.36);
          body=mix(core,body,smoothstep(hole-aa,hole+aa,d));
          ink=mix(ink*.817,body,1.-smoothstep(.485-aa,.485+aa,edge));
          distant=col;
        }else if(!hand&&count==0.&&t.b>0.){
          distant=mix(base,col,.55);
          ink=mix(ink,col,.42*(1.-smoothstep(.43-aa,.43+aa,d)));
        }else if(hand&&t.b>0.){
          bool pick=abs(t.b-1.-selected)<.5;
          float mask=smoothstep(.176-aa,.176+aa,d)*(1.-smoothstep(.384-aa,.384+aa,d));
          ink=mix(ink,col,mask*(pick?.96:.56));
          float dash=step(0.,sin(atan(uv.y,uv.x)*10.));
          float rim=smoothstep(.389-aa,.389+aa,d)*(1.-smoothstep(.454-aa,.454+aa,d));
          ink=mix(ink,pick?vec3(.29,.189,.138):vec3(.643,.535,.438),rim*dash*(pick?1.:.56));
          distant=mix(base,col,pick?.97:.46);
        }
        vec3 rgb=mix(distant,ink,detail);
        gl_FragColor=vec4(pow(max(vec3(0.),rgb),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`
  })
  const face=new T.Mesh(new T.PlaneGeometry(w*step,h*step),material)
  material.addEventListener('dispose',()=>{layout.dispose();palette.dispose()})
  face.name='拼豆阵列 · 大图';face.userData.noShadow=true
  face.position.z=.769*step
  board.add(face)
  // 颜色为零代表空位，落豆序号从一开始，两个字节能容纳整块 240 × 240 的板。
  function rebuild(cells,filled,fixed){
    data.fill(0)
    for(const {key} of cells)data[key*4+3]=1
    for(let i=0;i<filled.length;i++){
      const {key,id}=filled[i],j=key*4,n=i+1
      data[j]=n;data[j+1]=n>>8;data[j+2]=id+1;data[j+3]=i<fixed?2:1
    }
    uniforms.count.value=filled.length
    layout.needsUpdate=true
  }
  function fuse(f){
    face.position.z=.769*step*(1-.318*f)
    uniforms.heat.value=f
  }
  // 交换和撤销只涉及两个色号，板面格子的总量不变。
  function swap(a,c){
    for(let i=0;i<3;i++){
      const j=a*4+i,k=c*4+i,tmp=data[j]
      data[j]=data[k];data[k]=tmp
    }
    layout.needsUpdate=true
  }
  return {
    face,rebuild,fuse,swap,
    // 创作桌下方已有网格和底稿，擦除时完全透出下层。
    paint(key,id){
      data[key*4+2]=id==null?0:id+1;data[key*4+3]=id==null?0:1
      layout.needsUpdate=true
    },
    setCount(n){uniforms.count.value=n},
    guide(on){uniforms.hand.value=on},
    tint(id){uniforms.selected.value=id??-1},
    show(key,empty){data[key*4+3]=empty?1:2;layout.needsUpdate=true}
  }
}
