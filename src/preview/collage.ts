// Small text around a large word, as in a collage: it goes into the room that the letters leave free.
// All lengths are in one unit, here the hundredth of the frame's width. No browser is needed, so it can be tested.
import { bare, weak } from "../check/words.ts";

// A part of the word's outline. `height` is how far it reaches from the line the low letters end at.
export interface Step { from: number; to: number; height: number }
export interface Limits { min: number; max: number; lines: 1 | 2; split?: boolean }
export interface Place { size: number; level: number; lines: { text: string; x: number }[]; split: boolean }

// Where the stem of a letter stands, in parts of its width; the rest of the letter is low.
const stems: Record<string, [number, number]> = { b: [0, 0.42], h: [0, 0.42], k: [0, 0.6], d: [0.55, 1], p: [0, 0.42], q: [0.55, 1] };

// `at` gives the x of a letter's start, `reach` its height above or below, `low` the height of an x on that side.
export function outline(word: string, side: "up" | "down", at: (i: number) => number, reach: (letter: string) => number, low: number): Step[] {
  return [...word].flatMap((letter, i) => {
    const from = at(i), to = at(i + 1), height = Math.max(low, reach(letter)), stem = stems[letter];
    if (!stem || height <= low || (side === "up") === "pq".includes(letter)) return [{ from, to, height }];
    const [a, b] = [from + (to - from) * stem[0], from + (to - from) * stem[1]];
    return [{ from, to: a, height: low }, { from: a, to: b, height }, { from: b, to, height: low }].filter((s) => s.to > s.from);
  });
}

function runs(steps: Step[], level: number): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  let open = false;
  for (const s of steps) {
    const free = s.height <= level * 1.06 + 0.01, last = out.at(-1);
    if (free && open && last) last.to = s.to;
    else if (free) out.push({ from: s.from, to: s.to });
    open = free;
  }
  return out;
}

const joins = new Set("and or but a aj ale či before after than ako keď než".split(" "));

// Two lines that break where the meaning does: after a comma or before a joining word, else near the middle.
export function broken(words: string[], width: (text: string) => number): [string, string] | null {
  let best: [string, string] | null = null, least = Infinity;
  for (let n = 1; n < words.length; n++) {
    const before = words[n - 1] as string, next = words[n] as string;
    if (weak(before)) continue;
    const lines: [string, string] = [words.slice(0, n).join(" "), words.slice(n).join(" ")], [a, b] = [width(lines[0]), width(lines[1])];
    const lonely = [words.slice(0, n), words.slice(n)].some((l) => l.length === 1 && bare(l[0] as string).length < 6);
    const cost = Math.abs(a - b) / Math.max(a, b) - (/[,;:]$/.test(before) ? 0.5 : 0) - (joins.has(bare(next)) ? 0.3 : 0) + (lonely ? 1 : 0);
    if (cost < least) [best, least] = [lines, cost];
  }
  return best;
}

const LEADING = 1.15, FILL = 0.95;
// `width` is the width of a text at size 1. The best place is large, near the low letters and in few pieces.
export function place(text: string, steps: Step[], width: (text: string) => number, { min, max, lines: most, split }: Limits): Place | null {
  const words = text.split(" ").filter(Boolean), top = Math.max(...steps.map((s) => s.height)), end = steps.at(-1)?.to ?? 0;
  if (!words.length || !end) return null;
  const two = most > 1 && words.length > 2 ? broken(words, width) : null;
  const settings = [[words.join(" ")], ...(two ? [two] : [])];
  let best: Place | null = null, mark = -Infinity;
  const offer = (found: Place) => {
    const above = Math.max(0, found.level + (found.split ? 1 : found.lines.length) * LEADING * found.size - top);
    const score = found.size / max - above / (max * 3) + 0.4 * Math.min(1, (top - found.level) / (top * 0.2)) - (found.split ? 0.15 : 0);
    if (score > mark + 0.001) [best, mark] = [found, score];
  };
  for (const level of [...new Set(steps.map((s) => s.height))]) {
    const free = runs(steps, level);
    for (const lines of settings) for (const run of free) {
      const size = Math.min(max, ((run.to - run.from) * (lines.length > 1 ? 1 : FILL)) / Math.max(...lines.map(width)));
      // Two short lines can be read a little smaller than one long one.
      if (size >= min * (lines.length > 1 ? 0.85 : 1)) offer({ size, level, split: false, lines: lines.map((line) => ({ text: line, x: run.from })) });
    }
    // The words part around a tall letter only when the first of them starts with the word.
    const [first, second] = free;
    if (split && words.length > 1 && first && second && first.from === 0) {
      const head = words.slice(0, -1).join(" "), tail = words.at(-1) as string;
      const size = Math.min(max, (first.to * FILL) / width(head), ((second.to - second.from) * FILL) / width(tail));
      if (size >= min) offer({ size, level, split: true, lines: [{ text: head, x: 0 }, { text: tail, x: second.from }] });
    }
  }
  return best;
}
