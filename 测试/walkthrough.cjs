require('node:fs').mkdirSync('proof3',{recursive:true})
const {chromium}=require('playwright')
const {pathToFileURL}=require('url'),assert=require('node:assert/strict')
const mobile=process.argv.includes('mobile'), quick=process.argv.includes('quick')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-background-networking','--disable-extensions','--enable-unsafe-swiftshader','--disable-sync']})
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1200,height:765},hasTouch:mobile})
 const errors=[]
 p.on('pageerror',e=>{if(errors.includes(e.message))return;errors.push(e.message);console.log('异常',String(e.stack).slice(0,440))})
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,370))})
 const c=s=>p.locator(s).first().click({timeout:13500})
 const wait=s=>p.locator(s).first().waitFor({state:'visible',timeout:42000})
 const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bead-isle-web-v1')))
 // 记录操作后的三维画面。
 const snap=async (n,ms=900)=>{await p.waitForTimeout(ms);await p.screenshot({path:'proof3/'+(mobile?'phone-':'r-')+n+'.jpg',quality:91});console.log(n,await p.title())}
 const inside=async id=>{await wait('.'+id+' .roomStage:not(.movingIn)')}
 try{
 await p.goto(pathToFileURL(process.env.FILE||'build/拼豆乐园.html').href)
 await wait('.real3d')
 if(await p.locator('[data-act=skipIntro]:visible').count())await c('[data-act=skipIntro]')
 await c('.p-studio')
 await wait('.movingIn');await snap('door',320)
 await inside('studio');await snap('craft',900)
 if(quick){
 for(const id of ['shop','sorter','press']){
 await c('[data-room=exit]');await c('.p-'+id);await inside(id);await snap(id,550)
 if(id==='shop'){await c('[data-room=air]');await snap('air',950);await c('[data-room=left]');await snap('behind',800)}
 }
 return
 }
 await c('[data-room=library]');await wait('.be-card');await snap('shelf',320)
 await c('.be-card');await wait('[data-dk=send]');await snap('desk',670)
 const start=await state()
 console.log(start.draft.name,start.draft.grid.flat().filter(v=>v!=null).length)
 const [x,y]=mobile?[195,390]:[600,344]
 await c('[data-color="7"]')
 if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)
 await p.waitForTimeout(700)
 assert.notEqual(JSON.stringify((await state()).draft.grid),JSON.stringify(start.draft.grid))
 await c('[data-dk=undo]');await p.waitForTimeout(350)
 assert.deepEqual((await state()).draft.grid,start.draft.grid)
 await c('[data-dk=send]');await inside('shop');await snap('shop',250)
 await c('[data-room=supply]');await wait('[data-act=skip]');await snap('truck',750);await c('[data-act=skip]')
 await inside('sorter');await snap('sorter',580)
 if(!mobile){
   await c('[data-room=manual]');await wait('[data-room=pick-circle]')
   await c('[data-room=pick-circle]');await snap('circle',1250)
   await c('[data-room=pick-square]');await c('[data-room=confirmShape]');await p.waitForTimeout(810)
 }
 await c('[data-room=run]');await wait('[data-hb=auto]');await snap('hand',450)
 await c('[data-hb=auto]');await wait('[data-room=pause]')
 await snap('working',2920)
 await wait('[data-room=forward]');await snap('done',950)
 if(!mobile){
   await c('[data-room=manual]');await wait('[data-room=accept]');await snap('adjust',1200)
   await p.mouse.click(588,360);await p.mouse.click(598,480)
   await snap('moved',250);await c('[data-room=undo]');await c('[data-room=accept]')
 }
 await c('[data-room=forward]');await c('[data-act=skip]')
 await inside('press');await snap('press',600);await c('[data-room=run]');await wait('[data-room=pause]')
 await snap('fusing',3000);await wait('[data-ga=pdf]');await snap('complete',440)
 const saved=await state();assert.equal(saved.pieces.length,1);assert.equal(saved.plate,null)
 assert.deepEqual(saved.pieces[0].grid,start.draft.grid)
 console.log('全流程通过',saved.pieces.length,saved.log.length,errors.length)
 assert.equal(errors.length,0)
 }catch(e){console.log('失败',String(e).slice(0,620));await snap('failed',100);process.exitCode=1}finally{await b.close()}
})()
