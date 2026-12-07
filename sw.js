const CACHE='boutwise-poc-v0.1.1-'+self.registration.scope;
const FILES=['./','./index.html','./style.css','./app.js','./i18n.js','./core.js','./db.js','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{if(event.data==='CHECK_CACHE')event.waitUntil((async()=>{const c=await caches.open(CACHE);const found=await Promise.all(FILES.map(f=>c.match(new URL(f,self.registration.scope).href)));event.ports[0]?.postMessage({ready:found.every(Boolean)})})())});
self.addEventListener('fetch',event=>{const u=new URL(event.request.url);if(event.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;event.respondWith(caches.open(CACHE).then(async c=>(await c.match(event.request,{ignoreSearch:true}))||fetch(event.request)))});
