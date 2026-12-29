const legacy='bead-island.hand.v1'
const block=1024

// 两种机台共用一份手工进度。名称变化不影响续拼，换图或换板分开保存。
export function handArchive(grid){
  const cols=grid[0]?.length||0
  const mark=cols+'-'+grid.flat().map(c=>c==null?'_':String.fromCharCode(256+c)).join('')
  if(cols<=48&&grid.length<=48){
    // 保留旧版小图存档，沿用原来的二十四张上限。
    function read(){
      const data=JSON.parse(localStorage.getItem(legacy)||'[]')
      return Array.isArray(data)?data.filter(row=>row&&Array.isArray(row.order)):[]
    }
    function load(shape){
      try{return read().find(row=>row.id===shape+'-'+mark)}catch{return null}
    }
    function save(shape,order,color){
      try{
        const id=shape+'-'+mark,list=read().filter(row=>row.id!==id)
        if(order.length)list.unshift({id,order,color})
        if(list.length)localStorage.setItem(legacy,JSON.stringify(list.slice(0,24)))
        else localStorage.removeItem(legacy)
        return true
      }catch{return false}
    }
    return {load,save}
  }

  // 短编号用来定位，另存完整图案逐字比较，避免同名或同编号串档。
  let code=0
  for(let i=0;i<mark.length;i++)code=(Math.imul(code,31)+mark.charCodeAt(i))>>>0
  const key=shape=>legacy+'.'+cols+'x'+grid.length+'.'+code+'.'+shape
  const known=new Set()
  function load(shape){
    try{
      const name=key(shape)
      if(localStorage.getItem(name+'.grid')!==mark)return null
      const {length,color}=JSON.parse(localStorage.getItem(name))
      if(!Number.isInteger(length)||length<1||length>cols*grid.length)return null
      const order=[]
      for(let i=0;i<length;i+=block){
        const chunk=localStorage.getItem(name+'.'+i)
        if(!chunk||chunk.length<Math.min(block,length-i))return null
        for(let j=0;j<chunk.length&&order.length<length;j++){
          const k=chunk.charCodeAt(j)
          order.push(k>=0xe000?k-0x800:k)
        }
      }
      known.add(name)
      return {order,color}
    }catch{return null}
  }
  function save(shape,order,color){
    try{
      const name=key(shape),length=order.length
      if(!known.has(name)){
        const old=localStorage.getItem(name+'.grid')
        if(old!==null&&old!==mark)return false
        if(length&&!old)localStorage.setItem(name+'.grid',mark)
        known.add(name)
      }
      const previous=JSON.parse(localStorage.getItem(name)||'{}').length
      const before=Number.isInteger(previous)&&previous>0&&previous<=cols*grid.length?previous:0
      const steady=Math.min(length,before)-1
      // 每个坐标占一个字符，跳过代理区。连划只写入变化的尾块，撤销时裁掉多余块。
      for(let i=0;i<length;i+=block){
        if(i+block<=steady)continue
        const values=order.slice(i,i+block).map(k=>k>=0xd800?k+0x800:k)
        localStorage.setItem(name+'.'+i,String.fromCharCode(...values))
      }
      if(length)localStorage.setItem(name,JSON.stringify({length,color}))
      else{
        localStorage.removeItem(name)
        localStorage.removeItem(name+'.grid')
        known.delete(name)
      }
      for(let i=Math.ceil(length/block)*block;i<before;i+=block)localStorage.removeItem(name+'.'+i)
      return true
    }catch{return false}
  }
  return {load,save}
}
