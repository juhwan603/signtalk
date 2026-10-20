import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries
        .filter((e) => e.name !== 'sw.js')
        .map(async (e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : `${dir}/${e.name}`)),
    )
  ).flat();
}
const files = await walk('dist');
const digest = createHash('sha256');
for (const f of files.sort()) digest.update(await readFile(f));
const version = digest.digest('hex').slice(0, 14);
const urls = [
  '/',
  ...files.filter((f) => !f.endsWith('.txt')).map((f) => '/' + f.replace(/^dist\//, '')),
];
const sw = `const CACHE='signtalk-shell-${version}';const FILES=${JSON.stringify(urls)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('signtalk-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).then(r=>r.ok?r:caches.match('/')).catch(()=>caches.match('/')));return;}
 if(FILES.includes(url.pathname))event.respondWith(caches.match(req).then(cached=>cached||fetch(req)));
});\n`;
await writeFile('dist/sw.js', sw);
console.log(`Offline shell: ${urls.length} assets, ${version}`);
