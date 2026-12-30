// Runs in the page: draws the scenes, sets the type and plays the loops.
import { outline, place } from "./collage.ts";
import { figure } from "./shaders.ts";
import { canvasIn, css, letters, own, pen, ready, screen, shade, type Draw } from "./scenes.ts";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const all = <T extends Element = HTMLElement>(q: string, from: ParentNode = document) => [...from.querySelectorAll<T>(q)];
const views = all("article");
const links = all<HTMLAnchorElement>("nav a");
const view = (el: Element) => el.closest("article") as HTMLElement;
document.documentElement.classList.add("js");

// The figure stands where the footage of the speaker goes. It is rendered once per brand; `ascii` is the drawn form.
const W = 540, H = 660;
const busts = new Map<string, HTMLCanvasElement>();
function bust(v: HTMLElement, ascii = false): HTMLCanvasElement {
  const key = `${v.id} ${ascii}`, made = busts.get(key);
  if (made) return made;
  const c = document.createElement("canvas"), g = pen(c);
  c.width = W; c.height = H;
  if (shade("figure", figure, JSON.parse(v.dataset.light as string) as string[], W, H, 0)) {
    if (ascii) {
      const small = document.createElement("canvas"), s = pen(small), cell = 13, cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
      small.width = cols; small.height = rows; s.drawImage(screen, 0, 0, cols, rows);
      const px = s.getImageData(0, 0, cols, rows).data;
      const at = (x: number, y: number) => (Math.min(rows - 1, Math.floor(y * rows)) * cols + Math.min(cols - 1, Math.floor(x * cols))) * 4;
      // A dark body keeps the field behind from showing through the characters.
      g.drawImage(screen, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = css(v, "--dark"); g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "source-over";
      letters(g, W, H, cell, [css(v, "--glow"), css(v, "--light")], (x, y) => {
        const i = at(x, y), a = (px[i + 3] as number) / 255;
        return a < 0.5 ? 0 : 0.2 + ((px[i] as number) * 0.3 + (px[i + 1] as number) * 0.59 + (px[i + 2] as number) * 0.11) / 255 * 1.05;
      });
    } else g.drawImage(screen, 0, 0);
  }
  busts.set(key, c);
  return c;
}

const words = (el: HTMLElement, list: string[]) => {
  const box = el.appendChild(document.createElement("div"));
  box.className = "word";
  return list.map((w) => { const s = box.appendChild(document.createElement("span")); s.textContent = w; return s; });
};
const block = (el: HTMLElement, cls: string, content = "") => {
  const box = el.appendChild(document.createElement("div"));
  box.className = cls; box.textContent = content;
  return box;
};
const ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 4;

const signs: Record<string, (el: HTMLElement) => Draw> = {
  ascii(el) {
    const draw = own(el), c = canvasIn(el), g = pen(c);
    return (t) => { draw(t); const [w, h] = ready(c, g), k = h * 1.25; g.drawImage(bust(view(el), true), w * 0.68 - k * 0.41, h * 0.06, k * 0.82, k); };
  },
  grid(el) {
    const draw = own(el), c = canvasIn(el), g = pen(c), color = css(el, "--glow");
    return (t) => {
      draw(t);
      const [w, h] = ready(c, g), k = still ? 1 : ease((t % 6) / 1.4), xs = [0.08, 0.36, 0.64, 0.92], ys = [0.16, 0.5, 0.84];
      g.strokeStyle = color; g.lineWidth = 1; g.beginPath();
      xs.forEach((x) => { g.moveTo(x * w, h * (0.5 - 0.42 * k)); g.lineTo(x * w, h * (0.5 + 0.42 * k)); });
      ys.forEach((y) => { g.moveTo(w * (0.5 - 0.47 * k), y * h); g.lineTo(w * (0.5 + 0.47 * k), y * h); });
      g.stroke(); g.fillStyle = color;
      xs.forEach((x) => ys.forEach((y) => g.fillRect(x * w - 2.5, y * h - 2.5, 5, 5)));
      const n = Math.floor(t / 1.1) % 6;
      g.globalAlpha = 0.16; g.fillRect((xs[n % 3] as number) * w, (ys[Math.floor(n / 3)] as number) * h, w * 0.28, h * 0.34); g.globalAlpha = 1;
    };
  },
  mesh: own,
  glass(el) {
    const draw = own(el), back = block(el, "behind", view(el).dataset.name), pane = block(el, "pane");
    pane.append(document.createElement("i"));
    return (t) => { draw(t); back.style.translate = `${-18 - 9 * Math.sin(t * 0.35)}% 0`; pane.style.translate = `${Math.sin(t * 0.5) * 6}% ${Math.cos(t * 0.4) * 5}%`; };
  },
  sharpen(el) {
    const draw = own(el), list = words(el, ["Blur", "to", "sharp"]);
    return (t) => {
      draw(t);
      list.forEach((s, i) => { const k = still ? 1 : ease((t % 5) / 0.9 - i * 0.28); s.style.opacity = String(k); s.style.filter = `blur(${(1 - k) * 18}px)`; s.style.translate = `0 ${(1 - k) * 14}px`; });
    };
  },
  waves(el) {
    const v = view(el), colors = JSON.parse(v.dataset.waves ?? "[]") as string[];
    const lines = colors.map((color, i) => {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", v.dataset.wave ?? ""); line.append(path); line.setAttribute("viewBox", "0 0 250 54"); line.setAttribute("class", "waveline");
      line.style.color = color; line.style.top = `${8 + (i * 74) / Math.max(1, colors.length - 1)}%`;
      line.style[i % 2 ? "right" : "left"] = i % 2 ? "-4%" : "0";
      return el.appendChild(line);
    });
    return (t) => lines.forEach((line, i) => {
      const k = still ? 1 : ease((t % 8) / 1.1 - i * 0.16), hidden = `${(1 - k) * 118 - 18}%`;
      line.style.clipPath = i % 2 ? `inset(0 -30% 0 ${hidden})` : `inset(0 ${hidden} 0 -30%)`;
      line.style.translate = `${Math.sin(t * 0.6 + i) * 4}% 0`;
    });
  },
  curve(el) {
    const draw = own(el), v = view(el), image = new Image(), c = canvasIn(el), g = pen(c), color = css(el, "--light");
    if (v.dataset.mark) image.src = `data:image/svg+xml;base64,${v.dataset.mark}`;
    // The mark is one color, so it takes the color of the text.
    const mark = document.createElement("canvas"); mark.width = mark.height = 120;
    image.onload = () => { const m = pen(mark); m.drawImage(image, 0, 0, 120, 120); m.globalCompositeOperation = "source-in"; m.fillStyle = color; m.fillRect(0, 0, 120, 120); };
    const name = v.dataset.name as string;
    return (t) => {
      draw(t);
      const [w, h] = ready(c, g), size = Math.max(20, Math.min(w * 0.13, h * 0.2));
      g.font = `500 ${size}px ${css(el, "--head")}`; g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "alphabetic";
      const step = g.measureText(name).width + size * 1.7, wave = (4.4 * 1) / w, amp = h * 0.09;
      const put = (x: number, paint: () => void) => { g.save(); g.translate(x, h * 0.66 + Math.sin(x * wave + 0.6) * amp); g.rotate(Math.atan(Math.cos(x * wave + 0.6) * amp * wave)); paint(); g.restore(); };
      for (let start = -((t * 25) % step) - step; start < w + step; start += step) {
        for (let i = 0; i < name.length; i++) {
          // Measured from the start, so the kerning between letters stays.
          const x = start + (g.measureText(name.slice(0, i)).width + g.measureText(name.slice(0, i + 1)).width) / 2;
          put(x, () => g.fillText(name[i] as string, 0, 0));
        }
        put(start + step - size * 0.85, () => g.drawImage(mark, -size * 0.32, -size * 0.66, size * 0.64, size * 0.64));
      }
    };
  },
  opening(el) {
    const photo = block(el, "photo"), draw = own(photo), title = block(photo, "over", view(el).dataset.name);
    return (t) => {
      draw(t);
      const k = still ? 0.6 : 0.5 - 0.5 * Math.cos(Math.min(1, (t % 6) / 3.4) * Math.PI);
      photo.style.inset = `${(1 - k) * 18}% ${(1 - k) * 24}%`; photo.style.borderRadius = `${(1 - k) * 40}px`; title.style.scale = String(0.7 + k * 0.3);
    };
  },
  written(el) {
    const draw = own(el), name = block(el, "written", view(el).dataset.name);
    return (t) => { draw(t); const k = still ? 1 : Math.min(1, (t % 6) / 2.4); name.style.clipPath = `inset(-20% ${(1 - k) * 104 - 4}% -20% -4%)`; };
  },
  strip(el) {
    const draw = own(el), box = block(el, "lower-third"), head = block(box, "line", "Headline of the story"), source = block(box, "source", "Publisher, 30 December");
    return (t) => { draw(t); [head, source].forEach((x, i) => { const k = still ? 1 : ease((t % 6) / 0.8 - i * 0.5); x.style.clipPath = `inset(0 ${(1 - k) * 100}% 0 0)`; }); };
  },
  wind: own,
  marker(el) {
    const draw = own(el), box = block(el, "markline"), name = box.appendChild(document.createElement("span")), bar = document.createElement("i");
    name.append("Key words", bar);
    return (t) => { draw(t); bar.style.scale = `${still ? 1 : ease((t % 5) / 0.8 - 0.4)} 1`; };
  },
};

interface Actor { el: HTMLElement; draw: Draw; phase: number }
const actors = new Map<string, Actor[]>();
const visible = new WeakSet<Element>();
const seen = new IntersectionObserver((list) => list.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))));

const HIDE = "01/\\<>[]{}=+*#%";
interface Layer { el: HTMLElement; from: number; to: number; texts: HTMLElement[] }
interface Reel { el: HTMLElement; rest: number; layers: Layer[]; scramble: boolean }
const reels = all(".reel").map((el): Reel => ({
  el, rest: Number(el.dataset.rest), scramble: view(el).dataset.enter === "scramble",
  layers: all("[data-from]", el).map((l) => ({ el: l, from: Number(l.dataset.from), to: Number(l.dataset.to), texts: all(".t", l) })),
}));
// Every word comes in on its own; whole words keep their kerning.
for (const el of all(".t")) {
  el.dataset.text = el.textContent ?? "";
  const list = (el.textContent ?? "").split(" ");
  if (view(el).dataset.enter === "scramble") {
    el.replaceChildren(...[...(el.textContent ?? "")].map((ch) => { const s = document.createElement("span"); s.className = "ch"; s.textContent = ch; return s; }));
    continue;
  }
  el.replaceChildren(...list.flatMap((w, i) => { const s = document.createElement("span"); s.className = "w"; s.style.setProperty("--i", String(i)); s.textContent = w; return i ? [" ", s] : [s]; }));
}
const pose = (reel: Reel, t: number) => reel.layers.forEach(({ el, from, to, texts }) => {
  el.classList.toggle("on", t >= from && t < to);
  // A single large figure only appears: as noise it reads as a mistake.
  if (reel.scramble && t >= from && t < to) for (const x of texts) if (x.children.length > 2) [...x.children].forEach((s, i) => {
    const done = (t - from) * 26;
    if (i < done - 5 || !s.textContent?.trim()) s.removeAttribute("data-ch");
    else s.setAttribute("data-ch", i < done ? HIDE[Math.floor(t * 24 + i * 7) % HIDE.length] as string : "");
  });
});

const fitted = new Set<string>();
const probe = pen(document.createElement("canvas"));
function setType(v: HTMLElement) {
  for (const el of all("[data-fit]", v)) {
    const box = el.closest<HTMLElement>(".reel,.specimen");
    if (!box?.clientWidth) continue;
    el.style.fontSize = "100px";
    const size = Math.min((100 * box.clientWidth * Number(el.dataset.fit)) / Math.max(1, el.getBoundingClientRect().width), (box.clientWidth * Number(el.dataset.max)) / 100);
    el.style.fontSize = `${(size / box.clientWidth) * 100}cqw`;
    // A font keeps room for tall letters and marks even where a word has none: cut the box to the ink.
    const type = getComputedStyle(el), upper = type.textTransform === "uppercase";
    probe.font = `${type.fontStyle} ${type.fontWeight} 100px ${type.fontFamily}`;
    const ink = probe.measureText(upper ? (el.dataset.text as string).toUpperCase() : (el.dataset.text as string));
    const line = 1.1, up = ink.fontBoundingBoxAscent / 100, down = ink.fontBoundingBoxDescent / 100, base = (line - up - down) / 2 + up;
    el.style.lineHeight = String(line);
    el.style.setProperty("--foot", String(base));
    el.style.marginBlock = `${ink.actualBoundingBoxAscent / 100 - base}em ${ink.actualBoundingBoxDescent / 100 - (line - base)}em`;
  }
  // Words that take turns in one place have one size, the one at which the longest fits.
  for (const group of all(".swap", v)) {
    const words = all("[data-fit]", group), size = Math.min(...words.map((w) => parseFloat(w.style.fontSize)));
    for (const w of words) w.style.fontSize = `${size}cqw`;
  }
}
// The outline of a set word on one side, in hundredths of the frame's width; `ink` is its full reach there.
function around(word: HTMLElement, box: HTMLElement, side: "up" | "down") {
  const type = getComputedStyle(word), scale = parseFloat(type.fontSize) / box.clientWidth, track = ((parseFloat(type.letterSpacing) || 0) * 100) / box.clientWidth;
  const text = type.textTransform === "uppercase" ? (word.dataset.text as string).toUpperCase() : (word.dataset.text as string);
  probe.font = `${type.fontStyle} ${type.fontWeight} 100px ${type.fontFamily}`;
  const reach = (letter: string) => { const ink = probe.measureText(letter); return letter.trim() ? (side === "up" ? ink.actualBoundingBoxAscent : ink.actualBoundingBoxDescent) * scale : 0; };
  // Round letters pass the line a little, so the low height is that of an o.
  const steps = outline(text, side, (n) => probe.measureText(text.slice(0, n)).width * scale + track * n, reach, reach("o"));
  return { steps, ink: Math.max(...steps.map((x) => x.height)), wide: (word.offsetWidth / box.clientWidth) * 100 };
}
// Width of a text at size 1.
const span = (el: HTMLElement) => { const type = getComputedStyle(el), upper = type.textTransform === "uppercase", font = `${type.fontWeight} 100px ${type.fontFamily}`; return (value: string) => { probe.font = font; return probe.measureText(upper ? value.toUpperCase() : value).width / 100; }; };
function collage(v: HTMLElement) {
  for (const keyed of all(".keyed", v)) {
    const word = keyed.querySelector<HTMLElement>("mark .t"), box = keyed.closest<HTMLElement>(".reel");
    if (!word || !box?.clientWidth) continue;
    // A line or bar under the word needs its own room.
    const under = word.closest(".inked") ? 7.4 : "marker" in v.dataset ? 5 : 1.4;
    // The large word is at least three times as large as the small ones.
    const third = (parseFloat(getComputedStyle(word).fontSize) / box.clientWidth) * (100 / 3);
    for (const [small, side] of [[keyed.querySelector<HTMLElement>(".lead-in"), "up"], [keyed.querySelector<HTMLElement>(".lead-out"), "down"]] as const) {
      const row = small?.parentElement;
      if (!small || !row || !small.textContent) continue;
      const { steps, ink, wide } = around(word, box, side), found = place(small.textContent, steps, span(small), { min: Math.min(4.9, third), max: Math.min(6.6, third), lines: 2 });
      if (!found) continue;
      small.replaceChildren(...found.lines.flatMap((l, n) => (n ? [document.createElement("br"), l.text] : [l.text])));
      small.style.cssText = `font-size:${found.size}cqw;line-height:1.15;white-space:nowrap;margin:0`;
      const gap = (side === "up" ? (found.lines.length > 1 ? 2 : 0.8) : under) - (under > 5 && side === "down" ? 0 : ink - found.level);
      row.style.cssText = `width:${wide}cqw;margin-inline:auto;text-align:left;padding-left:${(found.lines[0]?.x ?? 0) + 0.4}cqw;position:relative;z-index:1;margin-${side === "up" ? "bottom" : "top"}:${gap}cqw`;
    }
    (word.closest("mark") as HTMLElement).style.marginBottom = "0";
  }
  for (const head of all(".behind-head", v)) {
    const setup = head.querySelector<HTMLElement>(".setup"), lead = setup?.querySelector<HTMLElement>(".t"), word = head.querySelector<HTMLElement>(".payoff .t"), box = head.closest<HTMLElement>(".reel");
    if (!setup || !lead?.dataset.text || !word || !box?.clientWidth) continue;
    const { steps, ink, wide } = around(word, box, "up"), wideAt1 = span(lead), found = place(lead.dataset.text, steps, wideAt1, { min: 8, max: 13, lines: 1, split: true });
    if (!found) continue;
    const [first, second] = found.lines;
    lead.style.fontSize = `${found.size}cqw`;
    // 4.4 is the gap of the column, 3.2 the one that is wanted here.
    setup.style.cssText = `width:${wide}cqw;align-self:center;justify-content:flex-start;padding-left:${first?.x ?? 0}cqw;margin-bottom:${3.2 - 4.4 - (ink - found.level)}cqw`;
    const tail = lead.lastElementChild as HTMLElement | null;
    if (found.split && first && second && tail) tail.style.marginLeft = `${second.x - first.x - wideAt1(`${first.text} `) * found.size}cqw`;
  }
  // What a number with its unit means stands under the unit, close to it.
  for (const result of all(".result", v)) {
    const word = result.querySelector<HTMLElement>("mark .t"), small = result.querySelector<HTMLElement>("small"), box = result.closest<HTMLElement>(".reel");
    const [value = "", unit] = (word?.dataset.text ?? "").split(/[ \u00a0](?=[^ \u00a0]+$)/);
    if (!word || !small || !box?.clientWidth || !unit) continue;
    const type = getComputedStyle(word), scale = parseFloat(type.fontSize) / box.clientWidth;
    probe.font = `${type.fontStyle} ${type.fontWeight} 100px ${type.fontFamily}`;
    const start = probe.measureText(`${value} `).width * scale + ((parseFloat(type.wordSpacing) || 0) * 100) / box.clientWidth;
    const wide = (word.offsetWidth / box.clientWidth) * 100, own = span(small)(small.textContent ?? "") * ((parseFloat(getComputedStyle(small).fontSize) / box.clientWidth) * 100);
    if (own > (wide - start) * 1.15) continue;
    // An old-style figure hangs below the line and leaves room under the unit.
    const { steps, ink } = around(word, box, "down"), low = Math.max(...steps.slice(-unit.length).map((x) => x.height));
    const under = (word.closest(".inked") ? 7.4 : "marker" in v.dataset ? 9 : 3.4) - (ink - low);
    small.style.cssText = `width:${wide}cqw;margin:${under}cqw auto 0;text-align:left;padding-left:${start + 0.4}cqw;white-space:nowrap`;
  }
  // A short first line ends where the longer line under it ends.
  if (v.dataset.align !== "left") for (const banner of all(".banner", v)) {
    const [first, second] = all(".t", banner), box = banner.closest<HTMLElement>(".reel");
    if (first && second && box?.clientWidth && first.offsetWidth < second.offsetWidth) first.style.marginLeft = `${((second.offsetWidth - first.offsetWidth) / box.clientWidth) * 100}cqw`;
  }
}
function prepare(v: HTMLElement) {
  const list: Actor[] = [];
  const add = (el: HTMLElement, draw: Draw) => { list.push({ el, draw, phase: list.length * 6.3 + 2 }); seen.observe(el); };
  all("[data-field]", v).forEach((el) => add(el, own(el)));
  all("[data-sign]", v).forEach((el) => { const make = signs[el.dataset.sign as string]; if (make) add(el, make(el)); });
  const source = bust(v);
  all<HTMLCanvasElement>("[data-figure]", v).forEach((c) => { c.width = W; c.height = H; pen(c).drawImage(source, 0, 0); });
  actors.set(v.id, list);
}

reels.forEach((r) => seen.observe(r.el));
let current = views[0] as HTMLElement, start = performance.now(), last = 0, held = 0;
const pause = document.getElementById("pause") as HTMLButtonElement;
// Holds every loop where it is, so that a frame can be looked at and annotated.
const hold = (on: boolean) => {
  if (on) held = performance.now(); else { start += performance.now() - held; held = 0; }
  pause.setAttribute("aria-pressed", String(on)); pause.textContent = on ? "Play" : "Pause";
};
const zones = document.getElementById("safe") as HTMLButtonElement;
zones.onclick = () => zones.setAttribute("aria-pressed", String(document.body.classList.toggle("safe")));
pause.hidden = still;
pause.onclick = () => hold(!held);
const tick = (now: number) => {
  if (!held && now - last > 33) {
    last = now;
    const t = (now - start) / 1000;
    actors.get(current.id)?.forEach(({ el, draw, phase }) => visible.has(el) && draw(t + (el.dataset.sign ? 0 : phase)));
    reels.forEach((r) => visible.has(r.el) && pose(r, t % 7));
  }
  requestAnimationFrame(tick);
};
const show = () => {
  current = views.find((v) => v.id === `brand-${location.hash.slice(1)}`) ?? (views[0] as HTMLElement);
  views.forEach((v) => v.classList.toggle("on", v === current));
  links.forEach((a) => (`brand-${a.hash.slice(1)}` === current.id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  scrollTo(0, 0);
  if (!actors.has(current.id)) prepare(current);
  const v = current;
  if (!fitted.has(v.id)) document.fonts.ready.then(() => { fitted.add(v.id); setType(v); collage(v); });
  if (held) hold(false);
  start = performance.now();
  reels.forEach((r) => v.contains(r.el) && pose(r, r.rest));
  actors.get(v.id)?.forEach(({ draw, phase }) => draw(2 + phase));
};
addEventListener("hashchange", show);
show();
if (!still) requestAnimationFrame(tick);
