// Puts the reports of one story together, the most reported story first.
export interface Item { title: string; link: string; date: Date; source: string; first: boolean; votes?: number; note?: string }
export interface Story { items: Item[]; sources: number; score: number }

const day = 86_400_000;
const small = new Set("about after again against been before being could does from have here into just like more most over says than that their them then there these they this those what when where which while will with would your years race stage model models".split(" "));
const terms = (title: string) => new Set((title.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\d][\p{L}\d.-]{2,}/gu) ?? []).filter((w) => w.length > 3 || /\d/.test(w)).filter((w) => !small.has(w)));

// Two reports are one story when they link to one page, or their titles share three rare words, or two that make up most of the shorter title.
export function stories(items: Item[], now = new Date()): Story[] {
  const words = items.map((i) => terms(i.title)), seen = new Map<string, number>();
  for (const set of words) for (const w of set) seen.set(w, (seen.get(w) ?? 0) + 1);
  const common = Math.max(6, items.length * 0.08), groups: number[][] = [];
  const same = (a: number, b: number) => {
    if (items[a]?.link === items[b]?.link || items[a]?.title === items[b]?.title) return true;
    const [x, y] = [words[a] as Set<string>, words[b] as Set<string>], shared = [...x].filter((w) => y.has(w) && (seen.get(w) ?? 0) <= common).length;
    return shared >= 3 || (shared === 2 && shared / Math.max(1, Math.min(x.size, y.size)) > 0.5);
  };
  items.forEach((_, i) => {
    // The first report of a group speaks for it, so a chain of near matches cannot tie two stories together.
    const group = groups.find((g) => same(g[0] as number, i));
    if (group) group.push(i); else groups.push([i]);
  });
  return groups.map((g) => {
    const list = g.map((i) => items[i] as Item).sort((a, b) => Number(b.first) - Number(a.first) || a.date.getTime() - b.date.getTime());
    // A forum that links to an article is no second source, so sites are counted and not feeds.
    const sources = new Set(list.map((i) => new URL(i.link).hostname)).size, talk = Math.log10(1 + Math.max(0, ...list.map((i) => i.votes ?? 0))) / 2, age = (now.getTime() - Math.max(...list.map((i) => i.date.getTime()))) / day;
    return { items: list, sources, score: sources * 2 + talk + Number(sources > 1 && list.some((i) => i.first)) - age * 0.5 };
  }).sort((a, b) => b.score - a.score);
}
