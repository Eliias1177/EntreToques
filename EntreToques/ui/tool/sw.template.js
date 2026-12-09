const APP=__CACHE__, WEIGHTS='entretoques-modelos-1', shell=__SHELL__;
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
