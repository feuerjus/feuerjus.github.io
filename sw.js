const CACHE = 'feuerjus-v12';

const PRECACHE = [
  '/',
  '/index.html',
  '/style.css',
  '/script.js',
  '/tools.html',
  '/knowledge.html',
  '/flip7/',
  '/flip7/index.html',
  '/flip7/flip7.js',
  '/pictures/logo_pwa.png',
  '/manifest.json',
  '/fonts/fira-code-latin.woff2',
  '/fonts/fira-code-symbols.woff2'
];

const STATIC_EXTENSIONS = /\.(woff2?|png|jpe?g|gif|webp|svg|ico)$/i;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(PRECACHE.map(function (url) {
        return new Request(url, { cache: 'no-cache' });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) {
          return key !== CACHE;
        }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isCacheable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

function putInCache(request, response) {
  if (!isCacheable(response)) return Promise.resolve();
  var copy = response.clone();
  return caches.open(CACHE).then(function (cache) {
    return cache.put(request, copy);
  }).catch(function () {});
}

function offlineResponse() {
  return new Response('offline', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

function networkFirst(request) {
  var networkRequest = new Request(request.url, { cache: 'no-cache' });
  return fetch(networkRequest).then(function (response) {
    if (!isCacheable(response)) return response;
    return putInCache(request, response).then(function () {
      return response;
    });
  }).catch(function () {
    return caches.match(request).then(function (cached) {
      if (cached) return cached;
      if (request.mode === 'navigate') {
        return caches.match('/index.html').then(function (fallback) {
          return fallback || offlineResponse();
        });
      }
      return offlineResponse();
    });
  });
}

function cacheFirst(request) {
  return caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (!isCacheable(response)) return response;
      return putInCache(request, response).then(function () {
        return response;
      });
    }).catch(function () {
      return offlineResponse();
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (STATIC_EXTENSIONS.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});
