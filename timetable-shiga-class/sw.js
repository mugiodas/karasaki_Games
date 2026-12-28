const CACHE = "shiga-class-tt-v2";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
async function pngIcon(size) {
  // SVGアイコンからPNGを生成して返す（PNGをリポジトリに置けないため）
  const svg = await (await fetch("./icon.svg")).text();
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const cv = new OffscreenCanvas(size, size);
  cv.getContext("2d").drawImage(bmp, 0, 0, size, size);
  const blob = await cv.convertToBlob({type: "image/png"});
  return new Response(blob, {headers: {"Content-Type": "image/png"}});
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const iconMatch = url.pathname.match(/icon-(192|512)\.png$/);
  if (iconMatch && url.origin === self.location.origin) {
    e.respondWith(pngIcon(parseInt(iconMatch[1], 10)).catch(() => fetch("./icon.svg")));
    return;
  }
  if (url.hostname === "unpkg.com" && url.pathname.includes("mqtt")) {
    // 同期ライブラリはキャッシュ優先（オフライン起動でも同期できるように）
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put("./index.html", copy));
      return r;
    }).catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  })));
});
