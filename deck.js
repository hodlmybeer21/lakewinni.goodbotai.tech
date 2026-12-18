;(() => {
  const by = id => document.getElementById(id)
  const panel = by('displayPanel')
  panel.insertBefore(by('pwaInstall'), by('displayDone'))
  by('quickFuel').onclick = () => window.openFuel()
  by('displayBtn').onclick = () => { refreshDeck(); panel.showModal() }
  by('displayDone').onclick = () => panel.close()
  by('unitToggle').onclick = () => { window.winniUnits.toggle(); refreshDeck() }
  by('boatToggle').onclick = () => { document.body.classList.toggle('boating'); refreshDeck() }
  by('awakeToggle').onclick = () => {
    keepScreenOn = !keepScreenOn
    if (keepScreenOn) acquireWakeLock()
    else releaseWakeLock()
    refreshDeck()
  }
  window.refreshDeck = function () {
    const home = window.readHomePin(), btn = by('returnPin')
    btn.hidden = !home
    let detail = ''
    if (home && hasGpsFix() && !document.hidden) {
      const meters = map.distance(lastPos,home)
      detail = meters <= lastPos.accuracy ? 'Within GPS error' :
        (window.winniUnits?.distance(meters) ?? (meters/1852).toFixed(1)+' nm') + ' ' +
        _compassArrow(_bearingDeg(lastPos.lat,lastPos.lng,home.lat,home.lng))
    }
    btn.textContent = detail ? 'Home · direct\n'+detail : 'Home'
    btn.title = 'Straight-line reference, not a route'
    by('unitToggle').textContent = 'Units: ' + (window.winniUnits?.label() ?? 'Nautical')
    by('boatToggle').setAttribute('aria-pressed',document.body.classList.contains('boating'))
    by('awakeToggle').disabled = !navigator.wakeLock
    by('awakeToggle').setAttribute('aria-pressed',keepScreenOn)
    by('awakeInfo').textContent = !navigator.wakeLock ? 'Not supported here' : wakeLock ? 'Screen awake' : keepScreenOn ? 'Screen may sleep' : 'Normal screen timeout'
  }
  for(const event of ['winni-fix','DOMContentLoaded','storage']) addEventListener(event,refreshDeck)
  document.addEventListener('visibilitychange',refreshDeck)
  setInterval(()=>{ if(document.body.classList.contains('app-view')) refreshDeck() },1500)
  let demo
  function preview(){
    if(!document.body.classList.contains('landing-open') || !window.L) return
    if(demo) return demo.invalidateSize()
    demo = L.map('lakeDemo',{scrollWheelZoom:false,minZoom:10,maxZoom:15,maxBounds:WINNI_BOUNDS.pad(.2)})
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(demo)
    const tabs = [...by('demoTabs').children]
    const places = ["Downing's Landing",'Ellacoya State Park','Glendale Docks']
    tabs.forEach((tab,i)=>{
      const place = LAUNCHES.find(p=>p.name===places[i]); if(!place) return
      const marker=L.circleMarker(place,{radius:7,color:'white',fillColor:'#006e69',fillOpacity:1}).bindTooltip(place.name,{direction:'top'}).addTo(demo)
      tab.onclick=()=>{ demo.setView(place,13,{animate:false}); marker.openTooltip(); tabs.forEach(t=>t.setAttribute('aria-pressed',t===tab)) }
    })
    demo.setView(WINNI_CENTER,11)
    tabs[1].click()
  }
  addEventListener('DOMContentLoaded',preview)
  new MutationObserver(preview).observe(document.body,{attributes:true,attributeFilter:['class']})
  document.querySelectorAll('.tryMap').forEach(b=>b.onclick=()=>{
    openApp({fromLanding:true})
    const launch=()=>by(b.dataset.tool).click()
    if(by('safetyDisclaimer').offsetHeight) by('safetyDisclaimerDismiss').addEventListener('click',launch,{once:true})
    else launch()
  })
})()
