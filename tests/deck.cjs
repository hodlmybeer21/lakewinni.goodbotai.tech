const {chromium}=require('playwright'), assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
for(const width of [390,320,1440]){
const p=await b.newPage({viewport:{width,height:width===320?610:844}});p.setDefaultTimeout(3000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.BASE);await p.waitForTimeout(500);
await p.screenshot({path:`../${process.env.STAGE||'after'}-${width}.png`});
assert(await p.locator('#lakeDemo .leaflet-map-pane').count(),'interactive landing map');
await p.click('.hero .btn-primary');await p.click('#safetyDisclaimerDismiss');await p.waitForTimeout(400);
await p.evaluate(()=>document.querySelector('#pwaInstall').classList.add('show'));
const clear=async(a,b)=>{const [x,y]=await Promise.all([a,b].map(s=>p.locator(s).boundingBox()));assert(!x||!y||x.y+x.height<=y.y||y.y+y.height<=x.y||x.x+x.width<=y.x||y.x+y.width<=x.x,a+' overlaps '+b)};
await clear('#pwaInstall','#whereBtn');await p.evaluate(()=>document.querySelector('#pwaInstall').classList.remove('show'));
await p.click('#fabMark');await clear('#buoyBanner','#hudData');await p.evaluate(()=>exitBuoyMode());
await p.click('#dockBtn');await p.click('#saveDock');await p.click('#dockClose');await p.click('#returnPin');assert.match(await p.innerText('.leaflet-popup'),/My launch/);
await p.evaluate(()=>{lastPos={lat:43.59,lng:-71.35,accuracy:5};window.hasGpsFix=()=>true;dispatchEvent(new Event('winni-fix'))});assert.match(await p.innerText('#returnPin'),/nm/);
await p.evaluate(()=>{window.hasGpsFix=()=>false;dispatchEvent(new Event('winni-fix'))});assert.doesNotMatch(await p.innerText('#returnPin'),/nm/);
await p.click('#displayBtn');await p.click('#boatToggle');assert(await p.locator('body.boating').count());await p.click('#awakeToggle');await p.click('#displayDone');await p.screenshot({path:`../deck-${width}.png`});await clear('#whereBtn','#returnPin');assert(await p.innerText('#lakeTools'));assert.deepEqual(errors,[]);console.log(width,'OK');await p.close();
}}finally{await b.close()}})()