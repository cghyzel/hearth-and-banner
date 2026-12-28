import text from "../CHANGELOG.md?raw";

export type Release = { name: string; intro: string; changes: string[] };
/** R-437: the changelog file is what the game shows, so the two can't disagree. */
export const read = (md: string): Release[] => md.replace(/\r/g, "").split(/^## /m).slice(1).map((part) => {
  const [name, ...lines] = part.split("\n").map((l) => l.trim()).filter(Boolean);
  return { name, intro: lines.filter((l) => !l.startsWith("- ")).join(" "), changes: lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2)) };
});
export const RELEASES = read(text);
