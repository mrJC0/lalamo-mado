// The agent shows the reviewer a place (`edit-md show`): the page scrolls it a third down the screen and flashes it, leaving no mark behind.
// It never pulls the page from under a reviewer who is busy: a chip in the bar offers the jump instead.

import * as api from "./api.js";
import { preference } from "./prefs.js";
import { findMark, revealMark } from "./marks.js";

const BUSY_MS = 3000;
const OWN_SCROLL_MS = 1500;
const doc = document.querySelector("#doc");
const offer = document.querySelector("#show-offer");
let callbacks = { busy: () => false, threadRange: () => null, openThread: () => {} };
let lastInputAt = 0;
let lastScrollAt = 0;
let ownScrollUntil = 0;
let offered = null;

/** `busy()` the popup or a reply box is in use; `threadRange(id)` null for no such thread, else `{range}` (null for one without a passage); `openThread(id)`. */
export function bindShow(handlers) {
  callbacks = handlers;
}

addEventListener("keydown", () => (lastInputAt = Date.now()), true);
addEventListener("input", () => (lastInputAt = Date.now()), true);
addEventListener("scroll", () => {
  if (Date.now() > ownScrollUntil) lastScrollAt = Date.now();
});
offer.addEventListener("click", () => {
  const target = offered;
  withdrawOffer();
  const where = target && find(target);
  if (where) go(where);
});

/** An inbox `show`; the server waits for the answer, which the agent gets. */
export function showTarget(target) {
  const where = find(target);
  if (!where) return api.answerShow(target.id, "missing", `Nothing in the page answers to ${target.name}.`);
  const busy = callbacks.busy() || Date.now() - lastInputAt < BUSY_MS || Date.now() - lastScrollAt < BUSY_MS;
  if (busy || preference("agent.show", "jump") === "offer") {
    offered = target;
    offer.textContent = `👉 The agent wants to show you: ${target.name} ▸`;
    offer.hidden = false;
    return api.answerShow(target.id, "offered");
  }
  withdrawOffer();
  go(where);
  return api.answerShow(target.id, "shown");
}

function withdrawOffer() {
  offered = null;
  offer.hidden = true;
}

function find(target) {
  if (target.thread) {
    const thread = callbacks.threadRange(target.thread);
    return thread && { thread: target.thread, range: thread.range };
  }
  if (target.markSet) {
    const mark = findMark(target.markSet, target.markNumber ?? 1);
    return mark && { mark };
  }
  if (target.heading) {
    const wanted = target.heading.trim().toLowerCase();
    const headings = [...doc.querySelectorAll("h1, h2, h3, h4, h5, h6")];
    const nameOf = (heading) => heading.textContent.trim().toLowerCase();
    const heading = headings.find((candidate) => nameOf(candidate) === wanted) ?? headings.find((candidate) => nameOf(candidate).includes(wanted));
    return heading && { element: heading };
  }
  const block = [...doc.querySelectorAll("[data-src-start]")]
    .filter((candidate) => Number(candidate.dataset.srcStart) <= target.srcStart && target.srcStart < Number(candidate.dataset.srcEnd))
    .sort((a, b) => a.dataset.srcEnd - a.dataset.srcStart - (b.dataset.srcEnd - b.dataset.srcStart))[0];
  return block && { element: block.closest("pre") ?? block };
}

function go(where) {
  ownScrollUntil = Date.now() + OWN_SCROLL_MS;
  if (where.mark) {
    revealMark(where.mark.id);
    return;
  }
  const element = where.element ?? where.range?.startContainer.parentElement?.closest("[data-src-start]");
  const rect = where.range?.getBoundingClientRect() ?? element?.getBoundingClientRect();
  if (rect) window.scrollBy({ top: rect.top - window.innerHeight / 3, behavior: "smooth" });
  if (element) flash(element.closest("pre") ?? element);
  if (where.thread) callbacks.openThread(where.thread);
}

// A box drawn right on the text, gone once hovered or after a few seconds: no tick, no entry in the pane.
function flash(element) {
  element.classList.remove("show-flash");
  void element.offsetWidth;
  element.classList.add("show-flash");
  const done = () => element.classList.remove("show-flash");
  element.addEventListener("animationend", done, { once: true });
  element.addEventListener("pointerenter", done, { once: true });
}
