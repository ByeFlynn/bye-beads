const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
require('node:fs').mkdirSync('proof3',{recursive:true})
const mobile=process.argv.includes('mobile')
const lite=process.argv.includes('lite')
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),headless:true,args:[lite?'--disable-webgl':'--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e);console.error(e)})
    page.on('console',m=>{if(m.type()==='error'&&!lite){errors.push(m.text());console.error(m.text().slice(0,800))}})
    const snap=async(name,delay=430)=>{
      await page.waitForTimeout(delay)
      await page.screenshot({path:'proof3/'+(mobile?'ph-':lite?'lite-':'desk-')+name+'.jpg',quality:94})
    }
    const click=sel=>page.locator(sel).first().click({timeout:13500})
    await page.goto(pathToFileURL('build/拼豆乐园.html').href)
    await page.waitForSelector(lite?'.liteview':'.real3d')
    if(await page.locator('[data-act=skipIntro]:visible').count())await click('[data-act=skipIntro]')
    assert.equal(await page.locator('.p-plaza').innerText(),'水上乐园')
    await snap('lake')
    await click('.p-plaza')
    await page.waitForSelector(lite?'.park-static':'.park-view.ready')
    await snap('park')
    if(!lite){
      await click('[data-play=spray]')
      await click('[data-play=foam]')
      assert.equal(await page.locator('[data-play=spray]').getAttribute('aria-pressed'),'true')
      await click('canvas.park-view')
      const x=mobile?158:670,y=394
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+118,y+25,{steps:7});await page.mouse.up()
      await page.mouse.wheel(0,-280)
      await snap('park-angle',680)
      await click('[data-play=reset]')
    }
    await click('button[data-key=poster]')
    await page.waitForSelector('.ga-posterview img')
    assert.equal(await page.locator('.ga-filters .ga-selected').innerText(),'水上乐园')
    await snap('poolpost')
    await click('button[data-ga=spot][data-key="0"]')
    await page.waitForSelector('.ga-posterview img')
    assert.equal(await page.locator('.ga-filters .ga-selected').innerText(),'彩虹拱门')
    for(const key of ['wall','daily','challenge'])await click('button[data-ga=tab][data-key='+key+']')
    await click('.ga-nav [data-ga=plaza]')
    await page.waitForSelector(lite?'.park-static':'.park-view.ready')
    await click('.topbar .back')
    await page.waitForSelector(lite?'.liteview':'.real3d')
    if(!lite){
      await click('[data-act=orbit]')
      await snap('center-angle',1550)
    }
    assert.equal(errors.length,0)
    console.log(mobile?'移动端':lite?'静态全景':'桌面端','水上乐园浏览、打卡、栏目切换与返回小岛均通过')
  } finally {await browser.close()}
})()
