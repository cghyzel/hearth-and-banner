// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { read, RELEASES } from "../src/changes";
import { play } from "../src/ui/campaign";

describe("what's new", () => {
  it("R-437: the title page names the newest version and shows every change in the changelog", () => {
    document.body.innerHTML = `<div id="app"></div>`;
    const root = document.querySelector<HTMLElement>("#app")!, map = new Map<string, string>();
    play(root, {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k)
    } as Storage);
    const hit = (s: string) => root.querySelector<HTMLElement>(s)!.click();
    expect(root.querySelector("[data-do=changes]")!.textContent).toContain(RELEASES[0].name);
    hit("[data-do=changes]");
    const lines = readFileSync("CHANGELOG.md", "utf8").split(/\r?\n/).filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    expect([...root.querySelectorAll("li")].map((e) => e.textContent)).toEqual(lines);
    expect(root.querySelector("h3")!.textContent).toBe(RELEASES[0].name);
    hit("[data-do=title]"); expect(root.querySelector("[data-do=changes]")).toBeTruthy();
  });
  it("R-437: the newest version is the game's own, and no release is empty", () => {
    const { version } = JSON.parse(readFileSync("package.json", "utf8"));
    const [a, b, c] = version.split("."); expect(RELEASES[0].name.startsWith(`Version ${a}.${b}${c === "0" ? "" : `.${c}`} ·`)).toBe(true);
    for (const r of RELEASES) expect(r.changes.length, r.name).toBeGreaterThan(0);
    expect(read("# X\r\n\r\n## Two\r\n\r\nHello.\r\n\r\n- a\r\n- b\r\n")).toEqual([{ name: "Two", intro: "Hello.", changes: ["a", "b"] }]);
  });
});
