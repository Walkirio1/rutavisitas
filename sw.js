// Service worker: la app abre aunque no haya señal.
// - Archivos de la app: red primero (siempre la versión nueva), con respaldo en caché.
// - Librerías externas (mapas, Excel, PDF, fuentes): caché primero.
// - Todo lo demás (Google Drive, geocodificación, mapa base) va directo a la red.
const CACHE = 'sube-v137';
const TILES = 'sube-tiles'; // mapa guardado para usar sin señal (no se borra al actualizar)
const PRECACHE = [
  './', './index.html', './manifest.webmanifest', './privacidad.html', './terminos.html', './eliminar-cuenta.html', './lib/leaflet/leaflet.js', './lib/leaflet/leaflet.css', './lib/leaflet/images/layers.png', './lib/leaflet/images/layers-2x.png', './lib/leaflet/images/marker-icon.png', './lib/leaflet/images/marker-icon-2x.png', './lib/leaflet/images/marker-shadow.png', './lib/pdf-lib.min.js', './lib/xlsx.full.min.js', './lib/pdfjs/pdf.min.js', './lib/pdfjs/pdf.worker.min.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/marca-agua.png',
  './icons/hero.webp', './icons/nav-puntos.webp', './icons/nav-visitas.webp', './icons/nav-mapa.webp', './icons/nav-ajustes.webp', './icons/bg-claro.webp', './icons/bg-oscuro.webp',
  './lib/mapa/maplibre-gl.js', './lib/mapa/maplibre-gl.css', './lib/mapa/basemaps.js', './lib/mapa/light.json', './lib/mapa/light.png', './lib/mapa/light@2x.json', './lib/mapa/light@2x.png',
  './lib/mapa/dark.json', './lib/mapa/dark.png', './lib/mapa/dark@2x.json', './lib/mapa/dark@2x.png', './lib/mapa/fonts/vacio.pbf',
  './lib/mapa/fonts/regular/0-255.pbf', './lib/mapa/fonts/regular/8192-8447.pbf', './lib/mapa/fonts/medium/0-255.pbf', './lib/mapa/fonts/medium/8192-8447.pbf', './lib/mapa/fonts/italic/0-255.pbf', './lib/mapa/fonts/italic/8192-8447.pbf',
  './lib/vehiculos/traffic.json', './lib/vehiculos/chata.json', './lib/vehiculos/auto.json', './lib/vehiculos/moto.json', './lib/vehiculos/flecha.json',
  './css/01-base.css',
  './css/02-movil-y-entrada.css',
  './css/03-nuevo-diseno.css',
  './css/04-cristal.css',
  './css/05-fondos-y-barra.css',
  './css/06-ajustes-finos.css',
  './css/07-pantalla-entrada.css',
  './css/08-perfil.css',
  './css/09-plantilla.css',
  './css/10-mapa.css',
  './css/11-campos.css',
  './css/12-sobrio.css','./css/13-claridad.css',
  './fonts/ibm-plex-sans-latin-400-normal.woff2',
  './fonts/ibm-plex-sans-latin-500-normal.woff2',
  './fonts/ibm-plex-sans-latin-600-normal.woff2',
  './js/00-errores.js',
  './js/01-base.js',
  './js/02-puntos.js',
  './js/03-lectura-fotos.js',
  './js/04-mapa-offline-y-copia.js',
  './js/05-excel-y-cierre.js',
  './js/06-visitas-historial.js',
  './js/07-planillas.js',
  './js/08-informe-dialogos.js',
  './js/09-mapa-geocodificacion.js',
  './js/10-tema-navegacion.js',
  './js/11-busqueda-direcciones.js',
  './js/12-drive-sesion.js',
  './js/13-drive-api.js',
  './js/14-envios-pendientes.js',
  './js/15-autosave.js',
  './js/16-app-instalacion.js',
  './js/17-diagnostico.js',
  './js/18-perfil.js',
  './js/19-plantilla.js',
  './js/20-campos.js',
  './js/21-firma-pdf.js',
  './js/22-disenador-pdf.js',
  './js/23-detector-pdf.js',
  './js/24-mapa-motor.js',
  './js/25-ubicacion.js',
  './js/26-equipo.js',
  './js/27-dupla.js',
  './js/28-contador.js',
  './js/29-tutorial.js',
  './js/30-listas.js',
  './js/31-vehiculo.js',
  './js/32-vehiculo-3d.js',
  './js/33-camino.js',
  './js/34-primeros-pasos.js',
  './js/35-pago.js',
  './js/36-leer-listas.js',
  './js/37-dictado.js','./js/38-llegada.js',
  './js/99-arranque.js'
];
const CDN = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function guardar(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copia = res.clone();
    caches.open(CACHE).then(c => c.put(req, copia)).catch(() => {});
  }
}

function redPrimero(req) {
  return new Promise(resolve => {
    let listo = false;
    const fin = r => { if (!listo && r) { listo = true; resolve(r); } };
    const desdeCache = () => caches.match(req).then(m => m || caches.match('./index.html'));
    // con mala señal, después de 4 s se usa lo guardado (si existe)
    const t = setTimeout(() => desdeCache().then(fin), 4000);
    fetch(req, { cache: 'no-cache' })
      .then(res => { clearTimeout(t); guardar(req, res); fin(res); })
      .catch(() => { clearTimeout(t); desdeCache().then(m => fin(m || Response.error())); });
  });
}

// Mapa propio: lo guardado se muestra al instante; si ya tiene un mes, se renueva por detrás para la próxima vez
const MES = 30 * 864e5;
function mapaPropio(req, url) {
  const clave = url.origin + url.pathname;
  return caches.open(TILES).then(c => c.match(clave).then(m => {
    const pedir = () => fetch(clave, { mode: 'cors' }).then(res => { if (res.ok) c.put(clave, res.clone()).catch(() => {}); return res; });
    if (url.pathname.endsWith('/info.json')) return fetch(req).catch(() => m || Response.error());
    if (!m) return pedir();
    const f = Date.parse(m.headers.get('date') || '');
    if (!(Date.now() - f < MES)) pedir().catch(() => {});
    return m;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/mapa/') && (url.origin === location.origin || url.hostname.endsWith('logimap.app'))) {
    e.respondWith(mapaPropio(req, url));
  } else if (url.origin === location.origin && url.pathname.includes('/lib/')) {
    // las librerías no cambian dentro de una versión: no hace falta volver a bajarlas
    e.respondWith(caches.open(CACHE).then(c => c.match(req)).then(m => m || redPrimero(req)));
  } else if (url.origin === location.origin) {
    if (url.pathname.startsWith('/api/')) return;
    e.respondWith(redPrimero(req));
  } else if (url.hostname.endsWith('tile.openstreetmap.org')) {
    // mapa: primero lo guardado, si no hay, la red (y se guarda para la próxima)
    const clave = 'https://tile.openstreetmap.org' + url.pathname;
    e.respondWith(
      caches.open(TILES).then(c => c.match(clave).then(m => m || fetch(clave, { mode: 'cors' }).then(res => {
        if (res.ok) c.put(clave, res.clone()).catch(() => {});
        return res;
      }).catch(() => fetch(req))))
    );
  } else if (CDN.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(m => m || fetch(req).then(res => { guardar(req, res); return res; }))
    );
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.focus) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
