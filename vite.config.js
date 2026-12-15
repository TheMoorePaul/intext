import {readFileSync} from 'node:fs';
import {writeServiceWorker} from './scripts/web-sw.mjs';
// The app's version, from package.json (kept equal to tauri.conf.json and Cargo.toml by npm run release), built into the code as
// __APP_VERSION__ so the splash screen can show it without asking anything at run time.
const version=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version;

// Courier Prime for the PDF. The PDF embeds it as its page font (main.js pdfBaseFont fetches fonts/courier-prime-*.woff), so what
// prints matches the editor. The files come from @fontsource/courier-prime, read straight from its folder (not through the
// package's exports map) and written into the build as fonts/...; the dev server serves them at the same address. WOFF 1,
// because pdffont.js reads it (WOFF2 needs a Brotli decoder). Courier Prime is under the SIL Open Font License, which allows
// building it into an app and embedding it in documents. A missing file stops the build rather than shipping PDFs without it.
const CP_FACES=['latin-400-normal','latin-400-italic','latin-700-normal','latin-700-italic'];
const cpFile=f=>new URL('./node_modules/@fontsource/courier-prime/files/courier-prime-'+f+'.woff',import.meta.url);
const pdfFontsPlugin={
  name:'intext-pdf-fonts',
  configureServer(server){
    server.middlewares.use((req,res,next)=>{
      const m=req.url&&req.url.match(/\/fonts\/courier-prime-([\w-]+)\.woff$/);
      if(!m||!CP_FACES.includes(m[1]))return next();
      res.setHeader('Content-Type','font/woff');res.end(readFileSync(cpFile(m[1])));
    });
  },
  generateBundle(){for(const f of CP_FACES)this.emitFile({type:'asset',fileName:'fonts/courier-prime-'+f+'.woff',source:readFileSync(cpFile(f))})}
};

export default {
  define: { __APP_VERSION__: JSON.stringify(version) },
  // The web app's offline service worker (dist/sw.js), written once the build's files are known. The desktop app never loads it.
  // (closeBundle: after the build's files and the public folder are all in place)
  plugins: [pdfFontsPlugin, (() => { let out; return { name: 'intext-sw', apply: 'build', configResolved(c) { out = c.build.outDir }, closeBundle() { writeServiceWorker(out, version) } } })()],
  base: './',
  // The Tauri window loads exactly this address in development, so the port must never change
  server: {
    port: 5173, strictPort: true,
    // transform the entry files as soon as the server starts, so the window's first request is already ready
    warmup: { clientFiles: ['./index.html', './src/boot.js', './src/main.js'] }
  },
  // Dependencies that are only imported on demand (the spelling engine, zip reading, Tauri's dialog and file plugins) are listed here.
  // Without this Vite finds them later, re-bundles, and reloads the whole page in the middle of start-up (a long splash screen).
  optimizeDeps: {
    include: ['nspell', 'fflate', '@tauri-apps/plugin-dialog', '@tauri-apps/plugin-fs', '@tauri-apps/api/path', '@tauri-apps/api/window', '@tauri-apps/api/core', '@tauri-apps/plugin-updater', '@tauri-apps/plugin-process', '@tauri-apps/plugin-window-state',
              '@codemirror/state', '@codemirror/view', '@codemirror/commands', '@codemirror/search', '@codemirror/autocomplete', '@codemirror/language']
  },
  build: {
    // The web views InText runs in: WebView2 (Chromium) on Windows, the system WebKit elsewhere (Safari 15 or newer on every macOS
    // Tauri 2 supports, once Safari is updated). Naming them lets the build keep modern syntax instead of rewriting it into longer code.
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari15',
    // Smaller output for releases; readable output with source maps for debug builds (npm run tauri build -- --debug)
    minify: process.env.TAURI_ENV_DEBUG ? false : 'esbuild',
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    // CodeMirror is the bulk of the app and rarely changes: in its own file, it stays cached between app updates in a browser
    rollupOptions: { output: { manualChunks: { codemirror: ['@codemirror/state', '@codemirror/view', '@codemirror/commands', '@codemirror/search', '@codemirror/autocomplete', '@codemirror/language'] } } },
    reportCompressedSize: false,
    // The spelling dictionary (spell.js) is fetched at run time. Vite would put the small .aff file inside the code as a data: address,
    // and the security policy (connect-src) rightly refuses to fetch those, so the dictionary always stays a file of its own.
    // (fonts too: the PDF fetches the bundled Courier Prime, and the CSP doesn't let fetch() read a data: address)
    assetsInlineLimit: (file) => /\.(aff|dic|woff2?)$/.test(file) ? false : undefined
  },
  // Keep the Rust compiler's messages visible in the same terminal
  clearScreen: false
};
