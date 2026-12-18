// Service worker do Layout Studio: permite instalar como app e abrir em tela cheia.
// Estratégia: rede primeiro (sem cache HTTP) e cache versionado só como reserva offline.
// Assim uma publicação nova aparece na próxima abertura online, sem ficar presa no cache.
const VERSION = "37";
const CACHE = `layout-studio-${VERSION}`;
const BASE = self.location.href;
const absolute = path => new URL(path, BASE).href;
const SCOPE = new URL("./", BASE).pathname;

const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/styles.css?v=37",
  "./assets/app.js?v=37",
  "./assets/js/pwa.js?v=37",
  "./assets/js/model.js?v=37",
  "./assets/js/layout.js?v=37",
  "./assets/js/measure.js?v=37",
  "./assets/js/icons.js?v=37",
  "./assets/js/props-view.js?v=37",
  "./assets/js/theme-view.js?v=37",
  "./assets/js/color-picker.js?v=37",
  "./assets/js/color.js?v=37",
  "./assets/js/stage-view.js?v=37",
  "./assets/js/format.js?v=37",
  "./assets/fonts/roboto.woff2",
  "./assets/fonts/roboto-condensed.woff2",
  "./assets/fonts/montserrat.woff2",
  "./assets/fonts/inter.woff2",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/maskable-512.png",
  "./assets/icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE.map(path => new Request(absolute(path), { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await cache.match(absolute("./index.html")) || await cache.match(absolute("./"));
      if (shell) return shell;
    }
    return new Response("Sem conexão", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}
