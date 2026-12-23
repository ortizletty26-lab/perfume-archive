const CACHE='perfume-archive-v4.1';
const ASSETS=['./','./index.html','./app.js','./manifest.json','./icon.svg','./icon.svg?v=4','./festive.svg','./santa-hat.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('perfume-archive-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
  e.respondWith(fetch(e.request,{cache:"no-cache"}).then(async response=>{
    if(response.ok){let cache=await caches.open(CACHE);await cache.put(e.request,response.clone())}
    return response;
  }).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error())));
});

