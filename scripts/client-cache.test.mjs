import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequestCache } from '../frontend/lib/request-cache.ts';
function storage(){const data=new Map();return {get length(){return data.size},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}}
test('Concurrent reads deduplicate; fresh page cache avoids another request; expiry refreshes',async()=>{
 let time=1000,calls=0;const store=storage(),cache=createRequestCache(()=>store,()=>time),load=async()=>({count:++calls});
 const results=await Promise.all([cache.get('progress:a',60,load),cache.get('progress:a',60,load)]);
 assert.equal(calls,1);assert.deepEqual(results,[{count:1},{count:1}]);
 assert.deepEqual(await createRequestCache(()=>store,()=>time).get('progress:a',60,load),{count:1});
 time+=61;await cache.get('progress:a',60,load);assert.equal(calls,2);
});
test('Account cache keys isolate private progress',async()=>{const cache=createRequestCache(()=>storage());assert.equal(await cache.get('progress:a',1000,async()=>'a'),'a');assert.equal(await cache.get('progress:b',1000,async()=>'b'),'b')});
test('Sessions are never stored or reused after their in-flight request completes',async()=>{let calls=0;const store=storage(),cache=createRequestCache(()=>store);await cache.get('session',0,async()=>++calls);await cache.get('session',0,async()=>++calls);assert.equal(calls,2);assert.equal(store.length,0)});
test('Logout/mutation invalidation prevents an old in-flight response from repopulating the cache',async()=>{
 const store=storage(),cache=createRequestCache(()=>store);let finish;const first=cache.get('progress:a',1000,()=>new Promise(resolve=>{finish=resolve}));await Promise.resolve();cache.clear();finish('old');await first;assert.equal(store.length,0);assert.equal(await cache.get('progress:a',1000,async()=>'new'),'new');cache.clear();assert.equal(store.length,0);
});
test('Network failures and unavailable browser storage do not poison the cache',async()=>{let calls=0;const cache=createRequestCache(()=>{throw Error('blocked')});await assert.rejects(cache.get('progress:a',1000,async()=>{calls++;throw Error('offline')}));assert.equal(await cache.get('progress:a',1000,async()=>{calls++;return 'recovered'}),'recovered');assert.equal(calls,2)});
