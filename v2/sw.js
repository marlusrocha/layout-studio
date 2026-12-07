'use strict';
// Same URL and app ID across releases. Network-first navigation: no stale editor when online.
const CACHE='layout-studio-pwa-shell-1';
const PREFIX='layout-studio-pwa-shell-';
const ROOT=new URL('./',self.location.href);
const shell=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{let c=await caches.open(CACHE);await c.addAll(shell.map(x=>new Request(new URL(x,ROOT),{cache:'reload'})));await self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim()})())});
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 if(req.mode==='navigate'&&(u.pathname===ROOT.pathname||u.pathname===ROOT.pathname+'index.html')){
  e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(req,{cache:'no-cache'});if(res.ok)await c.put(ROOT.href,res.clone());return res}catch{ return (await c.match(ROOT.href))||new Response('Sem conexão. Abra o Layout Studio novamente quando estiver online.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}})());return;
 }
 if(shell.slice(1).some(x=>new URL(x,ROOT).pathname===u.pathname)){e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(req);if(res.ok)await c.put(req,res.clone());return res}catch{return (await c.match(req))||Response.error()}})())}
});
