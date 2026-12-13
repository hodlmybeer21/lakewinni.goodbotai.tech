# Winni Nav

A personal planning map and GPS log for Lake Winnipesaukee, NH. **Not a chart, routing system or emergency service.** Lines do not guarantee safe passage. Use current charts and observe posted markers. The separate 3D mode is experimental, not guidance.

## Lake kit

- Map: while online download `data/shore.json` (USGS NHD waterbody 107204653, September 2009, rounded to six decimals). Offline overview only. Test a reload in airplane mode before departure. Not current shoreline, depth or clearance.
- Weather: NWS KLCI observations, GYX 38,50 hourly forecast and Belknap/Carroll county alerts. Foreground with internet only; not storm tracking or guaranteed warnings.
- Anchor: set a radius at a reliable GPS fix. Audio and vibration depend on device support. Keep the page visible, screen awake and a human lookout. Leaving the page ends monitoring.
- Marks: NH Saf-C 404 and USGS GNIS named bars. GNIS points indicate names only. No verified live buoy positions or complete hazard survey.
- Boat: local dimensions in feet. Not used to calculate safe passage.

## Run and contribute

Serve this folder with `python3 -m http.server 3917 --bind 127.0.0.1` and open http://127.0.0.1:3917/. Use HTTPS on devices. No account, API key or build step. To test, install playwright-core separately and run `PLAYWRIGHT_CORE=/absolute/path/to/node_modules/playwright-core node tests/helm.cjs` with Chrome installed. Use disposable browser profiles. For data corrections, include a public source and date, not private tracks or personal location history.

**Launch** saves a map-center pin in this browser. Gas, diesel, pump-outs and ramps are sorted from the selected map center, never by navigable distance. Tiles need a connection and requests reveal the viewed area. Local notes are not a shared live feed. Back up important tracks before clearing site data.

Live: **https://lakewinni.goodbotai.tech**

## What it does

- **Live GPS dot** for your boat (phone GPS, accuracy varies) with a **pickable vessel icon** — 9 options (🚤 speedboat, ⛵ sailboat, 🛥 yacht, 🚣 kayak, 🛶 canoe, 🏄 paddleboard, 🤿 diver, 🎣 fishing, 🧜‍♀️ mermaid). Defaults to speedboat. Saved locally per device. First-time visitors are prompted when they tap Start GPS; everyone can change it any time from the 🚤 button in the action bar.
- **🛰 3D Driving Mode** — chase-cam 3D view of the lake with live GPS, unverified reports without passing guidance, three camera modes (chase / cockpit / orbit). Procedural Three.js — no asset pipeline. Tap the 🛰 in the action bar, or open **https://lakewinni.goodbotai.tech/3d.html** directly. Buoys come from the same `localStorage.winniBuoys` the 2D map writes to, so they appear automatically.
- **Speed** in knots + **GPS course** in degrees + **compass rose**
- **Public boat launches** — all 18+ NH launches with fees, parking notes, and restrictions
- **Major islands** (rough polygons, for orientation only)
- **Crowdsourced buoys** — tap a button, tap the map, log any buoy you see while boating. Saves to your phone's localStorage. Export as JSON anytime.
- **Crowdsourced hazards** — rocks, shoals, shallow areas, strong currents. Same workflow as buoys. Red triangle markers.
- **NH GRANIT bathymetry** — bathymetric contours (every 20 ft) and depth-band polygons from NH GRANIT/NHDES. **Off by default** with a permanent disclaimer banner while on. Cached locally so it only downloads once per device.
- **Trip logging** — tap Record separately after starting GPS; keep the page visible. When you stop, you get a popup with distance, duration, max speed, and the chance to name it. Past trips stay on the map and can be exported as GPX (Google Earth, Garmin BaseCamp, etc.).
- **Marinas & fuel docks** — ~40 marinas on the lake with services (gas, diesel, pump-out, moorings, etc.), season, and a "Route to here" button that drops a pin into Google Maps for turn-by-turn directions from your launch. Each popup carries a reference citation.
- **Bridge references** — no current clearance is inferred from the lake gauge. Check directly before transit.
- **POIs (restaurants / hotels / groceries / historic sites by boat)** — 38 directory-seeded entries across the lake's main dock towns (restaurants, hotels, groceries) plus 10 curated Historic Landmarks & Sites. Each category has its own sub-toggle in the Layers panel. Tap 📍 → 🍽 POI to add one anywhere on the lake.
- **🧭 Shipped recommended routes** — captain-drawn channels baked into the app, fetched from `data/winni-routes.json` and cached locally. Rendered as **solid orange** lines (vs your finger-drawn routes which are **blue dashed**) so the two are visually distinct at a glance. Tap for label, distance, GPX export, or "Route to start" in Google Maps. Twelve routes shipped (~79 nm total) in two families: **cross-lake channels** (sections 01–05, ~61 nm, form a 44.9 nm counter-clockwise loop with route 01 as a western shortcut) and **island circuits** (sections 06–12, ~18 nm — tight circumnavigations of Cow, Ragged, and Little Bear islands, approaches to Sandy Island, and two long along-shore channels running the east and south sides of Long Island). Closed loops (route 07, Cow Island inner loop) are auto-detected from the geometry. No endpoint markers — the lines themselves are the visual; tap any line for the popup.
- **🆘 Where am I?** — read current coordinates to a dispatcher yourself; nothing is sent.

## What it does NOT do (yet)

- **No official buoy data.** USCG ATON dataset is coastal-only — inland lake buoys on Winnipesaukee are maintained by NH Marine Patrol (~600 of them) and not published in machine-readable form. A printed cruising chart (sold at marinas) is the authoritative source. Buoy layer is user-contributed; populate it by boating and tapping.
- **No hardcoded hazards.** Earlier versions had hardcoded points (The Broads, Rocky Shoal, Five-Finger Point), but the coordinates were not authoritative and several were in the wrong place. Hazards are now crowdsourced the same way as buoys.
- **No no-wake zones.** Earlier versions included 50 zones from NH Admin Rules, but the polygon coordinates were inaccurate. Removed 2026-07-05. A crowdsourced no-wake layer would work the same way as buoys if you want one.
- **Not a navigation system.** Recreation aid. Always defer to official charts and visual markers.

## Files

```
winni-map/
├── index.html        ← The whole app (HTML + CSS + JS, single file, ~62 KB)
├── README.md         ← This file (user-facing)
├── AGENTS.md         ← Session handoff for future agents (project context)
└── vercel.json       ← Vercel static config
```

## How to use it

### Open on your phone
1. Open **https://lakewinni.goodbotai.tech** in Chrome or Safari
2. Tap **Start GPS** and grant location permission
3. Your dot will start updating on the map

> **First-time visitors: all data layers (Buoys, Hazards, Trips, Launches, Marinas, POIs, Routes, Bridges, NH Bathymetry) start OFF.** Open the layer panel (top-right chip) and toggle each one on to explore. The base map + island polygons are always visible for orientation.

### Local development
```bash
cd winni-map
python3 -m http.server 8765
# open http://localhost:8765
```

Note: HTTPS is required for `navigator.geolocation` in most browsers, so the hosted URL works better than localhost for testing GPS.

## Crowdsourcing buoys and hazards

Since official data isn't freely available, these layers are built by **you and your crew** while boating:

1. Tap **📍** (bottom-right) to enter add mode
2. Tap anywhere on the map where you see a buoy or hazard
3. Pick **Buoy** or **Hazard**
4. Pick its type/color
5. Add an optional note
6. Tap **Save**

Buoys are circles (red nun / green can / white / yellow), hazards are red triangles (rock / submerged / shallow / current / other). Both are stored in `localStorage` and persist across sessions on the same device.

**Export** — tap 💾 to download your data as JSON.

## Trip logging

Tap **Start GPS** to begin a trip. A teal dotted line trails behind your boat as you move. When you tap **Stop GPS**, the trip auto-saves and a popup asks for a name. Past trips are visible (toggleable via the Trips layer) and can be exported as GPX from the 🛶 Trips modal — individually or all-at-once.

## Trip import (GPX)

Cleared your browser history and lost your trips? Tap **🛶 → 📥 Import GPX…** to restore them from a previously exported file. Accepts both the single-trip `Export GPX` and the bundled `Export all (GPX)` formats produced by this app, plus any standard GPX 1.1 file (Google Earth, Garmin BaseCamp, Strava, etc.). Imported trips are deduped by `name + first/last point` so re-importing the same file is a no-op, but multiple distinct trips import cleanly. Each gets a fresh internal id and the original `started` timestamp from the GPX `<metadata><time>`. Speed (`<speed>`, m/s) is converted back to knots for matching the rest of the app.

## App maintenance (origin-scoped)

Two buttons inside the **ⓘ Info modal** cover housekeeping without nuking the rest of your browser:

- **🔄 Check for app updates** — asks the service worker to fetch the latest code from Vercel and reload. Use it if the app feels stuck on an older version. Never touches your trips, buoys, hazards, POIs, or any other local data.
- **🧹 Reset app data…** — wipes *only* this site's localStorage and service-worker cache. Other websites and tabs are unaffected (localStorage and CacheStorage are origin-scoped by the browser — that's a platform guarantee, not an app promise). Confirmation dialog explicitly states the scope. To restore afterwards, use 🛶 → 📥 Import GPX (trips) or re-import the 💾 JSON (all layers).

This replaces the "clear all browser data" workaround that was nuking localStorage. localStorage and CacheStorage are origin-scoped — clearing them for *one* origin doesn't touch any other site, so the in-app reset can be just as surgical as the browser's main "Clear browsing data" menu is broad.

## NH GRANIT bathymetry (reference)

Toggle **NH Bathymetry** in the layer panel. While on, a yellow disclaimer banner stays visible: *"NH Bathymetry (NH GRANIT/NHDES) — reference only, NOT for navigation. Verify on an authoritative cruising chart."* The NHDES license says exactly this — we surface it.

Data is fetched once from NH GRANIT/NHDES feature services and cached in localStorage for 30 days. The fetch is ~10 MB total.

## How it works (technical)

- **Leaflet 1.9.4** for the 2D map (local copy)
- **OpenStreetMap** tiles (free, no API key)
- **`navigator.geolocation.watchPosition`** with `enableHighAccuracy: true` for GPS
- **`DeviceOrientationEvent`** for compass heading on iOS (`webkitCompassHeading`) and Android (`alpha`)
- **`localStorage`** for all crowdsourced data persistence
- **Single-file deploy** — no build step, no dependencies to install

## Data sources

- **Public launches:** [Roche Realty Lake Winnipesaukee launch list](https://rocherealty.com/boat-launches/), cross-checked with [lakewinnipesaukee.net](http://lakewinnipesaukee.net/boating/boat-launches-lakes-region-nh/)
- **NH GRANIT bathymetry:** [NH Department of Environmental Services](https://nhgeodata.unh.edu), via NH GRANIT. **Not for navigation** — the NHDES license explicitly says so. The app shows a disclaimer banner whenever this layer is on and repeats it in every popup.
- **Buoys & hazards:** Community-contributed. Authoritative source: a printed cruising chart for the lake + NH Marine Patrol buoys on the water.
- **Marinas:** A 2013 reference Lake Winnipesaukee marina directory + marina websites. Each popup carries a `source` citation.
- **POIs (restaurants / hotels / groceries):** A 2014 restaurants-by-boat directory + a 2016 hotels-with-docking directory + community contributions. Stale data — verify hours before departing.
- **POIs (Historic Landmarks & Sites):** Tyler reference list 2026-07-12 with one-line primary refs (NH Division of Parks, Lake Winnipesaukee Historical Society, NRHP, New England Historical Society, NH Historical Society). For cultural/lore only — not navigation. The Witches is also seeded as a hazards-layer rock marker (see Crowdsourced hazards below).
- **Lake level:** [USGS 01080000](https://waterdata.usgs.gov/monitoring-location/01080000/) (Lake Winnipesaukee at Weirs Beach). If the USGS feed is offline, call your nearest marina or town dock for today's reading.

## Roadmap

- [x] **v1.1** — Trip logging ✅ shipped 2026-07-05
- [x] **v1.2** — Hazards crowdsourced ✅ shipped 2026-07-05
- [x] **v1.3** — NH GRANIT bathymetry reference layer ✅ shipped 2026-07-05
- [x] **v1.4** — Bridge clearance markers + live clearance calculator (USGS lake level + standard full-lake reference formula) ✅ shipped 2026-07-07
- [x] **v1.5** — POI layer (restaurants / hotels / groceries) + marina directory expansion (directory-seeded) ✅ shipped 2026-07-07
- [x] **v1.6** — Shipped recommended routes (orange) under the existing Routes toggle; click for label + GPX export + "Route to start" via Google Maps. Twelve routes shipped as of 2026-07-10 (5 cross-lake + 7 island). ✅ shipped 2026-07-10
- [x] **v1.7** — Trip import (GPX, 🛶 Trips modal) ✅ shipped 2026-09-07
- [x] **v1.8** — App maintenance: 🔄 update + 🧹 reset buttons (ⓘ Info modal), origin-scoped only — replaces the "clear all browser data" workaround that was nuking localStorage ✅ shipped 2026-09-07
- [ ] **v1.9** — Weather overlay (NOAA station at Wolfeboro)
- [ ] **v2.0** — Multi-user live tracking (backend, friends can see each other)

## License

[MIT](LICENSE) for the original app code. Retain the notice. Leaflet has its own license; external charts, data and map tiles are not relicensed here. See [OSM attribution](https://www.openstreetmap.org/copyright) and [tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Author

Built 2026-07-05 by GoodBot for Tyler.