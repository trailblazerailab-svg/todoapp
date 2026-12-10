/* Service worker: offline app shell + best-effort background reminders.
 * Honest limits: browsers stop idle workers after ~30 s and nothing can wake a closed app
 * without a push server, so reminders here are best effort (timer while alive, Periodic
 * Background Sync where supported). Missed reminders always fire when the page is next opened.
 * Stored task text is only ever passed to showNotification, never injected anywhere else. */
const CACHE = "todo-shell-v1";   // bump on every shell change
const SHELL = ["./", "index.html", "manifest.json", "icon.svg", "icon-maskable.svg"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(scheduleNext)
  );
});

function refresh(request, cache) {          // fetch + store when the response is good
  return fetch(request).then(res => {
    if (res && res.ok && res.type === "basic") cache.put(request, res.clone());
    return res;
  });
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (req.mode === "navigate") {
      if (hit) { e.waitUntil(refresh(req, cache).catch(() => {})); return hit; }   // cache-first, refresh in background
      try { return await refresh(req, cache); }
      catch (err) { return (await cache.match("index.html")) || Response.error(); }
    }
    const net = refresh(req, cache);                        // stale-while-revalidate
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    try { return await net; } catch (err) { return Response.error(); }
  })());
});

/* ---- reminders (IndexedDB "todo-app" / store "kv" / key "reminders": [{ id, text, at, notified }]) ---- */
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("todo-app", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kv")) r.result.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const db = await idb();
  return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function idbSet(k, v) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(v, k);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}

let timer = null;
async function checkDue() {
  let list = (await idbGet("reminders")) || [];
  if (!Array.isArray(list)) return;
  const now = Date.now();
  const due = list.filter(r => r && !r.notified && Number(r.at) <= now);
  if (!due.length) return;
  const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (wins.some(c => c.visibilityState === "visible")) return;   // an open, visible page fires its own reminder
  const done = [];
  for (const r of due) {
    try {
      await self.registration.showNotification("To-Do reminder", {
        body: "Reminder: " + String(r.text), tag: "todo-" + r.id
      });
      done.push(r.id);
    } catch (e) { /* no permission: leave it for the page to show on next open */ }
  }
  if (!done.length) return;
  list = (await idbGet("reminders")) || [];      // re-read: the page may have rewritten the list meanwhile
  list.forEach(r => { if (done.includes(r.id)) r.notified = true; });
  await idbSet("reminders", list);
  wins.forEach(c => c.postMessage({ type: "notified", ids: done }));
}

async function scheduleNext() {
  clearTimeout(timer); timer = null;
  try {
    const list = (await idbGet("reminders")) || [];
    const next = list.filter(r => r && !r.notified).map(r => Number(r.at)).filter(isFinite).sort((a, b) => a - b)[0];
    if (next === undefined) return;
    // Already-due entries that were skipped (page visible, or notification permission missing) are retried
    // every 30 s, never in a tight loop.
    const wait = next - Date.now();
    const delay = Math.min(wait > 0 ? wait : 30000, 2147483647);
    timer = setTimeout(() => { checkDue().catch(() => {}).then(scheduleNext); }, delay);
  } catch (e) { /* IndexedDB unavailable */ }
}

self.addEventListener("message", e => {
  const t = e.data && e.data.type;
  if (t === "schedule") e.waitUntil(checkDue().catch(() => {}).then(scheduleNext));
  else if (t === "check") e.waitUntil(checkDue().catch(() => {}));
});

self.addEventListener("periodicsync", e => {
  if (e.tag === "todo-reminders") e.waitUntil(checkDue().catch(() => {}).then(scheduleNext));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (wins.length) return wins[0].focus();
    return self.clients.openWindow("./index.html");
  })());
});
