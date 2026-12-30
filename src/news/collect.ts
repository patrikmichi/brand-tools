// Reads one source of a brand: a feed, Hacker News, GitHub or the papers of Hugging Face.
import type { Source } from "../schemas/systems.ts";
import { feed, plain } from "./feed.ts";
import type { Item } from "./stories.ts";

const day = 86_400_000;
export async function collect(source: Source, asked: Date): Promise<Item[]> {
  const since = source.days ? new Date(Math.min(asked.getTime(), Date.now() - source.days * day)) : asked;
  const url = source.url.replace("{since}", since.toISOString().slice(0, 10)).replace("{since_seconds}", String(Math.floor(since.getTime() / 1000)));
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; feed-reader)" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(String(res.status));
  const text = await res.text(), list: Omit<Item, "source" | "first">[] = [];
  if (source.kind === "feed") list.push(...feed(text));
  else if (source.kind === "hackernews") for (const h of (JSON.parse(text) as { hits: { title: string; url?: string; objectID: string; created_at: string; points: number; num_comments: number }[] }).hits)
    list.push({ title: h.title, link: h.url ?? `https://news.ycombinator.com/item?id=${h.objectID}`, date: new Date(h.created_at), votes: h.points, note: `${h.points} points, ${h.num_comments} comments` });
  else if (source.kind === "github") for (const r of (JSON.parse(text) as { items: { full_name: string; html_url: string; description: string | null; created_at: string; stargazers_count: number }[] }).items)
    list.push({ title: `${r.full_name}: ${r.description ?? "no description"}`, link: r.html_url, date: new Date(r.created_at), votes: r.stargazers_count, note: `${r.stargazers_count} stars` });
  else for (const p of JSON.parse(text) as { title: string; publishedAt: string; paper: { id: string; upvotes: number } }[])
    list.push({ title: p.title, link: `https://huggingface.co/papers/${p.paper.id}`, date: new Date(p.publishedAt), votes: p.paper.upvotes, note: `${p.paper.upvotes} votes` });
  if (!list.length) throw new Error("no items");
  // Titles of an API are data too and stay on one line.
  return list.filter((x) => x.date >= since && (!source.only || source.only.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(x.title)))).map((x) => ({ ...x, title: plain(x.title), source: source.name, first: Boolean(source.first) })).filter((x) => URL.canParse(x.link));
}
