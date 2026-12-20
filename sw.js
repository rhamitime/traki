/* Written by tools/precache.mjs. Do not edit. */
const MINE = 'workout-app-', CACHE = MINE + '8b2d9c529c5f', FILES = [
  "css/app.css",
  "icons/192.png",
  "icons/512.png",
  "icons/apple-180.png",
  "icons/maskable-512.png",
  "./",
  "js/advice.js",
  "js/backup.js",
  "js/dates.js",
  "js/library-data.js",
  "js/library.js",
  "js/log.js",
  "js/measure.js",
  "js/nutrition.js",
  "js/plan.js",
  "js/progress.js",
  "js/store.js",
  "js/ui/dom.js",
  "js/ui/files.js",
  "js/ui/form.js",
  "js/ui/main.js",
  "js/ui/motion.js",
  "js/ui/nutrition-screen.js",
  "js/ui/picker.js",
  "js/ui/plan-screen.js",
  "js/ui/profile.js",
  "js/ui/progress-screen.js",
  "js/ui/rest.js",
  "js/ui/setup.js",
  "js/ui/sheet.js",
  "js/ui/workout.js",
  "manifest.webmanifest"
];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith(MINE) && k != CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data == 'use-new-version') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method != 'GET' || new URL(e.request.url).origin != location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode == 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
