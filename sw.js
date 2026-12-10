// sw.js — עובד בלי קליטה. שומר בטלפון עותק של כל קבצי האפליקציה.
// פותחים מהעותק מיד, ובמקביל בודקים ברקע אם יש גרסה חדשה (כשיש רשת).
// כשמשנים קבצים: מעלים את המספר ב-VERSION, ואז הטלפונים יורידו הכול מחדש.

const VERSION = 'v1';
const CACHE = `kitchen-prep-${VERSION}`;
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'doodles.svg',
  'data.js', 'notes.js', 'history.js', 'app.js', 'dashboard.js',
  'fonts/heebo-hebrew.woff2', 'fonts/heebo-latin.woff2', 'fonts/secular-hebrew.woff2', 'fonts/secular-latin.woff2',
  'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

// התקנה: מורידים את כל הקבצים לעותק
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// הפעלה: מוחקים עותקים של גרסאות ישנות
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('kitchen-prep-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// כל בקשה לקובץ שלנו: מהעותק מיד, ובמקביל מעדכנים את העותק מהרשת
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // רק הקבצים שלנו
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true }); // ?day=5 → אותו index.html
    const fresh = fetch(req).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => cached);                                       // אין רשת: מה שיש בעותק
    if (cached) { e.waitUntil(fresh); return cached; }
    return fresh;
  }));
});
