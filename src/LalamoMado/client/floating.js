// A box floating over the page: it moves by any empty spot, resizes from any edge, and keeps its place for this PC, session or document.
// Its Place button lights up once it was actually moved or resized, and opens the menu that keeps or resets the place.

import { preference, savePreference } from "./prefs.js";

const page = document.querySelector("#page");
const bar = document.querySelector("#bar");
const MIN_WIDTH = 320;
const MIN_HEIGHT = 200;
const MARGIN = 12;
const SCOPES = ["pc", "session", "document"];
const everyKey = new Set();

export const documentColumn = () => page.getBoundingClientRect();
export const underTheBar = () => bar.getBoundingClientRect().bottom + MARGIN;
export const lowerThirdHeight = () => Math.max(MIN_HEIGHT, Math.round(window.innerHeight / 3) - MARGIN);
export const lowerThirdTop = () => window.innerHeight - lowerThirdHeight() - MARGIN;
export const COLUMN_MARGIN = MARGIN;

export function resetAllFloatingBoxes() {
  for (const key of everyKey) for (const scope of SCOPES) savePreference(scope, key, null);
}

/**
 * @param keys the preference keys this box may keep its place under
 * @param dockedBox where it sits until a place is kept
 * @param notDragFrom selector of what a press on must not move the box, beyond the controls every box has
 * @param alsoKeep more of the box kept with its place: `read()` what to keep, `apply(kept)` with what was kept, or null on reset
 */
export function placedBox(element, { keys, dockedBox, notDragFrom = "", alsoKeep = { read: () => ({}), apply: () => {} } }) {
  const placeToggle = element.querySelector(".place-toggle");
  const placeMenu = element.querySelector(".place-menu");
  const undraggable = ["button, textarea, input, select, .place-menu, .pop-edge", notDragFrom].filter(Boolean).join(", ");
  let shownKey = keys[0];
  let settledBox = null;
  let settledAlsoKept = "";
  for (const key of keys) everyKey.add(key);

  function closeMenu() {
    const wasOpen = !placeMenu.hidden;
    placeMenu.hidden = true;
    placeToggle.setAttribute("aria-expanded", "false");
    return wasOpen;
  }

  function settle(box) {
    applyBox(element, box);
    settledBox = boxOf(element);
    settledAlsoKept = JSON.stringify(alsoKeep.read());
    placeToggle.classList.remove("changed");
  }

  function markIfChanged() {
    const now = boxOf(element);
    const moved = Object.keys(now).some((side) => Math.abs(now[side] - settledBox[side]) > 1);
    placeToggle.classList.toggle("changed", moved || JSON.stringify(alsoKeep.read()) !== settledAlsoKept);
  }

  element.addEventListener("pointerdown", (event) => {
    if (!placeMenu.hidden && !event.target.closest(".place-menu, .place-toggle")) closeMenu();
    if (event.target.closest(undraggable)) return;
    followPointer(event, element, (start, dx, dy) => ({ ...start, left: start.left + dx, top: start.top + dy }), markIfChanged);
  });
  placeToggle.addEventListener("click", () => {
    if (closeMenu()) return;
    placeMenu.hidden = false;
    placeToggle.setAttribute("aria-expanded", "true");
  });
  for (const edge of element.querySelectorAll(".pop-edge")) {
    edge.addEventListener("pointerdown", (event) => followPointer(event, element, (start, dx, dy) => resizedBox(start, edge.dataset.edge, dx, dy), markIfChanged));
  }
  window.addEventListener("resize", () => {
    if (!element.hidden) applyBox(element, clampToViewport(boxOf(element)));
  });

  return {
    place(key) {
      shownKey = key;
      closeMenu();
      const kept = preference(key, null);
      if (kept) alsoKeep.apply(kept);
      settle(clampToViewport(kept ?? dockedBox()));
    },
    keep(scope) {
      closeMenu();
      settle(boxOf(element));
      savePreference(scope, shownKey, { ...settledBox, ...alsoKeep.read() });
    },
    reset() {
      closeMenu();
      for (const scope of SCOPES) savePreference(scope, shownKey, null);
      alsoKeep.apply(null);
      settle(dockedBox());
    },
    closeMenu,
    markIfChanged,
  };
}

/**
 * A box its opener places, as the small thread card at the click: only its size is the reviewer's, kept for this PC.
 * A double-click on an edge forgets it.
 * @param defaultSize { width, height }; the height is a most, so a short box stays short
 */
export function sizedBox(element, { key, defaultSize }) {
  everyKey.add(key);
  const size = () => preference(key, null) ?? defaultSize;

  function fit() {
    const { width, height } = size();
    Object.assign(element.style, { width: `${width}px`, height: "", maxHeight: `${height}px` });
  }

  for (const edge of element.querySelectorAll(".pop-edge")) {
    edge.addEventListener("pointerdown", (event) => {
      const before = boxOf(element);
      element.style.maxHeight = "none";
      followPointer(event, element, (start, dx, dy) => resizedBox(start, edge.dataset.edge, dx, dy), () => {
        const { width, height } = boxOf(element);
        if (width !== before.width || height !== before.height) savePreference("pc", key, { width, height });
        fit();
      });
    });
    edge.addEventListener("dblclick", () => {
      savePreference("pc", key, null);
      fit();
    });
  }

  return { size, fit };
}

function boxOf(element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) };
}

function applyBox(element, { left, top, width, height }) {
  Object.assign(element.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
}

function followPointer(event, element, reshape, onDone) {
  event.preventDefault();
  const handle = event.currentTarget;
  const origin = { x: event.clientX, y: event.clientY, box: boxOf(element) };
  handle.setPointerCapture(event.pointerId);
  const move = (moved) => applyBox(element, clampToViewport(reshape(origin.box, moved.clientX - origin.x, moved.clientY - origin.y)));
  handle.addEventListener("pointermove", move);
  handle.addEventListener(
    "lostpointercapture",
    () => {
      handle.removeEventListener("pointermove", move);
      onDone();
    },
    { once: true },
  );
}

function clampToViewport({ left, top, width, height }) {
  const ceiling = underTheBar();
  const fittedWidth = Math.min(Math.max(width, MIN_WIDTH), window.innerWidth - 2 * MARGIN);
  const fittedHeight = Math.min(Math.max(height, MIN_HEIGHT), window.innerHeight - ceiling - MARGIN);
  return {
    left: Math.round(Math.min(Math.max(left, MARGIN), window.innerWidth - fittedWidth - MARGIN)),
    top: Math.round(Math.min(Math.max(top, ceiling), window.innerHeight - fittedHeight - MARGIN)),
    width: Math.round(fittedWidth),
    height: Math.round(fittedHeight),
  };
}

// A west or north edge moves the box's near side while its far side stays put.
function resizedBox(start, edges, dx, dy) {
  const box = { ...start };
  if (edges.includes("e")) box.width = start.width + dx;
  if (edges.includes("s")) box.height = start.height + dy;
  if (edges.includes("w")) {
    box.left = Math.min(start.left + dx, start.left + start.width - MIN_WIDTH);
    box.width = start.left + start.width - box.left;
  }
  if (edges.includes("n")) {
    box.top = Math.min(start.top + dy, start.top + start.height - MIN_HEIGHT);
    box.height = start.top + start.height - box.top;
  }
  return box;
}
