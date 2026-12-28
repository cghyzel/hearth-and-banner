import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { offline, worker } from "../scripts/offline";

const SCOPE = "https://x.test/game/", INDEX = `${SCOPE}index.html`;
type On = Record<string, (e: unknown) => void>;
/** Just enough of a browser to run the worker: caches that outlive it, and a network that can be cut. */
function run(code: string, shelf: Map<string, Map<string, string>>, net: (url: string) => string | null) {
  const on: On = {}, abs = (r: string | { url: string }) => new URL(typeof r === "string" ? r : r.url, SCOPE).href.split("?")[0];
  const open = async (n: string) => {
    const box = shelf.get(n) ?? new Map<string, string>();
    shelf.set(n, box);
    return {
      put: async (k: string, r: Response) => void box.set(abs(k), await r.text()), match: async (k: string) => (box.has(abs(k))
        ? new Response(box.get(abs(k)))
        : undefined)
    };
  };
  const caches = { open, keys: async () => [...shelf.keys()], delete: async (k: string) => shelf.delete(k) };
  const fetch = async (r: string | { url: string }) => {
    const body = net(abs(r));
    if (body === null) throw new TypeError("offline");
    return body === "404" ? new Response("", { status: 404 }) : new Response(body);
  };
  new Function("self", "caches", "fetch", code)({
    addEventListener: (k: string, f: (e: unknown) => void) => (on[k] = f),
    registration: { scope: SCOPE },
    clients: { claim: async () => { } }
  }, caches, fetch);
  const life = async (k: string) => {
    let p: Promise<unknown> = Promise.resolve();
    on[k]({ waitUntil: (x: Promise<unknown>) => (p = x) });
    await p;
  };
  const get = async (url: string, mode = "cors", method = "GET") => {
    let p: Promise<Response> | null = null;
    on.fetch({ request: { url, mode, method }, respondWith: (x: Promise<Response>) => (p = x) });
    return p && (await (p as Promise<Response>)).text();
  };
  return { life, get };
}

describe("without the internet", () => {
  const dirs: string[] = []; afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true }); });
  it("R-453: once copied, the page and its files open with the network cut", async () => {
    let up = true; const w = run(worker(["assets/a.js", "index.html"], "one"), new Map(), (u) => (up ? `net ${u}` : null));
    await w.life("install"); await w.life("activate"); up = false;
    expect(await w.get(SCOPE, "navigate")).toBe(`net ${INDEX}`); expect(await w.get(`${SCOPE}assets/a.js`)).toBe(`net ${SCOPE}assets/a.js`);
    expect(await w.get("https://elsewhere.test/")).toBeNull(); expect(await w.get(SCOPE, "cors", "POST")).toBeNull();
  });
  it("R-453: a new version is seen at once online, and replaces the old copy whole", async () => {
    const shelf = new Map<string, Map<string, string>>(); let site = "old";
    const old = run(worker(["index.html"], "one"), shelf, () => site); await old.life("install"); await old.life("activate");
    site = "new"; expect(await old.get(SCOPE, "navigate")).toBe("new");
    const next = run(worker(["index.html"], "two"), shelf, () => site); await next.life("install"); expect(shelf.size).toBe(2);
    await next.life("activate");
    expect([...shelf.keys()]).toEqual(["hearth-and-banner two"]);
    site = "404";
    expect(await next.get(SCOPE, "navigate")).toBe("new");
  });
  it("R-453: a copy that didn't finish is never used", async () => {
    const w = run(worker(["index.html", "gone.js"], "one"), new Map(), (u) => (u.endsWith("gone.js") ? "404" : "x"));
    await expect(w.life("install")).rejects.toThrow("gone.js");
  });
  it("R-453: the build lists every file, and any change makes a new version", () => {
    const dir = mkdtempSync(join(tmpdir(), "hb-"));
    dirs.push(dir);
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "index.html"), "a");
    writeFileSync(join(dir, "assets/x.mp3"), "b");
    const build = () => { offline(dir).closeBundle(); return readFileSync(join(dir, "sw.js"), "utf8"); }, one = build();
    expect(one).toContain(`["assets/x.mp3","index.html"]`);
    expect(build()).toBe(one);
    writeFileSync(join(dir, "index.html"), "c");
    expect(build()).not.toBe(one);
  });
});
