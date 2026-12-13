const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    for (const width of [390, 320, 1440]) {
      const p = await b.newPage({
          viewport: { width, height: width === 320 ? 610 : 844 },
        }),
        errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.setDefaultTimeout(3500)
      const el = (id) => p.locator('#' + id),
        click = (id) => el(id).click()
      await p.goto(process.env.BASE || 'http://127.0.0.1:3917/')
      await p.locator('.btn-primary:visible').first().click()
      await p.waitForTimeout(500)
      const rect = (id) => el(id).boundingBox()
      const warn = await rect('safetyDisclaimer')
      for (const id of ['hudData', 'layers']) {
        const a = await rect(id)
        assert(
          !a || a.y + a.height <= warn.y || a.y >= warn.y + warn.height,
          'warning obscured by ' + id,
        )
      }
      await click('safetyDisclaimerDismiss')
      console.log('warning clear', width)
      assert(
        (await rect('layers')).x >=
          (await rect('hudData')).x + (await rect('hudData')).width,
      )
      assert(await el('dockBtn').isVisible(), 'missing personal launch tools')
      await click('dockBtn')
      await click('saveDock')
      assert.match(await el('dockPanel').innerText(), /Saved on this device/i)
      await p.reload()
      await click('dockBtn')
      await click('viewDock')
      assert.match(await p.locator('.leaflet-popup').innerText(), /My launch/)
      await click('dockBtn')
      await click('forgetDock')
      await click('confirmForget')
      assert(!(await el('viewDock').count()))
      await click('dockClose')
      await click('dockBtn')
      assert(await el('gas').count(), 'no fuel finder')
      for (const id of ['diesel', 'launch', 'gas']) {
        await click(id)
        const rows = p.locator('#dockList button')
        assert(await rows.count())
        const ds = await rows.evaluateAll((rs) =>
          rs.map((r) => Number(r.dataset.distance)),
        )
        assert.deepEqual(
          ds,
          [...ds].sort((a, b) => a - b),
        )
      }
      await p.locator('#dockList button').first().click()
      assert.match(await p.locator('.leaflet-popup').innerText(), /verify/i)
      assert(await el('whereBtn').isVisible(), 'position hidden under More')
      assert(
        await p
          .locator('#landing a[href*="github.com/hodlmybeer21/lakewinni"]')
          .count(),
      )
      await p.context().setOffline(true)
      await p.waitForTimeout(250)
      assert.match(await el('connection').innerText(), /offline/i)
      for (const id of [
        'dockBtn',
        'fabTrip',
        'fabRecenter',
        'fabTrips',
        'fabMark',
        'fabMore',
      ]) {
        const box = await rect(id)
        assert(box.width >= 44 && box.x >= 0 && box.x + box.width <= width)
        assert(await el(id).getAttribute('data-caption'), 'missing label ' + id)
      }
      const safety = await p.evaluate(() => {
        localStorage.setItem(
          'winniLakeLevel',
          JSON.stringify({
            levelFt: 4.53,
            observedAt: new Date().toISOString(),
            source: 'reference reading (07/02/2026)',
          }),
        )
        return BRIDGES.map(bridgePopupHTML).join(' ')
      })
      assert(
        !safety.includes("Today's clearance") &&
          safety.includes('Current clearance unknown'),
        'no false live clearance',
      )
      // further tests
      assert.deepEqual(errors, [])
      await p.close()
    }
  } finally {
    await b.close()
  }
})()
