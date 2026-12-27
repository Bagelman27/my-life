// Network first so updates arrive; the cached copy is used when offline. Only this app's own files.
const CACHE = 'life-v57';
const FILES = ['./', 'index.html', 'style.css', 'look.js', 'core.js', 'health.js', 'meals.js', 'foods.js', 'foods.json', 'extras.js', 'polish.js', 'autofill.js', 'tools.js', 'find.js', 'remind.js', 'inbox.js', 'habits.js', 'money.js', 'evening.js', 'plan.js', 'revise.js', 'aims.js', 'lists.js', 'leave.js', 'type.js', 'keys.js', 'widgets.js', 'widgets.css', 'figtree.woff2', 'app.js', 'gym.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('life-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// A very weak signal can leave the app hanging on open. So if a page load has had no answer in 4 s, the saved copy is
// used, and for 30 s the other files come from the cache too, so one start never mixes old and new. The late reply
// is dropped. slowUntil is lost if the browser stops this worker: an idle stop takes about 30 s, when the time is up
// anyway, and after a forced stop files simply go network first again.
let slowUntil = 0;
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  const network = signal => fetch(e.request.url, { cache: 'no-cache', signal });
  const keep = res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  };
  // the Gym frame inside the app is a navigation too, but counts as one of the other files
  if (e.request.mode !== 'navigate' || e.request.destination === 'iframe') {
    const live = () => network().then(keep).catch(saved);
    return e.respondWith(Date.now() < slowUntil ? saved().then(hit => hit || live()) : live());
  }
  e.respondWith(new Promise(resolve => {
    let done = false;
    const stop = new AbortController(); // a request left hanging would hold up the next page load too
    const answer = res => { done = true; clearTimeout(timer); resolve(res); };
    const timer = setTimeout(() => saved().then(hit => {
      if (hit && !done) { slowUntil = Date.now() + 30000; answer(hit); stop.abort(); }
    }), 4000);
    network(stop.signal).then(res => { if (!done) { slowUntil = 0; answer(keep(res)); } }, () => { if (!done) answer(saved()); });
  }));
});
