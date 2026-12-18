// Puerta de salmuera · Que Pasa Joshua
// Guarda SOLO la página de la puerta pa' que abra sin internet desde el ícono.
// No toca la receta (vive en el teléfono) ni la verificación de la llave (POST a Google, otro dominio).
// Primero intenta la red; si no hay red o tarda más de 6 segundos, usa la copia guardada.
var PREFIJO = 'qpj-puerta-salmuera-';
var CACHE = PREFIJO + 'v3';
var ARCHIVOS = ['./', './manifest.webmanifest', './media-luz-terracota-32.png', './media-luz-terracota-180.png', './media-luz-terracota-192.png', './media-luz-terracota-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ARCHIVOS.map(function (a) { return c.add(new Request(a, { cache: 'reload' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIJO) === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function red(req) {
  return new Promise(function (ok, no) {
    var t = setTimeout(function () { no(new Error('tiempo')); }, 6000);
    fetch(req).then(function (r) { clearTimeout(t); ok(r); }, function (err) { clearTimeout(t); no(err); });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  // Cada dirección recupera solo su propia página guardada; nunca la de otra puerta.
  function guardada() {
    return caches.open(CACHE).then(function (c) { return c.match(req, { ignoreSearch: true }); });
  }
  function sinConexion() {
    if (req.mode !== 'navigate') return Response.error();
    return new Response('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title><body style="margin:0;padding:32px 22px;background:#F6EFE7;color:#3A2417;font:18px/1.5 system-ui,sans-serif"><h1 style="font-size:26px;margin:0 0 12px">Sin conexión</h1><p>Conéctate a internet y vuelve a abrir esta página.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
  e.respondWith(red(req).then(function (r) {
    if (r && r.ok && r.type === 'basic') {
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copia); });
      return r;
    }
    // Netlify con error 5xx: si hay copia guardada, se usa; si no, se muestra la respuesta tal cual.
    if (r && r.status >= 500) return guardada().then(function (m) { return m || r; });
    return r;
  }).catch(function () {
    return guardada().then(function (m) { return m || sinConexion(); });
  }));
});
