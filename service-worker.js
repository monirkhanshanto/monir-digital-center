const CACHE_NAME = "mdc-v28-google-password-manager-eye-toggle";
const FILES = ["./", "./index.html", "./dashboard.html", "./manifest.json", "./css/style.css", "./css/public.css", "./js/app.js", "./js/data-store.js", "./js/public.js", "./js/supabase-client.js", "./js/public-auth.js", "./js/password-visibility.js", "./js/dashboard-auth.js", "./js/dashboard-profile.js"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never cache Supabase Auth, REST, Storage, RPC, or any cross-origin response.
  if (url.origin !== self.location.origin || /\/(auth|rest|storage)\/v1\//.test(url.pathname)) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok && (url.pathname.endsWith(".js") || url.pathname.endsWith(".css") || url.pathname.endsWith(".html") || url.pathname.endsWith(".png") || url.pathname.endsWith(".jpg") || url.pathname.endsWith(".webp") || url.pathname.endsWith(".ttf") || url.pathname.endsWith(".svg") || url.pathname.endsWith(".woff2"))) {
      const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request)));
});
