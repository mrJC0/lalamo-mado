// The HTML review page (plan 31): the reviewed page in a frame on its own origin, the review's chrome around it.
// What app.js hard-codes for its Markdown document is copied here and may drift on purpose; the shared modules are imported unchanged.
// The frame speaks only through postMessage (client/html-bridge.js), and its own scripts can post as the bridge does:
// what it says is a pointer, and nothing reaches the agent until the reviewer acts in the popup.

import * as api from "./api.js";
import { onSystemThemeChange } from "./diagrams.js";
import { paintCode, showCodeTheme, unpaintCode } from "./code.js";
import { restorePaneWidths } from "./panes.js";
import { loadPreferences, onPreferenceChange, preference, reloadPreferences, savePreference } from "./prefs.js";
import { placePopup, keepPopupBox, resetPopupBox, closePlaceMenu } from "./popup.js";
import { bindSettings, showChangedByAgent } from "./settings.js";
import { bindMic, canDictate, keptForLocal, localTranscriptOf, onBoxOpened, stopDictation, noteInserted } from "./mic.js";
import { bindHotkeys, keyOf, labelOnDigit, onHotkeysChange, pressed, rebuildHotkeys, withKey } from "./hotkeys.js";
import { createSendRow, setSendButtons } from "./sendrow.js";
import { bindSkillPicker, closeSkillPicker, loadSkills, skillsNamedIn } from "./skills.js";
import { bindRemembering } from "./remember.js";
import { trackSources } from "./spoken.js";
import { bindThreads, closeThreadView, openThreadCard, openThreadPanel, progressNode, refreshThreadViews, replyBox, turnNode } from "./thread.js";
import { bindChats, chatActivity, closeChatsMenu, isPinned, noteClosed, noteOpened, renderChats, restoreChats, savedChats, togglePin } from "./chats.js";
import { setLabels, allLabels, labelFor, labelIdsOf, renderChips, markChips, insertTag } from "./labels.js";

const $ = (selector) => document.querySelector(selector);
const ui = {
  frame: $("#frame"),
  savedAt: $("#saved-at"),
  build: $("#build"),
  annotationList: $("#annotations"),
  empty: $("#empty"),
  agent: $("#agent"),
  agentList: $("#agent-messages"),
  popover: $("#popover"),
  popLabels: $("#popover .labels"),
  popText: $("#popover textarea"),
  mic: $("#popover .mic"),
  micLanguage: $("#popover .mic-language"),
  fix: $("#popover .fix"),
  fixSuggestion: $("#popover .fix-suggestion"),
  fixText: $("#popover .fix-text"),
  submit: $("#submit"),
  applySilent: $("#apply-silent"),
  sendDrafts: $("#send-drafts"),
  general: $("#general"),
  file: $("#file"),
  repoIcon: $("#repo-icon"),
  link: $("#link"),
  banner: $("#banner"),
  order: $("#order"),
  repliesOnly: $("#replies-only"),
  compact: $("#compact"),
  sendSlot: $("#popover .send-slot"),
  popupSend: $('#popover [data-act="send"]'),
  runsWarning: $("#runs-warning"),
};
const popupBox = { textarea: ui.popText, mic: ui.mic, language: ui.micLanguage, skillsButton: $("#popover .skills-toggle"), isOpen: () => !ui.popover.hidden, sources: trackSources(ui.popText) };
const remembering = bindRemembering({ field: ui.popText, sources: popupBox.sources, list: $("#popover .remember"), onRemembered: (message) => toast(message), onProblem: (message) => toast(message, true) });

// A forged message must not flood the page: a whole page selected stays well under this.
const QUOTE_LIMIT = 100_000;
const CONTEXT_LIMIT = 200;
const CARD_INSET = 24;
const TRAVEL_KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

const state = {
  view: null,
  // The version of the file the anchors' offsets point into: a new one moves them (see remapAnchors).
  source: null,
  annotations: [],
  replies: [],
  // The reviewer's follow-ups in a thread: not annotations of their own, so no card, no highlight, nothing for Submit.
  followUps: [],
  // Separate runs by thread, as the inbox reports them.
  runs: new Map(),
  // Suggestions the reviewer used or dismissed, by their reply's place in the inbox.
  settledSuggestions: new Set(),
  // The inbox's place of the last reload from disk: edits before it have been seen.
  reloadedAtSeq: 0,
  // The inbox has replayed what came before this page load: until then the chat strip would not see every chat.
  caughtUp: false,
  // Submitted: what the page kept is forgotten, and nothing may write it back.
  ended: false,
  sending: false,
  nextId: 1,
  nextFix: 1,
  activeId: null,
  draft: null,
  lastLabels: [],
  // origin: the only one whose messages are the bridge's. ready: the bridge in the loaded page has said so; until then nothing is posted.
  // width: the frame's, riding on each annotation. outlined: the srcStart the bridge outlines as its pick. highlighted: what it was last told to paint.
  frame: { origin: null, ready: false, width: null, outlined: null, highlighted: "" },
};

await loadPreferences();
showTheme();
showCodeTheme();
bindHotkeys();
const nameGeneralKey = () => (ui.general.title = withKey("A comment on the page as a whole", "comment.general"));
onHotkeysChange(() => {
  namePopupKeys();
  nameGeneralKey();
  if (state.draft) renderDraftChips();
});
restorePaneWidths();

// Per server instance + doc; a restarted server starts clean.
const storageKey = () => `edit-md:${state.view.instance}:${api.docId}`;
const sourceKey = () => `${storageKey()}:source`;
let savedSource = null;

function save() {
  if (state.ended) return;
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ annotations: state.annotations, followUps: state.followUps, settledSuggestions: [...state.settledSuggestions], nextId: state.nextId, chats: savedChats() }));
  } catch {}
  // Kept apart, so a page too large for storage never costs the drafts: after a reload of the tab, their offsets move from it to the file as it is.
  if (savedSource === state.source) return;
  try {
    localStorage.setItem(sourceKey(), state.source);
    savedSource = state.source;
  } catch {}
}

function forget() {
  try {
    localStorage.removeItem(storageKey());
    localStorage.removeItem(sourceKey());
  } catch {}
}

/** @returns the version of the file the restored anchors point into, or null when none was kept. */
function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? "null");
    if (!saved) return null;
    state.annotations = saved.annotations ?? [];
    state.followUps = saved.followUps ?? [];
    state.settledSuggestions = new Set(saved.settledSuggestions ?? []);
    state.nextId = saved.nextId ?? state.annotations.length + 1;
    restoreChats(saved.chats);
    return (savedSource = localStorage.getItem(sourceKey()));
  } catch {
    return null;
  }
}

function showSavedAt(savedAt) {
  const time = savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const savedToday = savedAt.toDateString() === new Date().toDateString();
  ui.savedAt.textContent = savedToday ? `saved ${time}` : `saved ${savedAt.toLocaleDateString([], { day: "numeric", month: "short" })} ${time}`;
  ui.savedAt.title = `This tab shows the file as saved at ${savedAt.toLocaleString()}. A tab showing a later time holds a newer version.`;
  ui.savedAt.hidden = false;
}

const isDevBuild = () => state.view.channel === "dev";

function showBuild(view) {
  ui.build.hidden = !isDevBuild();
  ui.build.title = `The dev build of edit-md, ${view.commit ? `built from ${view.commit}` : "a local build"} — not the released one. /edit-md-dev drives it; /edit-md drives the release.`;
}

/** @param replayed a reload the inbox replays from before this page load: the frame loads anew only if the file moved on since. */
async function loadDocument({ first, replayed = false }) {
  const view = await api.fetchDocument();
  state.view = view;
  showFileName();
  ui.file.title = `${view.path}
Click: show it in its folder`;
  showSavedAt(new Date(view.savedAt));
  showBuild(view);
  showRepo(view);
  document.title = `${titlePrefix()}${view.fileName} — edit-md`;
  const source = await api.fetchSource();
  const before = first ? restore() : state.source;
  const moved = before != null && before !== source;
  if (moved) remapAnchors(before, source);
  state.source = source;
  if (moved || first) save();
  if (first || !replayed || moved) loadFrame(view.frameUrl);
  render();
}

// The repo's emoji leads the tab title, so windows from several repos tell apart before any text is read.
const titlePrefix = () => `${isDevBuild() ? "[dev] " : ""}${state.view.repoIcon ? `${state.view.repoIcon} ` : ""}`;

function showRepo(view) {
  ui.repoIcon.textContent = view.repoIcon ?? "";
  ui.repoIcon.hidden = !view.repoIcon;
  showRepoColor();
}

function showRepoColor() {
  const color = state.view?.repoColor;
  document.documentElement.style.setProperty("--repo-color", color ?? "transparent");
  document.body.dataset.repoColor = color ? preference("look.repoColor", "chip") : "off";
}
onPreferenceChange("look.repoColor", showRepoColor);

function showFileName() {
  const { path, fileName } = state.view;
  if (!preference("bar.fullPath", false)) {
    ui.file.textContent = fileName;
    return;
  }
  // The folders in small type, cut from the left when the bar is short, so the file's own name always shows.
  const folder = Object.assign(document.createElement("span"), { className: "file-folder", textContent: `\u200E${path.slice(0, path.length - fileName.length)}\u200E` });
  ui.file.replaceChildren(folder, fileName);
}

async function showInFolder() {
  try {
    const opened = await api.openPath(null, undefined);
    if (opened.problems) toast(`Shown, but a config file was not read: ${opened.problems.join("; ")}`, true);
    else toast(OPENED[opened.way]?.(fileNameOf(opened.path)) ?? `Opened ${fileNameOf(opened.path)}.`);
  } catch (error) {
    toast(error.message, true);
  }
}

const fileNameOf = (path) => path.split(/[\\/]/).pop();
const OPENED = {
  folder: (name) => `Opened the folder ${name}.`,
  reveal: (name) => `Showed ${name} in its folder.`,
  program: (name) => `Opened ${name} in its program.`,
  default: (name) => `Opened ${name} in its app.`,
};

// Cross-origin, the frame cannot be told to reload: setting its address again loads the page anew, a stylesheet saved since included.
function loadFrame(url) {
  state.frame = { ...state.frame, origin: new URL(url).origin, ready: false, outlined: null, highlighted: "" };
  delete ui.frame.dataset.viewport;
  ui.frame.src = url;
}

function toFrame(type, fields = {}) {
  if (state.frame.ready) ui.frame.contentWindow?.postMessage({ edmd: 1, type, ...fields }, state.frame.origin);
}

const offsetsIn = ({ srcStart, srcEnd }) => (Number.isInteger(srcStart) && Number.isInteger(srcEnd) && srcStart >= 0 && srcEnd >= srcStart ? { srcStart, srcEnd } : null);
const textIn = (value, most = QUOTE_LIMIT) => (typeof value === "string" ? value.slice(0, most) : "");
const isPlaced = (anchor) => Number.isInteger(anchor?.srcStart);

function noteWidth({ width }) {
  if (!Number.isFinite(width) || width <= 0) return;
  state.frame.width = Math.round(width);
  ui.frame.dataset.viewport = String(state.frame.width);
}

const FROM_FRAME = new Map([
  ["ready", (message) => {
    state.frame.ready = true;
    noteWidth(message);
    sendHighlights({ force: true });
    syncOutline();
  }],
  ["resized", noteWidth],
  ["selected", (message) => {
    const at = offsetsIn(message);
    const quote = textIn(message.quote);
    if (!at || !quote.trim()) return;
    // A selection replaces the bridge's pick by itself; outline null now would take the new selection with it.
    state.frame.outlined = null;
    openPopover({ scope: "span", anchor: { quote, prefix: textIn(message.prefix, CONTEXT_LIMIT), suffix: textIn(message.suffix, CONTEXT_LIMIT), startHint: 0, ...at }, labels: defaultLabels("span"), text: "" });
  }],
  ["picked", (message) => {
    const at = offsetsIn(message);
    if (!at) return;
    // The bridge outlines its own pick already: told again, it would forget the way back down.
    state.frame.outlined = at.srcStart;
    const anchor = { quote: textIn(message.text), prefix: "", suffix: "", startHint: 0, ...at };
    if (!ui.popover.hidden && state.draft?.scope === "block") retarget(anchor);
    else openPopover({ scope: "block", anchor, labels: defaultLabels("block"), text: "" });
  }],
  ["clicked", ({ id }) => {
    const annotation = state.annotations.find((candidate) => candidate.id === id);
    if (!annotation) return;
    // A highlight in the page acts as the card's own button in the right pane: Edit on a draft, the chat on an answered one.
    activate(annotation.id, { scrollList: true });
    if (annotation.status === "draft") return editAnnotation(annotation);
    if (!threadFor(annotation.id).turns.length) return;
    const { left, top } = ui.frame.getBoundingClientRect();
    if (preference("threads.highlightOpensCard", false)) openThreadCard(annotation.id, { x: left + CARD_INSET, y: top + CARD_INSET });
    else openThreadPanel(annotation.id);
  }],
  // Esc dropped the bridge's pick, or the selection it reported collapsed: the popup opened on it goes too, unless words were written into one on a span.
  ["cleared", () => {
    if (ui.popover.hidden || !state.draft || state.draft.scope === "general") return;
    if (state.draft.scope === "block" || !popupBox.sources.read().text) closePopover();
  }],
]);

window.addEventListener("message", (event) => {
  if (state.ended || !state.frame.origin || event.origin !== state.frame.origin || event.source !== ui.frame.contentWindow || event.data?.edmd !== 1) return;
  FROM_FRAME.get(event.data.type)?.(event.data);
});

// A further pick, or travel from it, moves the open popup to the new box and keeps what was written.
function retarget(anchor) {
  state.draft.anchor = anchor;
  state.draft.viewport = state.frame.width;
  ui.popText.focus();
}

/** The bridge outlines the box the open popup targets, so travel goes on from it; nothing while the popup is shut or on a span. */
function syncOutline() {
  const target = !ui.popover.hidden && state.draft?.scope === "block" && isPlaced(state.draft.anchor) ? state.draft.anchor : null;
  const srcStart = target?.srcStart ?? null;
  if (!state.frame.ready || srcStart === state.frame.outlined) return;
  state.frame.outlined = srcStart;
  toFrame("outline", target ? { srcStart: target.srcStart, srcEnd: target.srcEnd } : { srcStart: null });
}

const highlightKind = (annotation) => (annotation.status === "draft" ? "draft" : state.replies.some((reply) => threadIdOf(reply) === annotation.id) ? "reply" : "sent");

function sendHighlights({ force = false } = {}) {
  if (!state.frame.ready) return;
  const items = state.annotations
    .filter((annotation) => isPlaced(annotation.anchor))
    .map((annotation) => ({
      id: annotation.id,
      kind: highlightKind(annotation),
      srcStart: annotation.anchor.srcStart,
      srcEnd: annotation.anchor.srcEnd,
      ...(annotation.scope === "span" ? { quote: annotation.anchor.quote } : {}),
    }));
  const said = JSON.stringify(items);
  if (!force && said === state.frame.highlighted) return;
  state.frame.highlighted = said;
  toFrame("highlight", { items });
}

/**
 * A new version of the file moves the offsets the anchors hold. The two agree up to where the edit starts and from where it ends:
 * a place before it stays, one after it moves by the change in length, one around it grows or shrinks with it, and one in it
 * is found again by its whole source, else by its start tag, else, where the edit starts at it, as the element its start tag became.
 * One not found loses its place and goes to the agent by its quote alone.
 */
function remapAnchors(before, after) {
  const { start, end, delta } = editBetween(before, after);
  const placeStart = (offset) => (offset < start ? offset : offset >= end ? offset + delta : null);
  const placeEnd = (offset) => (offset <= start ? offset : offset >= end ? offset + delta : null);
  const nearest = (needle, near) => {
    let best = null;
    for (let at = after.indexOf(needle, start); at >= 0 && at + needle.length <= end + delta; at = after.indexOf(needle, at + 1)) if (best === null || Math.abs(at - near) < Math.abs(best - near)) best = at;
    return best;
  };
  const remap = (anchor) => {
    if (!isPlaced(anchor)) return anchor;
    const { srcStart, srcEnd } = anchor;
    let newStart = placeStart(srcStart);
    let newEnd = placeEnd(srcEnd);
    if (newStart === null) {
      const whole = nearest(before.slice(srcStart, srcEnd), srcStart);
      if (whole !== null) [newStart, newEnd] = [whole, whole + srcEnd - srcStart];
      else {
        const tagEnd = before.indexOf(">", srcStart) + 1;
        newStart = tagEnd > srcStart ? nearest(before.slice(srcStart, tagEnd), srcStart) : null;
        if (newStart === null && srcStart === start && after[start] === "<") newStart = start;
      }
    }
    if (newStart === null) return { ...anchor, srcStart: null, srcEnd: null };
    newEnd ??= Math.min(newStart + srcEnd - srcStart, end + delta);
    return { ...anchor, srcStart: newStart, srcEnd: Math.max(newEnd, newStart) };
  };
  for (const annotation of state.annotations) if (annotation.anchor) annotation.anchor = remap(annotation.anchor);
  if (state.draft?.anchor) state.draft.anchor = remap(state.draft.anchor);
}

// The span where two versions differ, its ends put on tag boundaries: a new element before an old one would otherwise share its "<p ".
function editBetween(before, after) {
  const shorter = Math.min(before.length, after.length);
  let start = 0;
  while (start < shorter && before[start] === after[start]) start++;
  const tagOpen = start > 0 ? before.lastIndexOf("<", start - 1) : -1;
  if (tagOpen > before.lastIndexOf(">", start - 1)) start = tagOpen;
  let tail = 0;
  while (tail < shorter - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  let end = before.length - tail;
  const nextClose = before.indexOf(">", end);
  const nextOpen = before.indexOf("<", end);
  if (nextClose >= 0 && (nextOpen < 0 || nextClose < nextOpen)) end = nextClose + 1;
  return { start, end, delta: after.length - before.length };
}

// A point label (insert) means nothing for a comment on the whole page; a hidden gateway shows only once ⚙ has picked it.
const usableLabels = (scope, picked = []) => allLabels().filter((label) => (scope !== "general" || !label.point) && (!label.hidden || picked.includes(label.id)));
// Spans keep the last labels (labelling a run of spans alike); a general comment starts from the first one.
const defaultLabels = (scope) => {
  const usable = usableLabels(scope).map((label) => label.id);
  return scope !== "general" && state.lastLabels.length && state.lastLabels.every((id) => usable.includes(id)) ? [...state.lastLabels] : [usable[0]];
};

function render() {
  sendHighlights();
  renderAnnotations();
  renderAgentMessages();
  renderSubmit();
  refreshThreadViews();
  if (state.caughtUp) renderChats(chatList());
}

// Annotations restored from before timestamps existed fall back to their id order.
const createdOf = (annotation) => annotation.createdAt ?? Number(annotation.id.slice(1));
const ORDERINGS = {
  document: (annotation) => (annotation.scope === "general" ? -1 : annotation.anchor?.srcStart ?? Number.MAX_SAFE_INTEGER),
  created: (annotation) => -createdOf(annotation),
  edited: (annotation) => -(annotation.editedAt ?? createdOf(annotation)),
  active: (annotation) => -(chatActivity(annotation.id) ?? annotation.editedAt ?? createdOf(annotation)),
};

function renderAnnotations() {
  const sortKey = ORDERINGS[ui.order.value] ?? ORDERINGS.document;
  const shown = ui.repliesOnly.checked ? state.annotations.filter((annotation) => state.replies.some((reply) => threadIdOf(reply) === annotation.id)) : state.annotations;
  const ordered = [...shown].sort((a, b) => sortKey(a) - sortKey(b));
  ui.annotationList.replaceChildren(...ordered.map(annotationItem));
  ui.empty.hidden = ordered.length > 0;
  ui.empty.textContent = ui.repliesOnly.checked ? "No replies yet." : "Select text in the page, or Alt+click a box, to annotate it.";
}

// queued: no `wait` was armed, the agent is busy. seen: a `wait` has handed it to the agent.
const STATUS = {
  draft: ["draft", ""],
  queued: ["queued · agent busy", "queued"],
  sent: ["sent", "sent"],
  delegated: ["with a new agent", "sent"],
  seen: ["with agent ✓", "sent"],
  submitted: ["submitted ✓", "sent"],
};

function annotationItem(annotation) {
  const labels = labelIdsOf(annotation).map(labelFor);
  const orphan = annotation.anchor && !isPlaced(annotation.anchor);
  const [statusText, statusClass] = orphan ? ["not found in the page", "orphan"] : STATUS[annotation.status] ?? [annotation.status, ""];
  const where = annotation.scope === "general" ? "general" : annotation.lines ? `L${annotation.lines}` : "";

  const item = el("li", { className: `item${annotation.id === state.activeId ? " active" : ""}${annotation.scope === "general" ? " general" : ""}` });
  item.dataset.id = annotation.id;
  item.append(
    el("div", { className: "head" }, [
      el("span", { textContent: labels.map((label) => label.icon).join(""), title: labels.map((label) => label.description ?? label.name).join("\n") }),
      el("strong", { textContent: labels.map((label) => label.name).join(" · ") }),
      el("span", { className: "tag", textContent: [annotation.id, where].filter(Boolean).join(" · ") }),
      el("span", { className: `state ${statusClass}`, textContent: statusText }),
    ]),
  );
  if (annotation.anchor) item.append(el("div", { className: "excerpt", textContent: annotation.anchor.quote || "a box with no text" }));
  if (annotation.text) item.append(el("div", { className: "text", textContent: annotation.text }));
  const thread = threadFor(annotation.id);
  item.append(...thread.turns.map((turn) => turnBlock(annotation.id, turn)));
  const progress = progressNode(thread);
  if (progress) item.append(progress);

  if (annotation.status === "draft") {
    item.append(
      el("div", { className: "actions" }, [
        button("Edit", () => editAnnotation(annotation)),
        button(cardRows.get(annotation.id)?.sendNowText() ?? "Send now", () => send(annotation, { ticks: cardRows.get(annotation.id)?.ticks() })),
        Object.assign(button("▾", () => toggleCardRow(annotation)), { className: "send-more", title: "Who answers: send buttons and checkboxes" }),
        button("Delete", () => removeAnnotation(annotation)),
      ]),
    );
    if (cardRows.get(annotation.id)?.open) item.append(cardRows.get(annotation.id).node);
  }
  item.addEventListener("click", (event) => {
    if (event.target.closest("button")) return;
    activate(annotation.id, { revealInPage: true });
  });
  return item;
}

// On a draft card the send row stays folded, so a page of drafts stays short.
const cardRows = new Map();

function toggleCardRow(annotation) {
  if (!cardRows.has(annotation.id)) {
    cardRows.set(annotation.id, createSendRow({
      onButton: (sendButton, model, effort) => send(annotation, { button: sendButton, model, effort }),
      onChange: () => renderAnnotations(),
      onSaved: announceTicksKept,
    }));
  }
  const row = cardRows.get(annotation.id);
  row.open = !row.open;
  renderAnnotations();
}

const announceTicksKept = () => toast("These ticks are now this PC's default. May edit never sticks.");

function renderAgentMessages() {
  const known = new Set(state.annotations.map((annotation) => annotation.id));
  const looseThreads = [...new Set(state.replies.map(threadIdOf))].filter((id) => !known.has(id));
  ui.agent.hidden = looseThreads.length === 0;
  ui.agentList.replaceChildren(
    ...looseThreads.map((id) => {
      const thread = threadFor(id);
      const item = el("li", { className: "item" }, [...thread.turns.map((turn) => turnBlock(id, turn)), progressNode(thread)].filter(Boolean));
      item.dataset.thread = id;
      return item;
    }),
  );
}

// A reply to no annotation starts a thread of its own, named after its place in the inbox; the server knows it by the same name.
const threadIdOf = (reply) => reply.annotationId ?? `r${reply.seq}`;

function threadFor(id) {
  const annotation = state.annotations.find((candidate) => candidate.id === id);
  const replies = state.replies.filter((reply) => threadIdOf(reply) === id);
  if (!annotation && replies.length === 0) return null;
  const turns = [
    ...replies.map((reply) => ({
      by: "agent",
      thread: id,
      seq: reply.seq,
      html: reply.html,
      at: Date.parse(reply.at),
      who: reply.by,
      changed: reply.changed,
      note: reply.note,
      suggestion: state.settledSuggestions.has(reply.seq) ? undefined : reply.suggestion,
      documentChanged: reply.documentChanged && reply.seq > state.reloadedAtSeq,
    })),
    ...state.followUps.filter((followUp) => followUp.replyTo === id).map((followUp) => ({ by: "reviewer", text: followUp.text, at: followUp.at, statusText: STATUS[followUp.status]?.[0] })),
  ].sort((a, b) => a.at - b.at);
  const run = state.runs.get(id);
  const askedAt = Math.max(annotation?.askedAt ?? 0, ...turns.filter((turn) => turn.by === "reviewer").map((turn) => turn.at));
  const answeredAt = Math.max(0, ...turns.filter((turn) => turn.by === "agent").map((turn) => turn.at));
  return {
    id,
    title: annotation ? [id, annotation.lines && `L${annotation.lines}`].filter(Boolean).join(" · ") : "From the agent",
    quote: annotation?.anchor?.quote || undefined,
    comment: annotation?.text,
    turns,
    run,
    mayEdit: run?.mayEdit,
    // A run shows its own progress, and one that failed will not answer.
    awaitingSince: askedAt > answeredAt && (!run || run.state === "done") ? askedAt : null,
    pinned: isPinned(id),
  };
}

// A chat: a thread you sent into with Send now, or one the agent answered; drafts and an unanswered silent group are none.
function chatList() {
  const ids = new Set([...state.annotations.filter((annotation) => annotation.askedAt).map((annotation) => annotation.id), ...state.replies.map(threadIdOf)]);
  return [...ids].map((id) => {
    const annotation = state.annotations.find((candidate) => candidate.id === id);
    const thread = threadFor(id);
    const replies = thread.turns.filter((turn) => turn.by === "agent");
    const followUps = thread.turns.filter((turn) => turn.by === "reviewer");
    const sends = followUps.map((turn) => turn.at);
    const labels = annotation ? labelIdsOf(annotation).map(labelFor) : [];
    const firstLine = replies[0] && firstLineOf(replies[0].html);
    return {
      id,
      icons: labels.map((label) => label.icon).join(""),
      // 🤖 already says who started it, so the agent's own thread shows what it said.
      text: annotation?.text || thread.quote || firstLine || "From the agent",
      comment: annotation?.text,
      quote: thread.quote,
      lines: annotation?.lines,
      lastSendAt: Math.max(annotation?.askedAt ?? 0, ...sends),
      // A silent group's send does not count as coming back, but the hover still says when it went.
      lastSentAt: Math.max(annotation?.sentAt ?? annotation?.askedAt ?? 0, ...sends),
      firstReplyAt: replies[0]?.at,
      lastReplyAt: replies.at(-1)?.at,
      firstLine,
      lastFollowUp: followUps.length ? { text: followUps.at(-1).text, at: followUps.at(-1).at } : null,
      lastReply: replies.length ? { html: replies.at(-1).html, at: replies.at(-1).at } : null,
      startedByAgent: !annotation?.askedAt,
      waiting: !!thread.awaitingSince || thread.run?.state === "waiting" || thread.run?.state === "answering",
      mayEdit: !!thread.mayEdit,
    };
  });
}

function firstLineOf(html) {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  return holder.textContent.trim().split(/\n/)[0].slice(0, 80);
}

// What a reply offers wherever it shows: a run's suggested rewrite, and a way to see what it did to the page.
function replyExtras(turn) {
  const extras = [];
  if (turn.suggestion) {
    extras.push(
      el("div", { className: "reply-suggestion" }, [
        el("p", { textContent: turn.suggestion }),
        el("div", { className: "reply-actions" }, [button("Use", () => useSuggestion(turn)), button("Dismiss", () => settleSuggestion(turn))]),
      ]),
    );
  }
  if (turn.documentChanged) {
    extras.push(
      el("div", { className: "reply-actions" }, [
        Object.assign(button("↻ Show the edit", () => api.reloadDocument()), { className: "reply-reload", title: "Re-read the file and reload the page in place; your drafts stay" }),
      ]),
    );
  }
  return extras;
}

function settleSuggestion(turn) {
  state.settledSuggestions.add(turn.seq);
  save();
  render();
}

function useSuggestion(turn) {
  const annotation = state.annotations.find((candidate) => candidate.id === turn.thread);
  const now = Date.now();
  state.annotations.push({ id: `a${state.nextId++}`, label: "change", labels: ["change"], text: turn.suggestion, scope: annotation?.scope ?? "general", anchor: annotation?.anchor ?? null, viewport: annotation?.viewport, status: "draft", createdAt: now, editedAt: now });
  settleSuggestion(turn);
}

function turnBlock(threadId, turn) {
  const block = turnNode(turn);
  if (turn.by === "agent") {
    block.append(
      el("div", { className: "reply-actions" }, [
        button("Reply", () => openThreadPanel(threadId, { reply: true })),
        Object.assign(button("⤢", () => openThreadPanel(threadId)), { className: "expand", title: "Open the whole thread in the large panel · or double-click the card" }),
      ]),
    );
  }
  return block;
}

async function sendFollowUp(replyTo, { text, spokenRanges, alternatives }) {
  const followUp = { id: `a${state.nextId++}`, replyTo, text, spokenRanges, alternatives, at: Date.now() };
  const scope = state.annotations.find((annotation) => annotation.id === replyTo)?.scope ?? "general";
  try {
    const accepted = await api.postEvent({ kind: "send", mode: "reply", annotations: [{ id: followUp.id, replyTo, text, scope, skills: skillsNamedIn(text).length ? skillsNamedIn(text) : undefined, ...spokenOnWire(followUp) }] });
    followUp.status = accepted.delegated ? "delegated" : accepted.agentListening ? "sent" : "queued";
    state.followUps.push(followUp);
    save();
    render();
    toast(`Sent — the answer will appear in the thread.${busyNote(accepted)}`);
    return true;
  } catch (error) {
    toast(error.message, true);
    return false;
  }
}

const spokenOnWire = ({ spokenRanges, alternatives }) => ({
  spokenRanges: spokenRanges?.length ? spokenRanges : undefined,
  alternatives: alternatives?.length ? alternatives : undefined,
});

function renderSubmit() {
  const draftCount = state.annotations.filter((annotation) => annotation.status === "draft").length;
  ui.sendDrafts.disabled = draftCount === 0 || state.sending;
  ui.sendDrafts.textContent = `Send drafts (${draftCount})`;
  const hasNotes = state.annotations.length > 0;
  const runningCount = [...state.runs.values()].filter((run) => run.state === "waiting" || run.state === "answering").length;
  ui.runsWarning.hidden = runningCount === 0;
  ui.runsWarning.textContent = `${runningCount} run${runningCount === 1 ? "" : "s"} still answering — Submit cancels them`;
  ui.submit.disabled = ui.applySilent.disabled = state.sending;
  ui.submit.textContent = hasNotes ? "Apply & review" : "Approve";
  ui.submit.title = hasNotes ? DECISIONS["apply-review"].title : DECISIONS.approve.title;
  ui.applySilent.hidden = !hasNotes;
}

/** @param revealInPage the frame scrolls the annotation into the middle and marks it strongly, as a card's click asks. */
function activate(id, { revealInPage = false, scrollList = false } = {}) {
  // Re-rendering an already active card would drop the word a double-click just selected in it.
  if (state.activeId !== id) {
    state.activeId = id;
    render();
  }
  const item = ui.annotationList.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (scrollList) item?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (revealInPage) toFrame("focus", { id });
}

const SCOPE_NAMES = { pc: "this PC", session: "this session", document: "this document" };

function openPopover(draft) {
  state.draft = { ...draft, viewport: draft.viewport ?? state.frame.width };
  const general = draft.scope === "general";
  ui.popover.classList.toggle("general", general);
  namePopupKeys();
  renderDraftChips();
  popupBox.sources.load(draft);
  remembering.clear();
  popupRow.reset();
  ui.popover.hidden = false;
  placePopup(general ? "general" : "inText");
  syncOutline();
  // Opened before the focus moves in: the focus may carry dictation here, and opening stops whatever is listening.
  onBoxOpened(popupBox);
  ui.popText.focus();
}

function namePopupKeys() {
  if (!state.draft) return;
  const keys = [[keyOf("comment.add"), "adds"], [keyOf("comment.sendNow"), "sends now"], [keyOf("skills.open"), "skills"], [canDictate() && keyOf("dictation.toggle"), "dictates"]].filter(([key]) => key);
  ui.popText.placeholder = [state.draft.scope === "general" ? "Comment on the whole page" : "Comment", keys.map(([key, does]) => `${key} ${does}`).join(", ")].filter(Boolean).join(" — ");
}

function renderDraftChips() {
  renderChips(ui.popLabels, usableLabels(state.draft.scope, state.draft.labels), {
    onPick: (id) => selectLabels([id]),
    onToggle: (id) => {
      const picked = state.draft.labels;
      if (!picked.includes(id)) selectLabels([...picked, id]);
      else if (picked.length > 1) selectLabels(picked.filter((existing) => existing !== id));
    },
    onTag: (label) => {
      insertTag(ui.popText, label);
      noteInserted(popupBox);
    },
    onCommit: () => commitDraft({ sendNow: false }),
    // An open label (📂) finds what a passage points at; HTML's own list has none yet.
    onOpen: () => toast("Opening what a passage points at is not on HTML pages yet.", true),
  });
  selectLabels(state.draft.labels.filter((id) => usableLabels(state.draft.scope, state.draft.labels).some((label) => label.id === id)));
}

function selectLabels(ids) {
  if (!state.draft) return;
  state.draft.labels = ids.length ? ids : defaultLabels(state.draft.scope);
  markChips(ui.popLabels, state.draft.labels);
}

function closePopover() {
  stopDictation(popupBox);
  ui.fixSuggestion.hidden = true;
  remembering.clear();
  state.draft = null;
  ui.popover.hidden = true;
  // Always, not only after a pick: outline null also drops the selection the popup was opened on.
  state.frame.outlined = null;
  toFrame("outline", { srcStart: null });
}

async function commitDraft({ sendNow, button: sendButton = null, model = null, effort = null }) {
  const draft = state.draft;
  if (!draft) return;
  const { text, spokenRanges, alternatives } = popupBox.sources.read();
  const now = Date.now();
  const fields = { label: draft.labels[0], labels: draft.labels, text, anchor: draft.anchor, viewport: draft.viewport, spokenRanges, alternatives, skills: skillsNamedIn(text), editedAt: now };
  let annotation = state.annotations.find((existing) => existing.id === draft.editingId);
  if (annotation) Object.assign(annotation, fields);
  else {
    annotation = { id: `a${state.nextId++}`, scope: draft.scope, status: "draft", createdAt: now, ...fields };
    state.annotations.push(annotation);
  }
  state.lastLabels = draft.labels;
  closePopover();
  state.activeId = annotation.id;
  save();
  render();
  if (sendNow) await send(annotation, sendButton ? { button: sendButton, model, effort } : { ticks: popupRow.ticks() });
}

function editAnnotation(annotation) {
  openPopover({
    editingId: annotation.id,
    scope: annotation.scope,
    anchor: annotation.anchor,
    viewport: annotation.viewport,
    labels: labelIdsOf(annotation),
    text: annotation.text,
    spokenRanges: annotation.spokenRanges,
    alternatives: annotation.alternatives,
  });
}

function removeAnnotation(annotation) {
  state.annotations = state.annotations.filter((existing) => existing !== annotation);
  save();
  render();
}

// An anchor lost to a new version goes with null offsets: by its quote alone, with no place in a file it no longer matches.
function toWire(annotation) {
  const labels = labelIdsOf(annotation);
  return {
    id: annotation.id,
    label: labels[0],
    labels,
    text: annotation.text,
    scope: annotation.scope,
    anchor: annotation.anchor,
    skills: annotation.skills?.length ? annotation.skills : undefined,
    ...spokenOnWire(annotation),
    html: annotation.viewport ? { viewport: annotation.viewport } : undefined,
  };
}

function applyLocated(located) {
  for (const { id, lines } of located ?? []) {
    const annotation = state.annotations.find((existing) => existing.id === id);
    if (annotation && lines) annotation.lines = lines;
  }
}

// A second press while an annotation is on its way would send it twice.
const inFlight = new Set();

// "reply": one annotation, answered in the page. "silent": a coherent group for the agent to work, no answer expected.
async function sendMidRead(annotations, mode, agent) {
  if (annotations.some((annotation) => inFlight.has(annotation.id))) return false;
  for (const annotation of annotations) inFlight.add(annotation.id);
  state.sending = true;
  renderSubmit();
  try {
    const accepted = await api.postEvent({ kind: "send", mode, annotations: annotations.map(toWire), agent });
    for (const annotation of annotations) {
      annotation.status = accepted.delegated ? "delegated" : accepted.agentListening ? "sent" : "queued";
      annotation.sentAt = Date.now();
      if (mode === "reply") annotation.askedAt = annotation.sentAt;
    }
    applyLocated(accepted.located);
    save();
    render();
    return accepted;
  } catch (error) {
    toast(error.message, true);
    return false;
  } finally {
    for (const annotation of annotations) inFlight.delete(annotation.id);
    state.sending = inFlight.size > 0;
    renderSubmit();
  }
}

const busyNote = (accepted) => (accepted.agentListening ? "" : " The agent is busy — it's queued and will be picked up next.");

/** @param how { button, model, effort } for a send button, { ticks } for the checkboxes; neither is the session. */
async function send(annotation, { button: sendButton, model, effort, ticks } = {}) {
  const agent = sendButton ? { button: sendButton.id, model, effort } : ticks ?? undefined;
  const accepted = await sendMidRead([annotation], "reply", agent);
  if (accepted) toast(accepted.delegated ? `Sent ${annotation.id} — a separate run answers under it.` : `Sent ${annotation.id} — the reply will appear under it.${busyNote(accepted)}`);
}

async function sendDrafts() {
  const drafts = state.annotations.filter((annotation) => annotation.status === "draft");
  const accepted = drafts.length && (await sendMidRead(drafts, "silent"));
  if (accepted) toast(`Sent ${drafts.length} annotation(s) as one group.${busyNote(accepted)}`);
}

const DECISIONS = {
  approve: { title: "Nothing to change — finish the review", outcome: "Approved." },
  "apply-review": {
    title: "Finish: the agent applies your notes and opens the revised version for another round",
    outcome: "The agent applies your notes, then opens the revised version in a new tab.",
  },
  "apply-silent": {
    title: "Finish: the agent applies your notes, no further review",
    outcome: "The agent applies your notes and reports in the chat — no further review round.",
  },
};

async function submit(decision) {
  const batch = state.annotations.filter((annotation) => annotation.status === "draft");
  ui.submit.disabled = ui.applySilent.disabled = true;
  try {
    await api.postEvent({ kind: "submit", decision, annotations: batch.map(toWire) });
    endReview(DECISIONS[decision].outcome);
  } catch (error) {
    toast(error.message, true);
    renderSubmit();
  }
}

// Submit is the deliberate end of a review: the page closes itself. Closing the tab without it is an abort.
function endReview(outcome) {
  state.ended = true;
  api.stopInbox();
  forget();
  window.close();
  document.body.replaceChildren(
    el("main", { className: "ended" }, [
      el("h1", { textContent: "Review submitted" }),
      el("p", { textContent: outcome }),
      el("p", { className: "muted", textContent: "The agent takes it from here in the chat. You can close this tab." }),
    ]),
  );
  document.title = `${titlePrefix()}Submitted — ${state.view.fileName}`;
}

async function onInbox(messages, isReplay) {
  let shouldReload = false;
  let settingsChanged = false;
  let labelsChanged = false;
  for (const message of messages) {
    if (message.kind === "reload") {
      shouldReload = true;
      state.reloadedAtSeq = message.seq;
    }
    else if (message.kind === "run") noteRun(message);
    else if (message.kind === "buttons") await refreshButtons();
    else if (message.kind === "delivered") markSeen(message.annotationIds);
    else if (message.kind === "labels") labelsChanged = true;
    else if (message.kind === "setting") settingsChanged = true;
    else if (message.kind === "fix" && !isReplay) offerFix(message);
    else if (message.kind === "notice" && !isReplay) toast(message.text, true);
    else if (message.kind === "reply" && !state.replies.some((reply) => reply.seq === message.seq)) state.replies.push(message);
  }
  if (shouldReload) await loadDocument({ first: false, replayed: isReplay });
  if (labelsChanged) await refreshLabels();
  // A replay after a reconnect may hold changes made meanwhile: they apply quietly.
  for (const key of settingsChanged ? await reloadPreferences() : []) {
    const message = showChangedByAgent(key);
    if (message && !isReplay) toast(message);
  }
  render();
  if (isReplay) return;
  for (const message of messages.filter((m) => m.kind === "reply")) {
    const id = CSS.escape(threadIdOf(message));
    const item = ui.annotationList.querySelector(`[data-id="${id}"]`) ?? ui.agentList.querySelector(`[data-thread="${id}"]`);
    item?.classList.add("flash");
    item?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  if (messages.some((m) => m.kind === "reply")) toast("The agent replied.");
  if (shouldReload) toast("The page or a file it loads changed on disk, and the page reloaded.");
}

function catchUp() {
  state.caughtUp = true;
  renderChats(chatList());
}

function noteRun({ annotationId: thread, runState, by, error, at, mayEdit }) {
  const known = state.runs.get(thread);
  state.runs.set(thread, { thread, state: runState, by, error, since: runState === "answering" ? Date.parse(at) : known?.since ?? Date.parse(at), mayEdit: mayEdit ?? known?.mayEdit });
}

async function refreshButtons() {
  try {
    setSendButtons(await api.fetchButtons());
  } catch {
    setSendButtons([]);
  }
}

async function refreshLabels() {
  try {
    setLabels(await api.fetchLabels());
  } catch {
    setLabels(null);
  }
  rebuildHotkeys();
  if (state.draft) renderDraftChips();
}

function markSeen(ids) {
  for (const annotation of [...state.annotations, ...state.followUps]) if (ids?.includes(annotation.id) && annotation.status !== "draft") annotation.status = "seen";
  save();
}

/** @param why while up: a page error, which turns the dot amber. */
function onLink(up, why) {
  ui.link.className = `link ${up ? (why ? "page-error" : "up") : "down"}`;
  ui.link.title = why ?? "connected to edit-md";
}

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function button(text, onClick) {
  return el("button", { type: "button", textContent: text, onclick: onClick });
}

let toastTimer;
function toast(text, isError = false) {
  ui.banner.textContent = text;
  ui.banner.title = text;
  ui.banner.style.background = isError ? "var(--bad)" : "";
  ui.banner.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (ui.banner.hidden = true), isError ? 6000 : 3500);
}

ui.popover.addEventListener("submit", (event) => {
  event.preventDefault();
  commitDraft({ sendNow: false });
});
// ✨ Fix: the agent corrects misheard words against the page and suggests the text back; it never overwrites what is typed.
async function askForFix() {
  const draft = state.draft;
  const { text, spokenRanges, alternatives } = popupBox.sources.read();
  if (!draft || !text) return;
  const fixId = (draft.fixId = `f${state.nextFix++}`);
  const labels = draft.labels;
  ui.fixSuggestion.hidden = false;
  ui.fixSuggestion.classList.add("waiting");
  const localTranscript = await heardByLocal();
  if (state.draft !== draft || draft.fixId !== fixId) return;
  // Local's words where they differ from the text reach the agent as `maybe`, like Chrome's own other guesses.
  const guesses = localTranscript ? [...alternatives, { phrase: text, others: [localTranscript] }] : alternatives;
  const request = { id: fixId, label: labels[0], labels, text, scope: draft.scope, anchor: draft.anchor, ...spokenOnWire({ spokenRanges, alternatives: guesses }), localTranscript: localTranscript ?? undefined };
  try {
    const accepted = await api.postEvent({ kind: "fix", fixId, annotations: [request] });
    ui.fixText.textContent = accepted.agentListening ? "Asking the agent…" : "The agent is busy; its suggestion comes when it is free.";
  } catch (error) {
    ui.fixSuggestion.hidden = true;
    toast(error.message, true);
  }
}

/** With ⚙ "Fix with Local's transcript too", Local transcribes the comment's kept sound only now; a failure leaves the fix to Chrome's text alone. */
async function heardByLocal() {
  if (!keptForLocal(popupBox)) return null;
  ui.fixText.textContent = "Local is transcribing what you said…";
  try {
    return (await localTranscriptOf(popupBox)) || null;
  } catch (error) {
    toast(error.message, true);
    return null;
  }
}

function offerFix(message) {
  if (state.draft?.fixId !== message.fixId) return;
  ui.fixSuggestion.classList.remove("waiting");
  ui.fixSuggestion.hidden = false;
  ui.fixText.textContent = message.text;
}

ui.fix.addEventListener("click", askForFix);

ui.popover.addEventListener("click", (event) => {
  const actor = event.target.closest("[data-act]");
  const act = actor?.dataset.act;
  if (act === "fix-use") {
    // The agent checked it and the reviewer accepted it: nothing misheard is left, and what it corrected may be worth remembering.
    const suggested = ui.fixText.textContent;
    const corrected = popupBox.sources.replacedBy(suggested);
    popupBox.sources.load({ text: suggested });
    remembering.offer(corrected);
    ui.fixSuggestion.hidden = true;
    ui.popText.focus();
  }
  if (act === "fix-dismiss") ui.fixSuggestion.hidden = true;
  if (act === "cancel") closePopover();
  if (act === "send") commitDraft({ sendNow: true });
  if (act === "keep") {
    keepPopupBox(actor.dataset.scope);
    toast(`This kind of comment opens here for ${SCOPE_NAMES[actor.dataset.scope]}.`);
  }
  if (act === "reset") {
    resetPopupBox();
    toast("Back to the default place.");
  }
});
// The comment box takes focus as soon as a selection in the frame ends; Ctrl+C must still copy the selected words, not the empty box.
// Words selected in the review page itself, a reply say, copy as they are.
document.addEventListener("copy", (event) => {
  const field = ui.popText;
  if (document.activeElement === field && field.selectionStart !== field.selectionEnd) return;
  const quote = state.draft?.scope === "span" && state.draft.anchor?.quote;
  if (!quote || !getSelection().isCollapsed) return;
  event.clipboardData.setData("text/plain", quote);
  event.preventDefault();
});

ui.popover.addEventListener("keydown", (event) => {
  const sendNow = pressed(event, "comment.sendNow");
  if (sendNow || pressed(event, "comment.add")) {
    event.preventDefault();
    commitDraft({ sendNow });
  }
});

// Esc closes the topmost thing, one at a time.
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || closeSkillPicker() || closeChatsMenu()) return;
  if (!ui.popover.hidden) {
    if (!closePlaceMenu()) closePopover();
  } else closeThreadView();
});

// The popup holds the focus, so Alt+↑↓←→ land here, not in the frame where they travel the pick: they go on to the bridge.
document.addEventListener("keydown", (event) => {
  const step = TRAVEL_KEYS[event.key];
  if (!step || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || ui.popover.hidden || state.draft?.scope !== "block") return;
  event.preventDefault();
  syncOutline();
  toFrame("travel", { step });
});

// Alt with a label's digit picks it in the open popup, and again drops it, as on the Markdown page; there is no label stamp here.
document.addEventListener("keydown", (event) => {
  const digit = /^Digit([1-9])$/.exec(event.code)?.[1];
  if (!digit || !event.altKey || event.ctrlKey || ui.popover.hidden || !state.draft || document.activeElement === replyBox.textarea) return;
  const label = labelOnDigit(digit);
  if (!label || !usableLabels(state.draft.scope).includes(label)) return;
  event.preventDefault();
  const picked = state.draft.labels;
  selectLabels(picked.includes(label.id) ? picked.filter((id) => id !== label.id) : [label.id]);
});

// Alt alone would put the focus on the browser's menu when it goes up, and Alt is held to pick and travel.
for (const type of ["keydown", "keyup"]) {
  document.addEventListener(type, (event) => {
    if (event.key === "Alt") event.preventDefault();
  });
}

ui.file.addEventListener("click", showInFolder);
const openGeneral = () => openPopover({ scope: "general", anchor: null, labels: defaultLabels("general"), text: "" });
ui.general.addEventListener("click", openGeneral);
document.addEventListener("keydown", (event) => {
  if (!pressed(event, "comment.general")) return;
  event.preventDefault();
  openGeneral();
});
nameGeneralKey();
ui.submit.addEventListener("click", () => submit(state.annotations.length ? "apply-review" : "approve"));
ui.applySilent.addEventListener("click", () => submit("apply-silent"));
ui.sendDrafts.addEventListener("click", sendDrafts);

// The pane's own controls, ⚙ and the agent change the same settings; each change shows here.
ui.order.value = preference("annotations.order", "document");
ui.order.addEventListener("change", () => savePreference("pc", "annotations.order", ui.order.value));
onPreferenceChange("annotations.order", (order) => {
  ui.order.value = order;
  renderAnnotations();
});
const popupRow = createSendRow({
  onButton: (sendButton, model, effort) => commitDraft({ sendNow: true, button: sendButton, model, effort }),
  onChange: (row) => {
    ui.popupSend.textContent = row.sendNowText();
  },
  onSaved: announceTicksKept,
});
ui.sendSlot.append(popupRow.node);
// A double-click on a card's background opens its chat, as ⤢ does; on a word it only selects the word.
// Chrome selects the nearest word even from a padding or the empty end of a line, so the background is told by where the
// point lies — on a line's run of text or not — never by the selection.
function isOnRunOfText(element, x, y) {
  const run = document.createRange();
  return [...element.childNodes].some((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) return false;
    run.selectNodeContents(node);
    return [...run.getClientRects()].some((line) => x >= line.left && x <= line.right && y >= line.top && y <= line.bottom);
  });
}
for (const [list, threadIdOfItem] of [[ui.annotationList, (item) => item.dataset.id], [ui.agentList, (item) => item.dataset.thread]]) {
  list.addEventListener("dblclick", (event) => {
    const item = event.target.closest("li.item");
    if (!item || event.target.closest("button, input, textarea, select, a")) return;
    const hitText = isOnRunOfText(event.target, event.clientX, event.clientY);
    const threadId = threadIdOfItem(item);
    if ((hitText && !getSelection().isCollapsed) || !state.replies.some((reply) => threadIdOf(reply) === threadId)) return;
    getSelection().removeAllRanges();
    openThreadPanel(threadId);
  });
}
function showCompact(compact) {
  ui.compact.checked = compact;
  ui.annotationList.classList.toggle("compact", compact);
}
showCompact(preference("annotations.compact", false));
ui.compact.addEventListener("change", () => savePreference("pc", "annotations.compact", ui.compact.checked));
onPreferenceChange("annotations.compact", showCompact);
// The review's chrome only: the reviewed page keeps its own look in the frame.
function showTheme() {
  const theme = preference("look.theme", "system");
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}
onPreferenceChange("look.theme", () => {
  showTheme();
  showCodeTheme();
});
onSystemThemeChange(showCodeTheme);
onPreferenceChange("look.codeTheme", showCodeTheme);
// Another highlighter paints the code in the replies anew: in the panes, the thread views and the chips' hover cards.
onPreferenceChange("look.codeHighlighter", async () => {
  unpaintCode(document.body);
  await paintCode(document.body);
});
onPreferenceChange("bar.fullPath", () => showFileName());
ui.repliesOnly.checked = preference("annotations.repliesOnly", false);
ui.repliesOnly.addEventListener("change", () => savePreference("pc", "annotations.repliesOnly", ui.repliesOnly.checked));
onPreferenceChange("annotations.repliesOnly", (repliesOnly) => {
  ui.repliesOnly.checked = repliesOnly;
  renderAnnotations();
});
bindSettings({
  onPopupReset: () => toast("Kept popup positions are reset."),
  onAsk: (labelId) => openPopover({ scope: "general", anchor: null, labels: [labelId], text: "" }),
});
bindThreads({
  threadFor,
  sendFollowUp,
  replyExtras,
  cancelRun: (thread) => api.cancelRun(thread),
  onOpened: noteOpened,
  onClosed: noteClosed,
  togglePin,
  onPlaceKept: (scope) => toast(`The thread panel opens here for ${SCOPE_NAMES[scope]}.`),
  onPlaceReset: () => toast("Back to the default place."),
  toast,
});
bindChats({ open: (id) => openThreadPanel(id), changed: save });
bindMic({ boxes: [popupBox, replyBox], onProblem: (text) => toast(text, true) });
bindSkillPicker({
  boxes: [popupBox, replyBox],
  fetchSkills: api.fetchSkills,
  runIsBlank: () => {
    const ticks = popupBox.isOpen() ? popupRow.ticks() : null;
    return !!ticks && !ticks.repo;
  },
  onInserted: (box) => noteInserted(box),
});

await refreshLabels();
await refreshButtons();
await loadSkills();
try {
  await loadDocument({ first: true });
  if (state.view.submitted) endReview("This review was already submitted.");
  else api.pollInbox(onInbox, onLink, catchUp);
} catch (error) {
  ui.frame.replaceWith(el("p", { className: "load-error", textContent: error.message }));
  onLink(false, error.message);
}
