const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ serviceWorkers: 'block' })
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    const base = 'http://127.0.0.1:8933/'
    await p.route('**/*', r => {
      const url = r.request().url()
      if (!url.startsWith(base)) return r.abort()
      return r.fulfill({ path: path.join(__dirname, '..', new URL(url).pathname === '/' ? 'index.html' : new URL(url).pathname) })
    })
    await p.goto(base)
    const read = () => p.evaluate(() => {
      const u = window.winniUnits
      return u && [u.label(), u.distance(1852), u.distance(7), u.speed(10), u.speed(null), u.speed(0)]
    })
    assert.deepEqual(await read(), ['Nautical', '1.00 nm', '7 m', '10.0 kn', '—', '0.0 kn'])
    await p.evaluate(() => winniUnits.toggle())
    await p.reload()
    assert.deepEqual(await read(), ['US', '1.15 mi', '23 ft', '11.5 mph', '—', '0.0 mph'])
    await p.evaluate(() => {
      watchId = 0
      onPos({ timestamp: Date.now(), coords: { latitude: 43.62, longitude: -71.32, accuracy: 7, speed: 4 } })
      showRescueModal()
    })
    const hud = () => p.evaluate(() => [speed.textContent, speed.nextElementSibling.textContent, hudGpsText.textContent, rescuePosition.textContent])
    const us = await hud()
    assert.deepEqual(us.slice(0, 2), ['8.9', 'mph'])
    assert.match(us[2], /±23 ft/)
    assert.match(us[3], /±23 ft[\s\S]* mi,/)
    await p.evaluate(() => winniUnits.toggle())
    const nautical = await hud()
    assert.deepEqual(nautical.slice(0, 2), ['7.8', 'kn'])
    assert.match(nautical[3], /±7 m[\s\S]* nm,/)
    const views = await p.evaluate(() => {
      const t = { id: 'demo', started: Date.now(), name: 'test', points: [
        { t: 100, lat: 43.62, lng: -71.32, speedKn: 10 },
        { t: 8000, lat: 43.63, lng: -71.32, speedKn: 0 },
      ] }
      storedTrips.push(t)
      addTripToLayer(t)
      showTripsModal()
      const list = modalBody.textContent
      promptNameTrip(t)
      tripNameInput.value = 'draft'
      winniUnits.toggle()
      const summary = modalBody.textContent
      const draft = tripNameInput.value
      openShippedRouteModal(t)
      const route = modalBody.textContent
      const line = layers.trips.getLayers().find(l => l instanceof L.Polyline)
      line.addTo(map).openPopup()
      const popup = line.getPopup().getElement().textContent
      return {list, summary, draft, route, popup, speed: t.points[0].speedKn}
    })
    assert.match(views.list, /nm total[\s\S]*nm .*10.0 kn/)
    assert.equal(views.draft, 'draft')
    assert.equal(views.speed, 10)
    assert.match(views.summary, /mi[\s\S]*11.5 mph/)
    assert.match(views.route, / mi\./)
    assert.match(views.popup, / mi[\s\S]*11.5 mph/)
    const displays = await p.evaluate(() => {
      cancelModal()
      dockBtn.click()
      const gas = dockList.textContent
      winniUnits.toggle()
      const nautical = dockList.textContent
      dockClose.click()
      winniUnits.toggle()
      lakeTools.click()
      anchorTab.click()
      return [gas, nautical, watchState.textContent, radius.value]
    })
    assert.match(displays[0], / mi/)
    assert.match(displays[1], / nm/)
    assert.match(displays[2], /±23 ft/)
    assert.equal(displays[3], '50')
    const anchor = await p.evaluate(() => {
      radius.value = '150'
      arm.click()
      const us = watchState.textContent
      winniUnits.toggle()
      return [us, watchState.textContent, radius.value]
    })
    assert.match(anchor[0], /492 ft limit/)
    assert.match(anchor[1], /150 m limit/)
    assert.equal(anchor[2], '150')
    assert.deepEqual(errors, [])
    console.log('PASS units')
  } finally {
    await browser.close()
  }
})()
