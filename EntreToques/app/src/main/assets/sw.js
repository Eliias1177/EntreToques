const APP="entretoques-app-bb2cf8ef28c8b7", WEIGHTS='entretoques-modelos-1', shell=["./", "./analyze.mjs", "./app.webmanifest", "./assets/AssetManifest.bin", "./assets/AssetManifest.bin.json", "./assets/AssetManifest.json", "./assets/FontManifest.json", "./assets/NOTICES", "./assets/fonts/MaterialIcons-Regular.otf", "./assets/media/Roboto-Bold.ttf", "./assets/media/Roboto-Medium.ttf", "./assets/media/Roboto-Regular.ttf", "./assets/media/Roboto_LICENSE.txt", "./assets/media/ball.png", "./assets/shaders/ink_sparkle.frag", "./ball.png", "./bridge.mjs", "./canvaskit/canvaskit.js", "./canvaskit/canvaskit.wasm", "./decode.mjs", "./events.mjs", "./flights.mjs", "./flutter_bootstrap.js", "./icon-192.png", "./icon-512.png", "./index.html", "./main.dart.js", "./models.mjs", "./optics.mjs", "./store.mjs", "./style.css", "./video-surface.mjs", "./vision-assets.json"];
const urls=new Set(shell.map(s=>new URL(s,self.registration.scope).pathname));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(APP);
  await cache.addAll(shell.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('entretoques-app-')&&k!==APP).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==self.location.origin)return;
  const model=u.pathname.startsWith(new URL('./vendor/',self.registration.scope).pathname);
  if(!model&&!urls.has(u.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(model?WEIGHTS:APP), hit=await cache.match(req,{ignoreSearch:true});
    if(hit)return hit;
    const result=await fetch(req);
    if(result.ok)try{await cache.put(req,result.clone());}catch{}
    return result;
  })());
});
