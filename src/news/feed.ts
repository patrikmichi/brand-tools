// Reads RSS and Atom. What a feed says is data: tags are removed and it is never run.
export const plain = (text = "") => text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex: string, code: string) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " })[n] as string).replace(/\s+/g, " ").trim();

export function feed(xml: string): { title: string; link: string; date: Date }[] {
  return [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(([, , body = ""]) => {
    const tag = (name: string) => plain(body.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`))?.[1]);
    const link = tag("link") || body.match(/<link\b(?=[^>]*rel=["']alternate)[^>]*href=["']([^"']+)/)?.[1] || body.match(/<link\b[^>]*href=["']([^"']+)/)?.[1] || "";
    return { title: tag("title"), link: plain(link), date: new Date(tag("pubDate") || tag("published") || tag("updated") || tag("dc:date")) };
  }).filter((x) => x.title && x.link && !Number.isNaN(x.date.getTime()));
}
