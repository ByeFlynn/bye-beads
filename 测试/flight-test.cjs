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
 await snap('sky1',420);await snap('sky2',1250);await snap('sky3',1160)
 await wait('.world:not(.inClouds)'); await snap('home',940)
 await c('[data-act=orbit]');await snap('3d',1450)
 const x=mobile?195:605,y=mobile?513:485
 for(let i=1;i<=4;i++){
    await p.mouse.move(x*1.45,y);await p.mouse.down();await p.mouse.move(x*.55,y-34+i*12,{steps:7});await p.mouse.up()
    await snap('angle'+i,1050)
 }
 await c('[data-act=reset]');await snap('reset',1270)
 await c('[data-act=time]');await c('[data-act=fly]');await wait('[data-act=skipIntro]');await c('[data-act=skipIntro]')
 await c('.p-shop');await inside('shop');await snap('store',400)
 await c('[data-room=air]');await snap('air',1150)
 await c('[data-room=left]');await snap('back',840)
 await c('[data-room=exit]');await wait('.world:not(.inClouds)')
 assert.equal(errors.length,0)
 }catch(e){console.log('失败',String(e).slice(0,620));await snap('failed',100);process.exitCode=1}finally{await b.close()}
})()
