/* Workoutmaxing på iPhone: alle filer ligger på telefonen, så appen virker uden net. En ny udgave hentes i baggrunden og bruges, når man skifter */
const V='wm-iphone-80c77fb70287', F=["./", "cloud.js", "firebase-config.js", "fonts/archivo.woff2", "ikon-180.png", "ikon-192.png", "ikon-512.png", "img.js", "index.html", "iphone.js", "manifest.webmanifest", "profiles.js", "web.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('wm-iphone-')&&x!==V).map(x=>caches.delete(x))))));
self.addEventListener('message',e=>{ if (e.data==='skift') self.skipWaiting(); });
self.addEventListener('fetch',e=>{
  if (e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope)) return;   // Firebase går altid på nettet
  e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
