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
  function render() {
    body.replaceChildren()
    const center = map.getCenter(),
      saved = read()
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
    const tabs = append('div', '')
    tabs.className = 'dockTabs'
    append(
      'p',
      'Straight-line nautical miles from map center. Not travel distances. Confirm services and access before leaving.',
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
      const entries =
        type === 'launch'
          ? LAUNCHES
          : MARINAS.filter((m) => m.services?.includes(type))
      const ranked = entries
        .map((p) => ({ p, d: map.distance(center, p) / 1852 }))
        .sort((a, b) => a.d - b.d)
      if (!ranked.length) append('p', 'No entries available.', list)
      for (const { p, d } of ranked) {
        const row = button(
          '',
          p.name,
          () => {
            dialog.close()
            setFollow(false, { userGesture: true })
            map.setView(p, 15, { animate: false })
            const card = document.createElement('div')
            append('strong', p.name, card)
            append(
              'p',
              [groups[type], p.town, p.season, p.fee]
                .filter(Boolean)
                .join(' · '),
              card,
            )
            append('span', 'Approximate pin. Verify location and access.', card)
            L.popup({ maxWidth: 205, autoPanPaddingTopLeft: [20, 150] })
              .setLatLng(p)
              .setContent(card)
              .openOn(map)
          },
          list,
        )
        row.dataset.distance = d
        append('span', d.toFixed(1) + ' nm', row)
      }
    }
    for (const [id, title] of Object.entries(groups))
      button(id, title, () => choose(id), tabs)
    choose('gas')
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
