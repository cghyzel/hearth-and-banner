// R-453: writes dist/sw.js, which keeps a copy of the whole game so that it opens without the internet.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const list = (dir: string, at = ""): string[] =>
  readdirSync(join(dir, at), { withFileTypes: true }).flatMap((e) => (e.isDirectory()
    ? list(dir, `${at}${e.name}/`)
    : [`${at}${e.name}`])).filter((f) => f !== "sw.js").sort();

/** The worker for one build. Its version comes from what is in the files, so any change makes a new copy. */
export function worker(files: string[], version: string): string {
  return `const NAME = "hearth-and-banner ${version}", FILES = ${JSON.stringify(files)};

// All or nothing: if one file is missing, the copy from before stays in use.
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(NAME);
  await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f + "?v=${version}", { cache: "reload" });
    if (!r.ok) throw new Error(f + " " + r.status);
    await cache.put(f, r);
  }));
})()));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("hearth-and-banner ") && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));

const kept = async (f) => (await caches.open(NAME)).match(f, { ignoreSearch: true, ignoreVary: true });

// The page itself comes from the internet when it can, so a new version is seen at once.
async function page(request) {
  const copy = await kept("index.html");
  try {
    const r = await fetch(request, copy ? { signal: AbortSignal.timeout(3000) } : {});
    return r.ok || !copy ? r : copy;
  } catch (e) { if (copy) return copy; throw e; }
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(request.mode === "navigate" ? page(request) : kept(request).then((r) => r ?? fetch(request)));
});
`;
}

/** Run once the build is written. */
export function offline(dir = "dist") {
  return {
    name: "offline", apply: "build" as const,
    closeBundle() {
      const files = list(dir), hash = createHash("sha256");
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
      writeFileSync(join(dir, "sw.js"), worker(files, hash.digest("hex").slice(0, 12)));
    },
  };
}
