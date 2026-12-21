// Picture optimizer: run on a picture as it's added to a Binder (Insert picture, Replace picture), unless Settings › Saving says
// not to. Phone photos and downloads are often 4000 px wide and several MB, far more than a screenplay page can show: a picture
// prints at most 6 inches wide (Full width, main.js IMGW), and 300 dots per inch is print quality, so 1800 px across is all a
// printer can use.
// Bigger files only slow the editor, the PDF and every sync and backup of the Binder.
//
// What it does, with the browser's own canvas (no library):
// - scales the picture down to at most MAX_W px wide (never up), keeping its proportions, with the browser's best smoothing;
// - turns photos into JPEG at quality JPEG_Q (the PDF embeds JPEG as it is, so it doesn't have to convert it again when printing);
// - keeps PNG for pictures with transparency and for drawings, diagrams and screenshots (few colors: JPEG would smudge their edges);
// - turns the camera's orientation tag into the pixels themselves (the browser applies it while drawing), so a photo is never
//   sideways, and leaves out the rest of the camera's tags (location included);
// - keeps the original whenever the result wouldn't be smaller, or the picture is an animated GIF (a canvas keeps only its first
//   frame), or anything fails. Optimizing never stops a picture from being added.
export const MAX_W=1800,JPEG_Q=0.85;
const PHOTO_COLORS=1024;            // more distinct colors than this in the sample: a photo

const typeOf=ext=>({'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp'})[ext]||'';

// An animated GIF has more than one frame
export function isAnimatedGif(b){
  if(!(b[0]===0x47&&b[1]===0x49&&b[2]===0x46))return false;
  // graphic control blocks (21 F9 04), one per frame. (The same bytes inside image data could miscount: then the GIF is just
  // left as it is, which is always safe.)
  let n=0;for(let i=13;i<b.length-3;i++)if(b[i]===0x21&&b[i+1]===0xF9&&b[i+2]===0x04){n++;if(n>1)return true}
  return false;
}
// The size a picture is brought down to: at most maxW wide, never enlarged
const sizeOf=img=>reduced.get(img)||[img.width,img.height];
export function fitSize(w,h,maxW=MAX_W){return w>maxW?[maxW,Math.max(1,Math.round(h*maxW/w))]:[w,h]}

// Every picture InText reads is decoded here (the optimizer, a picture's size in pixels, the PDF's JPEG copies), so all of them
// see a phone photo the right way up.
export const mimeOf=name=>typeOf((String(name).match(/\.[^.]+$/)||[''])[0].toLowerCase())||'image/png';
// A picture's width and height read from its first bytes, without decoding it: [w, h], or null for a format not known here.
// JPEG: the frame header (SOF), and the camera's orientation tag (5 to 8 mean it's turned a quarter, so width and height swap);
// PNG: IHDR; GIF: the screen descriptor; WebP: VP8, VP8L or VP8X.
export function headerSize(b){
  const u16=(i,le)=>le?b[i]|b[i+1]<<8:b[i]<<8|b[i+1],u32=(i,le)=>le?(b[i]|b[i+1]<<8|b[i+2]<<16|b[i+3]<<24)>>>0:((b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3])>>>0);
  if(b.length<30)return null;
  if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4E&&b[3]===0x47)return [u32(16),u32(20)];
  if(b[0]===0x47&&b[1]===0x49&&b[2]===0x46)return [u16(6,1),u16(8,1)];
  if(b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50){
    const c=String.fromCharCode(b[12],b[13],b[14],b[15]);
    if(c==='VP8 ')return [u16(26,1)&0x3fff,u16(28,1)&0x3fff];
    if(c==='VP8L'){const v=u32(21,1);return [(v&0x3fff)+1,((v>>14)&0x3fff)+1]}
    if(c==='VP8X')return [1+(b[24]|b[25]<<8|b[26]<<16),1+(b[27]|b[28]<<8|b[29]<<16)];
    return null;
  }
  if(b[0]!==0xFF||b[1]!==0xD8)return null;
  let i=2,turn=false;
  while(i+9<b.length){
    if(b[i]!==0xFF){i++;continue}
    const mk=b[i+1],len=u16(i+2);
    if(mk===0xE1&&b[i+4]===0x45&&b[i+5]===0x78&&b[i+6]===0x69&&b[i+7]===0x66){   // APP1 "Exif": the orientation tag
      const t=i+10,le=b[t]===0x49,ifd=t+u32(t+4,le),n=u16(ifd,le);
      for(let k=0;k<n&&ifd+2+k*12+10<b.length;k++){const e=ifd+2+k*12;if(u16(e,le)===0x0112){turn=u16(e+8,le)>=5;break}}
    }
    if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC){const h=u16(i+5),w=u16(i+7);return turn?[h,w]:[w,h]}
    if(mk===0xD8||(mk>=0xD0&&mk<=0xD7)||mk===0x01){i+=2;continue}
    i+=2+len;
  }
  return null;
}
// Decoding a picture takes 4 bytes a pixel: a 48-megapixel phone photo is about 190 MB, too much for many phones. With atLeast,
// a big picture is decoded straight to a smaller size, its shorter side atLeast pixels (still at least MAX_W across whichever
// way it's turned), where the engine can (resizeWidth: Chromium, recent WebKit); elsewhere it's decoded whole, as before.
const reduced=new WeakMap();       // pictures decoded smaller than they are -> their real size (for exact proportions)
async function decode(bytes,type,atLeast){
  const blob=new Blob([bytes],{type});
  if(typeof createImageBitmap==='function'){
    const hs=atLeast&&headerSize(bytes);
    if(hs&&Math.min(hs[0],hs[1])>atLeast){
      // (only the width is given, so the height follows from the picture itself and it's never stretched, whichever order the
      // engine turns and resizes in)
      try{const r=await createImageBitmap(blob,{imageOrientation:'from-image',resizeWidth:Math.round(hs[0]*atLeast/Math.min(hs[0],hs[1])),resizeQuality:'high'});reduced.set(r,hs);return r}catch(e){}
    }
    try{return await createImageBitmap(blob,{imageOrientation:'from-image'})}catch(e){}
  }
  return await new Promise((res,rej)=>{const u=URL.createObjectURL(blob),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);res(i)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('not a picture'))};i.src=u});
}
const toBlob=(c,type,q)=>new Promise(res=>c.toBlob(res,type,q));
// Width and height in pixels; [800,600] if the browser can't read it (the picture is still added, at a guessed size)
// (read from the file's header when possible, so a big picture isn't decoded just to measure it)
export async function pictureSize(bytes,name){
  const hs=headerSize(bytes);if(hs&&hs[0]&&hs[1])return hs;
  try{const img=await decode(bytes,mimeOf(name)),r=[img.width,img.height];if(img.close)img.close();return r}catch(e){return [800,600]}
}
// A JPEG copy for the PDF, which embeds only JPEG (transparency on white, like the page). Never more than MAX_W across: that's
// 300 dpi at Full width, all a printer uses, and a picture added before the optimizer (or with it off) could otherwise need a
// canvas of hundreds of MB, which phones and Safari's engine refuse.
export async function toJpeg(bytes,name,q=0.92){
  const img=await decode(bytes,mimeOf(name),MAX_W),[w,h]=fitSize(...sizeOf(img)),c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h);if(img.close)img.close();
  const b=await toBlob(c,'image/jpeg',q);if(!b)throw new Error('Could not convert '+name);
  return new Uint8Array(await b.arrayBuffer());
}

// A JPEG for the background behind the page (Settings › Theme › Background): no wider than maxW (a screen, not a printer),
// a little more compressed than a picture for print, since it sits behind the page and may be blurred
export async function backdropJpeg(bytes,name,maxW=2560){
  const img=await decode(bytes,mimeOf(name),maxW),[w,h]=fitSize(...sizeOf(img),maxW),c=document.createElement('canvas');c.width=w;c.height=h;
  if(!w||!h)throw new Error('That picture couldn’t be read.');
  const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h);if(img.close)img.close();
  const b=await toBlob(c,'image/jpeg',0.82);if(!b)throw new Error('Could not convert '+name);
  return new Uint8Array(await b.arrayBuffer());
}

// Looks at a small copy: does it have transparent pixels, and how many colors (to tell a photo from a drawing)?
function inspect(img){
  const s=document.createElement('canvas'),w=Math.min(160,img.width),h=Math.max(1,Math.round(img.height*w/img.width));
  s.width=w;s.height=h;const g=s.getContext('2d');g.drawImage(img,0,0,w,h);
  const d=g.getImageData(0,0,w,h).data,colors=new Set();let alpha=false;
  for(let i=0;i<d.length;i+=4){if(d[i+3]<250)alpha=true;if(colors.size<=PHOTO_COLORS)colors.add((d[i]>>2)<<12|(d[i+1]>>2)<<6|(d[i+2]>>2))}
  return {alpha,photo:colors.size>PHOTO_COLORS};
}

// bytes and file name in; {bytes, name, changed, before, after} out (name's extension follows the format: photo.png can become
// photo.jpg)
export async function optimizeImage(bytes,name){
  const keep={bytes,name,changed:false,before:bytes.length,after:bytes.length};
  try{
    if(typeof document==='undefined'||!document.createElement('canvas').getContext)return keep;
    const dot=name.lastIndexOf('.'),ext=dot>-1?name.slice(dot).toLowerCase():'',stem=dot>-1?name.slice(0,dot):name,type=typeOf(ext);
    if(!type||(ext==='.gif'&&isAnimatedGif(bytes)))return keep;
    const img=await decode(bytes,type,MAX_W),[w,h]=fitSize(...sizeOf(img));
    if(!img.width||!img.height)return keep;
    const look=inspect(img),jpeg=!look.alpha&&(look.photo||ext==='.jpg'||ext==='.jpeg');
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    if(jpeg){g.fillStyle='#fff';g.fillRect(0,0,w,h)}             // (JPEG has no transparency: white, like the page)
    const own=w===img.width&&!reduced.has(img);g.drawImage(img,0,0,w,h);if(img.close)img.close();
    const out=await toBlob(c,jpeg?'image/jpeg':'image/png',JPEG_Q);if(!out)return keep;
    const nb=new Uint8Array(await out.arrayBuffer());
    // not smaller, or (at its own size) hardly: the original is better as it is (re-encoding a good JPEG loses a little each time)
    if(nb.length>=bytes.length||(own&&nb.length>bytes.length*0.9))return keep;
    const nx=jpeg?(ext==='.jpeg'?'.jpeg':'.jpg'):'.png';
    return {bytes:nb,name:stem+nx,changed:true,before:bytes.length,after:nb.length};
  }catch(e){return keep}
}
