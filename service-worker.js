const CACHE_NAME = "jinna-farms-shell-v36";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./jinna-icon.svg",
  "./admin.html",
  "./cart.html",
  "./customer-dashboard.html",
  "./customer-harvest.html",
  "./meat.html",
  "./customer-login.html",
  "./delivery-partner.html",
  "./farmer-products.html",
  "./farmer-register.html",
  "./farmers.html",
  "./track-booking.html",
  "./about.html",
  "./help.html",
  "./privacy.html",
  "./terms.html"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match("./index.html"))));
    return;
  }
  event.respondWith(caches.match(request).then(cached => {
    const network = fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => cached);
    return cached || network;
  }));
});