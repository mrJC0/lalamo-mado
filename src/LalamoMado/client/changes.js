// What changed since the reviewer last saw the doc, from the server's block diff.
// The document only shows where — a bar beside an added or changed block, a tick where blocks were removed; the left pane shows what each said before.

import { setSectionItems, refreshSectionItems } from "./outline.js";
import { onPreferenceChange, preference } from "./prefs.js";

const layer = document.querySelector("#change-marks");
const page = document.querySelector("#page");
const doc = document.querySelector("#doc");
const toggle = document.querySelector("#changes-toggle");
const KINDS = { added: ["+", "Added"], changed: ["~", "Changed"], removed: ["−", "Removed"] };
let located = [];
let marksShown = true;
let shownChanges = [];
let callbacks = { undo: () => {} };

/** `undo(index)`: the reviewer's ↶ on a change card. */
export function bindChanges(handlers) {
  callbacks = handlers;
}

onPreferenceChange("changes.detail", redrawCards);
onPreferenceChange("changes.undo", redrawCards);

function redrawCards() {
  setChanges(shownChanges);
  refreshSectionItems();
}

/** Call with the freshly rendered document, before the outline is rebuilt. */
export function setChanges(changes) {
  shownChanges = changes;
  const blocks = [...doc.querySelectorAll("[data-src-start]")].map((element) => ({
    element,
    start: Number(element.dataset.srcStart),
    end: Number(element.dataset.srcEnd),
  }));
  located = changes.map((change, index) => ({ change, index, target: blockOf(blocks, change) }));
  setSectionItems(
    "changes",
    located.map(({ change, index, target }) => ({
      target,
      node: card(change, index, target),
      beforeTarget: change.kind === "removed",
      tone: change.kind,
      sign: KINDS[change.kind][0],
      toneName: KINDS[change.kind][1].toLowerCase(),
    })),
  );
  toggle.hidden = located.length === 0;
  toggle.textContent = `Changes (${located.length})`;
}

export function paintChangeMarks() {
  layer.replaceChildren();
  if (!marksShown || located.length === 0) return;
  const origin = page.getBoundingClientRect();
  const gutter = doc.getBoundingClientRect().left - origin.left - 16;
  for (const { change, target } of located) {
    const mark = Object.assign(document.createElement("div"), { className: `chg-mark ${change.kind}`, title: KINDS[change.kind][1] });
    if (change.kind === "removed") {
      const top = target ? boxOf(target).getBoundingClientRect().top : doc.getBoundingClientRect().bottom + 8;
      Object.assign(mark.style, { left: `${gutter - 4}px`, top: `${top - origin.top - 6}px` });
    } else {
      const rect = boxOf(target).getBoundingClientRect();
      Object.assign(mark.style, { left: `${gutter}px`, top: `${rect.top - origin.top}px`, height: `${rect.height}px` });
    }
    layer.append(mark);
  }
}

// The smallest rendered block holding the change: a tight list item has no <p>, so its <li> stands in.
function blockOf(blocks, { kind, srcStart, srcEnd }) {
  const holds = kind === "removed" ? (b) => b.start <= srcStart && srcStart < b.end : (b) => b.start <= srcStart && srcEnd <= b.end;
  return blocks.filter(holds).sort((a, b) => a.end - a.start - (b.end - b.start))[0]?.element ?? null;
}

// Fenced code carries its offsets on <code>; the bar spans the whole <pre>.
const boxOf = (element) => element.closest("pre") ?? element;

function card(change, index, target) {
  const [sign, name] = KINDS[change.kind];
  const node = Object.assign(document.createElement("div"), { className: `change ${change.kind}` });
  const head = Object.assign(document.createElement("div"), { className: "head" });
  head.append(Object.assign(document.createElement("span"), { className: "sign", textContent: sign }), name);
  if (preference("changes.undo", false)) {
    const undo = Object.assign(document.createElement("button"), {
      type: "button",
      className: "undo",
      textContent: "↶",
      title: "Undo this change: the block goes back to what it said before the agent's edit, written into the file. The agent hears of it with your next send or submit.",
    });
    undo.addEventListener("click", (event) => {
      event.stopPropagation();
      callbacks.undo(index);
    });
    head.append(undo);
  }
  node.append(head);
  const showsWords = change.words && preference("changes.detail", "words") === "words";
  if (showsWords) node.append(wordsNode(change.words));
  else if (change.kind !== "removed" && target) {
    const now = boxOf(target).textContent.replace(/\s+/g, " ").trim();
    node.append(Object.assign(document.createElement("div"), { className: "now", textContent: now }));
  }
  if (change.before && !showsWords) {
    node.append(Object.assign(document.createElement("div"), { className: "before", textContent: change.before, title: change.before }));
  }
  node.addEventListener("click", () => reveal(target));
  return node;
}

// The new text with what came in tinted and what went out struck through, in the order they stand.
function wordsNode(runs) {
  const words = Object.assign(document.createElement("div"), { className: "words" });
  for (const [i, run] of runs.entries()) {
    if (i > 0) words.append(" ");
    const tag = { added: "ins", removed: "del" }[run.op];
    words.append(tag ? Object.assign(document.createElement(tag), { textContent: run.text }) : run.text);
  }
  return words;
}

function reveal(target) {
  if (!target) {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
    return;
  }
  const box = boxOf(target);
  box.scrollIntoView({ block: "center", behavior: "smooth" });
  restartFlash(box);
}

function restartFlash(element) {
  element.classList.remove("chg-flash");
  void element.offsetWidth;
  element.classList.add("chg-flash");
}

toggle.addEventListener("click", () => {
  marksShown = !marksShown;
  toggle.setAttribute("aria-pressed", String(marksShown));
  paintChangeMarks();
});
