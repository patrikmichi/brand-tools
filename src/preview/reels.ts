// The six Reel recipes as markup. client.ts shows a layer from `from` to `to` seconds of a loop of 7.
import { bristles, strokes, type Stroke } from "../render/brush.ts";
import type { ReelSamples as Samples } from "../schemas/samples.ts";

export type { Samples };
export type Route = NonNullable<Samples["demo"]["route"]>;

export const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export const field = '<div class="ground" data-field></div>';
// The scene without its route, where a map shows one already.
const calm = '<div class="ground" data-field data-calm></div>';
const person = '<canvas class="figure" data-figure aria-hidden="true"></canvas>';
const layer = (from: number, to: number, cls: string, html: string, style = "") =>
  `<div class="layer ${cls}" data-from="${from}" data-to="${to}" style="${style}">${html}</div>`;
// Text that comes in the brand's way; a number and its unit stay one word, so they come in together; `width` makes it fill that share of the frame, `max` caps its size.
export const text = (value: string, width = 0, max = 60) => `<span class="t"${width ? ` data-fit="${width}" data-max="${max}"` : ""}>${esc(value.replace(/(\d) (?=\p{L}{1,4}(\/\p{L})?$)/u, "$1\u00a0"))}</span>`;
// A brushed line that is drawn under a word when its layer comes in.
const inked = (html: string, stroke: Stroke | false) => (stroke ? `<span class="inked">${html}${strokes[stroke]}</span>` : html);
// Points lie in a square of 100: `hot` are the first and last point of the part that matters.
export const route = ({ from, to, points, hot }: Route) => {
  const line = (list: [number, number][]) => `d="M${list.map((p) => p.join(" ")).join("L")}" pathLength="1"`;
  const end = ([x, y]: [number, number], name: string) => `<b style="left:${x}%;top:${y}%"></b><em style="left:${x}%;top:${y}%"${x > 80 ? ' class="back"' : ""}>${esc(name)}</em>`;
  return `<svg class="route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="edge" ${line(points)}/><path class="road" ${line(points)}/><path class="hot" ${line(points.slice(hot[0], hot[1] + 1))}/></svg>${end(points[0] as [number, number], from)}${end(points.at(-1) as [number, number], to)}`;
};
export const sign = (kind: string | undefined) => (kind ? `<div class="sign" data-sign="${esc(kind)}"></div>` : "");

// Ways to set the same sentence. `key` is one word of `line`.
export function captions({ speech }: Samples, { wires }: Look): string {
  const drawn = wires === "drawn";
  const list = speech.line.split(" "), step = 6 / list.length, half = Math.ceil(list.length / 2);
  const plain = (w: string) => w.replace(/[.,!?]/g, "");
  const now = (w: string, i: number, base = "") => `<span class="now ${base}" data-from="${(0.4 + i * step).toFixed(2)}" data-to="${(0.4 + (i + 1) * step).toFixed(2)}">${esc(w)}</span>`;
  const before = list.slice(0, list.findIndex((w) => plain(w) === speech.key)).join(" ");
  const after = list.slice(list.findIndex((w) => plain(w) === speech.key) + 1).join(" ");
  const frame = (name: string, when: string, html: string) =>
    `<figure><div class="reel caption" data-rest="2.4">${field}${person}<div class="fade"></div>${html}</div><figcaption><b>${name}</b> ${when}</figcaption></figure>`;
  return [
    frame("Follow", "The sentence stands, the spoken word lights up.", `<p class="center follow">${list.map((w, i) => now(w, i)).join(" ")}</p>`),
    frame("One word", "For fast speech: one word at a time, large.", list.map((w, i) => layer(0.4 + i * step, i + 1 === list.length ? 7.1 : 0.4 + (i + 1) * step, "center cut single", plain(w) === speech.key ? `<mark>${text(w, 0.84, 24)}</mark>` : text(w, 0.84, 24))).join("")),
    frame("Key word", "Small speech, the word that matters large, in the font for key words.", `<div class="center keyed">${layer(0.3, 7.1, "", `<small class="lead-in">${esc(before)}</small>`)}${layer(0.9, 7.1, "", `<mark>${inked(text(speech.key, speech.width ?? 0.88, 36), drawn && "zigzag")}</mark>`)}${layer(1.5, 7.1, "", `<small class="lead-out">${esc(after)}</small>`)}</div>`),
    frame("Subtitle", "Two calm lines on a ground, for long speech.", `<p class="center subtitle"><span>${esc(list.slice(0, half).join(" "))}<br>${esc(list.slice(half).join(" "))}</span></p>`),
  ].join("");
}

// Text stays off the edges that the apps cover with their own controls: 14 percent on both sides.
const SAFE = 0.72;

// How a brand draws the recipes: its lines, and the waves that run in from the edges, in two of the six only.
export interface Look { wires: "curve" | "square" | "drawn"; waves: string[] }
// From the middle of the left side to `y` percent on the right, in a box of 61 by 284, the shape of the space between the node and the rows.
const wire = (kind: Look["wires"], y: number) => {
  const end = y * 2.84;
  if (kind === "drawn") return bristles({ points: [[3, 143], [18, 137], [30, 142 + (end - 142) * 0.42], [40, 142 + (end - 142) * 0.86], [58, end + 1]], width: 3.4 }, Math.round(y));
  if (kind === "curve") return `<path pathLength="1" d="M0 142C34 142 27 ${end} 61 ${end}"/>`;
  // Right angles with soft corners; the head comes when the line has arrived.
  const level = Math.abs(end - 142) < 4, tip = level ? 142 : end, turn = end < 142 ? -10 : 10;
  return `<path pathLength="1" d="M5 142${level ? "" : `H18Q28 142 28 ${142 + turn}V${tip - turn}Q28 ${tip} 38 ${tip}`}H54"/><path class="head" d="M47.5 ${tip - 6.5}L54.5 ${tip}L47.5 ${tip + 6.5}"/>`;
};

export function reels(s: Samples, { wires, waves: [top = "", side = "", low = ""] }: Look): string {
  const fade = `<div class="fade"></div>`;
  const frame = (name: string, when: string, rest: number, cls: string, html: string) =>
    `<figure><div class="reel ${cls}" data-rest="${rest}">${html}</div><figcaption><b>${name}</b> ${when}</figcaption></figure>`;
  const n = s.list.items.length;
  const part = 3.6 / n;
  return [
    frame("List", "The count first, then a card for each item.", 2.6, "",
      field + side + person + fade + low +
      layer(0.2, 3.4, "center", text(s.list.title, SAFE, 17), "top:49%") +
      s.list.items.map((item, i) => layer(0.7 + i * 0.15, 3.4, "strip", `<i>${i + 1}</i><span>${esc(item)}</span>`, `top:${58.5 + i * 6.6}%`)).join("") +
      s.list.items.map((item, i) => layer(3.4 + i * part, i + 1 === n ? 7.1 : 3.4 + (i + 1) * part, "card cut",
        `<div class="number">${text(String(i + 1), SAFE, 74)}</div><div class="title">${text(item, SAFE, 26)}</div>`)).join("")),
    frame("Calculation", "The goal stays on top while the sum builds.", 6, "low",
      field + person + fade +
      layer(0.2, 7.1, "goal", `<small>${esc(s.sum.label)}</small><p><em>${esc(s.sum.targetTag)}</em><em>${esc(s.sum.perTag)}</em></p>`) +
      `<div class="center sum">` + layer(0.8, 4.4, "", text(s.sum.target, 0.66, 25)) + layer(1.9, 4.4, "by", text(`${s.sum.op} ${s.sum.per}`, 0.66, 17)) + `</div>` +
      layer(4.4, 7.1, "center result", `<mark>${text(s.sum.result, SAFE, 50)}</mark><small>${esc(s.sum.unit)}</small>`, "bottom:23%")),
    frame("Emphasis", "One phrase holds, one word changes.", 1.8, "tight emphasis",
      field + person + fade +
      `<div class="center stack">` + layer(0.1, 7.1, "tag", `<span>${esc(s.advice.label)}</span>`) + layer(0.4, 7.1, "hold", text(s.advice.hold)) +
      `<div class="swap">${s.advice.words.map((word, i) => layer(0.7 + i * 2.1, i === s.advice.words.length - 1 ? 7.1 : 2.8 + i * 2.1, "cut", `<mark>${inked(text(word, SAFE, 34), wires === "drawn" && i === s.advice.words.length - 1 && "double")}</mark>`)).join("")}</div></div>`),
    frame(s.demo.route ? "Stage map" : "Software demo", s.demo.route ? "The route draws itself, the part that matters last." : "The steps appear, the speaker stays below.", 4, "demo",
      calm + `<div class="veil"></div>` +
      layer(0.1, 7.1, "head", `${text(s.demo.title, SAFE, 13)}<mark>${text(s.demo.second, SAFE, 13)}</mark>`) +
      `<div class="window">` +
      (s.demo.route ? layer(0.6, 7.1, "stage-map", route(s.demo.route)) :
      layer(0.6, 7.1, "node", "<i></i><i></i><i></i><i></i><i></i>") +
      `<svg class="wires${wires === "drawn" ? " pen" : ""}" viewBox="0 0 61 284" preserveAspectRatio="none" aria-hidden="true">${s.demo.rows.map((_, i) => `<g class="layer" data-from="${1.2 + i * 0.4}" data-to="7.1">${wire(wires, 21.5 + i * 28.7)}</g>`).join("")}</svg>` +
      s.demo.rows.map((row, i) => layer(1.4 + i * 0.4, 7.1, `row${i ? "" : " active"}`, esc(row), `top:${10 + i * 29}%`)).join("")) +
      `</div>` +
      layer(1, 7.1, "center say", text(s.demo.say), "top:65.5%") +
      `<div class="host">${calm}${person}</div>`),
    frame("Split", "The picture above, the reaction below.", 2.4, "split",
      `<div class="scene">${field}</div><div class="lower">${calm}${person}</div>` +
      layer(0.4, 4.2, "banner", s.split.headline.map((l, i) => `<${i ? "mark" : "div"}>${text(l, SAFE, 30)}</${i ? "mark" : "div"}>`).join("")) +
      layer(0.8, 4.4, "center say", text(s.split.say), "top:53%") +
      layer(4.4, 6.4, "full cut", `${field}${person}<div class="fade"></div><div class="center" style="bottom:23%"><mark>${text(s.split.word, SAFE, 44)}</mark></div>`)),
    frame("Depth", "The headline stands behind the head.", 3.4, "depth",
      field + top +
      `<div class="behind-head">` + layer(0.3, 7.1, "setup", text(s.depth.setup, 0.6, 13)) + layer(0.9, 7.1, "payoff", text(s.depth.payoff, SAFE, 44)) + `</div>` +
      person + fade +
      layer(1.8, 7.1, "center say", text(s.depth.say), "top:71%")),
  ].join("");
}
