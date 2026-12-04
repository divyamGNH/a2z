type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;
type Entry = { expires: number; value: unknown };

// Only successful reads are cached. Sessions use TTL 0: deduplication, no stored identity.
export function createRequestCache(storage?: () => StorageLike | undefined, now = Date.now) {
 const prefix = 'a2z-read-cache-v1:';
 const values = new Map<string, Entry>();
 const pending = new Map<string, Promise<unknown>>();
 let generation = 0;
 function readStorage() { try { return storage?.(); } catch { return undefined; } }
 function clear() {
  generation++; values.clear(); pending.clear();
  const store = readStorage();
  try { if(store) for(let i=store.length-1;i>=0;i--){const key=store.key(i);if(key?.startsWith(prefix))store.removeItem(key);} } catch {}
 }
 function put(key: string, value: unknown, ttl: number) {
  if(ttl<=0)return;
  const entry={expires:now()+ttl,value};
  if(values.size>=100)values.delete(values.keys().next().value!);
  values.set(key,entry);
  // Persist progress only, per verified account and per tab. Never cache tokens or sessions.
  if(key.startsWith('progress:'))try{const serialized=JSON.stringify(entry);if(serialized.length<=500_000)readStorage()?.setItem(prefix+key,serialized)}catch{}
 }
 async function get<T>(key: string, ttl: number, loader: () => Promise<T>): Promise<T> {
  let cached=values.get(key);
  if(ttl>0&&!cached&&key.startsWith('progress:'))try{const raw=readStorage()?.getItem(prefix+key);if(raw)cached=JSON.parse(raw)}catch{}
  if(ttl>0&&cached&&Number.isFinite(cached.expires)&&cached.expires>now()&&cached.expires<=now()+ttl)return cached.value as T;
  if(pending.has(key))return pending.get(key) as Promise<T>;
  const epoch=generation;
  const task=Promise.resolve().then(loader).then(value=>{if(epoch===generation)put(key,value,ttl);return value}).finally(()=>{if(pending.get(key)===task)pending.delete(key)});
  pending.set(key,task);
  return task;
 }
 return { get, put, clear };
}
