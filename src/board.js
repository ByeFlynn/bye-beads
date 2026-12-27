import * as T from 'three'
// 手工拼豆和排完后的微调共用一块倾斜平面，避免触摸坐标漂移。
export function boardPicker(b,cam,canvas,cols,rows,lift=.65){
  const n=new T.Vector3(0,-Math.sin(b.tilt),Math.cos(b.tilt))
  const down=new T.Vector3(0,-Math.cos(b.tilt),-Math.sin(b.tilt))
  const center=new T.Vector3(...b.center).addScaledVector(n,b.step*lift)
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(n,center)
  const ray=new T.Raycaster(),point=new T.Vector3(),screen=new T.Vector2()
  // 用当前镜头朝向，把鼠标或手指的位置换成板上格子。
  function cell(ev){
    const r=canvas.getBoundingClientRect()
    screen.set(((ev.clientX??ev.x)-r.left)/r.width*2-1,1-((ev.clientY??ev.y)-r.top)/r.height*2)
    ray.setFromCamera(screen,cam)
    if(!ray.ray.intersectPlane(plane,point))return null
    point.sub(center)
    const x=Math.floor(point.x/b.step+cols/2),y=Math.floor(point.dot(down)/b.step+rows/2)
    return x>=0&&x<cols&&y>=0&&y<rows?{x,y}:null
  }
  return {cell,center,down}
}

// 在倾斜的真实机器底板上做拾取，编辑副本不改动工坊的草稿。
export function boardTool(kit,api,cam,canvas,scene,copy){
  const b=kit.board,rows=copy.length,cols=copy[0].length
  const {cell,center,down}=boardPicker(b,cam,canvas,cols,rows)
  const ring=new T.Mesh(new T.TorusGeometry(b.step*.537,b.step*.062,8,24),new T.MeshBasicMaterial({color:0xffad25,depthTest:false,transparent:true}))
  ring.rotation.x=b.tilt;ring.renderOrder=20;ring.visible=false
  scene.add(ring)
  let selected=null,held=null
  const history=[]
  // 选中的豆子套一个细圈，空格也能当作移动目标。
  function choose(p){
    selected=p;ring.visible=!!p
    if(!p)return
    ring.position.copy(center).addScaledVector(down,(p.y-(rows-1)/2)*b.step)
    ring.position.x+=(p.x-(cols-1)/2)*b.step
  }
  // 成对交换，因此库存和颜色用量不会改变。
  function swap(a,c){
    const old=copy[a.y][a.x]
    copy[a.y][a.x]=copy[c.y][c.x];copy[c.y][c.x]=old
    b.redraw(copy)
    api.sound('bead');choose(null)
  }
  function downAt(e){
    const p=cell(e)
    if(!p)return
    held=p
    if(!selected&&copy[p.y][p.x]!=null)choose(p)
  }
  function upAt(e){
    if(!held)return
    const p=cell(e);held=null
    if(!p||!selected)return
    if(p.x===selected.x&&p.y===selected.y)return
    if(!api.boardOK(p.x,p.y,cols,rows,tool.shape)){api.toast('这个位置在底板外');return}
    history.push([selected,p]);swap(selected,p)
  }
  const tool={shape:'square',downAt,upAt,clear:()=>choose(null),
    undo(){if(history.length)swap(...history.pop());else api.toast('还没有移动过豆子')},
    dispose(){scene.remove(ring);ring.geometry.dispose();ring.material.dispose()}}
  return tool
}
