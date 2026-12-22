const tag='bussola-ai-web-shell-20261222-1'
const root=new URL('./',self.location.href)
const files=['','style.css','apri.js','mark.svg','montagne.jpg','inter.woff2','app.webmanifest','icon-192.png','icon-512.png','bussola.bin','mercati.bin'].map(x=>new URL(x,root).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(tag).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('bussola-ai-web-shell-')&&key!==tag)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!files.includes(u.href))return
 e.respondWith((async()=>{
  const c=await caches.open(tag)
  try{
   const r=await fetch(e.request)
   if(r.ok&&!r.redirected&&(u.href===root.href||!/text\/html/.test(r.headers.get('content-type'))))await c.put(u.href,r.clone())
   return r
  }catch{return (await c.match(u.href))||Response.error()}
 })())
})
