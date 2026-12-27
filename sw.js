/* México a mano: instalación local del itinerario cifrado. */
const CACHE='mexico-a-mano-shell-v11-offline-1';
const ROOT=new URL('./',self.registration.scope).href;
const SHELL=new Request(ROOT,{credentials:'same-origin'});
const MATCH_PATHS=new Set([new URL(ROOT).pathname,new URL('index.html',ROOT).pathname]);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const response=await fetch(new Request(ROOT,{cache:'reload',credentials:'same-origin'}));
    if(!response.ok||!(response.headers.get('content-type')||'').includes('text/html'))throw new Error('No se pudo descargar la guía');
    await cache.put(SHELL,response);
    // Iconos y manifiesto son secundarios: no impiden la instalación del itinerario.
    await Promise.allSettled(['manifest.webmanifest','icon-192.png','icon-512.png'].map(async path=>{
      const request=new Request(new URL(path,ROOT),{cache:'reload',credentials:'same-origin'});
      const res=await fetch(request);
      if(res.ok)await cache.put(request,res);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith('mexico-a-mano-shell-')&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
async function navigation(request){
  const cache=await caches.open(CACHE);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),3500);
  try{
    const response=await fetch(request,{signal:controller.signal,cache:'no-cache'});
    if(response.ok&&(response.headers.get('content-type')||'').includes('text/html')){
      try{await cache.put(SHELL,response.clone());}catch(e){}
      return response;
    }
    const saved=await cache.match(SHELL);
    return saved||response;
  }catch(e){
    const saved=await cache.match(SHELL);
    if(saved)return saved;
    throw e;
  }finally{clearTimeout(timer);}
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  const url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==new URL(ROOT).origin)return;
  if(req.mode==='navigate'&&MATCH_PATHS.has(url.pathname)){
    event.respondWith(navigation(req));return;
  }
  if(['manifest.webmanifest','icon-192.png','icon-512.png'].some(p=>url.pathname===new URL(p,ROOT).pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      return (await cache.match(req,{ignoreSearch:true}))||fetch(req);
    })());
  }
});