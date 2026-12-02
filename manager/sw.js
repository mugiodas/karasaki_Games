// Karasaki Games app shell (audit P-7, 2026-12-02).
// Network-first for the app document: at a venue with flaky
// connectivity the app still opens from the last copy it fetched,
// while a reachable network always wins so a new release is never
// masked by the cache. Only the app shell is cached; sync traffic
// (MQTT over websockets, the server API) is not HTTP fetches here,
// and cross-origin GETs (the MQTT CDN script) pass through.
var CACHE_NAME = "karasaki-games-v1";

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (c) { return c.addAll(["./", "./index.html"]); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(names.map(function (n) {
          if (n !== CACHE_NAME) return caches.delete(n);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // cross-origin: passthrough, never cached
  e.respondWith(
    fetch(e.request).then(function (res) {
      if (res && res.ok && (url.pathname.endsWith("/") || url.pathname.endsWith(".html"))) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    })
  );
});
