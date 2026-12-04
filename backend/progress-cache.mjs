// Bounded, short-lived snapshots keyed by authenticated user. Never caches authorization.
export function createProgressCache({ ttl = 30_000, maxBytes = 8_000_000, maxEntries = 100, now = Date.now } = {}) {
 const entries = new Map();
 let bytes = 0;
 function invalidate(key) { const entry=entries.get(key); if(entry){bytes-=entry.bytes;entries.delete(key)} }
 async function get(key, load) {
  const previous=entries.get(key);
  if(previous&&previous.expires>now())return previous.promise;
  invalidate(key);
  while(entries.size>=maxEntries)invalidate(entries.keys().next().value);
  const entry={expires:now()+ttl,bytes:0,promise:null};
  entry.promise=Promise.resolve().then(load).then(value=>{
   if(entries.get(key)===entry){
    const size=Buffer.byteLength(JSON.stringify(value));
    if(size>maxBytes)invalidate(key);
    else {entry.bytes=size;bytes+=size;while(bytes>maxBytes)invalidate(entries.keys().next().value);}
   }
   return value;
  }).catch(error=>{if(entries.get(key)===entry)invalidate(key);throw error});
  entries.set(key,entry);
  return entry.promise;
 }
 return { get, invalidate, clear(){entries.clear();bytes=0} };
}
