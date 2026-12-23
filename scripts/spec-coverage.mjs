// Fails if a requirement has neither a test named after it nor a manual check.
import { readdirSync, readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");
const ids = [...read("specs/01-requirements.md").matchAll(/^- \*\*(R-\d+)\*\*/gm)].map((m) => m[1]);
const titles = readdirSync("tests").filter((f) => f.endsWith(".test.ts"))
  .flatMap((f) => [...read(`tests/${f}`).matchAll(/\bit\(\s*(["'`])(.*?)\1/g)].map((m) => m[2])).join("\n");
const manual = [...read("specs/manual-checks.md").matchAll(/^- \[[ x]\] .*$/gm)].map((m) => m[0]).join("\n");
const covers = (text, id) => new RegExp(`${id}\\b`).test(text);

const missing = ids.filter((id) => !covers(titles, id) && !covers(manual, id));
const unknown = [...new Set(`${titles}\n${manual}`.match(/R-\d+/g))].filter((id) => !ids.includes(id));
const count = (text) => ids.filter((id) => covers(text, id)).length;
console.log(`${ids.length} requirements: ${count(titles)} with tests, ${count(manual)} with manual checks`);
if (missing.length) console.error("Not covered:", missing.join(", "));
if (unknown.length) console.error("Not in the spec:", unknown.join(", "));
if (!ids.length || missing.length || unknown.length) process.exit(1);
