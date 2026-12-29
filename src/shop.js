import './shop.css'

const tabs=[['beans','色豆','shapes'],['parts','配件','gift'],['bag','背包','bag'],['log','记录','book']]
const supplies=['方形底板','圆形底板','六边形底板','挂环','钥匙扣','收纳盒']
const pack=100
// 材料卡的小图保留拼豆孔和侧面厚度。
function bean(color){
  return `<i class="sp-bean" aria-hidden="true" style="--sp-color:${color}"></i>`
}
// 用同一组定位孔画出三种不同轮廓的底板。
function itemArt(i){
  const shape=i===0?'<rect x="12" y="8" width="50" height="42" rx="7"/>':i===1?'<ellipse cx="37" cy="29" rx="26" ry="22" />':'<path d="M22 8H52L66 29 52 50H22L8 29Z"/>'
  let art=''
  if(i<3){
    let pegs=''
    for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
      if(i&&Math.abs(x)+Math.abs(y)===4)continue
      pegs+=`<circle cx="${37+x*9}" cy="${29+y*7.4}" r="2.4" fill="#d0a481"/><circle cx="${37+x*9}" cy="${27.8+y*7.4}" r="2" fill="#fffef5"/>`
    }
    art=`<g stroke="#dfa978" stroke-width="3.2" fill="#ebaf72" transform="translate(0 4)">${shape}</g>
      <g fill="#fff7dd" stroke="#f6c995" stroke-width="2.5">${shape}</g>${pegs}`
  }else if(i===3){
    art='<g fill="none" stroke-width="7"><circle cx="38" cy="31" r="20" stroke="#d89032"/><circle cx="38" cy="29" r="20" stroke="#ffce5a"/><path stroke="#fff1a9" d="M21 20Q26 10 37 10" stroke-width="3.6"/><path d="M48 43q9-5 8-16" stroke="#ed9a35" stroke-width="3.3"/></g>'
  }else if(i===4){
    art='<g fill="none" stroke="#8797a1" stroke-width="5"><circle cx="28" cy="21" r="13"/><path d="M36 31L47 43M30 29l10 11"/><circle cx="48" cy="43" r="11" stroke="#ec8561"/></g><path fill="#ffb091" d="M48 30l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z"/>'
  }else{
    art='<rect x="7" y="13" width="60" height="38" rx="7" fill="#8dbdbb"/><rect x="6" y="9" width="62" height="37" rx="6" fill="#def9f4" stroke="#87c3bc" stroke-width="2.5"/>'
    ;['#ef8b78','#ffc34d','#87c777','#80b1ec','#ba86d8','#ec8bac'].forEach((c,k)=>{
      art+=`<rect x="${11+18*(k%3)}" y="${14+Math.floor(k/3)*15}" width="16" height="13" rx="3" fill="${c}"/>`
    })
    art+='<rect x="29" y="41" width="16" height="9" rx="3" fill="#fff7c2" stroke="#8abfbb" stroke-width="2"/>'
  }
  return `<svg class="sp-accessory" aria-hidden="true" viewBox="0 0 74 64" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`
}
// 粉色物料车跟主岛的小车保持同一套配色。
function van(){
  return `<svg class="sp-van" aria-hidden="true" viewBox="0 0 180 111" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="88" cy="98" rx="76" ry="8" fill="#87532124"/>
    <path d="M17 53V28a7 7 0 0 1 7-7h68a7 7 0 0 1 7 7v38H17Z" fill="#fff2d4" stroke="#d9a06c" stroke-width="3"/>
    <g stroke-width="7">${['#fa7e76','#ffbe43','#5bc5aa','#72b3e1','#f6a268','#9c87d5','#ffd252','#f28fa8'].map((c,i)=>`<circle cx="${31+(i%4)*19}" cy="${33+18*Math.floor(i/4)}" r="6.2" stroke="${c}"/>`).join('')}</g>
    <path d="M99 63V30q0-13 13-13h18q11 0 16 10l13 28q9 2 9 11v12q0 10-11 10H23q-12 0-12-12V56h88Z" fill="#e06751"/>
    <path d="M11 55h88V27q0-12 12-12h20q10 0 15 10l13 30q9 2 9 11v7q0 10-11 10H23q-12 0-12-11Z" fill="#fc8a72"/>
    <path d="M110 49V31q0-6 6-6h13q6 0 9 6l8 18Z" fill="#598399" stroke="#fff7db" stroke-width="4"/>
    <path d="M116 43l10-11" stroke="#ceeef7" stroke-width="4"/>
    <path d="M16 60H96M110 60h10" stroke="#fff2cc" stroke-width="6"/>
    <rect x="155" y="62" width="13" height="8" rx="4" fill="#ffe27c"/>
    <g fill="#514451" stroke="#fff5d6" stroke-width="4"><circle cx="42" cy="84" r="15"/><circle cx="133" cy="84" r="15"/></g>
    <g fill="#ebb273"><circle cx="42" cy="84" r="6"/><circle cx="133" cy="84" r="6"/></g>
  </svg>`
}

// 免费领取写入统一的背包，派车和扣料由主流程单独处理。
export function mountShop(root,api,params={}){
  const {icon,esc}=api
  const draft=api.state.draft
  const needs=draft?api.needs(draft):{}
  const ids=api.colors.map((_,id)=>id)
  const requested=ids.filter(id=>needs[id]>0)
  const needed=requested.reduce((sum,id)=>sum+needs[id],0)
  const image=needed?api.thumb(draft,182):''
  let tab=params.bag?'bag':params.tab==='parts'?'parts':'beans',filter='all',busy=false,stopped=false
  const owned=id=>Math.max(0,Number(api.state.inventory[id])||0)
  const gap=id=>Math.max(0,(needs[id]||0)-owned(id))
  const orderGap=()=>requested.reduce((sum,id)=>sum+gap(id),0)
  // 页面展示的色号从 1 开始，存储仍使用数组下标。
  const key=id=>String(id+1).padStart(2,'0')
  root.innerHTML=`<div class="sp-shop">
    <aside class="sp-order"></aside>
    <section class="sp-shelves">
      <div class="sp-awning" aria-hidden="true">${'<i></i>'.repeat(14)}</div>
      <nav class="sp-tabs" aria-label="材料分类"></nav>
      <div class="sp-overview"></div>
      <div class="sp-list"></div>
    </section>
  </div>`
  const shop=root.querySelector('.sp-shop'),order=shop.querySelector('.sp-order'),nav=shop.querySelector('.sp-tabs')
  const details=shop.querySelector('.sp-overview'),list=shop.querySelector('.sp-list')
  // 需要补的颜色靠前显示，不改变色号。
  function selected(){
    if(filter==='design')return requested.slice().sort((a,b)=>gap(b)-gap(a))
    if(filter==='missing')return requested.filter(id=>gap(id)>0).sort((a,b)=>gap(b)-gap(a))
    return ids
  }
  // 根据当前作品和已有库存给出一键补齐清单。
  function orderCard(){
    const short=orderGap(),missing=requested.filter(id=>gap(id)>0).sort((a,b)=>gap(b)-gap(a))
    const text=short?(params.order?'一键补齐并派车':'补齐并派车'):needed?'叫小车送货':'去创作工坊'
    const title=esc(String(draft?.name||'我的拼豆'))
    order.innerHTML=`<div class="sp-order-top">${needed?`<img src="${image}" alt="">`:van()}
        <div class="sp-title">
          <strong>${needed?title:'材料免费领取'}</strong>
          <small>${needed?`${draft.grid[0].length} × ${draft.grid.length} 格 · ${requested.length} 色`:'选一张图纸，按需补给。'}</small>
        </div></div>
      ${needed?`<div class="sp-demand">
        <div class="sp-progress"><b>配料单</b><span>已备 ${needed-short} / ${needed} 颗</span></div>
        <progress class="sp-meter" max="${needed}" value="${needed-short}" aria-label="配料进度"></progress>
        <div class="sp-stock-msg ${short?'sp-missing':''}">${icon(short?'box':'check',20)}${short?'还差 '+missing.length+' 色 · '+short+' 颗':'豆子已备齐'}</div>
        <div class="sp-pills">${[...missing,...requested.filter(id=>!gap(id))].map(id=>`<span title="${key(id)} 号 · 需要 ${needs[id]} 颗 · 已有 ${owned(id)} 颗">${bean(api.colors[id])}<b>${gap(id)?'缺 '+gap(id):'够了'}</b></span>`).join('')}</div>
      </div>`:`<div class="sp-invite"><small>全店免费</small><strong>装满彩豆去创作</strong><p>选好图纸后，就可以一次领齐所需的颜色。</p></div>`}
      <div class="sp-action">
        <button type="button" class="btn primary" data-sp="dispatch" ${busy?'disabled':''}>${icon(needed?'truck':'brush',23)}${busy?'小车出发啦':text}</button>
        ${short?`<button type="button" data-sp="fill" class="btn" ${busy?'disabled':''}>${icon('bag',19)}只补齐</button>`:''}
      </div>
      <button type="button" class="sp-library" data-sp="library">${icon('book',19)}<span>图纸库</span>${icon('arrowRight',18)}</button>`
  }
  // 颜色卡片本身就是领取按钮，触屏不需要精确点中加号。
  function colorCard(id,bag){
    const more=gap(id),qty=owned(id)
    const tip=api.colors[id].toUpperCase(),amount=more||pack
    const art=bean(api.colors[id])
    const part=bag?'div':'button'
    return `<${part} class="sp-card ${more?'sp-card-low':''}" ${bag?'':`type="button" data-sp="bean" data-index="${id}" aria-label="领取 ${key(id)} 号色豆 ${amount} 颗"`} title="${tip}" style="--sp-hue:${api.colors[id]}"><span class="sp-swatches">${art.repeat(3)}</span>
      <strong>${key(id)} 号</strong>
      <small>${bag?qty+' 颗':'已有 '+qty}</small>
      ${bag?'':`<span class="sp-add">+${amount}</span>`}
      ${more?`<em>缺 ${more}</em>`:needs[id]?`<em class="sp-ready">${icon('check',13)} 齐</em>`:''}
      </${part}>`
  }
  // 配件的键名直接使用物料名称，与数字色号分开。
  function partCard(name,i,bag){
    const el=bag?'div':'button'
    return `<${el} class="sp-card sp-part" ${bag?'':`type="button" data-sp="part" data-index="${i}" aria-label="领取${name}一个"`}>
      ${itemArt(i)}<strong>${name}</strong><small>已有 ${owned(name)}</small>
      ${bag?'':'<span class="sp-add">+1</span>'}</${el}>`
  }
  // 让不同分类复用空状态和返回入口。
  function empty(label,key,act){
    return `<div class="sp-empty">${van()}<strong>${label}</strong>${act?`<button data-sp="${key}" class="btn tiny">${act}${icon('arrowRight',18)}</button>`:''}</div>`
  }
  // 领取之后保留货架滚动位置，避免跳回第一排。
  function render(reset=false){
    const top=reset?0:list.scrollTop
    const left=reset?0:(order.querySelector('.sp-pills')?.scrollLeft||0)
    const vertical=reset?0:(order.querySelector('.sp-pills')?.scrollTop||0)
    orderCard()
    const pills=order.querySelector('.sp-pills')
    if(pills){pills.scrollLeft=left;pills.scrollTop=vertical}
    nav.innerHTML=tabs.map(([k,n,image])=>`<button type="button" data-sp="tab" data-value="${k}" aria-pressed="${tab===k}">${icon(image,20)}${n}</button>`).join('')
    if(tab==='beans'){
      const filters=[['all','全部颜色'],['design','图纸所需'],['missing','只看缺少']]
      details.innerHTML=`<div class="sp-filters">${(needed?filters:[filters[0]]).map(([k,t])=>`<button type="button" data-sp="filter" aria-pressed="${filter===k}" data-value="${k}">${t}</button>`).join('')}</div><span>${orderGap()?'点色豆补齐该色':'每包 '+pack+' 颗，免费'}</span>`
      const chosen=selected()
      if(filter==='all'&&needed){
        const required=selected().filter(id=>needs[id]>0).sort((a,b)=>gap(b)-gap(a))
        const more=chosen.filter(id=>!needs[id])
        list.innerHTML=`<h3 class="sp-row-title">${icon('target',17)}图纸所需</h3>
          <div class="sp-grid">${required.map(id=>colorCard(id,false)).join('')}</div>
          ${more.length?`<h3 class="sp-row-title">${icon('shapes',17)}更多颜色</h3><div class="sp-grid">${more.map(id=>colorCard(id,false)).join('')}</div>`:''}`
      }else{
        list.innerHTML=chosen.length?`<div class="sp-grid">${chosen.map(id=>colorCard(id,false)).join('')}</div>`:empty('图纸的颜色都备齐啦','all','查看所有色豆')
      }
    }else if(tab==='parts'){
      details.innerHTML='<strong>底板和小配件</strong><span>点一点，免费领取</span>'
      list.innerHTML=`<div class="sp-grid sp-parts">${supplies.map((name,i)=>partCard(name,i,false)).join('')}</div>`
    }else if(tab==='bag'){
      const inBag=ids.filter(id=>owned(id)>0),accessories=supplies.filter(name=>owned(name)>0)
      const total=inBag.reduce((sum,id)=>sum+owned(id),0)
      const parts=accessories.reduce((sum,name)=>sum+owned(name),0)
      details.innerHTML=`<strong>${inBag.length} 色 · ${total} 颗豆子</strong><span>${parts} 件配件</span>`
      list.innerHTML=inBag.length||parts?`
        ${inBag.length?`<div class="sp-grid">${inBag.map(id=>colorCard(id,true)).join('')}</div>`:''}
        ${accessories.length?`<h3>我的配件</h3><div class="sp-grid sp-parts">${accessories.map(name=>partCard(name,supplies.indexOf(name),true)).join('')}</div>`:''}
        `:empty('背包里还没有材料','all','去挑选色豆')
    }else{
      details.innerHTML='<strong>背包记录</strong><span>最近 100 条</span>'
      const entries=api.state.log||[]
      list.innerHTML=entries.length?`<ol class="sp-timeline">${entries.slice(0,100).map(line=>`<li>${icon('bag',18)}<span>${esc(String(line))}</span></li>`).join('')}</ol>`:empty('还没有领取或消耗记录','all','去挑选色豆')
    }
    list.scrollTop=top
  }
  // 一键领取只增加当前缺口，重复点击不会多入账。
  function fill(){
    const change={}
    for(const id of requested)if(gap(id)>0)change[id]=gap(id)
    if(!Object.keys(change).length)return
    api.stock(change,'补给');api.sound('done')
  }
  // 库存校验通过才能派车，相同页面只允许一次调度。
  async function dispatch(){
    if(busy)return
    if(!needed){api.dispatch();return}
    busy=true
    try{
      fill()
      if(orderGap()){api.toast('还有材料没领到，检查一下背包吧');return}
      orderCard()
      await api.dispatch()
    }catch(err){
      console.error(err)
      if(!stopped)api.toast('小车没能出发，请再试一次')
    }finally{
      if(!stopped){busy=false;render()}
    }
  }
  // 逐包领取、分类切换和图纸库共用一个入口。
  function act(ev){
    const button=ev.target.closest('[data-sp]')
    if(!button||busy||stopped)return
    const {sp,index,value}=button.dataset,i=Number(index)
    if(sp==='tab'){tab=value;render(true);return}
    if(sp==='all'){tab='beans';filter='all';render(true);return}
    if(sp==='filter'){filter=value;render(true);return}
    if(sp==='library'){api.go('studio',{show:'library'});return}
    if(sp==='dispatch'){dispatch();return}
    if(sp==='fill'){fill();render();api.toast('材料都放进背包啦');return}
    if(sp==='bean'&&ids.includes(i)){
      const amount=gap(i)||pack
      api.stock({[i]:amount},'补给');api.sound('bead');api.toast(key(i)+' 号色豆 +'+amount)
    }else if(sp==='part'&&supplies[i]){
      api.stock({[supplies[i]]:1},'补给');api.sound('bead');api.toast(supplies[i]+' +1')
    }else return
    render()
    const chosen=list.querySelector(`[data-sp="${sp}"][data-index="${i}"]`)
    if(chosen){chosen.classList.add('sp-collected');chosen.focus({preventScroll:true})}
  }
  shop.addEventListener('click',act);render()
  // 避免等派车结束时又覆盖了下一个页面。
  return ()=>{stopped=true;shop.removeEventListener('click',act)}
}
