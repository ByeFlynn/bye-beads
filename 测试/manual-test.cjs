require('node:fs').mkdirSync('proof3',{recursive:true})
// 在打包后的独立网页里，直接对真实机台发出鼠标或触摸操作。
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const proof=fs.mkdtempSync(path.join(os.tmpdir(),'bead-hand-'))
const file=pathToFileURL(process.env.FILE||'build/拼豆乐园.html').href

// 按照机台的实际视野和法线，计算每格在页面中的位置。
function project(box,grid){
  const {width:W,height:H}=box,cols=grid[0].length,rows=grid.length
  const step=Math.min(2.461/cols,2.301/rows)
  const a=H<500?68:82,b=H<500?88:W<650?153:144
  const span=Math.max(2.707*H/W,2.54*H/Math.max(100,H-a-b))
  const distance=Math.min(3.37,span/(2*Math.tan(Math.PI/5))+step*.74)
  const scale=H*(distance-step*.74)/span/(distance-step*.03)
  return (x,y)=>[box.x+W/2+(x+.5-cols/2)*step*scale,box.y+H/2+((y+.5-rows/2)*step+(a-b)*span/(2*H))*scale]
}

// 各自使用新的浏览器环境，确保不是依赖上一次测试留下的完成状态。
async function test(browser,auto){
  const mobile=auto,tag=mobile?'mobile-auto':'desktop-hand'
  const page=await browser.newPage({viewport:mobile?{width:390,height:820}:{width:852,height:644},hasTouch:mobile})
  const errs=[]
  page.setDefaultTimeout(48000)
  page.on('pageerror',err=>{console.log(err.message);errs.push(err.message)})
  const click=s=>page.locator(s).first().click()
  const wait=s=>page.locator(s).first().waitFor({state:'visible'})
  const snap=name=>page.screenshot({path:path.join(proof,tag+'-'+name+'.png')})
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bead-isle-web-v1')))
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bead-island.hand.v1')||'[]'))
  const count=async()=>parseInt(await page.locator('.hb-meter b').textContent(),10)
  try{
    await page.goto(file)
    await wait('.real3d')
    if(await page.locator('[data-act=skipIntro]').isVisible())await click('[data-act=skipIntro]')
    await click('.p-sorter')
    await wait('.roomStage:not(.movingIn)')
    await click('[data-room=run]')
    await click('[data-trial="0"]')
    await wait('.hb-panel')
    const start=await state(),grid=start.draft.grid,n=grid.flat().filter(c=>c!=null).length
    console.log(tag,'进入',start.draft.name,n,'颗')
    assert.equal(await count(),0)
    const pos=project(await page.locator('.floorplan').boundingBox(),grid)
    const tap=(x,y)=>mobile?page.touchscreen.tap(...pos(x,y)):page.mouse.click(...pos(x,y))
    await tap(0,0);assert.equal(await count(),0)
    await tap(1,1);assert.equal(await count(),1)
    await tap(1,1);assert.equal(await count(),1)
    await click('[data-hb=undo]');assert.equal(await count(),0)
    await tap(2,1)
    if(mobile)await tap(1,1)
    else{
      await page.mouse.move(...pos(0,2));await page.mouse.down()
      await page.mouse.move(...pos(6,2));await page.mouse.up()
    }
    const k=mobile?2:8
    assert.equal(await count(),k)
    assert.equal((await saved())[0].order.length,k)
    await page.waitForTimeout(570);await snap('placed')
    await click('[data-hb=exit]');await wait('[data-room=run]')
    await click('[data-room=run]');await wait('.hb-panel')
    assert.equal(await count(),k)
    console.log(tag,'撤销、退出、恢复通过',k)
    if(auto){
      await click('[data-hb=auto]')
      await wait('[data-room=pause]')
      await page.waitForTimeout(1200);await snap('running')
    }else{
      const placed=new Set((await saved())[0].order)
      for(const [y,row] of grid.entries())for(const [x,c] of row.entries()){
        if(c!=null&&!placed.has(y*row.length+x))await tap(x,y)
      }
    }
    await wait('[data-room=forward]')
    assert.equal((await saved()).length,0)
    const end=await state()
    assert.deepEqual(end.draft.grid,start.draft.grid)
    assert.deepEqual(end.inventory,start.inventory)
    await page.waitForTimeout(1300);await snap('complete')
    assert.deepEqual(errs,[])
    console.log(tag,'全部通过',n,'颗，原图和背包保持不变')
  }catch(err){
    console.log(tag,'页面',String(await page.locator('body').innerText()).slice(-360))
    await snap('failed');throw err
  }finally{await page.close()}
}

// 本机无头运行，测试结束关闭独立实例。
async function main(){
  console.log('测试截图',proof)
  const executablePath=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  const browser=await chromium.launch({headless:true,executablePath,args:['--disable-background-networking','--enable-unsafe-swiftshader']})
  try{
    if(!process.argv.includes('auto'))await test(browser,false)
    if(!process.argv.includes('hand'))await test(browser,true)
  }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
