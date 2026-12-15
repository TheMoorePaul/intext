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
export function fitSize(w,h,maxW=MAX_W){return w>maxW?[maxW,Math.max(1,Math.round(h*maxW/w))]:[w,h]}

// Every picture InText reads is decoded here (the optimizer, a picture's size in pixels, the PDF's JPEG copies), so all of them
// see a phone photo the right way up.
export const mimeOf=name=>typeOf((String(name).match(/\.[^.]+$/)||[''])[0].toLowerCase())||'image/png';
async function decode(bytes,type){
  const blob=new Blob([bytes],{type});
  if(typeof createImageBitmap==='function'){try{return await createImageBitmap(blob,{imageOrientation:'from-image'})}catch(e){}}
  return await new Promise((res,rej)=>{const u=URL.createObjectURL(blob),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);res(i)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('not a picture'))};i.src=u});
}
const toBlob=(c,type,q)=>new Promise(res=>c.toBlob(res,type,q));
// Width and height in pixels; [800,600] if the browser can't read it (the picture is still added, at a guessed size)
export async function pictureSize(bytes,name){
  try{const img=await decode(bytes,mimeOf(name)),r=[img.width,img.height];if(img.close)img.close();return r}catch(e){return [800,600]}
}
// A JPEG copy for the PDF, which embeds only JPEG (transparency on white, like the page)
export async function toJpeg(bytes,name,q=0.92){
  const img=await decode(bytes,mimeOf(name)),c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0);if(img.close)img.close();
  const b=await toBlob(c,'image/jpeg',q);if(!b)throw new Error('Could not convert '+name);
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
    const img=await decode(bytes,type),[w,h]=fitSize(img.width,img.height);
    if(!img.width||!img.height)return keep;
    const look=inspect(img),jpeg=!look.alpha&&(look.photo||ext==='.jpg'||ext==='.jpeg');
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    if(jpeg){g.fillStyle='#fff';g.fillRect(0,0,w,h)}             // (JPEG has no transparency: white, like the page)
    const iw=img.width;g.drawImage(img,0,0,w,h);if(img.close)img.close();
    const out=await toBlob(c,jpeg?'image/jpeg':'image/png',JPEG_Q);if(!out)return keep;
    const nb=new Uint8Array(await out.arrayBuffer());
    // not smaller, or (at its own size) hardly: the original is better as it is (re-encoding a good JPEG loses a little each time)
    if(nb.length>=bytes.length||(w===iw&&nb.length>bytes.length*0.9))return keep;
    const nx=jpeg?(ext==='.jpeg'?'.jpeg':'.jpg'):'.png';
    return {bytes:nb,name:stem+nx,changed:true,before:bytes.length,after:nb.length};
  }catch(e){return keep}
}
