const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } })
    p.setDefaultTimeout(6000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const at = (id) => p.locator('#' + id),
      click = (id) => at(id).click(),
      text = (id) => at(id).innerText()
    await p.goto(process.env.BASE || 'http://127.0.0.1:3917/')
    await p.locator('.btn-primary:visible').first().click()
    await click('safetyDisclaimerDismiss')
    assert(await at('lakeTools').isVisible(), 'Lake kit missing')
    await click('lakeTools')
    await click('boatTab')
    await at('boat').fill('Sunfish')
    for (const [k, v] of Object.entries({
      lengthFt: '18',
      beam: '7',
      draft: '2.5',
      heightFt: '6',
    }))
      await at(k).fill(v)
    await click('keepBoat')
    await p.reload()
    await click('lakeTools')
    await click('boatTab')
    assert.equal(await at('draft').inputValue(), '2.5')
    await click('removeBoat')
    assert.equal(await at('boat').inputValue(), '')
    await click('mapKitTab')
    await click('downloadLake')
    await at('mapReady').waitFor()
    await p.evaluate(
      async () => await navigator.serviceWorker.ready.then(() => true),
    )
    await p.context().setOffline(true)
    await p.reload()
    await p.waitForFunction(() => document.querySelector('.winni-shore'))
    assert.match(await text('connection'), /shoreline/i)
    await p.context().setOffline(false)
    await click('lakeTools')
    await click('anchorTab')
    assert(await at('arm').isDisabled())
    const fix = (lat) =>
      p.evaluate((x) => {
        watchId = 888
        lastPos = { lat: x, lng: -71.32, accuracy: 5 }
        lastTime = Date.now()
        window.dispatchEvent(new Event('winni-fix'))
      }, lat)
    await fix(43.62)
    await click('arm')
    await click('kitDone')
    await p.evaluate(() => showLanding())
    assert(await at('disarm').isVisible())
    await fix(43.6204)
    await click('mute')
    assert.equal(await text('mute'), 'Resume sound')
    await fix(43.622)
    assert.equal(await text('mute'), 'Mute current alarm')
    await click('mute')
    assert.match(await text('watchState'), /outside/i)
    await p.evaluate(() => {
      lastTime -= 16000
      expireGpsFix()
    })
    assert.match(await text('watchState'), /lost/i)
    assert.equal(await text('mute'), 'Mute current alarm')
    await click('disarm')
    await click('weatherTab')
    await p.waitForFunction(
      () => document.querySelector('#forecast')?.textContent.includes('mph'),
      null,
      { timeout: 18000 },
    )
    console.log(await text('forecast'), await text('warnings'))
    await click('marksTab')
    assert.match(await text('kitPage'), /404.01/)
    await click('bars')
    assert.equal(await p.locator('.usgsBar').count(), 3)
    assert(
      !(await p.evaluate(() =>
        JSON.stringify(BUOY_TYPES).includes('returning from sea'),
      )),
    )
    await p.evaluate(() => showLanding())
    assert(await p.evaluate(() => watchId === null && !lastPos))
    const html = await (await p.request.get(new URL('/3d.html',p.url()).href)).text()
    assert.match(html,/Unverified report/)
    assert.doesNotMatch(html,/which way to pass|closest\.side|side\.side/)
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
