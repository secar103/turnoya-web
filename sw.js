const CACHE_NAME = "turnoya-cache-v20";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./turnos.html",
  "./pantalla.html",
  "./admin.html",
  "./js/admin.js",
  "./manifest.json",
  "./css/base.css",
  "./css/accesibilidad.css",
  "./css/app.css",
  "./js/entorno.js",
  "./js/config.js",
  "./js/i18n.js",
  "./js/seguridad.js",
  "./js/notificaciones.js",
  "./js/apis.js",
  "./js/mapa.js",
  "./js/queue.js",
  "./js/agenda.js",
  "./js/comandos.js",
  "./js/simulador.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/accesibilidad.js",
  "./js/inicio.js",
  "./js/ciudadano.js",
  "./js/pantalla.js",
  "./img/logo-marca.svg",
  "./img/logo-icono.webp",
  "./img/icon-192.png",
  "./img/icon-512.png",
  "./img/apple-touch-icon.png",
  "./fonts/inter.woff2",
  "./fonts/poppins-500.woff2",
  "./fonts/poppins-600.woff2",
  "./fonts/poppins-700.woff2",
  "./fonts/atkinson-400.woff2",
  "./fonts/atkinson-700.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => null)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  if (new URL(req.url).pathname.includes("/api/")) return; // datos en vivo: nunca a la caché

  const isAsset = /\.(woff2|webp|png|svg)$/i.test(req.url);
  if (isAsset) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  event.respondWith(
    fetch(req, { cache: "no-cache" }).then((res) => {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req))
  );
});

self.addEventListener("push", (event) => {
  let datos = {};
  try { datos = event.data.json(); } catch (e) { /* aviso sin contenido */ }
  event.waitUntil(self.registration.showNotification(datos.titulo || "TurnoYa", {
    body: datos.cuerpo || "",
    tag: datos.tag || "turnoya-aviso",
    icon: "img/icon-192.png",
    badge: "img/icon-192.png",
    data: { url: datos.url || "turnos.html" }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = "./" + ((event.notification.data && event.notification.data.url) || "turnos.html");
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes("turnos.html") && "focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(destino);
    })
  );
});
