/* StudyOS 分享版 Service Worker
   策略：页面 network-first（有网必拿最新版，热更新不被旧缓存卡住），
   离线时回退缓存；图标等静态资源 cache-first。 */
var CACHE = "studyos-share-pwa-v1";
var CORE = ["./", "./index.html", "./manifest.json",
            "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", function(e){
  e.waitUntil(
    caches.open(CACHE)
      .then(function(c){ return c.addAll(CORE); })
      .then(function(){ return self.skipWaiting(); })
      .catch(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;               /* 云同步 POST 不拦截 */
  var url = new URL(req.url);
  if(url.origin !== self.location.origin) return; /* 跨域请求不拦截 */

  var isPage = req.mode === "navigate" ||
               url.pathname.endsWith("/") ||
               url.pathname.endsWith(".html");
  if(isPage){
    /* network-first：有网拿最新并刷新缓存，离线用缓存 */
    e.respondWith(
      fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put("./index.html", copy); });
        return res;
      }).catch(function(){
        return caches.match("./index.html", { ignoreSearch: true });
      })
    );
    return;
  }
  /* 静态资源 cache-first，缺失时回源并缓存 */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function(hit){
      if(hit) return hit;
      return fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copy); });
        return res;
      });
    })
  );
});
