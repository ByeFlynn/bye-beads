const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const mobile=process.argv.includes('mobile'),lite=process.argv.includes('lite'),capture=process.argv.includes('capture')
fs.mkdirSync('proof3',{recursive:true})
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-background-networking',lite?'--disable-webgl':'--enable-unsafe-swiftshader']})
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:capture?{width:1920,height:1280}:{width:1440,height:900},hasTouch:mobile,reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('小岛三维显示不可用'))console.log(m.text().slice(0,420))})
  const snap=async n=>{
    await p.waitForTimeout(560)
    await p.screenshot({path:'proof3/'+(mobile?'m-':capture?'capture-':lite?'lite-':'o-')+n+'.jpg',quality:92})
    console.log(n,await p.title())
  }
  const wait=s=>p.locator(s).first().waitFor({state:'visible',timeout:30000})
  const click=s=>p.locator(s).first().click({timeout:15000})
  try{
    await p.goto(pathToFileURL(process.env.FILE||'build/拼豆乐园.html').href)
    await wait(lite?'.liteview':'.real3d')
    if(capture)await p.addStyleTag({content:'.world :is(.hud,.signs,.zoompad,.dock,.pockets,.travel),.outing :is(.topbar,nav,[data-play]){visibility:hidden!important}'})
    await snap('isle')
    for(const id of ['pets','playground']){
      if(capture)await p.locator('.p-'+id).evaluate(e=>e.click())
      else await click('.p-'+id)
      await wait(lite?'.outing .park-static img':'.outing canvas.ready')
      await snap(id)
      if(!lite&&!capture){
        const keys=id==='pets'?['feed','ball','slide']:['slide','carousel','swing','balls']
        for(const key of keys){
          const s='[data-ride="'+key+'"]'
          await click(s);await wait(s+'[aria-pressed=true]')
          if(key===keys[0]){await p.waitForTimeout(1200);await snap(id+'-play')}
        }
        await click('[data-play=reset]')
        await p.mouse.move(203,400);await p.mouse.down();await p.mouse.move(338,420,{steps:5});await p.mouse.up()
        await snap(id+'-rotate')
      }
      if(!capture){
        await click('[data-play=photo]')
        await wait('.be-accept:enabled')
        assert.ok((await p.locator('.ph-source span').textContent()).includes(id==='pets'?'萌宠屋':'游乐场'))
        assert.ok(await p.locator('.ph-swatches i').count()>=6,'取景画面应该有多种颜色')
        await click('[data-n="240"]');await wait('.be-download:enabled')
        await snap(id+'-photo')
        await click('.back')
        await wait(lite?'.outing .park-static img':'.outing canvas.ready')
      }
      if(capture)await p.locator('.back').evaluate(e=>e.click())
      else await click('.back')
      await wait(lite?'.liteview':'.real3d')
    }
    assert.deepEqual(errors,[])
    console.log('两座小岛测试通过')
  }catch(e){console.error(String(e.stack).slice(0,700));await snap('failed');process.exitCode=1}
  finally{await browser.close()}
})()
