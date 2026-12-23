// InText's service worker (the web app). scripts/web-sw.mjs fills in VERSION and FILES for each build and writes it to sw.js.
// - Installing stores every file of this version, so the app opens and works with no connection.
// - Pages and files are answered from that store first (they never change within a version); anything else (fonts from
//   Fontsource or Google, place names for Daylight, the GitHub version list) goes to the network as usual.
// - A new version waits until every InText window is closed, then takes over: the code never changes under a writer mid-scene.
//   main.js says when one is ready.
const VERSION=__VERSION__,FILES=__FILES__,CACHE='intext-'+VERSION;

// Each file is fetched fresh from the server (cache:'reload'), never from the browser's own cache: a host that lets the page
// be cached (GitHub Pages keeps it 10 minutes) could otherwise hand back the OLD index.html, whose code files are gone from
// the new version, and the app would open blank until the site's data was cleared.
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));
});
self.addEventListener('activate',e=>{
  // earlier versions' stores go once this one is in charge
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('intext-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  // the server version: the sign-in page and the file API, always go to the server itself
  if(/\/login$/.test(u.pathname)||u.pathname.includes('/api/'))return;
  // opening the app (any address inside it, with or without a query) is the start page
  const key=r.mode==='navigate'?new URL('./',self.registration.scope).href:u.origin+u.pathname;
  e.respondWith(caches.open(CACHE).then(c=>c.match(key).then(hit=>hit||fetch(r))));
});
// main.js asks for this when the writer chooses to start the new version now
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
