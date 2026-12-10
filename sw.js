// Sin conexión: usa la red si la hay y, si no, la copia guardada.
const C = 'gis-v5';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./','index.html','style.css','calc.js','app.js','dashboard.js','cotizacion.js','pdf.js','jspdf.umd.min.js','extras.js','logo-data.js','img/logo-blanco.png','img/favicon.png','img/banner.webp','img/patron.png','proveedores.js','shell.js']))));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
