// Website version only: pictures and drawings are kept in this browser, and this hands them out at their /media/... addresses.
importScripts("/js/core/disk.js");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || !u.pathname.startsWith("/media/") || e.request.method !== "GET") return;
  e.respondWith(Disk.get(decodeURIComponent(u.pathname)).then((f) => (f ? new Response(f.body, { headers: { "Content-Type": f.type || "application/octet-stream", "Cache-Control": "max-age=31536000", "X-Content-Type-Options": "nosniff" } }) : new Response("", { status: 404 })), () => new Response("", { status: 500 })));
});
