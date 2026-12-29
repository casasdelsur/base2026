// BASE_2026: copia de la página en el navegador para poder abrirla sin señal (terreno).
// Con señal siempre trae la versión nueva; sin señal usa la última copia. Los datos NO van aquí (van en la base del navegador y en SharePoint).
const CACHE = 'base2026-v21';
const BASICOS = ['./BASE_2026.html', './index.html', './BASE_2026_formularios.js', './mapa/sur.json', './entrada/pc.webp', './entrada/movil.webp', './entrada/mascota.webp', './theme-territorial.css', './app.webmanifest', './icono-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASICOS.map(u => c.add(u).catch(() => null))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const limpio = u => { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; };
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin || /\/(prueba|blanco|backups)\//.test(new URL(r.url).pathname)) return; // SharePoint, Microsoft y mapas no pasan por aquí
  e.respondWith((async () => {
    const c = await caches.open(CACHE); const guardada = await c.match(limpio(r.url));
    let usada = false; // true si se abrió la copia guardada mientras llegaba la nueva
    const firma = x => x ? [x.headers.get('etag'), x.headers.get('last-modified'), x.headers.get('content-length')].join('|') : '';
    const red = fetch(r).then(res => { if (res.ok) { c.put(limpio(r.url), res.clone());
      // si se mostró la copia vieja y la página cambió, avisa para actualizar
      if (usada && r.destination === 'document' && firma(res) !== firma(guardada)) self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(cl => cl.postMessage({ tipo: 'version-nueva' }))); }
      return res; });
    if (!guardada) return red;
    // con señal débil no se queda esperando: si en 6 s no responde, abre la copia
    return Promise.race([red, new Promise(ok => setTimeout(() => { usada = true; ok(guardada); }, 6000))]).catch(() => { usada = true; return guardada; });
  })());
});
