;(() => {
  const el = (id) => document.getElementById(id)
  const dialog = el('dockPanel'),
    body = el('dockBody'),
    key = 'winniPersonalLaunch.v1'
  const actions = {
    dockBtn: 'Launch',
    fabMark: 'Mark',
    fabRecenter: 'Center',
    fabTrip: 'Record',
    fabTrips: 'Trips',
    fabMore: 'More',
  }
  for (const [id, label] of Object.entries(actions))
    el(id).dataset.caption = label
  const coords = (p) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`
  function read() {
    try {
      const point = JSON.parse(localStorage.getItem(key))
      if (
        point &&
        Number.isFinite(point.lat) &&
        Number.isFinite(point.lng) &&
        WINNI_BOUNDS.pad(0.2).contains(point)
      )
        return point
    } catch {}
    return null
  }
  let pin
  function mark() {
    if (pin) pin.remove()
    pin = null
    window.refreshDeck?.()
    const saved = read()
    if (saved)
      pin = L.marker(saved, {
        title: 'My launch',
        icon: L.divIcon({
          className: 'personalPin',
          html: '⚓',
          iconSize: [34, 34],
        }),
      })
        .addTo(map)
        .bindPopup(
          '<b>My launch</b><br>' +
            coords(saved) +
            '<br>Personal pin · not a route',
        )
  }
  window.readHomePin = read
  el('returnPin').onclick = () => {
    const home = read()
    if (!home || !pin) return mark()
    setFollow(false, {userGesture:true})
    map.setView(home, 15, {animate:false})
    pin.openPopup()
  }
  function append(tag, text, parent = body) {
    const item = document.createElement(tag)
    item.textContent = text
    parent.append(item)
    return item
  }
  function button(id, text, fn, parent = body) {
    const b = append('button', text, parent)
    b.id = id
    b.onclick = fn
    return b
  }
  function store(point) {
    try {
      if (point)
        localStorage.setItem(
          key,
          JSON.stringify({ lat: point.lat, lng: point.lng }),
        )
      else localStorage.removeItem(key)
    } catch {
      append('p', 'Storage unavailable. Your changes were not saved.')
      return
    }
    mark()
    render()
  }
  function personal(center) {
    const saved = read()
    if (saved) {
      append('p', 'Saved on this device · ' + coords(saved))
      button('viewDock', 'Show my launch on map', () => {
        dialog.close()
        setFollow(false, { userGesture: true })
        map.setView(saved, 15, { animate: false })
        pin.openPopup()
      })
      button('forgetDock', 'Remove pin', (e) => {
        e.target.remove()
        button('confirmForget', 'Confirm removal', () => store(null))
        button('cancelForget', 'Cancel', render)
      })
    } else {
      append(
        'p',
        'Pan the map until the center cross is on your ramp or dock, then save it here. This saves the map center, not your GPS position.',
      )
      append('strong', coords(center))
      button('saveDock', 'Save map center as launch', () => store(center))
    }
    append(
      'p',
      'Private to this browser. A pin is a reference, not a safe course. Use an up-to-date lake chart.',
    )
    append('h3', 'Lake directory')
  }
  function render(mode) {
    body.replaceChildren()
    const center = map.getCenter()
    el('dockTitle').textContent = mode === 'fuel' ? 'Fuel & ramps' : 'My launch'
    dialog.querySelector('header small').textContent = mode === 'fuel' ? 'WINNI NAV / DIRECTORY' : 'WINNI NAV / PERSONAL'
    if (mode !== 'fuel') personal(center)
    const tabs = append('div', '')
    tabs.className = 'dockTabs'
    append(
      'p',
      'Straight-line distances from map center, not travel distances. Includes unverified listings. Call before leaving.',
    )
    const list = append('div', '')
    list.id = 'dockList'
    const groups = {
      gas: 'Gas',
      diesel: 'Diesel',
      pumpout: 'Pump-out',
      launch: 'Ramps',
    }
    function choose(type) {
      list.replaceChildren()
      for (const tab of tabs.children)
        tab.setAttribute('aria-pressed', String(tab.id === type))
      const ranked = rankedDirectory(type, center)
      if (!ranked.length) append('p', 'No entries available.', list)
      for (const { p, d } of ranked) {
        const row = button(
          '',
          p.name,
          () => {
            dialog.close()
            showDirectoryPlace(p)
          },
          list,
        )
        const info = p.operator
        const closure = info?.closure?.[type]
        if (closure) {
          row.classList.add('hasClosure')
          append('strong', closure, row).className = 'dockClosure'
        }
        const details = append('div', serviceSummary(p), list)
        details.className = 'dockDetails'
        const contact = append('div', 'Phone: ', details)
        if (info?.phone) {
          const call = append('a', info.phone, contact)
          call.href = 'tel:' + info.phone.replace(/\D/g, '')
        } else contact.append('unknown')
        contact.append(' · Hours: ' + (info?.hours || 'unknown'))
        if (info) {
          const link = append('a', 'Operator checked ' + info.checked, details)
          link.href = info.sources[0]
          link.target = '_blank'
          link.rel = 'noopener noreferrer'
        } else append('div', 'Last verified: unknown', details)
        row.dataset.distance = d
        const meters = d * 1852
        const value = append('span', winniUnits.distance(meters), row)
        value.dataset.measure = 'distance'
        value.dataset.value = meters
      }
    }
    for (const [id, title] of Object.entries(groups))
      button(id, title, () => choose(id), tabs)
    choose('gas')
    dialog.scrollTop = 0
  }
  window.openFuel = () => {
    toggleSearch(false)
    render('fuel')
    dialog.showModal()
    dialog.scrollTop = 0
  }
  el('dockBtn').onclick = () => {
    render()
    dialog.showModal()
  }
  el('dockClose').onclick = () => dialog.close()
  function connection() {
    const status = el('connection')
    status.hidden = navigator.onLine
    status.textContent = navigator.onLine
      ? ''
      : 'Offline · Base map unavailable'
  }
  addEventListener('offline', connection)
  addEventListener('online', () => {
    connection()
    map.eachLayer((l) => {
      if (l instanceof L.TileLayer) l.redraw()
    })
  })
  window.addEventListener('DOMContentLoaded', () => {
    mark()
    connection()
  })
})()
