import './base.css'
import {mountRoom} from './rooms.js'
import {icon} from './icons.js'
import {templates} from './templates.js'
import {mountEditor} from './editor.js'
import {mountShop} from './shop.js'
import {mountSorter,mountPress} from './machines.js'
import {mountGallery,mountPlaza} from './gallery.js'
import {preview,thumb} from './preview.js'
import {mountIsland} from './island.js'
import {mountOuting} from './outing.js'
import islandImage from '../assets/island.webp'
import avatarImage from '../assets/guide.png'

const colors=('422E40 FFF6DA FA7673 FFB1C7 FFAB47 FFDA56 8DCC65 30BA92 63C6EB 4778C6 9072CB CCA0E8 AB6B42 F4C193 FEFEFE EF498A FF8631 BCDF97 A1E4D7 88A4DB '+
'FFEBE6 FFC7BE FF9594 F14A54 D12139 991C36 671F2E 4B121E FFE4F0 FFCAE9 F48ACD DB54A9 A91F68 922451 661B43 3F183B '+
'FFF0C2 FFE39D FFBE6B EA8834 D06C21 A54F25 693618 45211F FFF9AC FFEB66 FFC540 E4A526 C28E2B A46918 815410 67411E '+
'EDF7B3 D2E985 B1DB42 62BE63 40A152 2C854D 196343 064234 C5FBED 67DEB9 39C7B4 12AAAC 198896 25627D 264A5C 213344 '+
'E3F6FE A6DDF3 72ADF9 5993F7 296CE8 284CB9 253083 191E54 F6E9FF E5C9FD B99CEB AA7CDD 8254B3 70348A 512763 392047 '+
'F7E9DB E7CCB7 CEA685 A7826B 855F52 6D4538 4F372E 342223 F4F3F0 E2E2DF C3C6CA 989FAD 727989 525663 333540 15171C').split(' ').map(v=>'#'+v)
const $=s=>document.querySelector(s),app=$('#game'),key='bead-isle-web-v1'
const state={draft:null,archive:[],plate:null,pieces:[],coins:30,player:'小岛主',likes:[],favorites:[],inventory:{},log:[],theme:0,muted:false}
// 已收藏的大图、旧稿按行压成色号串，正在编辑的画板仍沿用普通数组。
function packArt(d){
  if(!d?.grid||d.grid.length*d.grid[0].length<4096)return d
  return {...d,grid:undefined,beadRows:d.grid.map(row=>String.fromCharCode(...row.map(c=>c==null?33:64+c)))}
}
function unpackArt(d){
  if(!d.beadRows)return d
  const {beadRows,...rest}=d
  return {...rest,grid:beadRows.map(row=>Array.from(row,c=>c==='!'?null:c.charCodeAt(0)-64))}
}
try{
  const saved=JSON.parse(localStorage.getItem(key)||'{}')
  for(const k of ['archive','pieces'])if(Array.isArray(saved[k]))saved[k]=saved[k].map(unpackArt)
  Object.assign(state,saved)
}catch{}
let timer,ctx,cleanup,signature=JSON.stringify(state.draft?.grid)
const esc=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
// 轻提示过一会儿自己消失，不挡住小朋友操作。
function toast(text){
  clearTimeout(timer)
  const node=$('#toast')
  node.textContent=text; node.classList.add('visible')
  timer=setTimeout(()=>node.classList.remove('visible'),2850)
}
// 只在用户点击后启动声音。短促气泡声和摩擦声用来反馈操作。
function sound(type='tap'){
  if(state.muted)return
  try{
    ctx??=new AudioContext()
    if(ctx.state==='suspended')ctx.resume()
    const t=ctx.currentTime, g=ctx.createGain()
    const [a,b,d,v]={bead:[1200,420,.063,.059],done:[440,1100,.27,.053],truck:[85,48,.48,.026],unload:[326,115,.12,.065]}[type]||[560,310,.067,.035]
    const s=ctx.createOscillator()
    s.type=type==='truck'?'triangle':'sine'
    s.frequency.setValueAtTime(a,t);s.frequency.exponentialRampToValueAtTime(b,t+d)
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+d)
    s.connect(g).connect(ctx.destination); s.start(t);s.stop(t+d+.01)
  }catch{}
}
document.addEventListener('click',e=>{if(e.target.closest('button:not(:disabled)'))sound()},true)
// 本地存档失败时明确提醒，保留当前会话里的内容。
function save(){
  document.querySelectorAll('[data-money]').forEach(n=>n.textContent=state.coins)
  try{
    const data={...state,archive:state.archive.map(packArt),pieces:state.pieces.map(packArt)}
    localStorage.setItem(key,JSON.stringify(data));return true
  }
  catch{toast('存档空间不足，请先导出作品，刷新后改动可能丢失');return false}
}
// 使用浏览器对话框的焦点管理，避免误点后面的画板。
function ask(title,text,ok='确定',initial=null){
  return new Promise(resolve=>{
    const box=document.createElement('dialog')
    box.className='ask'
    box.innerHTML=`<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p>${initial===null?'':'<input aria-label="昵称" maxlength="10" value="'+esc(initial)+'">'}<div><button class="btn" value="cancel" type="button">取消</button><button class="btn primary" value="ok">${esc(ok)}</button></div></form>`
    box.querySelector('button').onclick=()=>box.close()
    box.onclose=()=>{resolve(box.returnValue==='ok'?(initial===null||box.querySelector('input').value.trim()):false);box.remove()}
    document.body.append(box);box.showModal()
  })
}
// 按本地日历记录每天不同的点赞，重复点赞只记一次。
function daily(){
  const day=new Date().toDateString()
  if(state.daily?.day!==day)state.daily={day,made:0,likes:0,liked:[],claimed:[]}
  return state.daily
}
// 切换喜欢状态，单独记录任务进度。
function like(id){
  const before=state.likes.includes(id),r=daily()
  if(before)state.likes=state.likes.filter(v=>v!==id)
  else{
    state.likes.push(id)
    if(!r.liked.includes(id)){r.liked.push(id);r.likes++}
  }
  save();return !before
}
// 同一项每日奖励只发放一次。
function claim(k){
  const r=daily()
  if(r.claimed.includes(k)||!(k==='made'&&r.made>0||k==='likes'&&r.likes>=3))return
  state.coins+=10;r.claimed.push(k);save();sound('done');toast('奖励到账，获得 10 金币')
}
// 修改豆子布局后，让旧底板失效，避免把上个图案拿去定型。
function setDraft(d){
  const next=JSON.stringify(d.grid)
  if(next!==signature)state.plate=null
  else if(state.plate)state.plate.name=d.name
  signature=next
  state.draft={...d,width:d.grid[0].length,height:d.grid.length,updatedAt:Date.now()}
  return save()
}
// 重新创作时复制网格，保留原作和它的装饰。
async function openDesign(d,{photo=false}={}){
  if(state.draft&&(state.draft.reference||state.draft.grid.some(r=>r.some(c=>c!=null)))){
    if(!await ask('换一张图纸吗？','当前作品会收进草稿本，随时可以接着画。','换图纸'))return false
    state.archive.unshift(state.draft)
  }
  state.plate=null
  const {name,category,grid,reference,referenceOpacity,source,tags}=d
  setDraft({name,category,grid:grid.map(r=>r.slice()),reference,referenceOpacity,tags,source:d.id?'复制图纸':source||'原创',origin:d.id,createdAt:Date.now()})
  go('studio',{edit:true,panel:photo||Math.max(d.grid.length,d.grid[0].length)>48});return true
}
// 0 号是深色豆，只有空格不计数。
function needs(d){
  const result={}
  d?.grid.forEach(r=>r.forEach(c=>{if(c!=null)result[c]=(result[c]||0)+1}))
  return result
}
const shortage=d=>Object.entries(needs(d)).reduce((n,[c,v])=>n+Math.max(0,v-(state.inventory[c]||0)),0)
// 记录每次拿到和用掉的材料。
function stock(items,reason='补给',persist=true){
  const lines=[]
  for(const [k,n] of Object.entries(items)){
    if(!n)continue
    state.inventory[k]=(state.inventory[k]||0)+n
    lines.push((colors[k]?Number(k)+1+' 号':k)+(n>0?' +':' ')+n)
  }
  if(lines.length){
    state.log.unshift(new Date().toLocaleString('zh-CN')+' · '+reason+' · '+lines.join('，'))
    state.log.length=Math.min(state.log.length,100)
  }
  if(persist)save()
}
// 按网格中心做几何判断，三种形状都能处理长方形图案。
function boardOK(x,y,w,h,shape){
  const a=Math.abs((x+.5)*2/w-1),b=Math.abs((y+.5)*2/h-1)
  if(a>=1||b>=1)return false
  return shape==='circle'?a*a+b*b<=1.00001:shape==='hex'?2*a+b<=2.00001:true
}
// 缺料时直接带着清单到店，备齐后把底板送给拼豆工坊。
function submit(d){
  if(!Object.keys(needs(d)).length)return toast('先放几颗豆子吧')
  setDraft(d)
  if(shortage(d))go('shop',{order:true})
  else go('island',{delivery:'sorter'})
}
// 材料先送工坊，按需接驳底板车。
function dispatch(){
  if(shortage(state.draft))return toast('还有颜色没备齐')
  go('island',{delivery:Object.keys(needs(state.draft)).length?'supplies':'studio'})
}
// 拼豆结束时保存独立副本，底稿图片只留在编辑器里。
function sendToPress(d,board){
  if(shortage(d))return go('shop',{order:true})
  if(d.grid.some((r,y)=>r.some((c,x)=>c!=null&&!boardOK(x,y,r.length,d.grid.length,board))))return toast('还有拼豆在底板外面')
  const {reference,...rest}=d
  state.plate={...rest,board,grid:d.grid.map(r=>r.slice())}
  save();go('island',{delivery:'press'})
}
// 一次定型只结算一块底板，成品与扣料一起保存。
function finish(d){
  if(!d||d!==state.plate)return
  if(shortage(d))return go('shop',{order:true})
  const p={...d,id:'p'+Date.now(),createdAt:Date.now(),author:state.player,published:false,decor:''}
  stock(Object.fromEntries(Object.entries(needs(p)).map(([c,v])=>[c,-v])),'定型 '+p.name,false)
  state.completed=(state.completed??state.pieces.length)+1;state.plate=null;state.pieces.unshift(p);daily().made++;save()
  sound('done');go('gallery',{id:p.id,fresh:true})
}
const pages={island:mountIsland,studio:mountEditor,shop:mountShop,sorter:mountSorter,press:mountPress,plaza:mountPlaza,gallery:mountGallery,
  pets:(root,api)=>mountOuting(root,api,'pets'),playground:(root,api)=>mountOuting(root,api,'playground')}
const titles={studio:'创作工坊',shop:'材料商店',sorter:'拼豆工坊',press:'热压定型机',plaza:'水上乐园',gallery:'我的作品',pets:'萌宠屋',playground:'游乐场'}
const purse=()=>`<button class="btn purse" aria-label="金币与每日任务"><i>${icon('star',16)}</i><b data-money>${state.coins}</b>${icon('plus',16)}</button>`
const voice=()=>`<button class="btn circle volume" aria-label="${state.muted?'开启音效':'关闭音效'}">${icon(state.muted?'mute':'sound')}</button>`
// 所有页面共用一个顶部操作区，切换前释放旧页面动画。
function go(name='island',params={}){
  const stop=cleanup;cleanup=null;stop?.()
  clearTimeout(timer);$('#toast').classList.remove('visible')
  app.className=name
  document.title='拼豆乐园 · '+(titles[name]||'云上岛')
  const inside=['studio','shop','sorter','press'].includes(name)&&!params.panel
  app.innerHTML=inside?'<div class="roomStage"></div>':name==='island'?'<div class="world"></div>':`<header class="topbar"><button class="btn back">${icon('home')}<span>回小岛</span></button><h1>${titles[name]}</h1><aside>${purse()}${voice()}</aside></header><div class="work"></div>`
  if(name!=='island'&&!inside){
    const back=params.from
    if(params.panel&&!params.fallback)$('.back').innerHTML=icon('arrowLeft')+'<span>回'+(titles[back]||'房间')+'</span>'
    $('.back').onclick=()=>back?go(back):params.panel&&!params.fallback?go(name,{inside:true}):go()
  }
  cleanup=inside?mountRoom(app.lastElementChild,api,name,params):pages[name](app.lastElementChild,api,params)
  const coins=$('.purse'),v=$('.volume')
  if(coins)coins.onclick=()=>go('plaza',{tab:'daily'})
  if(v)v.onclick=()=>{
    state.muted=!state.muted;save();v.innerHTML=icon(state.muted?'mute':'sound')
    v.setAttribute('aria-label',state.muted?'开启音效':'关闭音效')
    if(!state.muted)sound('bead')
  }
}
const api={state,go,setDraft,openDesign,templates,colors,icon,esc,toast,confirm:ask,ask,sound,save,like,claim,daily,shortage,needs,stock,boardOK,submit,dispatch,sendToPress,finish,avatarImage,islandImage,thumb:(d,px)=>thumb(d,px,colors),preview:d=>preview(d,api),purse,voice,titles}
go()
