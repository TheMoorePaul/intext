// The app icon, drawn in code so it can follow the accent colour while InText runs: a clapperboard. The clapper stick runs
// across the top in ink with accent stripes, and the board below carries I/E (interior/exterior, as in INT./EXT.) with the
// slash in the accent. The installed icons (src-tauri/icons, public/favicon.svg) are this same drawing in the default teal;
// only the browser tab, the running window and the macOS Dock are re-tinted live.

export const BRAND='#2aa996';
const INK='#1b1f2a',TILE='#ffffff',EDGE='#e2e5ec';

// The clapper stick: four slanted stripes on an ink band 272 units tall, with a 32-unit gap before the board.
const STRIPES=['-5.20,0 160.93,0 29.40,272 -136.73,272','327.07,0 493.20,0 361.67,272 195.54,272',
  '659.34,0 825.47,0 693.94,272 527.81,272','991.61,0 1157.74,0 1026.21,272 860.08,272'];
// I and E in the wordmark's letter geometry (100 units tall), placed at 4x on the board. The slash is the wordmark's slash.
const LETTERS=['0,0 20,0 20,100 0,100','44,0 64,0 64,100 44,100','44,0 102,0 102,20 44,20','44,40 94,40 94,60 44,60','44,80 102,80 102,100 44,100'];
const SLASH='50,0 66,0 28,100 12,100';

// dark: the dark-mode version, an ink board with white letters (no edge line: it's visible on light backgrounds by itself).
export function iconSvg(accent=BRAND,dark=false){
  const board=dark?INK:TILE,ink=dark?TILE:INK;
  return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024' width='1024' height='1024'><title>InText</title><defs>"+
    "<clipPath id='ic'><rect x='4' y='4' width='1016' height='1016' rx='108'/></clipPath>"+
    // the gap around the slash is cut out of the letters with a mask, as in the wordmark
    "<mask id='im' maskUnits='userSpaceOnUse' x='-500' y='-500' width='2000' height='2000'><rect x='-500' y='-500' width='2000' height='2000' fill='#fff'/>"+
    "<polygon fill='#000' stroke='#000' stroke-width='16' points='"+SLASH+"'/></mask></defs>"+
    "<g clip-path='url(#ic)'><rect width='1024' height='1024' fill='"+board+"'/><rect width='1024' height='272' fill='"+INK+"'/>"+
    STRIPES.map(p=>"<polygon fill='"+accent+"' points='"+p+"'/>").join('')+
    "<g transform='translate(304 464) scale(4)'><g fill='"+ink+"' mask='url(#im)'>"+LETTERS.map(p=>"<polygon points='"+p+"'/>").join('')+"</g>"+
    "<polygon fill='"+accent+"' points='"+SLASH+"'/></g></g>"+
    // a faint edge keeps the white tile visible on white backgrounds (Start menu, Finder, a light browser tab bar)
    (dark?'':"<rect x='4' y='4' width='1016' height='1016' rx='108' fill='none' stroke='"+EDGE+"' stroke-width='8'/>")+"</svg>";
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
// Back from OKLCH to linear sRGB: the inverse of toOklch above
function fromOklch(L,C,h){
  const A=C*Math.cos(h),B=C*Math.sin(h);
  const l=(L+.3963377774*A+.2158037573*B)**3,m=(L-.1055613458*A-.0638541728*B)**3,s=(L-.0894841775*A-1.291485548*B)**3;
  return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
}
// onDark: the same idea for the dark-mode icon's ink board, where the accent is kept between 0.62 and 0.86 instead.
export function readableOnWhite(hex,onDark=false){
  if(!/^#[0-9a-f]{6}$/i.test(hex||''))return BRAND;
  const {L,C,h}=toOklch(hex),L2=onDark?Math.min(.86,Math.max(.62,L)):Math.min(.55,Math.max(.38,L));
  // reduce chroma until the colour fits in sRGB (a binary search; 20 steps is far below what anyone can see)
  let lo=0,hi=C,rgb=fromOklch(L2,C,h);
  const inGamut=c=>c.every(v=>v>=-1e-4&&v<=1+1e-4);
  if(!inGamut(rgb)){for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(inGamut(fromOklch(L2,mid,h)))lo=mid;else hi=mid}rgb=fromOklch(L2,lo,h)}
  return '#'+rgb.map(v=>Math.round(Math.min(1,Math.max(0,gam(Math.min(1,Math.max(0,v)))))*255).toString(16).padStart(2,'0')).join('');
}

// The icon as PNG bytes, drawn by the web view itself (an SVG painted onto a canvas), for the window and Dock icons.
export function iconPng(accent,size=256,dark=false){
  return new Promise((res,rej)=>{
    const img=new Image(),url=URL.createObjectURL(new Blob([iconSvg(accent,dark)],{type:'image/svg+xml'}));
    img.onload=()=>{
      const c=document.createElement('canvas');c.width=c.height=size;
      c.getContext('2d').drawImage(img,0,0,size,size);URL.revokeObjectURL(url);
      c.toBlob(b=>b?b.arrayBuffer().then(a=>res(new Uint8Array(a)),rej):rej(new Error('icon')),'image/png');
    };
    img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('icon'))};
    img.src=url;
  });
}
