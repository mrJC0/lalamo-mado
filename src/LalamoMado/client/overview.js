// The chat overview (plan 27): every chat of this document on one screen, with a search across them all,
// for the chat you cannot place by its chip. Opened by the button beside the strip, a double-click on the strip's empty space, or a key set in ⚙.

import { pressed, withKey } from "./hotkeys.js";

const overlay = document.querySelector("#chat-overview");
const search = overlay.querySelector("input");
const count = overlay.querySelector(".overview-count");
const grid = overlay.querySelector(".overview-grid");
const button = document.querySelector("#chats-overview");
const strip = document.querySelector("#chats");
const SNIPPET_BEFORE = 60;
const SNIPPET_AFTER = 160;

let callbacks = { chats: () => [], threadFor: () => null, activity: () => 0, isPinned: () => false, isUnread: () => false, openChat: () => {} };

/**
 * `chats()` the strip's chats; `threadFor(id)` one thread with its turns; `activity(id)`, `isPinned(id)`, `isUnread(id)` as the strip has them;
 * `openChat(id)` scrolls to its passage and opens it in ⤢.
 */
export function bindOverview(handlers) {
  callbacks = handlers;
}

export const overviewOpen = () => !overlay.hidden;

export function openOverview() {
  overlay.hidden = false;
  search.value = "";
  render();
  search.focus();
}

/** Esc: @returns whether it was open. */
export function closeOverview() {
  if (overlay.hidden) return false;
  overlay.hidden = true;
  return true;
}

/** A reply landed or a chat changed while the overview is open. */
export function refreshOverview() {
  if (!overlay.hidden) render();
}

function render() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
  const cards = callbacks.chats().map((chat) => cardData(chat, words)).filter((card) => card.matches);
  cards.sort((a, b) => b.labelHits - a.labelHits || b.hits - a.hits || b.activity - a.activity);
  overlay.classList.toggle("searching", words.length > 0);
  count.textContent = words.length ? `${cards.length} of ${callbacks.chats().length} chats` : `${cards.length} chat${cards.length === 1 ? "" : "s"}, last active first`;
  grid.replaceChildren(...cards.map((card) => cell(card, words)));
}

/** A chat matches when every word is somewhere in its label, its passage or a turn; the label's hits rank it first, then the hits overall. */
function cardData(chat, words) {
  const thread = callbacks.threadFor(chat.id);
  const turns = (thread?.turns ?? []).map((turn) => ({ ...turn, plain: turn.by === "agent" ? textOf(turn.html) : turn.text }));
  const label = [chat.text, chat.comment].filter(Boolean).join(" ");
  const passage = chat.quote ?? "";
  const everything = [label, passage, ...turns.map((turn) => turn.plain)].join("\n").toLowerCase();
  return {
    chat,
    turns,
    passage,
    activity: callbacks.activity(chat.id) ?? 0,
    matches: words.every((word) => everything.includes(word)),
    labelHits: hitsIn(label, words),
    hits: hitsIn(everything, words),
  };
}

function cell({ chat, turns, passage }, words) {
  const card = el("article", { className: "overview-card", tabIndex: 0 });
  card.dataset.thread = chat.id;
  card.addEventListener("click", () => choose(chat.id));
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter") choose(chat.id);
  });
  card.append(headOf(chat, words));
  if (passage) card.append(el("div", { className: "overview-passage" }, marked(passage, words)));
  const shown = words.length ? turns.filter((turn) => hitsIn(turn.plain, words) > 0) : turns;
  card.append(el("div", { className: "overview-turns" }, shown.map((turn) => turnOf(turn, words))));
  return el("div", { className: "overview-cell" }, [card]);
}

function headOf(chat, words) {
  const marks = [
    chat.startedByAgent && el("span", { textContent: "🤖", title: "Started by the agent" }),
    callbacks.isPinned(chat.id) && el("span", { textContent: "📌", title: "Pinned at the front of the chat strip" }),
    chat.waiting && el("span", { textContent: "⏳", title: "Waiting for the answer to your latest send" }),
    callbacks.isUnread(chat.id) && el("span", { className: "overview-unread", textContent: "●", title: "A reply you have not opened" }),
  ].filter(Boolean);
  return el("header", { className: "overview-head-line" }, [
    el("span", { className: "overview-marks" }, marks),
    chat.icons ? el("span", { className: "overview-icons", textContent: chat.icons }) : null,
    el("span", { className: "overview-label" }, marked(chat.text, words)),
    el("span", { className: "overview-meta", textContent: [chat.id, chat.lines && `L${chat.lines}`].filter(Boolean).join(" · ") }),
  ].filter(Boolean));
}

// With no search, the whole turn as it reads in the chat; while searching, a line around its first hit, rolled out further on hover.
function turnOf(turn, words) {
  const node = el("div", { className: `overview-turn ${turn.by}` }, [el("div", { className: "overview-who", textContent: turn.by === "agent" ? "Agent" : "You" })]);
  if (!words.length && turn.by === "agent") node.append(Object.assign(el("div", { className: "overview-text reply-like" }), { innerHTML: turn.html }));
  else node.append(el("div", { className: "overview-text" }, marked(words.length ? snippetOf(turn.plain, words) : turn.plain, words)));
  return node;
}

function snippetOf(text, words) {
  const lower = text.toLowerCase();
  const first = Math.min(...words.map((word) => lower.indexOf(word)).filter((at) => at >= 0));
  if (!Number.isFinite(first)) return text;
  const start = Math.max(0, first - SNIPPET_BEFORE);
  const end = Math.min(text.length, first + SNIPPET_AFTER);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

function marked(text, words) {
  if (!words.length) return [document.createTextNode(text)];
  const pattern = new RegExp(`(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(pattern).map((part, at) => (at % 2 ? el("mark", { textContent: part }) : document.createTextNode(part)));
}

function hitsIn(text, words) {
  const lower = text.toLowerCase();
  return words.reduce((sum, word) => sum + (lower.split(word).length - 1), 0);
}

function textOf(html) {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  return holder.textContent ?? "";
}

function choose(id) {
  closeOverview();
  callbacks.openChat(id);
}

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

search.addEventListener("input", render);
search.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const first = grid.querySelector(".overview-card");
  if (first) choose(first.dataset.thread);
});
overlay.addEventListener("click", (event) => {
  if (event.target === overlay || event.target === grid || event.target.closest('[data-act="close"]')) closeOverview();
});
button.addEventListener("click", openOverview);
// The strip's empty space, never a chip, a button or its menu.
strip.addEventListener("dblclick", (event) => {
  if (event.target.closest("button, .chat-chip, .chats-menu")) return;
  getSelection()?.removeAllRanges();
  openOverview();
});
document.addEventListener("keydown", (event) => {
  if (!pressed(event, "chats.overview")) return;
  event.preventDefault();
  if (!closeOverview()) openOverview();
});

/** The button's hover names the key once one is set in ⚙. */
export function nameOverviewKey() {
  button.title = withKey("Every chat on one screen, with a search across them all; a double-click on the strip's empty space opens it too", "chats.overview");
}
