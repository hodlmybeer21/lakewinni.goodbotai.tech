const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const vm = require('node:vm');
const path = require('node:path');
const file = name => fs.readFileSync(path.join(__dirname, '..', name));
const leaflet = '/vendor/leaflet/';
const images = ['layers', 'layers-2x', 'marker-icon', 'marker-icon-2x', 'marker-shadow']
  .map(name => leaflet + 'images/' + name + '.png');

test('local Leaflet 1.9.4 matches upstream SRI and includes images and license', () => {
  const hash = name => createHash('sha256').update(file(leaflet + name)).digest('base64');
  assert.equal(hash('leaflet.js'), '20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=');
  assert.equal(hash('leaflet.css'), 'p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=');
  for (const image of images) assert.equal(file(image).toString('ascii', 1, 4), 'PNG');
  assert.match(file(leaflet + 'LICENSE').toString(), /Volodymyr Agafonkin/);
});
const shell = ['/', '/deck.css', '/deck.js', '/helm.css', '/helm.js', '/lake.js', '/lake.css', '/manifest.json', '/icon.svg',
  '/icon-192.png', '/icon-512.png', '/data/winni-buoys.json', '/data/winni-routes.json',
  leaflet + 'leaflet.css', leaflet + 'leaflet.js', ...images];

// Controlled network and CacheStorage; dispatch events to the actual worker.
function fixture() {
  const origin = 'https://winni.test';
  const url = req => new URL(req.url || req, origin).href;
  const handlers = {};
  const stores = new Map();
  const state = { version: 'first', skipped: 0, claimed: false, stores };
  async function fetch(req) {
    if (state.offline) throw new TypeError('offline');
    return new Response(state.version + url(req), { status: state.status || 200 });
  }
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async key => stores.delete(key),
    async open(key) {
      if (!stores.has(key)) stores.set(key, new Map());
      const entries = stores.get(key);
      return {
        match: async req => entries.get(url(req))?.clone(),
        put: async (req, response) => {
          if (state.full) throw new Error('quota');
          entries.set(url(req), response);
        },
        async addAll(reqs) {
          state.installModes = reqs.map(req => req.cache);
          const responses = await Promise.all(reqs.map(req => fetch(req)));
          if (responses.some(res => !res.ok)) throw new TypeError('bad precache');
          reqs.forEach((req, i) => entries.set(url(req), responses[i]));
        },
      };
    },
    async match(req) {
      for (const entries of stores.values()) if (entries.has(url(req))) return entries.get(url(req)).clone();
    },
  };
  const self = {
    location: new URL('/sw.js', origin),
    addEventListener: (type, handler) => { handlers[type] = handler; },
    skipWaiting: async () => { state.skipped++; },
    clients: { claim: async () => { state.claimed = true; } },
  };
  vm.runInNewContext(file('sw.js').toString(), { self, caches, fetch, URL, Request, Response });
  state.dispatch = async (type, props) => {
    const pending = [];
    let result;
    handlers[type]({ ...props, waitUntil: p => pending.push(p), respondWith: p => { result = p; } });
    await Promise.all(pending);
    return result;
  };
  state.get = (name, mode = 'cors') => state.dispatch('fetch', {
    request: { url: url(name), method: 'GET', mode },
  });
  return state;
}

test('first install supports offline PWA launch with the complete local shell', async () => {
  const app = fixture();
  await app.dispatch('install');
  await app.dispatch('activate');
  app.offline = true;
  for (const name of shell) assert.ok((await app.get(name))?.ok, name);
  for (const name of ['/?source=pwa', '/index.html']) {
    assert.ok((await app.get(name, 'navigate'))?.ok, name);
  }
});
test('tile requests bypass the worker, including same-origin proxies', async () => {
  const app = fixture();
  await app.dispatch('install');
  assert.equal(await app.get('https://tiles.test/1/2/3.png'), undefined);
  assert.equal(await app.get('/tiles/1/2/3.png'), undefined);
  assert.deepEqual([...app.stores.values()][0].size, shell.length);
});
test('online refresh replaces offline copies, including PWA launch aliases', async () => {
  const app = fixture();
  await app.dispatch('install');
  app.version = 'latest';
  for (const name of ['/helm.js', '/helm.css', '/data/winni-buoys.json', '/data/winni-routes.json', '/?source=pwa']) {
    assert.match(await (await app.get(name)).text(), /^latest/);
  }
  app.offline = true;
  for (const name of ['/helm.js?v=2', '/helm.css', '/data/winni-buoys.json', '/data/winni-routes.json', '/', '/index.html']) {
    assert.match(await (await app.get(name)).text(), /^latest/);
  }
});
test('server errors leave the last known good shell usable', async () => {
  const app = fixture();
  await app.dispatch('install');
  app.status = 503;
  assert.equal((await app.get('/')).status, 200);
  app.offline = true;
  assert.equal((await app.get('/')).status, 200);
});
test('an incomplete install rejects instead of replacing a working worker', async () => {
  const app = fixture();
  app.status = 404;
  await assert.rejects(app.dispatch('install'), /bad precache/);
  assert.equal(app.skipped, 0);
});
test('update takes control, honors SKIP_WAITING and retires only Winni caches', async () => {
  const app = fixture();
  app.stores.set('winni-nav-v3', new Map());
  app.stores.set('other', new Map());
  await app.dispatch('install');
  assert.equal(app.skipped, 1);
  await app.dispatch('message', { data: { type: 'SKIP_WAITING' } });
  assert.equal(app.skipped, 2);
  await app.dispatch('activate');
  assert.ok(app.claimed);
  assert.ok(!app.stores.has('winni-nav-v3'));
  assert.ok(app.stores.has('other'));
});
test('storage quota cannot block a fresh online response', async () => {
  const app = fixture();
  await app.dispatch('install');
  app.full = true;
  app.version = 'fresh';
  assert.match(await (await app.get('/helm.js')).text(), /^fresh/);
});
test('a new install bypasses stale HTTP cache entries', async () => {
  const app = fixture();
  await app.dispatch('install');
  assert.ok(app.installModes.every(mode => mode === 'reload'));
});
