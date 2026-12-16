// The chat strip in the top bar (plan 16): every chat one click away.
// A shown chip keeps its slot; only which chats are shown changes. A chat comes back into a slot when you come back to it,
// taking a free slot or the least active chat's, which goes under +N ▾. 📌 keeps a chat at the front, before a thin rule.

import { paintCode } from "./code.js";
import { onPreferenceChange, preference } from "./prefs.js";

const strip = document.querySelector("#chats");
const SLOT_GAP = 6;

// row: the slots after the rule, left to right, a thread id or null for a free one.
// seenActivity: each chat's activity at the last sync, so a hidden chat whose activity grew is one you came back to.
// openedAt counts as coming back (by ⚙); readAt only clears ●.
let kept = { row: [], pinned: [], known: [], seenActivity: {}, openedAt: {}, readAt: {} };
let chats = [];
let panelChatId = null;
let menuOpen = false;
let rendered = "";
// Agent chips that just landed flash once, for as long as the flash runs.
const landedAt = new Map();
const FLASH_MS = 1200;
// Until the page hands in its first list, a sync would free the kept slots of chats it cannot see yet.
let ready = false;
let callbacks = { open: () => {}, changed: () => {} };

/** `open(id)` opens the chat in the thread panel; `changed()` persists what `savedChats()` returns. */
export function bindChats(handlers) {
  callbacks = handlers;
}

export const savedChats = () => kept;

export function restoreChats(saved) {
  if (saved) kept = { ...kept, ...saved };
}

/**
 * @param list every chat: { id, icons, text, comment, quote, lines, lastSendAt, lastSentAt, firstReplyAt, lastReplyAt, firstLine,
 * lastFollowUp: {text, at}, lastReply: {html, at}, startedByAgent, waiting, mayEdit }.
 */
export function renderChats(list) {
  chats = list;
  ready = true;
  render();
}

/** Any way of opening a chat: the panel, the small card, a chip, +N ▾. */
export function noteOpened(id, { panel }) {
  const now = Date.now();
  kept.openedAt[id] = now;
  kept.readAt[id] = now;
  if (panel) panelChatId = id;
  persist();
  render();
}

export function noteClosed() {
  panelChatId = null;
  render();
}

export const isPinned = (id) => kept.pinned.includes(id);

/** A reply in it you have not opened, as ● says on its chip. */
export function isUnread(id) {
  const chat = chats.find((candidate) => candidate.id === id);
  return !!chat && unread(chat);
}

/** Pinning moves the chip into the pinned group; unpinning puts it into the first slot after the rule, so no other chip moves. */
export function togglePin(id) {
  if (isPinned(id)) {
    kept.pinned = kept.pinned.filter((pinned) => pinned !== id);
    kept.row = [id, ...kept.row.filter((shown) => shown !== id)];
  } else {
    kept.pinned = [...kept.pinned, id];
    kept.row = kept.row.filter((shown) => shown !== id);
  }
  persist();
  render();
}

/** For the right pane's *Last active* order: null for an annotation that is no chat yet. */
export function chatActivity(id) {
  const chat = chats.find((candidate) => candidate.id === id);
  return chat ? activityOf(chat) : null;
}

export function closeChatsMenu() {
  if (!menuOpen) return false;
  menuOpen = false;
  render();
  return true;
}

const openingCountsAsReturn = () => preference("chats.openingCountsAsReturn", false);
const hoverPreview = () => preference("chats.hoverPreview", true);

/** The last time you came back to it; a chat you never touched counts from the agent's first reply. */
function activityOf(chat) {
  const touched = Math.max(chat.lastSendAt ?? 0, openingCountsAsReturn() ? kept.openedAt[chat.id] ?? 0 : 0);
  return touched || chat.firstReplyAt || 0;
}

const unread = (chat) => (chat.lastReplyAt ?? 0) > (kept.readAt[chat.id] ?? 0);

function stripChats() {
  const showAgentThreads = preference("chats.agentThreads", true);
  return chats.filter((chat) => showAgentThreads || !chat.startedByAgent || chat.lastSendAt);
}

function slotCount(chatCount, hasPinned) {
  const style = getComputedStyle(strip);
  const length = (name) => parseFloat(style.getPropertyValue(name)) || 0;
  const fit = (room) => Math.max(0, Math.floor((room + SLOT_GAP) / (length("--chip-width") + SLOT_GAP)));
  const room = strip.clientWidth - (hasPinned ? length("--chips-rule-width") + SLOT_GAP : 0);
  return chatCount > fit(room) ? fit(room - length("--chips-more-width") - SLOT_GAP) : fit(room);
}

function sync() {
  const list = stripChats();
  const byId = new Map(list.map((chat) => [chat.id, chat]));
  const activity = (id) => activityOf(byId.get(id));
  const pinned = kept.pinned.filter((id) => byId.has(id));
  const slots = slotCount(list.length, pinned.length > 0);
  const pinnedShown = pinned.slice(0, slots);
  const rowSlots = slots - pinnedShown.length;
  const row = kept.row.map((id) => (id && byId.has(id) && !pinned.includes(id) ? id : null));
  const leastActiveSlot = () => row.reduce((least, id, at) => (least < 0 || activity(id) < activity(row[least]) ? at : least), -1);

  // Narrower: free slots go first, from the right; then the least active chats. The rest keep their order.
  while (row.length > rowSlots) row.splice(row.includes(null) ? row.lastIndexOf(null) : leastActiveSlot(), 1);
  while (row.length < rowSlots) row.push(null);

  const known = new Set(kept.known);
  for (const chat of [...list].sort((a, b) => activityOf(a) - activityOf(b))) {
    const currentActivity = activityOf(chat);
    const isNew = !known.has(chat.id);
    const cameBack = !isNew && currentActivity > (kept.seenActivity[chat.id] ?? 0);
    if ((isNew || cameBack) && row.length && !pinned.includes(chat.id) && !row.includes(chat.id)) {
      row[row.includes(null) ? row.indexOf(null) : leastActiveSlot()] = chat.id;
      if (isNew && chat.startedByAgent) landedAt.set(chat.id, Date.now());
    }
    known.add(chat.id);
    kept.seenActivity[chat.id] = currentActivity;
  }
  // A slot left free — a wider bar, a chat gone — takes the most active hidden chat.
  const hidden = list.filter((chat) => known.has(chat.id) && !pinned.includes(chat.id) && !row.includes(chat.id)).sort((a, b) => activityOf(b) - activityOf(a));
  for (let at = row.indexOf(null); at >= 0 && hidden.length; at = row.indexOf(null)) row[at] = hidden.shift().id;
  // The open chat's replies are read as they arrive.
  if (panelChatId && byId.has(panelChatId)) kept.readAt[panelChatId] = Math.max(kept.readAt[panelChatId] ?? 0, byId.get(panelChatId).lastReplyAt ?? 0);

  const before = JSON.stringify([kept.row, kept.known]);
  kept.row = row;
  kept.known = [...known];
  if (JSON.stringify([kept.row, kept.known]) !== before) persist();
  const shown = new Set([...pinnedShown, ...row]);
  return { byId, pinnedShown, row, hidden: list.filter((chat) => !shown.has(chat.id)).sort((a, b) => activityOf(b) - activityOf(a)) };
}

function persist() {
  callbacks.changed();
}

function render() {
  if (!ready) return;
  const { byId, pinnedShown, row, hidden } = sync();
  const flashing = [...landedAt].filter(([, at]) => Date.now() - at < FLASH_MS).map(([id]) => id);
  const content = JSON.stringify({ pinnedShown, row, hidden: hidden.map((chat) => chat.id), chats: [...byId.values()].map(chipFace), panelChatId, menuOpen, flashing, peeks: hoverPreview() });
  strip.classList.toggle("has-chats", byId.size > 0);
  // Most renders of the page change nothing here, and rebuilding would replay a landing chip's flash.
  if (content === rendered) return;
  rendered = content;
  const nodes = pinnedShown.map((id) => chip(byId.get(id), { pinned: true, flash: flashing.includes(id) }));
  if (pinnedShown.length) nodes.push(el("span", { className: "chats-rule", title: "Pinned chats sit left of this line" }));
  nodes.push(...row.map((id) => (id ? chip(byId.get(id), { pinned: false, flash: flashing.includes(id) }) : el("span", { className: "chat-slot" }))));
  if (hidden.length) nodes.push(moreBox(hidden));
  strip.replaceChildren(...nodes);
  followPeek();
}

const chipFace = (chat) => ({ ...chat, activity: activityOf(chat), unread: unread(chat), pinned: isPinned(chat.id) });

function chip(chat, { pinned, flash }) {
  const node = el("div", { className: ["chat-chip", pinned && "pinned", chat.id === panelChatId && "open", chat.mayEdit && "may-edit", flash && "flash"].filter(Boolean).join(" ") });
  node.dataset.thread = chat.id;
  const open = el("button", { type: "button", className: "chip-open", title: hoverPreview() ? "" : hoverOf(chat) }, face(chat));
  open.addEventListener("click", () => openChat(chat.id));
  peekOnHover(open, chat.id, "below");
  const pin = el("button", { type: "button", className: "chip-pin", textContent: "📌", title: pinned ? "Unpin: the chat goes back among the others" : "Pin: the chat stays at the front and is never pushed out" });
  pin.setAttribute("aria-pressed", String(pinned));
  pin.addEventListener("click", () => togglePin(chat.id));
  node.append(open, pin);
  return node;
}

// With the hover card on, the card says what 🤖, ⏳ and ● mean, so they carry no title of their own to pop up over it.
function face(chat) {
  const titled = !hoverPreview();
  const parts = [];
  if (chat.startedByAgent) parts.push(el("span", { className: "chip-agent", textContent: "🤖", title: titled ? agentMarkMeaning(chat) : "" }));
  if (chat.icons) parts.push(el("span", { className: "chip-icons", textContent: chat.icons }));
  parts.push(el("span", { className: "chip-text", textContent: chat.text }));
  const state = stateOf(chat);
  if (state) parts.push(el("span", { className: `chip-state ${state.className}`, textContent: state.icon, title: titled ? state.meaning : "" }));
  return parts;
}

const agentMarkMeaning = (chat) => `Started by the agent${chat.firstLine ? `: ${chat.firstLine}` : ""}`;

function stateOf(chat) {
  if (chat.waiting) return { className: "waiting", icon: "⏳", meaning: "Waiting for the answer to your latest send" };
  if (unread(chat)) return { className: "unread", icon: "●", meaning: "A reply you have not opened" };
  return null;
}

function hoverOf(chat) {
  const sent = chat.lastSentAt ? `your last send ${clock(chat.lastSentAt)}` : "you have not sent into it";
  return [chat.comment || chat.quote || "From the agent", [chat.id, chat.lines && `L${chat.lines}`, sent].filter(Boolean).join(" · "), "Click opens the chat"].join("\n");
}

function moreBox(hidden) {
  const box = el("span", { className: "chats-more-box" });
  const more = el("button", { type: "button", className: "chats-more", textContent: `+${hidden.length} ▾`, title: `${hidden.length} more chat${hidden.length === 1 ? "" : "s"}, most active first` });
  more.setAttribute("aria-expanded", String(menuOpen));
  if (hidden.some(unread)) more.append(el("span", { className: "chats-unread", textContent: "●", title: "One of them has a reply you have not opened" }));
  more.addEventListener("click", () => {
    menuOpen = !menuOpen;
    render();
  });
  box.append(more);
  if (menuOpen) {
    const menu = el("div", { className: "chats-menu", role: "menu" });
    for (const chat of hidden) {
      const item = el("button", { type: "button", role: "menuitem", title: hoverPreview() ? "" : hoverOf(chat) }, face(chat));
      item.dataset.thread = chat.id;
      item.addEventListener("click", () => openChat(chat.id));
      peekOnHover(item, chat.id, "left");
      menu.append(item);
    }
    box.append(menu);
  }
  return box;
}

function openChat(id) {
  menuOpen = false;
  hidePeek();
  callbacks.open(id);
}

// The hover card (⚙ chats.hoverPreview): at once, unlike a title, the chip's whole label, your last follow-up and the agent's last reply.
const peek = document.body.appendChild(el("div", { id: "chat-peek", hidden: true, role: "tooltip" }));
const PEEK_GAP = 6;
const PEEK_MARGIN = 8;
let peeking = null;

function peekOnHover(node, id, side) {
  const show = () => showPeek(node, id, side);
  node.addEventListener("pointerenter", show);
  node.addEventListener("focus", show);
  node.addEventListener("pointerleave", hidePeek);
  node.addEventListener("blur", hidePeek);
}

function showPeek(anchor, id, side) {
  const chat = chats.find((candidate) => candidate.id === id);
  if (!chat || !hoverPreview()) return hidePeek();
  peeking = { id, side };
  peek.replaceChildren(...peekContent(chat));
  paintCode(peek);
  peek.hidden = false;
  placePeek(anchor, side);
  for (const text of peek.querySelectorAll(".peek-text")) text.classList.toggle("clipped", text.scrollHeight > text.clientHeight + 1);
}

function hidePeek() {
  peeking = null;
  peek.hidden = true;
}

/** A render replaces the chips: the card follows the new one under the pointer, with what just changed, or goes. */
function followPeek() {
  if (!peeking) return;
  const { id, side } = peeking;
  const anchor = [...strip.querySelectorAll(`[data-thread="${CSS.escape(id)}"] .chip-open, .chats-menu [data-thread="${CSS.escape(id)}"]`)].find((node) => node.matches(":hover, :focus-visible"));
  if (anchor) showPeek(anchor, id, side);
  else hidePeek();
}

function placePeek(anchor, side) {
  const box = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = peek;
  const besideFits = side === "left" && box.left - PEEK_GAP - width >= PEEK_MARGIN;
  const left = besideFits ? box.left - PEEK_GAP - width : Math.min(Math.max(PEEK_MARGIN, box.left), innerWidth - width - PEEK_MARGIN);
  const top = besideFits ? Math.min(box.top, innerHeight - height - PEEK_MARGIN) : box.bottom + PEEK_GAP;
  peek.style.left = `${Math.max(PEEK_MARGIN, left)}px`;
  peek.style.top = `${Math.max(PEEK_MARGIN, top)}px`;
}

function peekContent(chat) {
  const icons = [chat.startedByAgent && "🤖", chat.icons].filter(Boolean).join("");
  const parts = [
    el("div", { className: "peek-label", textContent: [icons, chat.text].filter(Boolean).join(" ") }),
    el("div", { className: "peek-meta", textContent: metaOf(chat) }),
  ];
  const turns = [
    chat.lastFollowUp && { by: "you", at: chat.lastFollowUp.at, body: el("div", { className: "peek-text", textContent: chat.lastFollowUp.text }) },
    chat.lastReply && { by: "agent", at: chat.lastReply.at, body: Object.assign(el("div", { className: "peek-text" }), { innerHTML: chat.lastReply.html }) },
  ].filter(Boolean).sort((a, b) => a.at - b.at);
  for (const turn of turns) {
    const who = turn.by === "you" ? "You" : unread(chat) ? "Agent · not opened yet" : "Agent";
    parts.push(el("div", { className: `peek-turn ${turn.by}` }, [el("div", { className: "peek-who", textContent: `${who} · ${clock(turn.at)}` }), turn.body]));
  }
  const state = chat.waiting && stateOf(chat);
  if (state) parts.push(el("div", { className: "peek-state", textContent: `${state.icon} ${state.meaning}` }));
  parts.push(el("div", { className: "peek-hint", textContent: "Click opens the chat" }));
  return parts;
}

function metaOf(chat) {
  const sent = chat.lastSentAt ? `your last send ${clock(chat.lastSentAt)}` : chat.startedByAgent ? "started by the agent" : "you have not sent into it";
  return [chat.id, chat.lines && `L${chat.lines}`, sent].filter(Boolean).join(" · ");
}

const clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  if (props.role) node.setAttribute("role", props.role);
  node.append(...children);
  return node;
}

let stripWidth = 0;
new ResizeObserver(() => {
  if (strip.clientWidth === stripWidth) return;
  stripWidth = strip.clientWidth;
  render();
}).observe(strip);
onPreferenceChange("chats.agentThreads", () => render());
onPreferenceChange("chats.openingCountsAsReturn", () => render());
onPreferenceChange("chats.hoverPreview", () => {
  hidePeek();
  render();
});
document.addEventListener("pointerdown", (event) => {
  if (menuOpen && !event.target.closest(".chats-more-box")) closeChatsMenu();
});
