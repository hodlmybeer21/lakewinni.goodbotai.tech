const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const assert = require('node:assert/strict'),
  path = require('node:path')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    const p = await b.newPage({
        viewport: { width: 390, height: 844 },
        serviceWorkers: 'block',
      }),
      errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await p.route('**/*', (r) => {
      const url = r.request().url()
      if (url === 'https://localhost/')
        return r.fulfill({
          path: path.resolve(process.argv[2] || __dirname + '/../index.html'),
          contentType: 'text/html',
        })
      if (url.endsWith('/leaflet.js'))
        return r.fulfill({
          path: __dirname + '/../vendor/leaflet/leaflet.js',
          contentType: 'application/javascript',
          headers: { 'access-control-allow-origin': '*' },
        })
      return r.abort()
    })
    await p.clock.install({ time: new Date('2026-06-20T12:34:00Z') })
    await p.clock.pauseAt(new Date('2026-06-20T12:34:10Z'))
    await p.addInitScript(() => {
      window.watches = []
      window.$id = (id) => document.getElementById(id)
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          watchPosition(ok, bad) {
            return watches.push({ ok, bad }) - 1
          },
          clearWatch(i) {
            watches[i].closed = true
          },
        },
      })
      window.fix = (coords = {}, age = 0, i = watches.length - 1) =>
        watches[i].ok({
          timestamp: Date.now() - age,
          coords: {
            latitude: 43.62,
            longitude: -71.32,
            speed: 4,
            heading: 123,
            accuracy: 7,
            ...coords,
          },
        })
      window.state = () => [
        $id('speed').textContent,
        $id('heading').textContent,
        !!lastPos,
        !!userMarker,
        !!userAccuracyCircle,
        !!currentTrip,
        $id('hudRec').classList.contains('on'),
        $id('fabTrip').disabled,
        $id('tripRecBtn').disabled,
      ]
    })
    await p.goto('https://localhost/')
    const ev = (fn) => p.evaluate(fn),
      blank = ['—', '—', false, false, false, false, false, true, true]
    await ev(() => showRescueModal())
    assert.equal(
      await p
        .locator('#rescueLatLng, #modalBody a:not([href^="tel:"])')
        .count(),
      0,
      'no fallback coordinates, maps or SMS',
    )
    assert.match(await p.innerText('#modalBody'), /does not send/i)
    assert.equal(await p.locator('#modalBody a[href="tel:911"]').count(), 1)
    console.log('PASS no-fix rescue')

    await ev(() => {
      startTracking()
      startTripRecording()
    })
    assert.deepEqual(
      await ev(() => state()),
      blank,
      'no recording while acquiring',
    )
    await ev(() => fix({ heading: null, speed: null }, 2000))
    assert.equal(
      await p.inputValue('#rescueLatLng', { timeout: 500 }),
      '43.62000, -71.32000',
    )
    for (const id of ['modalBody', 'hudGpsText']) {
      const text = await p.innerText('#' + id)
      assert.match(text, /12:34:08/)
      assert.match(text, /±7 m/)
    }
    assert.deepEqual(await ev(() => state()), [
      '—',
      '—',
      true,
      true,
      true,
      false,
      false,
      false,
      false,
    ])
    console.log('PASS acquisition and timestamped fix without course')
    await ev(() => {
      fix()
      dispatchEvent(
        Object.assign(new Event('deviceorientation'), { alpha: 42 }),
      )
    })
    assert.deepEqual((await ev(() => state())).slice(0, 2), ['7.8', '123'])
    assert.match(await p.innerText('#hudData'), /course/i)
    await p.clock.fastForward(1000)
    await ev(() => fix({ speed: 0, heading: 123 }))
    assert.deepEqual((await ev(() => state())).slice(0, 2), ['0.0', '—'])
    console.log('PASS GPS course not device heading')
    await ev(() => $id('fabTrip').click())
    await p.clock.fastForward(2000)
    await ev(() => fix({ latitude: 43.621 }, 1000))
    const recorded = await ev(() => currentTrip.points)
    assert.equal(recorded.length, 2)
    await p.clock.fastForward(14500)
    assert.deepEqual(
      await ev(() => state()),
      blank,
      'timeout from fix, not arrival',
    )
    assert.match(await p.innerText('#hudGpsText'), /stale/i)
    assert.equal(await p.locator('#rescueLatLng').count(), 0)
    assert.deepEqual(
      await ev(() => JSON.parse(localStorage.winniTrips)[0].points),
      recorded,
    )
    assert.equal(recorded[1].t, '2026-06-20T12:34:12.000Z')
    console.log('PASS stale expiry stops trip without fake endpoint')
    await ev(() => {
      fix()
      startTripRecording()
      fix({ accuracy: 200 })
    })
    assert.deepEqual(await ev(() => state()), blank, 'poor accuracy')
    assert.match(await p.innerText('#hudGpsText'), /poor/i)
    assert.equal(
      await ev(() => JSON.parse(localStorage.winniTrips)[1].points.length),
      1,
    )
    for (const [coords, age] of [
      [{}, 16000],
      [{}, -100],
      [{ accuracy: null }, 0],
      [{ accuracy: 0 }, 0],
      [{ latitude: 91 }, 0],
      [{ longitude: -181 }, 0],
    ]) {
      await p.evaluate(([c, a]) => fix(c, a), [coords, age])
      assert.deepEqual(await ev(() => state()), blank)
    }
    await ev(() => fix())
    assert.equal(await ev(() => !!currentTrip), false)
    assert.equal(await p.locator('#rescueLatLng').count(), 1)
    console.log(
      'PASS poor, stale, invalid and recovered fixes; single point saved',
    )
    await ev(() => {
      startTripRecording()
      watches[0].bad({ code: 1 })
    })
    assert.deepEqual(await ev(() => state()), blank, 'denied')
    assert.match(await p.innerText('#hudGpsText'), /denied/i)
    assert.equal(
      await ev(() => watches[0].closed && watchId === null && !gpsFollow),
      true,
    )
    assert.equal(await ev(() => JSON.parse(localStorage.winniTrips).length), 3)
    await ev(() => {
      startTracking()
      fix({}, 0, 0)
      watches[0].bad({ code: 1 })
    })
    assert.deepEqual(await ev(() => state()), blank)
    assert.equal(await ev(() => watchId), 1)
    await ev(() => {
      fix()
      watches[1].bad({ code: 3 })
    })
    assert.deepEqual(await ev(() => state()), blank)
    await ev(() => {
      fix()
      startTripRecording()
      stopTracking()
      fix()
    })
    assert.deepEqual(await ev(() => state()), blank)
    assert.equal(
      await ev(() => JSON.parse(localStorage.winniTrips)[3].points.length),
      2,
    )
    assert.equal(await p.innerText('#modalTitle'), 'Trip recorded')
    console.log(
      'PASS denied, timeout, manual stop and late callbacks across restarts',
    )
    await ev(() => {
      cancelModal()
      startTracking()
      fix({}, 4000)
      startTripRecording()
    })
    const seed = await ev(() => currentTrip.points[0])
    assert.equal(seed.headingDeg, 123, 'seed keeps course')
    assert.ok(seed.speedKn > 7)
    assert.equal(Date.parse(seed.t), await ev(() => Date.now() - 4000))
    await ev(() => watches.at(-1).bad({ code: 2 }))
    assert.deepEqual(await ev(() => state()), blank)
    console.log('PASS actual fix time, speed and course on interrupted trip')
    assert.equal(
      await ev(() =>
        [...document.scripts].some((s) =>
          /exact lat\/lng|share-my-location|position will be sent/.test(
            s.textContent,
          ),
        ),
      ),
      false,
      'no inaccurate rescue promises',
    )
    console.log('PASS rescue guidance')
    await ev(() => {
      fix()
      startTripRecording()
      Storage.prototype.setItem = () => {
        throw new Error('quota')
      }
      stopTracking()
    })
    assert.deepEqual(await ev(() => state()), blank)
    assert.equal(await ev(() => storedTrips.length), 6)
    assert.match(await p.innerText('#modalBody'), /not saved/i)
    console.log('PASS storage failure keeps trip in memory and clears GPS')
    // NEXT
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
