// 在桌面镜头上偏移视口，保持落点射线和画面同步。退出桌面时恢复房间的完整画幅。
export function deskLens(camera,canvas,ui,signal){
  const get=id=>ui.querySelector('[data-dk="'+id+'"]')
  const min=1,max=32
  let x=0,y=0,z=min
  const bound=(n,r)=>Math.max(-r,Math.min(r,n))
  function update(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    x=bound(x,(z-1)*w/2);y=bound(y,(z-1)*h/2)
    camera.zoom=z
    if(z===min)camera.clearViewOffset()
    else camera.setViewOffset(w,h,x,y,w,h)
    get('fit').textContent=Math.round(z*100)+'%'
    get('plus').disabled=z===max;get('minus').disabled=z===min
  }
  function zoom(ratio,anchor,dx=0,dy=0){
    const r=canvas.getBoundingClientRect()
    const a=anchor?anchor.clientX-r.left-r.width/2:0
    const b=anchor?anchor.clientY-r.top-r.height/2:0
    const next=Math.max(min,Math.min(max,z*ratio))
    x=(x+a-dx)*next/z-a;y=(y+b-dy)*next/z-b
    z=next;update()
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-e.deltaY*(e.deltaMode?.044:.00165)),e)
  },{passive:false,signal})
  const observer=new ResizeObserver(update)
  observer.observe(canvas)
  signal.addEventListener('abort',()=>{observer.disconnect();zoom(0)},{once:true})
  update()
  return zoom
}
