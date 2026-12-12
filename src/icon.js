// The app icon, drawn in code so it can follow the accent colour while InText runs: the T/E of the INT/EXT wordmark on a white
// tile, with the slash in the accent. The installed icons (src-tauri/icons, public/favicon.svg) are this same drawing in the
// default blue; only the browser tab, the running window and the macOS Dock are re-tinted live.

export const BRAND='#2b4fd8';
const INK='#1b1f2a',TILE='#ffffff',EDGE='#e2e5ec';

// Geometry copied from the wordmark (the T, the E and the slash between them), scaled onto a 1024 tile.
const S=5,OX=(1024-136*S)/2,OY=(1024-100*S)/2;
const LETTERS=['120,0 184,0 184,20 120,20','142,0 162,0 162,100 142,100','198,0 218,0 218,100 198,100',
  '198,0 256,0 256,20 198,20','198,40 248,40 248,60 198,60','198,80 256,80 256,100 198,100'];
const SLASH='191,0 207,0 169,100 153,100';

export function iconSvg(accent=BRAND){
  return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024' width='1024' height='1024'>"+
    // a faint edge keeps the white tile visible on white backgrounds (Start menu, Finder, a light browser tab bar)
    "<rect x='4' y='4' width='1016' height='1016' rx='108' fill='"+TILE+"' stroke='"+EDGE+"' stroke-width='8'/>"+
    "<g transform='translate("+OX+" "+OY+") scale("+S+") translate(-120 0)'>"+
    LETTERS.map(p=>"<polygon fill='"+INK+"' points='"+p+"'/>").join('')+
    // the tile colour drawn thick around the slash cuts the gap through the letters, as in the wordmark
    "<polygon fill='"+TILE+"' stroke='"+TILE+"' stroke-width='14' points='"+SLASH+"'/><polygon fill='"+accent+"' points='"+SLASH+"'/></g></svg>";
}

// ---- keeping any accent readable on the white tile ----
// The same rule the stylesheet uses for the light theme: the accent's lightness (in OKLCH, where lightness matches what the eye
// sees) is kept between 0.38 and 0.55, so a pale yellow becomes a readable gold and a near-black stays a colour. Hue and as much
// chroma as fits are kept.
const lin=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4,gam=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
function toOklch(hex){
  const n=parseInt(hex.slice(1),16),[r,g,b]=[(n>>16)&255,(n>>8)&255,n&255].map(v=>lin(v/255));
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const L=.2104542553*l+.793617785*m-.0040720468*s,A=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;
  return {L,C:Math.hypot(A,B),h:Math.atan2(B,A)};
}
function fromOklch(L,C,h){
  const A=C*Math.cos(h),B=C*Math.sin(h);
  const l=(L+.3963377774*A+.2158037573*B)**3,m=(L-.1055613458*A-.0638541728*B)**3,s=(L-.0894841775*A-1.291485548*B)**3;
  return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
}
export function readableOnWhite(hex){
  if(!/^#[0-9a-f]{6}$/i.test(hex||''))return BRAND;
  const {L,C,h}=toOklch(hex),L2=Math.min(.55,Math.max(.38,L));
  // reduce chroma until the colour fits in sRGB (a binary search; 20 steps is far below what anyone can see)
  let lo=0,hi=C,rgb=fromOklch(L2,C,h);
  const inGamut=c=>c.every(v=>v>=-1e-4&&v<=1+1e-4);
  if(!inGamut(rgb)){for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(inGamut(fromOklch(L2,mid,h)))lo=mid;else hi=mid}rgb=fromOklch(L2,lo,h)}
  return '#'+rgb.map(v=>Math.round(Math.min(1,Math.max(0,gam(Math.min(1,Math.max(0,v)))))*255).toString(16).padStart(2,'0')).join('');
}

// The icon as PNG bytes, drawn by the web view itself (an SVG painted onto a canvas), for the window and Dock icons.
export function iconPng(accent,size=256){
  return new Promise((res,rej)=>{
    const img=new Image(),url=URL.createObjectURL(new Blob([iconSvg(accent)],{type:'image/svg+xml'}));
    img.onload=()=>{
      const c=document.createElement('canvas');c.width=c.height=size;
      c.getContext('2d').drawImage(img,0,0,size,size);URL.revokeObjectURL(url);
      c.toBlob(b=>b?b.arrayBuffer().then(a=>res(new Uint8Array(a)),rej):rej(new Error('icon')),'image/png');
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('icon'))};
    img.src=url;
  });
}
