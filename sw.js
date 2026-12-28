// 電波がなくても開けるように、アプリ一式を端末に置いておく。VERSION は publish.sh が書き換える
const VERSION = '20261228-205901';
const CACHE = 'voice-trainer-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png',
  'js/logic.js', 'js/data.js', 'js/store.js', 'js/sound.js', 'js/recorder.js', 'js/pitch.js', 'js/answer.js', 'js/more.js', 'js/figures.js', 'js/app.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('voice-trainer-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
