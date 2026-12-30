import names from "color-name";

const two = (value: number) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, "0").toUpperCase();

// A color name, rgb() or hsl() as the code of the same color; a code and anything unknown stay as they are.
export function hex(color: string): string {
  if (color.startsWith("#")) return /^#[0-9a-f]{3,4}$/i.test(color) ? `#${[...color.slice(1)].map((c) => c + c).join("")}` : color;
  const written = color.toLowerCase();
  if (written === "transparent") return "#00000000";
  const named = Object.hasOwn(names, written) ? names[written] : undefined;
  if (named) return `#${named.map(two).join("")}`;
  const [, kind, inner = ""] = written.match(/^(rgb|hsl)a?\((.*)\)$/) ?? [];
  const [a = "", b = "", c = "", alpha] = inner.trim().split(/[\s,/]+/);
  const share = (value: string) => parseFloat(value) / 100;
  let channels: number[];
  if (kind === "rgb") channels = [a, b, c].map((v) => (v.endsWith("%") ? share(v) * 255 : parseFloat(v)));
  else if (kind === "hsl") {
    const light = share(c), strength = share(b) * Math.min(light, 1 - light);
    channels = [0, 8, 4].map((n) => {
      const k = (n + parseFloat(a) / 30) % 12;
      return (light - strength * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
    });
  } else return color;
  if (channels.some(Number.isNaN)) return color;
  const opacity = alpha === undefined ? "" : two((alpha.endsWith("%") ? share(alpha) : parseFloat(alpha)) * 255);
  return `#${channels.map(two).join("")}${opacity}`;
}

const channels = (color: string) => [1, 3, 5].map((i) => parseInt(hex(color).slice(i, i + 2), 16));

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

export const mix = (a: string, b: string, k: number) => {
  const to = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v * (1 - k) + (to[i] as number) * k).toString(16).padStart(2, "0")).join("")}`;
};
