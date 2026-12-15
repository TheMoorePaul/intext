// Safety limits: sizes no real screenplay, note, picture or Binder comes near, so reaching one means a mistake (a video picked
// as a picture, a home folder opened as a Binder). Each stops InText from reading something into memory that could freeze or
// crash it. server/server.mjs has its own copy of TREE_* (it doesn't load files from src).
export const MAX_TEXT=20*1024*1024;      // a screenplay or note: about 19,000 pages (Sunset Nights, 116 pages, is 125 KB)
export const MAX_PICTURE=50*1024*1024;   // a picture (phone photos are 3 to 15 MB)
export const MAX_FONT=50*1024*1024;      // a font file (the biggest families are a few MB)
export const MAX_IMPORT=100*1024*1024;   // anything else opened or imported (a Final Draft file, a pack, a Yeet zip)
export const TREE_FILES=20000;           // screenplays and notes listed in one Binder
export const TREE_DIRS=5000;             // folders looked through in one Binder
// folders that hold thousands of .md/.txt files that are never writing (code documentation, logs, system settings): not
// looked into, so a home folder opened by mistake doesn't fill the Binder tab with them
export const TREE_SKIP=new Set(['node_modules','bower_components','__pycache__','site-packages','AppData','$Recycle.Bin','System Volume Information']);
export const mb=n=>Math.round(n/1048576)+' MB';
// The error a too-big file gives, in words for the writer
export function tooBig(name,size,max,what){return new Error('“'+name+'” is '+mb(size)+', more than any '+what+' InText opens ('+mb(max)+'). Was it the right file?')}
// A budget for reading one Binder's tree: counts as it goes, and says when it ran out
export const treeBudget=()=>({files:0,dirs:0,over:false});
