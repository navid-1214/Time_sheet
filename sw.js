/* TIME SHEET v2: the self-contained HTML is the only offline prerequisite. */
const ROOT = new URL(self.registration.scope);
const ENTRY = new URL('index.html',ROOT);
const BUILD = 'v2';
const PREFIX = `time-sheet-shell:${ROOT.pathname}:`;
const CACHE = PREFIX+BUILD;
const MARKER = `<meta name="time-sheet-offline-build" content="${BUILD}">`;

async function storeEntry(){
  const source=new URL(ENTRY);source.searchParams.set('ts-build',BUILD);
  const res=await fetch(source,{cache:'reload',credentials:'same-origin'});
  if(!res.ok || new URL(res.url).origin!==ROOT.origin || !(await res.clone().text()).includes(MARKER)){
    throw new Error('The matching Time Sheet index.html has not been deployed yet');
  }
  await (await caches.open(CACHE)).put(ENTRY.href,res);
}
async function savedEntry(){return (await caches.open(CACHE)).match(ENTRY.href);}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{await storeEntry();await self.skipWaiting();})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    await self.clients.claim();
    // Don't remove another deployment on the same origin.
    await Promise.allSettled((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==ROOT.origin||![ROOT.pathname,ENTRY.pathname].includes(url.pathname))return;
  event.respondWith((async()=>{
    try{const res=await savedEntry();if(res)return res;}catch{/* Fall back to network if cache access is blocked. */}
    return fetch(req);
  })());
});
self.addEventListener('message',event=>{
  const reply=event.ports[0];if(event.data?.type!=='time-sheet-offline-check'||!reply)return;
  event.waitUntil((async()=>{
    try{
      let ready=!!(await savedEntry());
      if(!ready&&event.data.repair){await storeEntry();ready=!!(await savedEntry());}
      reply.postMessage({build:BUILD,ready});
    }catch{reply.postMessage({build:BUILD,ready:false});}
  })());
});
