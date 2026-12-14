// Writes a file into the browser's private storage from a worker. Older Safari can only write there through a "sync access
// handle", which only exists in workers (webfs.js uses this when createWritable is missing).
self.onmessage=async e=>{
  const {id,path,bytes}=e.data;
  try{
    let d=await navigator.storage.getDirectory();
    for(const n of path.slice(0,-1))d=await d.getDirectoryHandle(n,{create:true});
    const h=await (await d.getFileHandle(path[path.length-1],{create:true})).createSyncAccessHandle();
    try{h.truncate(0);h.write(new Uint8Array(bytes),{at:0});h.flush()}finally{h.close()}
    self.postMessage({id});
  }catch(err){self.postMessage({id,error:String((err&&err.message)||err)})}
};
