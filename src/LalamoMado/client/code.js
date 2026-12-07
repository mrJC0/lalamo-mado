// Fenced code coloured by its language (plan 26). A highlighter is one file in highlighters/, picked by ⚙ look.codeHighlighter:
//   export const name       what ⚙ lists it as
//   export const languages  the fence names it paints; any other fence stays plain
//   export async load()     once, before its first paint
//   export paint(code, language)  nodes whose text is exactly the code, coloured for :root[data-code-theme="light" | "dark"]
// Only a <code>'s children change, so its block keeps its data-src-* and a quote inside code still maps to its lines.

import { pageIsDark } from "./diagrams.js";
import { preference } from "./prefs.js";

const CODE_BLOCKS = "pre:not(.front-matter, .mermaid)";
const FENCES = `${CODE_BLOCKS} > code[class*='language-']`;
const OFF = "off";
const highlighters = new Map();
const starts = new Map();
const plainTextOf = new WeakMap();

const chosenHighlighter = () => preference("look.codeHighlighter", "shiki");

/** Paints the fences under root that the chosen highlighter knows; nothing loads while none does. @returns whether any block's nodes changed. */
export async function paintCode(root) {
  const id = chosenHighlighter();
  if (id === OFF) return false;
  const fences = [...root.querySelectorAll(FENCES)].filter((code) => code.parentElement.dataset.painted !== id);
  if (fences.length === 0) return false;
  const highlighter = await highlighterFor(id);
  const known = fences.filter((code) => highlighter?.languages?.includes(languageOf(code)));
  if (known.length === 0 || !(await startOnce(id, highlighter)) || chosenHighlighter() !== id) return false;
  return known.map((code) => paintBlock(code, id, highlighter)).includes(true);
}

/** Every painted block under root back to its plain text. @returns whether any block changed. */
export function unpaintCode(root) {
  const painted = [...root.querySelectorAll("pre[data-painted] > code")];
  for (const code of painted) {
    code.textContent = plainTextOf.get(code) ?? code.textContent;
    delete code.parentElement.dataset.painted;
  }
  return painted.length > 0;
}

/**
 * Runs copy while every code block under root wears its colours as plain inline styles, as the page shows them:
 * a rich copy drops classes and the page's stylesheet, and a mail knows no CSS variables. @returns what copy returns.
 */
export function withCodeColoursInline(root, copy) {
  const styleBefore = new Map();
  const wear = (element, style) => {
    styleBefore.set(element, element.getAttribute("style"));
    element.setAttribute("style", style);
  };
  for (const block of root.querySelectorAll(CODE_BLOCKS)) {
    const shown = getComputedStyle(block);
    wear(block, `background-color: ${shown.backgroundColor}; color: ${shown.color}; padding: ${shown.padding}; border-radius: ${shown.borderRadius}`);
    if (block.dataset.painted) for (const token of block.querySelectorAll("code span")) wear(token, tokenLook(getComputedStyle(token)));
  }
  try {
    return copy();
  } finally {
    for (const [element, style] of styleBefore) {
      if (style === null) element.removeAttribute("style");
      else element.setAttribute("style", style);
    }
  }
}

const tokenLook = (shown) =>
  [`color: ${shown.color}`, shown.fontStyle !== "normal" && `font-style: ${shown.fontStyle}`, Number(shown.fontWeight) >= 600 && `font-weight: ${shown.fontWeight}`].filter(Boolean).join("; ");

export function showCodeTheme() {
  const theme = preference("look.codeTheme", "dark");
  document.documentElement.dataset.codeTheme = theme === "page" ? (pageIsDark() ? "dark" : "light") : theme;
}

const languageOf = (code) => [...code.classList].find((name) => name.startsWith("language-"))?.slice("language-".length).toLowerCase();

// A highlighter's own file is small and imported at the first fence; what its load() fetches waits for a fence it knows.
function highlighterFor(id) {
  if (!highlighters.has(id)) highlighters.set(id, import(`/highlighters/${id}.js`).catch((error) => console.warn(`code highlighter ${id} did not load, so code stays plain:`, error)));
  return highlighters.get(id);
}

function startOnce(id, highlighter) {
  if (!starts.has(id))
    starts.set(id, Promise.resolve().then(() => highlighter.load()).then(
      () => true,
      (error) => console.warn(`code highlighter ${id} failed to start, so code stays plain:`, error) ?? false,
    ));
  return starts.get(id);
}

// A highlighter that changes a block's text would break quotes and lines inside it, so that block goes back to plain.
function paintBlock(code, id, highlighter) {
  const text = plainTextOf.get(code) ?? code.textContent;
  let nodes;
  try {
    nodes = highlighter.paint(text, languageOf(code));
  } catch (error) {
    console.warn(`code highlighter ${id} could not paint a block, so it stays plain:`, error);
    return false;
  }
  code.replaceChildren(...nodes);
  if (code.textContent !== text) {
    console.warn(`code highlighter ${id} changed a block's text, so it stays plain`);
    code.textContent = text;
    return true;
  }
  plainTextOf.set(code, text);
  code.parentElement.dataset.painted = id;
  return true;
}
