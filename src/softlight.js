import * as T from 'three'
// 在三维深度图上找邻近的遮挡，让柜缝、桌脚和拼豆靠近时有柔和的暗部。
export function softLight(renderer){
  const rt=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:2})
  rt.texture.colorSpace=T.SRGBColorSpace
  const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const mat=new T.ShaderMaterial({
    uniforms:{ink:{value:rt.texture},distances:{value:rt.depthTexture},resolution:{value:new T.Vector2(1,1)}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 v;
    uniform sampler2D ink,distances;
    uniform vec2 resolution;
    float distanceAt(vec2 p){return 5.28/(88.-textureLod(distances,p,0.).x*87.94);}
    void main(){
      vec4 col=texture2D(ink,v);
      if(col.a<.001){gl_FragColor=vec4(0.);return;}
      float z=distanceAt(v);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float a=grain*3.14;
      vec2 dir=vec2(cos(a),sin(a));
      float shadow=0.;
      for(int j=0;j<6;j++){
        float radius=(2.2+float(j)*2.3)*resolution.y/890.;
        vec2 offset=dir*radius/resolution;
        float f=(z-distanceAt(v+offset))/z;
        float g=(z-distanceAt(v-offset))/z;
        float sum=(clamp(f,-.05,.05)+clamp(g,-.05,.05))*.5;
        shadow+=smoothstep(.0004,.008,sum)*(1.-smoothstep(.024,.052,max(f,g)));
        dir=mat2(-.737,.676,-.676,-.737)*dir;
      }
      vec3 lit=col.rgb*mix(vec3(1.),vec3(.61,.55,.50),shadow*.167);
      lit*=1.+(grain-.5)*.055;
      gl_FragColor=vec4(lit,col.a);
      #include <colorspace_fragment>
    }`,
    depthTest:false,depthWrite:false
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false;screen.add(quad)
  // 高分辨率设备限制采样尺寸，低端设备使用基础光照。
  function draw(scene,camera){
    const {width,height}=renderer.domElement
    if(width!==rt.width||height!==rt.height){
      rt.setSize(width,height);mat.uniforms.resolution.value.set(width,height)
    }
    renderer.setRenderTarget(rt);renderer.render(scene,camera)
    renderer.setRenderTarget(null);renderer.render(screen,ortho)
  }
  function dispose(){quad.geometry.dispose();mat.dispose();rt.dispose()}
  return {draw,dispose}
}
