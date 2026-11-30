// Puerta de mac · Que Pasa Joshua
// Guarda SOLO la página de la puerta pa' que abra sin internet desde el ícono.
// No toca la receta (vive en el teléfono) ni la verificación de la llave (POST a Google, otro dominio).
// Primero intenta la red; si no hay red o tarda más de 6 segundos, usa la copia guardada.
var PREFIJO = 'qpj-puerta-mac-';
var CACHE = PREFIJO + 'v1';
var ARCHIVOS = ['./', './manifest.webmanifest', './prueba.html', './prueba.webmanifest'];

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
  function guardada() {
    return caches.open(CACHE).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (m) {
        if (m) return m;
        if (req.mode === 'navigate') return c.match('./');
        return Response.error();
      });
    });
  }
  e.respondWith(red(req).then(function (r) {
    if (r && r.ok && r.type === 'basic') {
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copia); });
      return r;
    }
    // Netlify con error 5xx: si hay copia guardada, se usa; si no, se muestra la respuesta tal cual.
    if (r && r.status >= 500) return guardada().then(function (m) { return (m && m.type !== 'error') ? m : r; });
    return r;
  }).catch(function () {
    return guardada().then(function (m) { return m || Response.error(); });
  }));
});
