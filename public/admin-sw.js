// Crochet Art admin service worker.
// Lets the admin be installed as a phone app. It does NOT cache order data:
// everything always comes fresh from the server. If the phone is offline,
// a simple "you're offline" page is shown instead of an error.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const OFFLINE_HTML = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline</title></head>
<body style="font-family:system-ui,sans-serif;background:#f6f1ec;color:#4a3226;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:1rem">
<div><h1 style="font-size:1.4rem">You're offline</h1><p>Check your internet connection, then try again.</p>
<button onclick="location.reload()" style="background:#c1663b;color:#fff;border:0;border-radius:12px;padding:.8rem 1.4rem;font-size:1rem;font-weight:700">Try again</button></div>
</body></html>`;

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    ),
  );
});
