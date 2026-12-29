import './gallery.css'
import {mountPark} from './park-ui.js'
import {counts, saveBeadPNG, piecePNG, charts, chartPDF, printCharts, makePoster, download, orderIntent} from './export.js'

const styles=[['','原样',0],['frame','木相框',12],['chain','金挂环',8]]
const galleryTabs=[['mine','image','我的作品'],['stars','star','收藏夹']]
const plazaTabs=[['wall','users','作品墙'],['poster','camera','打卡'],['challenge','medal','周挑战'],['daily','gift','每日任务']]

// 一周从本地时间周一开始，跨月、跨年也能找到当周的报名记录。
function challenge() {
  const start=new Date()
  start.setHours(0,0,0,0)
  start.setDate(start.getDate()-(start.getDay()+6)%7)
  const end=new Date(start)
  end.setDate(end.getDate()+6)
  const week=Math.floor(Date.UTC(start.getFullYear(),start.getMonth(),start.getDate())/604800000)
  const themes=[
    ['小小马赛克','拼出一件至少用到 16 颗豆子的作品',d=>counts(d).total>=16],
    ['彩虹收集家','在一件作品里用上至少 3 种颜色',d=>counts(d).palette.length>=3],
    ['精巧小挂件','用 1 到 88 颗豆子做件小作品',d=>counts(d).total>0 && counts(d).total<=88],
    ['缤纷调色师','用至少 4 种颜色完成一件作品',d=>counts(d).palette.length>=4]
  ]
  const [title,rule,qualifies]=themes[week%themes.length]
  return {start:+start,end:(end.getMonth()+1)+'月'+end.getDate()+'日',title,rule,qualifies}
}

// 缩小版相框、挂环用于装饰选择器。
function badge(kind) {
  const paths={
    frame:'<rect x="3" y="4" width="22" height="19" rx="3" fill="#efb373" stroke="#ac6e41"/><rect x="6.5" y="7.5" width="15" height="12" rx="1.5" fill="#fff7db" stroke="#ac6e41"/><path d="m8 17 4-5 4 4 2-2 2 3" stroke="#74b48a"/>',
    chain:'<circle cx="14" cy="9" r="6.5" stroke="#ba7e3d" fill="none" stroke-width="3.5"/><circle cx="14" cy="9" r="6.5" stroke="#ffd476" fill="none" stroke-width="1.8"/><path d="M14 14v7" stroke="#ba7e3d" stroke-width="2.5"/><circle cx="14" cy="22" r="3.5" fill="#fdcc78" stroke="#ba7e3d"/>'
  }
  return `<svg width="26" height="26" viewBox="0 0 28 28" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`
}

// 两个入口复用同一套收藏和详情，切换页面时释放事件监听。
export function mountGallery(root,api,params={}) {
  return mount(root,api,params,false)
}

// 广场内的点赞、展出和挑战都只存放在本机。
export function mountPlaza(root,api,params={}) {
  if(!params.tab&&!params.id)return mountPark(root,api,plazaTabs)
  return mount(root,api,params,true)
}

// 页面只在根节点监听一次，切换列表不重复绑定按钮。
function mount(root,api,params,plaza) {
  const state=api.state, icon=api.icon, tabs=plaza?plazaTabs:galleryTabs
  const esc=v=>api.esc(String(v??''))
  const find=id=>state.pieces.find(p=>p.id===id)||api.templates.find(t=>t.id===id)
  const own=d=>state.pieces.includes(d)
  const fresh=params.fresh && !plaza
  let tab=tabs.some(t=>t[0]===params.tab)?params.tab:tabs[0][0]
  let focus=tab==='poster'?null:find(params.id), celebrate=Boolean(fresh && focus)
  let posterId=params.id, park=!!params.park, picture=null, generation=0, alive=true, busy=false
  let filter='all', backScroll=0
  const cache=new Map()
  const recent=()=>[...state.pieces].sort((a,b)=>b.createdAt-a.createdAt)
  const favorites=()=>state.favorites.slice().reverse().map(find).filter(Boolean)
  const liked=d=>state.likes.includes(d.id), starred=d=>state.favorites.includes(d.id)
  const format=d=>d.grid[0].length+' × '+d.grid.length
  const idAttr=d=>` data-id="${esc(d.id)}"`
  const label=(name,size=19)=>icon(name,size)
  const button=(action,title,symbol='',css='',attrs='')=>`<button type="button" class="btn ${css}" data-ga="${action}" ${attrs}>${symbol?label(symbol):''}${title}</button>`

  // 缓存当前页面的小图，装饰变化时重新生成。
  function thumb(d) {
    const key=d.id+'::'+(d.decor||'')
    if(!cache.has(key)) cache.set(key,d.decor?piecePNG(d,api,296):api.thumb(d,260))
    return cache.get(key)
  }

  // 所有小图标按钮都有中文读屏名称。
  function toggle(d,action) {
    const isStar=action==='star', active=isStar?starred(d):liked(d)
    const title=(active?'取消':'')+(isStar?'收藏':'点赞')
    return `<button class="ga-toggle ga-${action} ${active?'ga-on':''}" data-ga="${action}"${idAttr(d)} title="${title}" aria-label="${title}" aria-pressed="${active}">${label(isStar?'star':'heart',21)}</button>`
  }

  // 分享、收藏和继续创作都能直接从缩略图进入。
  function card(d,i) {
    const mine=own(d), info=mine?(d.published?'已展出':'仅自己'):'精选图纸'
    return `<article class="ga-card ga-tone${i%5}">
      <button class="ga-open" data-ga="view"${idAttr(d)} aria-label="查看 ${esc(d.name)}">
        <span class="ga-art"><img loading="lazy" src="${thumb(d)}" alt=""><small>${info}</small></span>
        <span class="ga-cardname">${esc(d.name)}</span>
      </button>
      <div class="ga-row ga-cardfoot"><span>${format(d)}</span>
        ${plaza||!mine||d.published?toggle(d,'like'):''}${toggle(d,'star')}
        <button class="ga-toggle ga-copy" title="复制到工坊" aria-label="复制到工坊" data-ga="copy"${idAttr(d)}>${label('copy',19)}</button>
      </div>
    </article>`
  }

  // 列表留白时给出一个能马上用的操作。
  function empty(title,subtitle,action,name,symbol) {
    return `<section class="ga-empty"><span class="ga-stamp">${label(symbol,42)}</span><h2>${title}</h2><p>${subtitle}</p>${button(action,name,'plus','primary')}</section>`
  }

  // 作品墙先列本机展品，再列可直接使用的图纸。
  function shelf() {
    let items=recent(), head=''
    if(tab==='stars') items=favorites()
    if(tab==='wall') {
      const local=items.filter(d=>d.published)
      items=filter==='local'?local:filter==='templates'?api.templates:[...local,...api.templates]
      head=`<div class="ga-bar"><div class="ga-filters">${[['all','全部'],['local','本机展品'],['templates','精选图纸']].map(([key,t])=>`<button class="${filter===key?'ga-selected':''}" data-ga="filter" data-key="${key}">${t}</button>`).join('')}</div>
        ${button('gallery','去展出','share','tiny mint')}</div>`
    }
    if(!items.length) {
      if(tab==='stars') return empty('把喜欢的图纸放进来','点作品旁的小星星，就能收藏。','plaza','去作品墙','star')
      if(tab==='wall') return head+empty('让大家看看你的作品吧','在画廊选好成品，点「在作品墙展出」。','gallery','去画廊','image')
      return empty('等你的第一件作品','画好图案，拼豆、定型后就会出现在这里。','studio','去创作','sparkles')
    }
    return head+`<div class="ga-grid">${items.map(card).join('')}</div>`
  }

  // 领取条件与金币由主程序核对，这里只负责显示进度。
  function tasks() {
    const daily=api.daily()
    return `<div class="ga-tasks"><div class="ga-intro"><div><span class="ga-kicker">每日零点更新</span><h2>今天的小目标</h2></div>${label('gift',60)}</div>
      ${[['made',1,'完成一件作品','studio','去创作','image'],['likes',3,'为三件作品点赞','wall','去点赞','heart']].map(([key,max,title,action,name,symbol])=>{
        const done=daily.claimed.includes(key),n=Math.min(max,daily[key])
        return `<section class="ga-task"><span class="ga-stamp">${label(symbol,31)}</span>
          <div><strong>${title}</strong><p>${n} / ${max}　${label('coin',17)} 10 金币</p>
          <div class="ga-meter"><i style="width:${100*n/max}%"></i></div></div>
          ${done?button('claimed','已领取','check','tiny','disabled'):n>=max?button('claim','去领取','gift','primary tiny',`data-key="${key}"`):button(action,name,'','tiny mint')}
        </section>`
      }).join('')}</div>`
  }

  // 本机每件展品只能报名一次，已经收回的作品从榜单隐藏。
  function contest() {
    const event=challenge()
    const entries=recent().filter(d=>d.published && d.galleryWeek===event.start)
      .sort((a,b)=>Number(liked(b))-Number(liked(a))||a.entryTime-b.entryTime)
    const candidates=recent().filter(d=>!entries.includes(d)&&event.qualifies(d))
    return `<div class="ga-contest"><section class="ga-intro">
      <div><span class="ga-kicker">截至 ${event.end} 23:59</span><h2>${event.title}</h2><p>${event.rule}。</p>
      <p>${state.galleryRewardWeek===event.start?'本周报名奖励已领取':'本周首次报名可得 5 金币'}</p></div>${label('medal',74)}
    </section><div class="ga-columns">
      <div class="ga-paper"><h3>选作品报名</h3>${candidates.map(d=>`<div class="ga-entry"><img src="${thumb(d)}" alt=""><b>${esc(d.name)}</b>${button('enroll','报名','','tiny mint',idAttr(d))}</div>`).join('')||'<p>没有其他符合主题的作品啦。</p>'}${button('studio','新建作品','plus','tiny')}</div>
      <div class="ga-paper"><h3>本机人气榜</h3><p>按点赞数排列，同票按报名先后。</p>
        ${entries.map((d,i)=>`<div class="ga-entry"><span>${i+1}</span><img src="${thumb(d)}" alt=""><button class="ga-link" data-ga="view"${idAttr(d)}>${esc(d.name)}</button>${toggle(d,'like')}${Number(liked(d))}</div>`).join('')||'<p>等你来拿第一名。</p>'}
      </div></div></div>`
  }

  // 先显示选项，等本地图片解码完成后再替换海报预览。
  function poster() {
    const items=[...recent(),...api.templates]
    const d=find(posterId)||items[0]
    if(!d) return empty('先来拼一件作品吧','做好后就能带它来打卡。','studio','去创作','camera')
    posterId=d.id
    return `<div class="ga-poster"><div class="ga-posterview"><span>正在制作明信片…</span></div>
      <div class="ga-paper"><h2>小岛明信片</h2><p>选一张作品，带去岛上打卡。</p>
      <div class="ga-filters">${['彩虹拱门','水上乐园'].map((name,i)=>`<button class="${park===!!i?'ga-selected':''}" data-ga="spot" data-key="${i}">${name}</button>`).join('')}</div>
      <div class="ga-strip">${items.map(it=>`<button aria-label="${esc(it.name)}" title="${esc(it.name)}" aria-pressed="${it===d}" data-ga="pick"${idAttr(it)}><img alt="" loading="lazy" src="${thumb(it)}"></button>`).join('')}</div>
      <p class="ga-chosen">${esc(d.name)}</p>
      ${button('savePoster','保存打卡海报','download','primary','disabled')}</div></div>`
  }

  // 快速切换时，只显示最后一次点选的海报。
  async function loadPoster(version) {
    picture=null
    try {
      const result=await makePoster(find(posterId),api,park)
      if(!alive || generation!==version) return
      picture=result
      root.querySelector('.ga-posterview').innerHTML=`<img src="${result}" alt="拼豆乐园打卡海报">`
      root.querySelector('[data-ga="savePoster"]').disabled=false
    } catch {
      if(alive && generation===version) root.querySelector('.ga-posterview').textContent='海报没有生成，请重新选一张作品。'
    }
  }

  // 选中的装饰会出现在预览、成品 PNG 和打卡明信片里。
  function dress(d) {
    return `<div class="ga-dress">${styles.map(([id,title,price])=>{
      const owned=!id||state.galleryDecor?.includes(id)||id===d.decor
      const active=id===(d.decor||'')
      return `<button data-ga="dress" data-key="${id}" aria-pressed="${active}">${id?badge(id):label('box',24)}
        <span>${title}<small>${active?'使用中':owned?'可使用':label('coin',14)+' '+price+' 金币'}</small></span></button>`
    }).join('')}</div>`
  }

  // 成品完成后直接展示；再次打开时不重复播放庆祝动画。
  function detail(d) {
    const mine=own(d),stats=counts(d)
    return `<div class="ga-backbar">${button('back',plaza?'返回列表':'返回画廊','arrowLeft','tiny')}
      ${mine?button('delete','删除','trash','tiny ga-remove'):''}</div>
      <section class="ga-detail ${celebrate?'ga-celebrate':''}">
        <button class="ga-show" data-ga="preview" aria-label="打开立体预览">
          <span class="ga-glint">${label('sparkles',40)}</span><span class="ga-glint">${label('sparkles',28)}</span>
          ${celebrate?Array.from({length:17},(_,i)=>`<i style="--x:${(i*13)%100}%;--d:${(i%7)*.077}s;--h:${(i*73)%360}"></i>`).join(''):''}
          <img src="${piecePNG(d,api,748)}" alt="${esc(d.name)}">
          <span class="ga-peek">${label('eye',18)} 看 3D 拼豆</span>
        </button>
        <div class="ga-info">
          <div class="ga-row ga-infohead"><span class="ga-kicker">${label(celebrate?'sparkles':mine?'check':'book',17)} ${celebrate?'定型成功，已存入画廊':mine?'我的成品  ·  '+new Date(d.createdAt).toLocaleDateString('zh-CN'):'乐园精选图纸'}</span>
            ${toggle(d,'star') + (!mine||d.published?toggle(d,'like'):'')}</div>
          <h2>${esc(d.name)}</h2><p>${format(d)} 格　·　${stats.total} 颗　·　${stats.palette.length} 色</p>
          ${mine?dress(d):''}
          <div class="ga-export">${button('png','保存 PNG','image','primary') + button('pdf','图纸 PDF','download','mint') + button('print','','printer','circle','aria-label="打印图纸" title="打印图纸"')}</div>
          <div class="ga-row ga-buttons">
            ${button('copy','复制到工坊','copy','tiny',idAttr(d))}
            ${mine?button('publish',d.published?'从作品墙收回':'在作品墙展出','share','tiny'):''}
            ${button('poster','打卡','camera','tiny',idAttr(d))}
          </div>
          ${mine?'<button class="ga-order" data-ga="order">下载实物制作意向单 · 不提交订单</button><p class="ga-note">作品只在本机可见。现实熨烫请让家长帮忙。</p>':''}
        </div>
      </section>`
  }

  // 重新渲染时保留列表位置，避免点完收藏回到最上面。
  function paint(scroll=0) {
    if(!alive) return
    generation++
    const current=tabs.find(t=>t[0]===tab)
    const today=plaza?api.daily():null
    const dot=plaza && (today.made>=1&&!today.claimed.includes('made')||today.likes>=3&&!today.claimed.includes('likes'))
    const nav=`<div class="ga-nav"><nav aria-label="${plaza?'乐园':'画廊'}栏目">${tabs.map(([id,symbol,title])=>`<button data-ga="tab" data-key="${id}" class="${current[0]===id?'ga-selected':''}" aria-pressed="${current[0]===id}">${label(symbol)}${title}${id==='daily'&&dot?'<i></i>':''}</button>`).join('')}</nav>
      ${plaza?'<div class="park-return"><span class="ga-note">仅本机可见</span>'+button('plaza','回水上乐园','waves','tiny mint')+'</div>':button('plaza','逛乐园','users','tiny mint')}</div>`
    const body=focus?detail(focus):nav+(tab==='poster'?poster():tab==='daily'?tasks():tab==='challenge'?contest():shelf())
    root.innerHTML=`<section class="ga-wrap">${body}</section>`
    root.scrollTop=scroll
    if(tab==='poster'&&!focus&&root.querySelector('.ga-posterview')) {
      const strip=root.querySelector('.ga-strip')
      const selected=strip.querySelector('[aria-pressed="true"]')
      if(selected) strip.scrollTop=Math.max(0,selected.offsetTop-strip.clientHeight/2)
      loadPoster(generation)
    }
    celebrate=false
  }

  // 装饰买过一次就能在不同作品间复用。
  async function buy(d,key) {
    const choice=styles.find(item=>item[0]===key)
    if(!own(d)||!choice||(d.decor||'')===key) return
    const [,title,price]=choice
    const bag=state.galleryDecor||(state.galleryDecor=[])
    if(price&&!bag.includes(key)) {
      if(state.coins<price) return api.toast('金币不足，去乐园做每日任务吧')
      if(!await api.confirm('解锁'+title+'？','需要 '+price+' 金币，买一次就能给所有作品使用。','解锁')) return
      if(!alive||state.coins<price||!own(d)) return
      state.coins-=price
      bag.push(key)
    }
    d.decor=key
    api.save()
    api.sound('bead')
    paint(root.scrollTop)
  }

  // 删除作品前再次确认，同时清理收藏、展出和点赞记录。
  async function remove(d) {
    if(!own(d)||!await api.confirm('删除这件作品？','将同时移出画廊、收藏夹和本机作品墙，删除后无法恢复。','确认删除')||!alive) return
    state.pieces=state.pieces.filter(item=>item.id!==d.id)
    state.favorites=state.favorites.filter(id=>id!==d.id)
    state.likes=state.likes.filter(id=>id!==d.id)
    const saved=api.save()
    focus=null
    paint(backScroll)
    if(saved!==false) api.toast('作品已删除')
  }

  // 报名后只在这台设备的广场展示，每周首次报名奖励一次。
  async function enroll(d) {
    const event=challenge()
    if(!own(d)||!event.qualifies(d)) return paint()
    if(!await api.confirm('参加「'+event.title+'」？','报名后，这件作品会在本机作品墙展出。','报名')||!alive) return
    if(challenge().start!==event.start) return paint()
    const reward=state.galleryRewardWeek!==event.start
    d.published=true
    d.galleryWeek=event.start
    d.entryTime=Date.now()
    if(reward) {
      state.coins+=5
      state.galleryRewardWeek=event.start
    }
    const saved=api.save()
    api.sound('done')
    paint()
    if(saved!==false) api.toast(reward?'报名成功，获得 5 金币':'报名成功')
  }

  // 一个操作结束后再接受第二次点击，避免快速连按重复扣费。
  async function click(e) {
    const target=e.target.closest('[data-ga]')
    if(!target||!root.contains(target)||target.disabled||busy) return
    const {ga:action,key,id}=target.dataset, d=id?find(id):focus, y=root.scrollTop
    busy=true
    try {
      switch(action) {
        case 'tab': tab=key; filter='all'; focus=null; paint(); break
        case 'filter': filter=key; paint(); break
        case 'view': backScroll=y; focus=d; paint(); break
        case 'back': focus=null; paint(backScroll); break
        case 'dress': await buy(d,key); break
        case 'like': api.like(d.id); paint(y); break
        case 'star':
          if(starred(d)) state.favorites=state.favorites.filter(t=>t!==d.id)
          else state.favorites.push(d.id)
          if(api.save()!==false) api.toast(starred(d)?'已加入收藏夹':'已取消收藏')
          paint(y)
          break
        case 'gallery': case 'studio': case 'plaza': api.go(action); break
        case 'wall': focus=null; tab='wall'; filter='all'; paint(); break
        case 'claim': await api.claim(key); paint(y); break
        case 'enroll': await enroll(d); break
        case 'preview': api.preview(d); break
        case 'copy': await api.openDesign(d); break
        case 'spot': park=key==='1'; paint(y); break
        case 'pick': posterId=d.id; paint(y); break
        case 'poster': api.go('plaza',{tab:'poster',id:d.id,park:true}); break
        case 'savePoster': if(picture) download(picture,'小岛打卡-'+find(posterId).name+'.png'); break
        case 'png':
          if(d.decor)download(piecePNG(d,api,Math.min(3840,Math.max(1500,d.grid.length*16,d.grid[0].length*16))),d.name+'.png')
          else await saveBeadPNG(d,api)
          break
        case 'pdf': download(chartPDF(charts(d,api)),d.name+'-拼豆图纸.pdf'); break
        case 'order':
          if(own(d)) download(await orderIntent(d,api),d.name+'-实物意向单-未提交.pdf')
          break
        case 'print': await printCharts(charts(d,api)); break
        case 'publish':
          if(!own(d)) break
          d.published=!d.published
          if(api.save()!==false) api.toast(d.published?'已在本机作品墙展出':'已从本机作品墙收回')
          paint(y)
          break
        case 'delete': await remove(d); break
      }
    } catch(err) {
      console.error('画廊操作失败',err)
      api.toast(action==='print'?'请先下载 PDF 再打印':'刚才没有完成，试着再点一次吧')
    } finally { busy=false }
  }
  root.addEventListener('click',click)
  paint()
  return ()=>{ alive=false; root.removeEventListener('click',click); cache.clear() }
}
