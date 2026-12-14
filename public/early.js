// Runs before the page is first drawn (a plain script in index.html's head, not a module, so nothing waits for it): which InText
// this is, as classes on <html> that the stylesheet uses from the very first frame.
//   native  InText has files: the installed app, or the web app with the browser's own storage (the Splash screen, Binders)
//   web     the web app; mobile adds the touch layout on phones and tablets; server: Binders are on an InText server
//   android / mobile / mac / frameless   the installed app on each system (its window frame, its system bars)
// A file of its own rather than inline, so a self-hosted copy can use a strict Content-Security-Policy (docs/SELF-HOSTING.md).
(function(c){var u=navigator.userAgent||'',touch=/Android|iPhone|iPad/.test(u)||(/Mac/.test(u)&&navigator.maxTouchPoints>1);
if('__TAURI_INTERNALS__' in window){c.add('native');if(/Android/.test(u))c.add('android');c.add(/Android|iPhone|iPad/.test(u)?'mobile':/Mac/.test(navigator.platform||u)?'mac':'frameless');return}
var simple=false;try{simple=localStorage.getItem('intext:simple')==='1'}catch(e){}
// the server version: the InText server marks the page, and the Binders live there (server/server.mjs, src/serverfs.js)
if(document.querySelector('meta[name="intext-server"]')){c.add('native','web','server');if(touch)c.add('mobile');return}
if(navigator.storage&&navigator.storage.getDirectory&&!simple){c.add('native','web');if(touch)c.add('mobile')}})(document.documentElement.classList)
