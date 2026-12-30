// Runs in the page of one picture: draws the scene once, makes the text fit, and says what could not.
import { own } from "../preview/scenes.ts";

declare global {
  interface Window { drawn?: Promise<string[]> }
}

const frame = document.querySelector<HTMLElement>(".frame") as HTMLElement;
const slide = frame.querySelector<HTMLElement>(".slide") as HTMLElement;

// The texts that leave the picture, or a box that hides what is outside it, or lie under the logo.
function cut(): string[] {
  const outer = frame.getBoundingClientRect(), logo = slide.querySelector(".logo")?.getBoundingClientRect();
  const found: string[] = [];
  const walk = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const element = node.parentElement, text = node.textContent?.trim();
    if (!element || !text || element.closest(".ground,.logo,style")) continue;
    const range = document.createRange(), type = getComputedStyle(element), size = parseFloat(type.fontSize);
    range.selectNodeContents(node);
    const boxes = [outer];
    for (let up: HTMLElement | null = element; up && up !== slide; up = up.parentElement) if (getComputedStyle(up).overflow !== "visible") boxes.push(up.getBoundingClientRect());
    const inFlow = !element.closest(".logo");
    const hit = [...range.getClientRects()].some((r) =>
      // The box of a line is taller than its letters, more so where lines stand close.
      boxes.some((b) => r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - size * 0.3 || r.bottom > b.bottom + size * 0.3)
      || (inFlow && logo !== undefined && r.left < logo.right - 2 && r.right > logo.left + 2 && r.top < logo.bottom - size * 0.3 && r.bottom > logo.top + size * 0.3));
    if (hit) found.push(text);
  }
  return found;
}

async function draw(): Promise<string[]> {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  const units = Number(frame.dataset.units);
  // Smaller sizes until everything is inside; below this the text is too long for the format.
  for (let share = 0.96; cut().length && share >= 0.48; share -= 0.04) slide.style.setProperty("--u", `calc(100cqw / ${units / share})`);
  const moment = 8 + Number(document.body.dataset.slide) * 1.7;
  frame.querySelectorAll<HTMLElement>("[data-field]").forEach((el) => own(el)(moment));
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  return cut();
}

window.drawn = draw();
