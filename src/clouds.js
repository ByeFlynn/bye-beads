import * as T from 'three'

// 可平铺的风场。两路独立噪声给云丝做扰动，重复播放时仍沿同一条航线穿云。
function windMap(){
  const pixels=new Uint8Array(256*256*2)
  let seed=134
  for(let i=0;i<pixels.length;i++){
    seed=seed*16807%2147483647
    pixels[i]=seed>>>23
  }
  const map=new T.DataTexture(pixels,256,256,T.RGFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.needsUpdate=true
  return map
}

// 一层透光的卷云，镜头下穿时云纹放大，云隙从岛心向外扩展。
export function cloudPass(renderer){
  const sky=new T.Scene(),camera=new T.Camera()
  const uniforms={wind:{value:windMap()},progress:{value:0},aspect:{value:1}}
  const veil=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){v=uv-.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D wind;
      uniform float progress,aspect;
      vec2 noiseAt(vec2 p){
        vec2 f=fract(p);
        return texture2D(wind,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rg;
      }
      float wisps(vec2 p){
        float d=0.,weight=.49;
        for(int i=0;i<6;i++){
          d+=weight*noiseAt(p).r;
          p=mat2(1.64,1.26,-1.26,1.64)*p+17.3;
          weight*=.53;
        }
        return d;
      }
      void main(){
        float t=progress,fall=smoothstep(0.,.85,t);
        vec2 q=v*vec2(aspect,1.)/max(1.,aspect*.65);
        float angle=.19-.24*fall;
        float c=cos(angle),s=sin(angle);
        vec2 p=mat2(c,-s,s,c)*q*vec2(5.4,8.2)*(1.-.72*fall);
        p+=vec2(22.6-.62*t,54.3+.21*t);
        vec2 eddy=noiseAt(p*.83+vec2(t*.28,0.))-.5;
        float cloud=wisps(p+.72*eddy);
        float rim=length(v*vec2(1.24,1.))+.23*eddy.y+.29*(cloud-.5);
        float opening=smoothstep(-.2,.36,rim-.93*fall);
        float density=smoothstep(.21,.79,cloud)*(.26+.45*opening);
        float alpha=(.06+density)*mix(.42,1.,opening)*(1.-smoothstep(.32,.78,t));
        vec3 shade=mix(vec3(.81,.896,.96),vec3(1.,.987,.947),smoothstep(.25,.76,cloud-.09*v.x+.085*v.y));
        gl_FragColor=vec4(shade,alpha);
      }`
  })
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),veil)
  screen.frustumCulled=false
  sky.add(screen)
  function draw(t,W,H){
    if(t>=.78)return
    uniforms.aspect.value=W/Math.max(H,1)
    uniforms.progress.value=t
    renderer.render(sky,camera)
  }
  return {draw}
}
