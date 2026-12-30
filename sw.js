// BASE_2026: copia de la página en el navegador para poder abrirla sin señal (terreno).
// Abre al tiro con la copia guardada y por detrás busca la versión nueva; si cambió, la página ofrece actualizar. Los datos NO van aquí (van en la base del navegador y en SharePoint).
const CACHE = 'base2026-v35';
const BASICOS = ['./BASE_2026.html', './index.html', './BASE_2026_formularios.js', './mapa/sur.json', './entrada/pc.webp', './entrada/movil.webp', './entrada/mascota.webp', './theme-territorial.css', './app.webmanifest', './icono-192.png'];
const avisar = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(cl => cl.postMessage({ tipo: 'version-nueva' })));
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASICOS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => null))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => { const viejas = ks.filter(k => k !== CACHE && /^base2026-v\d+$/.test(k)); return Promise.all(viejas.map(k => caches.delete(k))).then(() => self.clients.claim()).then(() => viejas.length && avisar()); })));
const limpio = u => { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; };
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin|| /\/(prueba|blanco|backups)\/|version\.json$/.test(new URL(r.url).pathname)) return; // SharePoint, Microsoft y mapas no pasan por aquí
  const esPagina = r.mode === 'navigate', alTiro = esPagina || /\.(css|webp|png|webmanifest)$/.test(new URL(r.url).pathname);
  const marca = new URL(r.url).searchParams.get('v'); const llaveV = marca && limpio(r.url) + '?v=' + marca; // un link con ?v= nuevo trae la versión nueva
  const abrir = caches.open(CACHE);
  const guardadaP = abrir.then(c => c.match(limpio(r.url)));
  const redP = Promise.all([abrir, guardadaP]).then(async ([c, guardada]) => {
    const previa = esPagina && guardada ? await c.match(limpio(r.url)) : null; // copia aparte para comparar el contenido
    const res = await fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' });
    if (res.ok) { await c.put(limpio(r.url), res.clone()); if (llaveV) await c.put(llaveV, new Response('ok')); }
    // se avisa solo si cambió el contenido (las cabeceras de GitHub cambian aunque la página sea igual)
    const cambio = !!previa && res.ok && (await previa.text()) !== (await res.clone().text());
    return { res, cambio };
  });
  const respuesta = (async () => {
    const c = await abrir; const guardada = await guardadaP;
    if (!guardada) return (await redP).res;
    const visto = !llaveV || await c.match(llaveV);
    if (alTiro && visto) { if (esPagina) redP.then(x => { if (x.cambio) setTimeout(avisar, 4000); }).catch(() => null); return guardada; }
    // con señal débil no se queda esperando: si en 6 s no responde, abre la copia
    return Promise.race([redP.then(x => x.res), new Promise(ok => setTimeout(() => ok(guardada), 6000))]).catch(() => guardada);
  })();
  e.respondWith(respuesta); e.waitUntil(redP.catch(() => null));
});
