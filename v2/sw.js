'use strict';
const CACHE='layout-studio-pwa-shell-3',PREFIX='layout-studio-pwa-shell-',ROOT=new URL('./',self.location.href);
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 if(u.pathname===ROOT.pathname+'build.json'||u.pathname===ROOT.pathname+'manifest.webmanifest'||u.searchParams.has('refresh')){
  e.respondWith(fetch(req,{cache:'no-store'}));return;
 }
 if(req.mode==='navigate'&&(u.pathname===ROOT.pathname||u.pathname===ROOT.pathname+'index.html')){
  e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(req,{cache:'no-store'});if(res.ok)await c.put(ROOT.href,res.clone());return res}catch{return (await c.match(ROOT.href))||new Response('Sem conexão. Abra o Layout Studio online.',{status:503})}})());
 }
});
