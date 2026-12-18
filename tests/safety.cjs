'use strict'
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await browser.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, serviceWorkers: 'block' })
    p.setDefaultTimeout(2000)
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    const origin = 'http://localhost:8931'
    await p.route('**/*', r => {
      const url = new URL(r.request().url())
      if (url.origin !== origin) return r.abort()
      return r.fulfill({path: path.join(__dirname, '..', url.pathname === '/' ? 'index.html' : url.pathname)})
    })
    await p.addInitScript(() => {
      window.shares = []
      navigator.share = async data => shares.push(data)
      localStorage.setItem('winniSafetyDisclaimerAcked', '1')
      navigator.geolocation.watchPosition = cb => { window.gps = cb; return 1 }
      window.fix = () => gps({ timestamp: Date.now(), coords: { latitude: 43.62, longitude: -71.32, accuracy: 7 } })
    })
    await p.goto(origin)
    await p.locator('.btn-primary:visible').first().click()
    await p.locator('#map').waitFor()
    await p.evaluate(() => { startTracking(); fix(); showRescueModal() })
    for (const width of [320, 375, 390]) {
      await p.setViewportSize({width, height: 640})
      const fits = await p.locator('#rescueLatLng').evaluate(el => {
        const body = document.querySelector('#modalBody')
        return el.clientWidth > 0 && el.scrollWidth <= el.clientWidth && body.scrollWidth <= body.clientWidth && el.getBoundingClientRect().right <= innerWidth
      })
      assert.ok(fits, `full coordinates fit at ${width}px`)
    }
    console.log('PASS mobile coordinates')
    const share = p.getByRole('button', { name: /share/i })
    assert.deepEqual(await p.evaluate(() => shares), [])
    assert.ok(await share.isVisible(), 'explicit Share action')
    await share.click()
    const sent = await p.evaluate(() => shares)
    assert.equal(sent.length, 1)
    assert.match(sent[0].text, /43.62000, -71.32000/)
    assert.match(sent[0].text, /UTC ±7 m/)
    await p.evaluate(() => {
      const now = Date.now()
      Date.now = () => now + 15000
      document.querySelector('#rescueShareBtn').click()
    })
    assert.equal(await p.evaluate(() => shares.length), 1)
    assert.equal(await share.count(), 0)
    assert.equal(await p.locator('#rescueLatLng').count(), 0)
    assert.ok(await p.locator('a[href="tel:911"]').first().isVisible())
    console.log('PASS explicit share and stale guard')
    await p.evaluate(() => { navigator.share = undefined; fix() })
    assert.equal(await share.count(), 0)
    assert.ok(await p.locator('#rescueCopyBtn').isVisible())
    await p.setViewportSize({width:320,height:568})
    await p.evaluate(() => { fix(); showRescueModal() })
    assert.ok((await p.locator('#modalTitle').boundingBox()).y >= 0, 'title visible on short phones')
    await p.locator('#modalActions button').click()
    console.log('PASS short phone close')
    for (const open of [() => showTripsModal(), () => openInfoModal(), () => document.getElementById('infoBtn').click()]) {
      await p.evaluate(open)
      const text = await p.innerText('#modalBody')
      assert.doesNotMatch(text, /auto-record|Start GPS to begin recording/)
      assert.match(text, /Start GPS.*good fix.*Record.*stop/i)
      await p.evaluate(() => cancelModal())
    }
    console.log('PASS Trips and both help dialogs')
    await p.setViewportSize({width:390,height:844})
    const tapMap = () => p.evaluate(() => map.fire('click', {latlng: map.getCenter()}))
    for (const form of ['', 'Buoy', 'Hazard', 'POI', 'Depth']) {
      await p.locator('#fabMark').click()
      await tapMap()
      if (form) await p.locator('#modalActions button').filter({hasText: form}).click()
      await p.getByRole('button', {name:'Cancel', exact:true}).click()
      assert.ok(await p.locator('#buoyBanner').isHidden(), `Cancel ${form} exits marking`)
      await tapMap()
      assert.ok(await p.locator('#modal').isHidden())
    }
    console.log('PASS cancel chooser and all mark forms')
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
})()
