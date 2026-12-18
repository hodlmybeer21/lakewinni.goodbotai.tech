const {chromium}=require('playwright'), assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});p.setDefaultTimeout(3500);
 const iso=ms=>new Date(Date.now()+ms).toISOString();let fail=false;
 await p.route('https://api.weather.gov/**',r=>fail?r.abort():r.fulfill({json:r.request().url().includes('alerts/')?{features:[{properties:{status:'Actual',messageType:'Alert',expires:iso(900000),event:'Test alert'}}]}:{properties:{periods:[{startTime:iso(-1000),endTime:iso(900000),temperature:64,temperatureUnit:'F',windDirection:'NE',windSpeed:'10 mph',shortForecast:'Cloudy'}]}}}));
 await p.goto(process.env.BASE);await p.click('.hero .btn-primary');await p.click('#safetyDisclaimerDismiss');await p.waitForSelector('#lakeSignal:visible');assert.match(await p.innerText('#lakeTools'),/64°F.*NE 10 mph/);assert.match(await p.innerText('#lakeSignal'),/Test alert/);
 fail=true;await p.reload();await p.waitForFunction(()=>document.querySelector('#lakeSignal').innerText.includes('unavailable'));assert.doesNotMatch(await p.innerText('#lakeTools'),/64°F/);console.log('forecast, warning, failed refresh OK')
}finally{await b.close()}})()