// Al cambiar la app, sube VERSION. Al cambiar una librería, sube LIBS.
const VERSION='app-1.0.13',LIBS='libs-1';
const APP=['./','index.html','app.js','manifest.webmanifest','icono-180.png','icono-192.png','inter.woff2','archivo.woff2'];
const PESADO=['tesseract.min.js','worker.min.js','tesseract-core-simd-lstm.wasm.js','spa.traineddata.gz','exceljs.min.js','jspdf.umd.min.js'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const a=await caches.open(VERSION);await a.addAll(APP.map(u=>new Request(u,{cache:'reload'})));
  const l=await caches.open(LIBS);for(const u of PESADO)if(!await l.match(u))await l.add(u);
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==VERSION&&k!==LIBS)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data==='actualiza')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)));
});
