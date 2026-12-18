;(() => {
  const $ = (id) => document.getElementById(id),
    kit = $('kit'),
    page = $('kitPage'),
    nav = $('kitNav')
  let active = 'weather'
  function add(tag, text = '', parent = page, cls = '') {
    const node = document.createElement(tag)
    node.textContent = text
    node.className = cls
    parent.append(node)
    return node
  }
  function btn(id, text, fn, parent = page, cls = '') {
    const b = add('button', text, parent, cls)
    b.id = id
    b.onclick = fn
    return b
  }
  function link(title, url, parent = page) {
    const a = add('a', title, parent)
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  function input(id, label, value, parent = page, type = 'number') {
    const i = add('input', '', add('label', label, parent))
    i.id = id
    i.type = type
    if (type === 'number') {
      i.min = '0.01'
      i.max = '999'
      i.step = '0.01'
    }
    i.value = value ?? ''
    i.required = true
    return i
  }
  function boat() {
    const key = 'winni.boat.v1'
    let saved
    try {
      saved = JSON.parse(localStorage.getItem(key))
    } catch {}
    add('h2', 'My boat')
    add(
      'p',
      'Use feet for all dimensions. Stored only in this browser. No automatic depth or clearance checks.',
    )
    const name = input('boat', 'Vessel name', saved?.boat, page, 'text')
    name.maxLength = 50
    const grid = add('div', '', page, 'grid')
    const fields = [
      name,
      ...Object.entries({
        lengthFt: 'Length',
        beam: 'Beam',
        draft: 'Draft',
        heightFt: 'Air draft',
      }).map(([k, label]) => input(k, label, saved?.[k], grid)),
    ]
    add('small', 'Draft: below water. Air draft: waterline to highest point.')
    const note = add('output')
    btn('keepBoat', 'Save profile', () => {
      if (fields.some((i) => !i.reportValidity()) || !name.value.trim()) return
      try {
        localStorage.setItem(
          key,
          JSON.stringify(
            Object.fromEntries(fields.map((i) => [i.id, i.value.trim()])),
          ),
        )
        note.textContent = 'Saved on this device.'
      } catch {
        note.textContent = 'Storage unavailable.'
      }
    })
    btn(
      'removeBoat',
      'Clear profile',
      () => {
        try {
          localStorage.removeItem(key)
          fields.forEach((i) => (i.value = ''))
          note.textContent = 'Profile cleared.'
        } catch {
          note.textContent = 'Cannot clear storage.'
        }
      },
      page,
      'secondary',
    )
  }
  const cacheName = 'personal-lake-shore-v1',
    file = '/data/shore.json'
  let shore,
    base,
    using = false
  function switchMap(on) {
    if (!shore) return
    using = on
    if (on) {
      if (base) map.removeLayer(base)
      shore.addTo(map)
      map.getContainer().style.background = '#dedfca'
      $('connection').hidden = false
      $('connection').textContent = 'USGS shoreline · not a chart'
    } else {
      shore.remove()
      if (base) base.addTo(map)
      map.getContainer().style.background = ''
      $('connection').hidden = navigator.onLine
      $('connection').textContent = navigator.onLine
        ? ''
        : 'Offline · No shoreline saved'
    }
  }
  function makeShore(feature) {
    if (
      feature?.properties?.GNIS_NAME !== 'Lake Winnipesaukee' ||
      feature.geometry?.type !== 'Polygon' ||
      feature.geometry.coordinates.length !== 153
    )
      throw Error('Incomplete shoreline')
    if (!map.getPane('shorePane'))
      map.createPane('shorePane').style.zIndex = 220
    return L.geoJSON(feature, {
      pane: 'shorePane',
      interactive: false,
      attribution: 'USGS NHD · reference',
      style: {
        className: 'winni-shore',
        color: '#397276',
        fillColor: '#99d4e8',
        fillOpacity: 1,
        weight: 1,
        smoothFactor: 0.25,
      },
    })
  }
  addEventListener('DOMContentLoaded', async () => {
    map.eachLayer((l) => {
      if (l instanceof L.TileLayer) base = l
    })
    try {
      const cached = await (await caches.open(cacheName)).match(file)
      if (cached) {
        shore = makeShore(await cached.json())
        if (!navigator.onLine) switchMap(true)
        if (kit.open && active === 'mapKit') show(active)
      }
    } catch {
      if (!navigator.onLine)
        $('connection').textContent = 'Offline · map unavailable'
    }
  })
  addEventListener('offline', () => {
    if (shore) switchMap(true)
  })
  addEventListener('online', () => {
    if (using) switchMap(true)
  })
  function mapKit() {
    add('h2', 'Offline shoreline')
    add(
      'p',
      'Download the USGS lake outline, including mapped islands. General orientation only: small islands, docks, rocks and depths may be missing. No street tiles or 3D offline.',
    )
    add(
      'small',
      'USGS National Hydrography Dataset · feature 107204653 · source date September 2009.',
    )
    const status = add('output', shore ? 'Saved on this device' : '')
    if (shore) status.id = 'mapReady'
    if (!shore)
      btn('downloadLake', 'Download lake map', async (e) => {
        e.target.disabled = true
        try {
          if (!navigator.serviceWorker?.controller)
            throw Error('Reload online to finish installing the app.')
          const res = await fetch(file, {
            cache: 'no-store',
            signal: AbortSignal.timeout(20000),
          })
          if (!res.ok) throw Error()
          const layer = makeShore(await res.clone().json())
          await (await caches.open(cacheName)).put(file, res)
          shore = layer
          switchMap(true)
          if (kit.open && active === 'mapKit') show(active)
        } catch (err) {
          status.textContent = err.message.startsWith('Reload')
            ? err.message
            : 'Could not save. Check connection and storage.'
          e.target.disabled = false
        }
      })
    else {
      btn('useLake', using ? 'Use online tiles' : 'Show offline map', () => {
        switchMap(!using)
        kit.close()
      }).disabled = using && !navigator.onLine
      btn(
        'removeLake',
        'Remove download',
        async () => {
          try {
            await caches.delete(cacheName)
            switchMap(false)
            shore = null
            show(active)
          } catch {
            status.textContent = 'Cannot clear download.'
          }
        },
        page,
        'secondary',
      )
    }
    add(
      'p',
      'Test in airplane mode before leaving. Your browser may evict saved data.',
    )
    link(
      'USGS source',
      'https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/12',
    )
  }

  let origin,
    ring,
    sound,
    lastAlarm = 0,
    weatherWarning = '',
    driftWarning = '',
    muted = false
  function signal() {
    const n = $('lakeSignal')
    n.hidden = !driftWarning && !weatherWarning
    n.textContent = [driftWarning, weatherWarning].filter(Boolean).join(' · ')
    n.onclick = () => show(driftWarning ? 'anchor' : 'weather')
    const banner = $('kitStatus')
    banner.hidden = n.hidden
    banner.textContent = n.textContent
    banner.onclick = n.onclick
  }
  function tone() {
    try {
      const o = sound.createOscillator()
      o.frequency.value = 820
      const g = sound.createGain()
      g.gain.value = 0.17
      o.connect(g)
      g.connect(sound.destination)
      o.start()
      o.stop(sound.currentTime + 0.45)
    } catch {}
  }
  function updateWatch() {
    const previous = driftWarning
    const good = hasGpsFix() && lastPos.accuracy <= 15 && !document.hidden
    let message = good
      ? 'GPS ready · ±' + winniUnits.accuracy(lastPos.accuracy)
      : `Start GPS and wait for accuracy within ${winniUnits.distance(15)}.`
    driftWarning = ''
    if (origin) {
      if (!good) driftWarning = 'Anchor watch · GPS lost or unreliable'
      else {
        const d = map.distance(origin, lastPos)
        message = `${winniUnits.shortDistance(d)} from start · ${winniUnits.shortDistance(origin.radius)} limit`
        if (d >= origin.radius) driftWarning = 'Anchor watch · outside radius'
        else if (d + origin.accuracy + lastPos.accuracy >= origin.radius)
          driftWarning = 'Anchor watch · near limit, check position'
      }
      if (previous !== driftWarning) {
        muted = false
        lastAlarm = 0
      }
      if ($('mute')) {
        $('mute').disabled = !driftWarning
        $('mute').textContent = muted ? 'Resume sound' : 'Mute current alarm'
      }
      if (driftWarning && !muted && Date.now() - lastAlarm >= 5000) {
        tone()
        navigator.vibrate?.([200, 100, 200])
        lastAlarm = Date.now()
      }
      if (!driftWarning) muted = false
    }
    signal()
    if (!$('watchState')) return
    $('watchState').textContent = [
      driftWarning,
      message,
      origin &&
        (sound?.state !== 'running'
          ? 'Audio unavailable'
          : muted
            ? 'Sound muted'
            : 'Sound enabled'),
    ]
      .filter(Boolean)
      .join(' · ')
    $('arm').disabled = !!origin || !good
  }
  function anchor() {
    add('h2', 'Anchor watch')
    add(
      'p',
      'Foreground only. Keep the screen awake and this map visible. No alarm if the browser sleeps, closes or loses power. Maintain a lookout.',
      page,
      'danger',
    )
    add(
      'p',
      'Arms at your current GPS position, not the anchor on the bottom. Allow for swing and GPS error. Test sound before use.',
    )
    const radius = input('radius', 'Radius (meters)', origin?.radius || 50)
    radius.min = '35'
    radius.max = '500'
    radius.step = '1'
    radius.disabled = !!origin
    add('output').id = 'watchState'
    btn('arm', 'Arm & test sound', () => {
      if (
        !radius.reportValidity() ||
        !hasGpsFix() ||
        lastPos.accuracy > 15 ||
        document.hidden ||
        origin
      )
        return
      origin = {
        lat: lastPos.lat,
        lng: lastPos.lng,
        accuracy: lastPos.accuracy,
        radius: radius.valueAsNumber,
      }
      muted = false
      lastAlarm = 0
      ring = L.circle(origin, {
        radius: origin.radius,
        color: '#b04d13',
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(map)
      try {
        sound ??= new AudioContext()
        sound.resume().catch(() => {})
        tone()
      } catch {}
      show('anchor')
    })
    if (origin) {
      btn('mute', muted ? 'Resume sound' : 'Mute current alarm', () => {
        muted = !muted
        show('anchor')
      })
      btn('disarm', 'Disarm', () => {
        ring.remove()
        origin = null
        muted = false
        show('anchor')
      })
    }
    updateWatch()
  }
  addEventListener('winni-fix', updateWatch)
  addEventListener('winni-units', updateWatch)
  addEventListener('winni-leave', (event) => {
    if (!origin) return
    event.preventDefault()
    show('anchor')
    add('p', 'Disarm anchor watch before leaving the map.', page, 'danger')
  })
  document.addEventListener('visibilitychange', updateWatch)
  setInterval(() => {
    if (origin || (kit.open && active === 'anchor')) updateWatch()
  }, 1000)

  const eastern = (t) =>
    new Date(t).toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
    })
  let forecasts = [],
    alerts = [],
    observed = '',
    checked = 0,
    refreshing = false
  function paint() {
    const offline =
      !navigator.onLine || !checked || Date.now() - checked > 600000
    const now = Date.now(),
      hours = forecasts.filter(
        (h) =>
          Date.parse(h.endTime) > now &&
          Date.parse(h.startTime) < now + 6 * 3600000,
      )
    const storm = hours.find((h) =>
      /thunder|t-storm|lightning/i.test(h.shortForecast),
    )
    const current = alerts.filter((x) => Date.parse(x.expires) > now)
    weatherWarning = offline
      ? refreshing
        ? ''
        : 'Weather unavailable'
      : current[0]?.event ||
        (storm ? 'Storm risk · ' + eastern(storm.startTime) + ' ET' : '')
    signal()
    const hour = hours.find(h => Date.parse(h.startTime) <= now)
    $('lakeTools').textContent = !offline && hour
      ? `Lake kit · Forecast ${hour.temperature}°${hour.temperatureUnit} · ${hour.windDirection || ''} ${hour.windSpeed}`
      : 'Lake kit · ' + (refreshing ? 'Checking weather…' : 'Forecast unavailable')
    if (!$('forecast')) return
    $('warnings').textContent = offline
      ? refreshing
        ? 'Checking National Weather Service…'
        : 'Alerts unavailable. Check NWS directly.'
      : [
          'Checked ' + eastern(checked) + ' ET',
          ...current.map((x) => x.headline || x.event),
          ...(!current.length ? ['No active county alerts returned.'] : []),
          storm && 'Thunderstorms possible in next six hours.',
        ]
          .filter(Boolean)
          .join(' · ')
    $('warnings').className = weatherWarning ? 'danger' : 'card'
    $('forecast').textContent = offline
      ? ''
      : hours
          .map(
            (h) =>
              `${eastern(h.startTime)} · ${h.temperature}°${h.temperatureUnit} · ${h.windDirection} ${h.windSpeed} · ${h.shortForecast}`,
          )
          .join('\n') || 'Forecast unavailable'
    $('observation').textContent = offline ? '' : observed
  }
  async function refresh() {
    if (refreshing) return
    refreshing = true
    paint()
    async function get(url) {
      const res = await fetch('https://api.weather.gov/' + url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok) throw Error()
      return res.json()
    }
    try {
      const [a, h, o] = await Promise.all([
        get('alerts/active?zone=NHC001,NHC003'),
        get('gridpoints/GYX/38,50/forecast/hourly').catch(() => null),
        get('stations/KLCI/observations/latest').catch(() => null),
      ])
      if (
        !Array.isArray(a.features) ||
        a.pagination?.next ||
        a.features.some(
          (f) => !Number.isFinite(Date.parse(f.properties?.expires)),
        )
      )
        throw Error()
      alerts = a.features
        .map((x) => x.properties)
        .filter((x) => x.status === 'Actual' && x.messageType !== 'Cancel')
      forecasts = Array.isArray(h?.properties?.periods)
        ? h.properties.periods
        : []
      const obs = o?.properties
      observed =
        obs && Date.now() - Date.parse(obs.timestamp) < 7200000
          ? 'Laconia airport · ' +
            eastern(obs.timestamp) +
            ' ET · ' +
            (obs.textDescription || '') +
            (Number.isFinite(obs.temperature?.value)
              ? ' ' + Math.round(obs.temperature.value * 1.8 + 32) + '°F'
              : '')
          : 'Recent observation unavailable'
      checked = Date.now()
    } catch {
      checked = 0
    } finally {
      refreshing = false
      paint()
    }
  }
  function weather() {
    add('h2', 'Lake weather')
    add(
      'p',
      'National Weather Service · Belknap & Carroll counties. Central lake hourly outlook, Eastern time. Updates every five minutes while visible. Not a lightning detector or background warning service.',
    )
    add('p').id = 'warnings'
    add('p').id = 'observation'
    const f = add('div', '', page, 'card')
    f.id = 'forecast'
    f.style.whiteSpace = 'pre-line'
    btn('refreshWx', 'Refresh', refresh)
    link(
      'NWS forecast and warnings ↗',
      'https://forecast.weather.gov/MapClick.php?lat=43.62&lon=-71.32',
    )
    link('NWS radar ↗', 'https://radar.weather.gov/station/KGYX/standard')
    paint()
    if (!checked) refresh()
  }
  function visibleWeather() {
    if (document.hidden || !document.body.classList.contains('app-view')) return
    paint()
    if (navigator.onLine && Date.now() - checked >= 300000) refresh()
  }
  addEventListener('offline', paint)
  addEventListener('online', visibleWeather)
  document.addEventListener('visibilitychange', visibleWeather)
  new MutationObserver(visibleWeather).observe(document.body, {
    attributes: true,
    attributeFilter: ['class'],
  })
  setInterval(visibleWeather, 30000)
  addEventListener('DOMContentLoaded', visibleWeather)

  // USGS GNIS geographic names. These representative points are NOT buoy fixes.
  const bars = [
    ['The Witches', 870410, 43.603696, -71.40035],
    ['Beckys Garden', 865501, 43.685917, -71.431463],
    ['Nipple Rock', 868745, 43.614252, -71.375628],
  ]
  let geo
  function marks() {
    add('h2', 'New Hampshire markers')
    add(
      'p',
      'Identify the physical marker first. Colored pins and 3D symbols are unverified reports, not steering instructions.',
      page,
      'danger',
    )
    for (const [title, note] of [
      [
        'White spar · black top',
        'East–west course: pass north. North–south course: pass east.',
      ],
      [
        'White spar · red top',
        'East–west course: pass south. North–south course: pass west.',
      ],
      [
        'Solid red and solid black',
        'Paired markers define a channel between them. A flashing light alone does not govern passage; check the adjacent spar.',
      ],
    ]) {
      const c = add('div', '', page, 'card')
      add('strong', title, c)
      add('p', note, c)
    }
    link(
      'NH Saf-C 404.01–02 · official rules ↗',
      'https://www.gc.nh.gov/rules/state_agencies/saf-c400.html',
    )
    add('h2', 'Named bars · USGS')
    add(
      'p',
      'Representative locations only, not boundaries, depth surveys or a complete hazard inventory. Verify against a current chart.',
    )
    if (!geo) {
      geo = L.layerGroup()
      for (const [name, id, lat, lng] of bars) {
        const card = document.createElement('div')
        add('strong', name, card)
        add(
          'p',
          'USGS GNIS ' +
            id +
            ' · approximate bar location only. Extent and depth unknown.',
          card,
        )
        L.marker([lat, lng], {
          icon: L.divIcon({
            className: 'usgsBar',
            html: '!',
            iconSize: [24, 24],
          }),
          title: name,
        })
          .bindPopup(card)
          .addTo(geo)
      }
    }
    btn('bars', map.hasLayer(geo) ? 'Hide bars' : 'Show named bars', () => {
      if (map.hasLayer(geo)) geo.remove()
      else geo.addTo(map)
      kit.close()
    })
    for (const [name, id] of bars)
      link(
        name + ' · GNIS ' + id,
        'https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer/7/query?where=gaz_id%3D' +
          id +
          '&outFields=*&outSR=4326&f=geojson',
      )
  }

  const tabs = {
    marks: ['Marks', marks],
    weather: ['Weather', weather],
    anchor: ['Anchor', anchor],
    mapKit: ['Map', mapKit],
    boat: ['Boat', boat],
  }
  function show(id) {
    active = id
    for (const b of nav.children)
      b.setAttribute('aria-pressed', String(b.id === id + 'Tab'))
    page.replaceChildren()
    tabs[id][1]()
    if (!kit.open) kit.showModal()
    kit.scrollTop = 0
  }
  for (const [id, [label]] of Object.entries(tabs))
    btn(id + 'Tab', label, () => show(id), nav)
  $('lakeTools').onclick = () => show('weather')
  $('kitDone').onclick = () => kit.close()
})()
