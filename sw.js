/* Hace que Huertas OS abra sin conexión. Sube VERSION cuando publiques cambios. */
const VERSION = "hos-2";
const CORE = ["./", "index.html", "fb.js", "config.js", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("hos-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  const same = u.origin === location.origin && u.pathname.startsWith(new URL(self.registration.scope).pathname);
  const sdk = u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/");
  if (!same && !sdk) return; /* Firestore, login, YouTube: directo a la red */
  const put = res => { if (res && res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(r, cp)); } return res; };
  if (same && (r.mode === "navigate" || /\/(index\.html|config\.js|fb\.js)?$/.test(u.pathname))) {
    e.respondWith(fetch(r, { cache: "no-cache" }).then(put).catch(() => caches.match(r).then(m => m || caches.match("index.html"))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(put)));
});
