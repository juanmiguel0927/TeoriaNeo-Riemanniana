const CACHE_NAME = 'neo-riemanniano-v4';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './ICO.gif',
    './ICO-splash.jpg',
    './ICO.jpeg',
    './Liszt.png',
    './Schubert.png',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './css/styles.css',
    './css/intro.css',
    './vendor/tailwindcss.js',
    './vendor/Tone.js',
    './vendor/fonts/Bravura.woff2',
    './js/tailwind-config.js',
    './js/intro.js',
    './js/pwa-install.js',
    './js/theory.js',
    './js/audio.js',
    './js/staff.js',
    './js/midi-input.js',
    './js/sevenths.js',
    './js/visualizations.js',
    './js/analysis.js',
    './js/app.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    event.respondWith(
        caches.match(event.request).then((cached) => {
            if (cached) return cached;
            return fetch(event.request)
                .then((response) => {
                    if (!response || response.status !== 200 || response.type !== 'basic') {
                        return response;
                    }
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                    return response;
                })
                .catch(() => caches.match('./index.html'));
        })
    );
});
