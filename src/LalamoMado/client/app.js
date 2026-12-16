import { TextIndex, describe, resolve, findQuote } from "./anchor.js";
import * as api from "./api.js";
import { onSystemThemeChange, redrawDiagrams, renderDiagrams } from "./diagrams.js";
import { paintCode, showCodeTheme, unpaintCode, withCodeColoursInline } from "./code.js";
import { rebuildOutline, renderOutlineBadges, markCurrentSection } from "./outline.js";
import { bindChanges, setChanges, paintChangeMarks } from "./changes.js";
import { restorePaneWidths } from "./panes.js";
import { loadPreferences, onPreferenceChange, preference, reloadPreferences, savePreference } from "./prefs.js";
import { placePopup, keepPopupBox, resetPopupBox, keepSelectionInView, closePlaceMenu } from "./popup.js";
import { bindSettings, showChangedByAgent } from "./settings.js";
import { altOnly, blockAt, enclosingBlock } from "./blocks.js";
import { bindMic, canDictate, keptForLocal, localTranscriptOf, onBoxOpened, stopDictation, noteInserted } from "./mic.js";
import { bindHotkeys, keyOf, onHotkeysChange, pressed, rebuildHotkeys, withKey } from "./hotkeys.js";
import { armedLabel, bindStamps, closePalette, dropPick, syncStamping, stamping } from "./stamp.js";
import { createSendRow, setSendButtons } from "./sendrow.js";
import { bindSkillPicker, closeSkillPicker, loadSkills, skillsNamedIn } from "./skills.js";
import { bindRemembering } from "./remember.js";
import { trackSources } from "./spoken.js";
import { bindThreads, closeThreadView, openThreadCard, openThreadPanel, progressNode, refreshThreadViews, replyBox, threadPanelOpen, turnNode } from "./thread.js";
import { bindMarks, applyMarkMessage, locateMarks, markAt, markHighlights, paintMarkTicks, markCount } from "./marks.js";
import { bindChats, chatActivity, closeChatsMenu, isPinned, isUnread, noteClosed, noteOpened, renderChats, restoreChats, savedChats, togglePin } from "./chats.js";
import { bindOverview, closeOverview, nameOverviewKey, refreshOverview } from "./overview.js";
import { prepareLinks, linkPaths, unlinkPaths } from "./links.js";
import { bindShow, showTarget } from "./show.js";
import { setLabels, allLabels, labelFor, labelIdsOf, highlightOf, highlightNames, renderChips, markChips, insertTag } from "./labels.js";
import { decorateSeals, defaultFlavour, wordDiffNodes } from "./seal.js";

const $ = (selector) => document.querySelector(selector);
const ui = {
  doc: $("#doc"),
  page: $("#page"),
  savedAt: $("#saved-at"),
  build: $("#build"),
  marks: $("#marks"),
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
  sealRow: $("#popover .seal-row"),
  submit: $("#submit"),
  applySilent: $("#apply-silent"),
  sendDrafts: $("#send-drafts"),
  general: $("#general"),
  seek: $("#seek"),
  file: $("#file"),
  repoIcon: $("#repo-icon"),
  link: $("#link"),
  banner: $("#banner"),
  outlineToggle: $("#outline-toggle"),
  order: $("#order"),
  repliesOnly: $("#replies-only"),
  compact: $("#compact"),
  sendSlot: $("#popover .send-slot"),
  popupSend: $('#popover [data-act="send"]'),
  runsWarning: $("#runs-warning"),
};
const popupBox = { textarea: ui.popText, mic: ui.mic, language: ui.micLanguage, skillsButton: $("#popover .skills-toggle"), isOpen: () => !ui.popover.hidden, sources: trackSources(ui.popText, { changed: matchFlavourToDictation }) };
const remembering = bindRemembering({ field: ui.popText, sources: popupBox.sources, list: $("#popover .remember"), onRemembered: (message) => toast(message), onProblem: (message) => toast(message, true) });

const state = {
  view: null,
  index: null,
  annotations: [],
  located: new Map(),
  replies: [],
  // The reviewer's follow-ups in a thread: not annotations of their own, so no card, no badge, nothing for Submit.
  followUps: [],
  // Separate runs by thread, as the inbox reports them.
  runs: new Map(),
  // Suggestions the reviewer used or dismissed, by their reply's place in the inbox.
  settledSuggestions: new Set(),
  // The inbox's place of the last re-render from disk: edits before it have been seen.
  reloadedAtSeq: 0,
  // The inbox has replayed what came before this page load: until then the chat strip would not see every chat.
  caughtUp: false,
  // Submitted: what the page kept is forgotten, and nothing may write it back.
  ended: false,
  sending: false,
  nextId: 1,
  nextFix: 1,
  nextFind: 1,
  activeId: null,
  draft: null,
  lastLabels: [],
};

await loadPreferences();
showTheme();
showCodeTheme();
bindHotkeys();
const nameGeneralKey = () => (ui.general.title = withKey("A comment on the document as a whole", "comment.general"));
onHotkeysChange(() => {
  namePopupKeys();
  nameGeneralKey();
  nameOverviewKey();
  if (state.draft) renderDraftChips();
});
restorePaneWidths();

// Per server instance + doc; a restarted server starts clean.
const storageKey = () => `edit-md:${state.view.instance}:${api.docId}`;

function save() {
  if (state.ended) return;
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ annotations: state.annotations, followUps: state.followUps, settledSuggestions: [...state.settledSuggestions], nextId: state.nextId, chats: savedChats() }));
  } catch {}
}

function forget() {
  try {
    localStorage.removeItem(storageKey());
  } catch {}
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? "null");
    if (!saved) return;
    state.annotations = saved.annotations ?? [];
    state.followUps = saved.followUps ?? [];
    state.settledSuggestions = new Set(saved.settledSuggestions ?? []);
    state.nextId = saved.nextId ?? state.annotations.length + 1;
    restoreChats(saved.chats);
  } catch {}
}

function showSavedAt(savedAt) {
  const time = savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const savedToday = savedAt.toDateString() === new Date().toDateString();
  ui.savedAt.textContent = savedToday ?`saved ${time}` : `saved ${savedAt.toLocaleDateString([], { day: "numeric", month: "short" })} ${time}`;
  ui.savedAt.title = `This tab shows the file as saved at ${savedAt.toLocaleString()}. A tab showing a later time holds a newer version.`;
  ui.savedAt.hidden = false;
}

const isDevBuild = () => state.view.channel === "dev";

function showBuild(view) {
  ui.build.hidden = !isDevBuild();
  ui.build.title = `The dev build of edit-md, ${view.commit ? `built from ${view.commit}` : "a local build"} — not the released one. /edit-md-dev drives it; /edit-md drives the release.`;
}

async function loadDocument({ first }) {
  const view = await api.fetchDocument();
  if (!first && view.hash === state.view.hash) return;
  state.view = view;
  showFileName();
  ui.file.title = `${view.path}
Click: show it in its folder`;
  showSavedAt(new Date(view.savedAt));
  showBuild(view);
  showRepo(view);
  document.title = `${titlePrefix()}${view.fileName} — edit-md`;
  ui.doc.innerHTML = view.html;
  prepareLinks(ui.doc);
  if (preference("links.paths", true)) linkPaths(ui.doc, view.paths);
  if (first) restore();
  setChanges(view.changes ?? []);
  reindex();
  // Diagrams and painted code arrive later and change the text nodes; re-anchoring is just another harmless re-render.
  renderDiagrams(ui.doc).then(() => ui.doc.querySelector("pre.mermaid") && reindex());
  paintCode(ui.doc).then((painted) => painted && reindex());
  decorateSeals(ui.doc, { onSayAnew: sayAnew, onDelete: deleteSeal, onRestore: restoreSeal });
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

/** @param link null for the document's own path, shown in its folder. @param reveal Ctrl+click or Shift+click: shown in its folder instead of opened. */
async function openPath(link, reveal = false) {
  try {
    const opened = await api.openPath(link?.getAttribute("href") ?? null, link?.textContent.trim(), reveal);
    if (opened.problems) toast(`Opened, but a config file was not read: ${opened.problems.join("; ")}`, true);
    else if (opened.alreadyOpen) toast(`${fileNameOf(opened.path)} is already open in its own tab.`);
    else if (opened.url) window.open(opened.url, "_blank");
    else toast(OPENED[opened.way](fileNameOf(opened.path)));
  } catch (error) {
    toast(error.message, true);
  }
}

const fileNameOf = (path) => path.split(/[\\/]/).pop();
const OPENED = {
  review: (name) => `Opened ${name} for review in a new tab.`,
  folder: (name) => `Opened the folder ${name}.`,
  reveal: (name) => `Showed ${name} in its folder.`,
  program: (name) => `Opened ${name} in its program.`,
  default: (name) => `Opened ${name} in its app.`,
};

function reindex() {
  state.index = new TextIndex(ui.doc);
  locateMarks(state.index);
  rebuildOutline(ui.doc, state.index);
  relocate();
  render();
}

// Re-resolve every anchor against the current render; this is what makes any re-render harmless.
function relocate() {
  state.located.clear();
  for (const annotation of state.annotations) {
    if (!annotation.anchor) continue;
    const hit = resolve(state.index, annotation.anchor);
    if (hit) state.located.set(annotation.id, { ...hit, range: state.index.range(hit.start, hit.end) });
  }
  for (const reply of state.replies) {
    const hit = reply.quote ? findQuote(state.index, reply.quote) : null;
    reply.located = hit && { ...hit, range: state.index.range(hit.start, hit.end) };
  }
}

function sourceBlock(range) {
  const blocks = [closestBlock(range.startContainer), closestBlock(range.endContainer)].filter(Boolean);
  if (blocks.length === 0) {
    blocks.push(...[...ui.doc.querySelectorAll("[data-src-start]")].filter((block) => range.intersectsNode(block)));
  }
  if (blocks.length === 0) return {};
  return {
    srcStart: Math.min(...blocks.map((block) => Number(block.dataset.srcStart))),
    srcEnd: Math.max(...blocks.map((block) => Number(block.dataset.srcEnd))),
  };
}

function closestBlock(node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  return element?.closest("#doc [data-src-start]") ?? null;
}

// A picked block's range starts and ends in its own text, so the block is what holds both ends.
function sourceOfBlockRange(range) {
  const { commonAncestorContainer: holder } = range;
  const block = blockAt(holder.nodeType === Node.ELEMENT_NODE ? holder : holder.parentElement);
  return block ? sourceOf(block) : {};
}

const sourceOf = (block) => ({ srcStart: Number(block.dataset.srcStart), srcEnd: Number(block.dataset.srcEnd) });

function blockSpan(block) {
  const { text } = state.index;
  let start = state.index.offsetOf(block, 0);
  let end = state.index.offsetOf(block, block.childNodes.length);
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  return { start, end };
}

const blockAnchor = (block, { start, end }) => ({ ...describe(state.index, start, end), ...sourceOf(block) });

// CSS Custom Highlight API, no DOM surgery.
let paintedNames = [];
function paint() {
  if (!window.CSS?.highlights) return;
  const rangesByHighlight = { anno: [], "anno-remove": [], "anno-good": [], agent: [], pending: [], "anno-active": [] };
  for (const name of highlightNames()) rangesByHighlight[name] = [];
  for (const annotation of state.annotations) {
    const at = state.located.get(annotation.id);
    if (!at || at.start === at.end) continue;
    const name = annotation.id === state.activeId ? "anno-active" : highlightOf(labelIdsOf(annotation));
    (rangesByHighlight[name] ??= []).push(at.range);
  }
  for (const reply of state.replies) if (reply.located) rangesByHighlight.agent.push(reply.located.range);
  if (state.draft?.range && !state.draft.range.collapsed) rangesByHighlight.pending.push(state.draft.range);
  // The agent's marks sit under the reviewer's annotations; only the focused one rises above them.
  const priorities = { "anno-active": 2, pending: 2 };
  for (const { name, priority, ranges } of markHighlights()) {
    rangesByHighlight[name] = ranges;
    priorities[name] = priority;
  }
  // A changed label list renames the label highlights; drop the ones this page painted before.
  for (const name of paintedNames) if (!(name in rangesByHighlight)) CSS.highlights.delete(name);
  paintedNames = Object.keys(rangesByHighlight);
  for (const [name, ranges] of Object.entries(rangesByHighlight)) {
    const highlight = new Highlight(...ranges);
    if (priorities[name]) highlight.priority = priorities[name];
    CSS.highlights.set(name, highlight);
  }
  paintPoints();
}

function paintPoints() {
  ui.marks.replaceChildren();
  const origin = ui.page.getBoundingClientRect();
  const points = state.annotations
    .map((annotation) => state.located.get(annotation.id))
    .filter((at) => at && at.start === at.end)
    .map((at) => at.range);
  if (state.draft?.range?.collapsed) points.push(state.draft.range);
  for (const range of points) {
    const rect = caretRect(range);
    if (!rect) continue;
    const mark = el("div", { className: "mark-point" });
    Object.assign(mark.style, { left: `${rect.left - origin.left}px`, top: `${rect.top - origin.top}px`, height: `${rect.height || 18}px` });
    ui.marks.append(mark);
  }
  paintChangeMarks();
  paintMarkTicks();
}

function caretRect(range) {
  const rects = range.getClientRects();
  if (rects.length) return rects[0];
  if (range.startOffset > 0 && range.startContainer.nodeType === Node.TEXT_NODE) {
    const before = range.cloneRange();
    before.setStart(range.startContainer, range.startOffset - 1);
    const last = [...before.getClientRects()].pop();
    if (last) return new DOMRect(last.right, last.top, 0, last.height);
  }
  return null;
}

// A point label (insert) means nothing for a comment on the whole document; a hidden gateway shows only once ⚙ has picked it.
const usableLabels = (scope, picked = []) => allLabels().filter((label) => (scope !== "general" || !label.point) && (!label.hidden || picked.includes(label.id)));
// Spans keep the last labels (labelling a run of spans alike); a general comment starts from the first one.
const defaultLabels = (scope) => {
  const usable = usableLabels(scope).map((label) => label.id);
  return scope !== "general" && state.lastLabels.length && state.lastLabels.every((id) => usable.includes(id)) ? [...state.lastLabels] : [usable[0]];
};

function render() {
  paint();
  renderAnnotations();
  renderAgentMessages();
  renderSubmit();
  renderOutlineBadges([...state.located.values()].map((at) => at.start));
  refreshThreadViews();
  if (state.caughtUp) {
    renderChats(chatList());
    refreshOverview();
  }
}

// Annotations restored from before timestamps existed fall back to their id order.
const createdOf = (annotation) => annotation.createdAt ?? Number(annotation.id.slice(1));
const ORDERINGS = {
  document: (annotation) => (annotation.scope === "general" ? -1 : state.located.get(annotation.id)?.start ?? Number.MAX_SAFE_INTEGER),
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
  ui.empty.textContent = ui.repliesOnly.checked ? "No replies yet." : "Select text in the document to annotate it.";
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
  const orphan = annotation.anchor && !state.located.has(annotation.id);
  const [statusText, statusClass] = orphan ? ["not found in text", "orphan"] : STATUS[annotation.status] ?? [annotation.status, ""];
  const where = annotation.scope === "general" ? "general" : annotation.lines ? `L${annotation.lines}` : "";

  const item = el("li", { className: `item${annotation.id === state.activeId ? " active" : ""}${annotation.scope === "general" ? " general" : ""}` });
  item.dataset.id = annotation.id;
  item.append(
    el("div", { className: "head" }, [
      el("span", { textContent: labels.map((label) => label.icon).join(""), title: labels.map((label) => label.description ?? label.name).join("\n") }),
      el("strong", { textContent: labels.map((label) => label.name).join(" · ") }),
      el("span", { className: "tag", textContent: [annotation.id, where, annotation.markSet && `◆ ${annotation.markSet}`].filter(Boolean).join(" · ") }),
      el("span", { className: `state ${statusClass}`, textContent: statusText }),
    ]),
  );
  if (annotation.anchor) {
    const excerpt = annotation.anchor.quote || `insert after “…${annotation.anchor.prefix.slice(-24)}”`;
    item.append(el("div", { className: "excerpt", textContent: excerpt }));
  }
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
    activate(annotation.id, { revealInDoc: true });
  });
  return item;
}

// On a draft card the send row stays folded, so a page of stamps stays short.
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
      const located = state.replies.find((reply) => threadIdOf(reply) === id && reply.located)?.located;
      if (located) {
        item.addEventListener("click", (event) => {
          if (!event.target.closest("button")) reveal(located.range);
        });
      }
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
    quote: annotation?.anchor?.quote ?? replies[0]?.quote,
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

// What a reply offers wherever it shows: a run's suggested rewrite, and a way to see what it did to the document.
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
        Object.assign(button("↻ Show the edit", () => api.reloadDocument()), { className: "reply-reload", title: "Re-read the file and re-render it in place; your drafts stay" }),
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
  state.annotations.push({ id: `a${state.nextId++}`, label: "change", labels: ["change"], text: turn.suggestion, scope: annotation?.scope ?? "general", anchor: annotation?.anchor ?? null, status: "draft", createdAt: now, editedAt: now });
  relocate();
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

function activate(id, { revealInDoc = false, scrollList = false } = {}) {
  // Re-rendering an already active card would drop the word a double-click just selected in it.
  if (state.activeId !== id) {
    state.activeId = id;
    render();
  }
  const item = ui.annotationList.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (scrollList) item?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  const at = state.located.get(id);
  if (revealInDoc && at) reveal(at.range);
}

function reveal(range) {
  const rect = range.getBoundingClientRect();
  window.scrollBy({ top: rect.top - window.innerHeight / 3, behavior: "smooth" });
}

const SCOPE_NAMES = { pc: "this PC", session: "this session", document: "this document" };

function openPopover(draft) {
  state.draft = draft;
  queueMicrotask(showCopyTarget);
  const general = draft.scope === "general";
  ui.popover.classList.toggle("general", general);
  namePopupKeys();
  renderDraftChips();
  popupBox.sources.load(draft);
  remembering.clear();
  popupRow.reset();
  ui.popover.hidden = false;
  syncStamping();
  placePopup(general ? "general" : "inText");
  paint();
  // Opened before the focus moves in: the focus may carry dictation here, and opening stops whatever is listening.
  onBoxOpened(popupBox);
  ui.popText.focus();
  // With the thread panel over the upper two thirds there is no free space above the popup to scroll into.
  if (draft.range && !threadPanelOpen()) keepSelectionInView(caretRect(draft.range));
}

function namePopupKeys() {
  if (!state.draft) return;
  const keys = [[keyOf("comment.add"), "adds"], [keyOf("comment.sendNow"), "sends now"], [keyOf("skills.open"), "skills"], [canDictate() && keyOf("dictation.toggle"), "dictates"]].filter(([key]) => key);
  ui.popText.placeholder = [state.draft.scope === "general" ? "Comment on the whole document" : "Comment", keys.map(([key, does]) => `${key} ${does}`).join(", ")].filter(Boolean).join(" — ");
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
    onOpen: findAndOpen,
  });
  selectLabels(state.draft.labels.filter((id) => usableLabels(state.draft.scope, state.draft.labels).some((label) => label.id === id)));
}

function selectLabels(ids) {
  if (!state.draft) return;
  state.draft.labels = ids.length ? ids : defaultLabels(state.draft.scope);
  markChips(ui.popLabels, state.draft.labels);
  syncSealing();
}

function closePopover() {
  stopDictation(popupBox);
  ui.fixSuggestion.hidden = true;
  remembering.clear();
  state.draft = null;
  ui.popover.hidden = true;
  syncSealing();
  syncStamping();
  paint();
  showCopyTarget();
}

async function commitDraft({ sendNow, button: sendButton = null, model = null, effort = null }) {
  const draft = state.draft;
  if (!draft) return;
  if (sealing()) return sealDraft({ asSaid: false });
  const { text, spokenRanges, alternatives } = popupBox.sources.read();
  let anchor = draft.anchor;
  if (anchor && draft.labels.some((id) => labelFor(id).point) && anchor.quote !== "") {
    const point = state.index.range(draft.end, draft.end);
    anchor = { ...describe(state.index, draft.end, draft.end), ...sourceBlock(point) };
  }

  const mark = draft.mark ?? (draft.scope !== "general" && draft.start != null ? markAt(draft.start, draft.end) : null);
  // An insertion is a point, whatever it was picked on.
  const scope = draft.scope === "block" && draft.labels.some((id) => labelFor(id).point) ? "span" : draft.scope;
  let annotation = state.annotations.find((existing) => existing.id === draft.editingId);
  if (annotation) {
    Object.assign(annotation, { label: draft.labels[0], labels: draft.labels, text, anchor, markId: mark?.id, markSet: mark?.set, spokenRanges, alternatives, skills: skillsNamedIn(text), editedAt: Date.now() });
  } else {
    const now = Date.now();
    annotation = { id: `a${state.nextId++}`, label: draft.labels[0], labels: draft.labels, text, scope, anchor, markId: mark?.id, markSet: mark?.set, spokenRanges, alternatives, skills: skillsNamedIn(text), status: "draft", createdAt: now, editedAt: now };
    state.annotations.push(annotation);
  }
  state.lastLabels = draft.labels;
  closePopover();
  relocate();
  state.activeId = annotation.id;
  save();
  render();
  if (sendNow) await send(annotation, sendButton ? { button: sendButton, model, effort } : { ticks: popupRow.ticks() });
}

function editAnnotation(annotation) {
  const at = state.located.get(annotation.id);
  openPopover({
    editingId: annotation.id,
    scope: annotation.scope,
    anchor: annotation.anchor,
    range: at?.range,
    start: at?.start,
    end: at?.end,
    labels: labelIdsOf(annotation),
    text: annotation.text,
    spokenRanges: annotation.spokenRanges,
    alternatives: annotation.alternatives,
    mark: annotation.markId ? { id: annotation.markId, set: annotation.markSet } : null,
  });
}

function removeAnnotation(annotation) {
  state.annotations = state.annotations.filter((existing) => existing !== annotation);
  relocate();
  save();
  render();
}

function toWire(annotation) {
  const at = state.located.get(annotation.id);
  const anchor = annotation.anchor && { ...annotation.anchor, ...(at ? (annotation.scope === "block" ? sourceOfBlockRange(at.range) : sourceBlock(at.range)) : {}) };
  const labels = labelIdsOf(annotation);
  return { id: annotation.id, label: labels[0], labels, text: annotation.text, scope: annotation.scope, anchor, markId: annotation.markId, markSet: annotation.markSet, skills: annotation.skills?.length ? annotation.skills : undefined, ...spokenOnWire(annotation) };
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
  let marksChanged = false;
  const shows = [];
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
    else if (message.kind === "launched" && !isReplay) noteLaunched(message.launched);
    else if (message.kind === "notice" && !isReplay) toast(message.text, true);
    else if (message.kind === "show" && !isReplay) shows.push(message.show);
    else if (message.kind === "marks" || message.kind === "unmark") {
      applyMarkMessage(message);
      marksChanged = true;
    }
    else if (message.kind === "reply" && !state.replies.some((reply) => reply.seq === message.seq)) state.replies.push(message);
  }
  if (shouldReload) await loadDocument({ first: false });
  if (labelsChanged) await refreshLabels();
  // A replay after a reconnect may hold changes made meanwhile: they apply quietly.
  for (const key of settingsChanged ? await reloadPreferences() : []) {
    const message = showChangedByAgent(key);
    if (message && !isReplay) toast(message);
  }
  if (marksChanged && state.index) locateMarks(state.index, { refresh: true });
  relocate();
  render();
  if (isReplay) return;
  for (const target of shows) showTarget(target);
  if (messages.some((m) => m.kind === "marks")) toast(`The agent marked the document: ${markCount()} mark${markCount() === 1 ? "" : "s"} in the left pane.`);
  for (const message of messages.filter((m) => m.kind === "reply")) {
    const id = CSS.escape(threadIdOf(message));
    const item = ui.annotationList.querySelector(`[data-id="${id}"]`) ?? ui.agentList.querySelector(`[data-thread="${id}"]`);
    item?.classList.add("flash");
    item?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  if (messages.some((m) => m.kind === "reply")) toast("The agent replied.");
  if (shouldReload) toast("The document changed on disk and was re-rendered.");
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

function caretAt(x, y) {
  if (document.caretPositionFromPoint) {
    const position = document.caretPositionFromPoint(x, y);
    return position && { node: position.offsetNode, offset: position.offset };
  }
  const range = document.caretRangeFromPoint?.(x, y);
  return range && { node: range.startContainer, offset: range.startOffset };
}

function onSelectionEnd() {
  const selection = getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (!ui.doc.contains(range.commonAncestorContainer)) return;
  const { text } = state.index;
  let start = state.index.offsetOf(range.startContainer, range.startOffset);
  let end = state.index.offsetOf(range.endContainer, range.endOffset);
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  if (start === end) return;

  const live = state.index.range(start, end);
  selection.removeAllRanges();
  openPopover({ scope: "span", anchor: { ...describe(state.index, start, end), ...sourceBlock(live) }, range: live, start, end, labels: defaultLabels("span"), text: "" });
}

// The spot and block of the last pick: Alt+clicking the same spot again widens to the enclosing block.
let lastPick = null;

function widerThan(block) {
  const { start, end } = blockSpan(block);
  for (let wider = enclosingBlock(block); wider; wider = enclosingBlock(wider)) {
    const span = blockSpan(wider);
    if (span.start !== start || span.end !== end) return wider;
  }
  return block;
}

function pickBlock(spot) {
  const widening = lastPick?.spot === spot && !ui.popover.hidden && state.draft?.scope === "block";
  const block = widening ? widerThan(lastPick.block) : spot;
  lastPick = { spot, block };
  const span = blockSpan(block);
  const carried = widening ? { ...popupBox.sources.read(), labels: state.draft.labels } : { text: "", labels: defaultLabels("block") };
  openPopover({ scope: "block", anchor: blockAnchor(block, span), range: state.index.range(span.start, span.end), ...span, ...carried });
}

// Again on a text-less stamp removes it, or switches it to the armed label; an annotation with text is never touched.
function stampBlock(block, label) {
  const span = blockSpan(block);
  if (label.open) return askToOpen({ label: label.id, labels: [label.id], text: "", scope: "block", anchor: blockAnchor(block, span) });
  if (label.seal) return sealAsItStands(sourceOf(block));
  const stamped = state.annotations.find((annotation) => {
    const at = state.located.get(annotation.id);
    return annotation.scope === "block" && !annotation.text && annotation.status === "draft" && at?.start === span.start && at?.end === span.end;
  });
  if (stamped && labelIdsOf(stamped)[0] === label.id) return removeAnnotation(stamped);
  if (stamped) Object.assign(stamped, { label: label.id, labels: [label.id], editedAt: Date.now() });
  else {
    const now = Date.now();
    const mark = markAt(span.start, span.end);
    state.annotations.push({ id: `a${state.nextId++}`, label: label.id, labels: [label.id], text: "", scope: "block", anchor: blockAnchor(block, span), markId: mark?.id, markSet: mark?.set, status: "draft", createdAt: now, editedAt: now });
  }
  relocate();
  save();
  render();
}

const revealsLink = (event) => (event.ctrlKey || event.metaKey || event.shiftKey) && !event.altKey && event.target.closest("a[data-local]");

// Ctrl+click or Shift+click on a link shows it in its folder; it must not extend a selection into a comment popup on the way.
ui.doc.addEventListener("mousedown", (event) => {
  if (revealsLink(event)) event.preventDefault();
});

ui.doc.addEventListener("mouseup", (event) => {
  if (!altOnly(event) && !revealsLink(event)) setTimeout(onSelectionEnd, 0);
});

ui.doc.addEventListener("click", (event) => {
  // A drag that selected text is not a stamp: it opens the popup, which pauses stamping.
  const stamps = stamping() && (altOnly(event) || getSelection().isCollapsed);
  const localLink = event.target.closest("a[data-local]");
  if (localLink && !altOnly(event) && !stamps) {
    event.preventDefault();
    openPath(localLink, !!revealsLink(event));
    return;
  }
  if (altOnly(event) || stamps) {
    // On a link, Alt+click would download it, and a stamp must not follow it.
    event.preventDefault();
    const block = state.index && blockAt(event.target);
    if (!block) return;
    getSelection().removeAllRanges();
    if (stamps) stampBlock(block, armedLabel());
    else pickBlock(block);
    return;
  }
  if (!getSelection().isCollapsed || !state.index) return;
  const caret = caretAt(event.clientX, event.clientY);
  if (!caret || !ui.doc.contains(caret.node)) return;
  const offset = state.index.offsetOf(caret.node, caret.offset);
  const hits = [...state.located.entries()]
    .filter(([, at]) => at.end > at.start && at.start <= offset && offset <= at.end)
    .sort(([, a], [, b]) => a.end - a.start - (b.end - b.start));
  if (hits.length) activate(hits[0][0], { scrollList: true });
  // A highlight in the text acts as the card's own button in the right pane: Edit on a draft, the chat on an answered one.
  const innermost = state.annotations.find((annotation) => annotation.id === hits[0]?.[0]);
  if (innermost?.status === "draft") {
    editAnnotation(innermost);
    return;
  }
  const answeredThreadId = hits.find(([id]) => threadFor(id).turns.length)?.[0]
    ?? state.replies.filter((reply) => reply.located && reply.located.start <= offset && offset <= reply.located.end).map(threadIdOf)[0];
  if (!answeredThreadId) return;
  if (preference("threads.highlightOpensCard", false)) openThreadCard(answeredThreadId, { x: event.clientX, y: event.clientY });
  else openThreadPanel(answeredThreadId);
});

ui.popover.addEventListener("submit", (event) => {
  event.preventDefault();
  commitDraft({ sendNow: false });
});
// ✨ Fix: the agent corrects misheard words against the document and suggests the text back; it never overwrites what is typed.
async function askForFix() {
  const draft = state.draft;
  const { text, spokenRanges, alternatives } = popupBox.sources.read();
  if (!draft || !text) return;
  const fixId = (draft.fixId = `f${state.nextFix++}`);
  const anchor = draft.anchor && { ...draft.anchor, ...(draft.range && draft.scope !== "block" ? sourceBlock(draft.range) : {}) };
  const labels = draft.labels;
  ui.fixSuggestion.hidden = false;
  ui.fixSuggestion.classList.add("waiting");
  const localTranscript = await heardByLocal();
  if (state.draft !== draft || draft.fixId !== fixId) return;
  // Local's words where they differ from the text reach the agent as `maybe`, like Chrome's own other guesses.
  const guesses = localTranscript ? [...alternatives, { phrase: text, others: [localTranscript] }] : alternatives;
  const request = { id: fixId, label: labels[0], labels, text, scope: draft.scope, anchor, ...spokenOnWire({ spokenRanges, alternatives: guesses }), localTranscript: localTranscript ?? undefined };
  draft.localTranscript = localTranscript ?? undefined;
  try {
    const accepted = await api.postEvent({ kind: "fix", fixId, annotations: [request], sealing: sealing() ? draft.flavour : undefined });
    ui.fixText.textContent = accepted.agentListening ? "Asking the agent…" : "The agent is busy; its suggestion comes when it is free.";
  } catch (error) {
    ui.fixSuggestion.hidden = true;
    toast(error.message, true);
  }
}

// 🔏 Sealed words (plan 29): the server writes them into the file; nothing here goes through the agent but a proposal of fixes, okayed first.
const sealing = () => !!state.draft?.labels.some((id) => labelFor(id).seal);
const sealLabel = () => allLabels().find((label) => label.seal);

function syncSealing() {
  const on = sealing();
  ui.popover.classList.toggle("sealing", on);
  ui.sealRow.hidden = !on;
  if (!on) return;
  for (const choice of ui.sealRow.querySelectorAll("[data-flavour]")) choice.setAttribute("aria-pressed", String(choice.dataset.flavour === state.draft.flavour));
  ui.sealRow.querySelector('[data-act="seal"]').textContent = ui.popText.value.trim() ? "🔏 Seal" : "🔏 Seal as it stands";
}

/** Until the reviewer picks a flavour, it follows the words: Word for word while typed, In my words once dictated. */
function matchFlavourToDictation() {
  const draft = state.draft;
  if (draft && !draft.flavourChosen && !draft.resealId) draft.flavour = defaultFlavour(popupBox.sources.read().spokenRanges);
  syncSealing();
}

/** Dictated words get the agent's fixes first, shown to be okayed; typed ones, Seal as said, and a passage with no words go straight to the server. */
async function sealDraft({ asSaid }) {
  const draft = state.draft;
  if (!draft) return;
  const said = popupBox.sources.read();
  const proposal = asSaid ? null : draft.proposal;
  if (!asSaid && !proposal && said.text && said.spokenRanges.length) {
    if (ui.fixSuggestion.hidden) return askForFix();
    return toast("The agent's fixes are on their way; or Seal as said.");
  }
  const words = proposal ?? said.text;
  const block = draft.range ? (draft.scope === "block" ? sourceOfBlockRange(draft.range) : sourceBlock(draft.range)) : {};
  if (!words && !draft.resealId) {
    if (block.srcStart == null) return toast("Select a passage or pick a block to seal it as it stands, or say the words to seal.", true);
    closePopover();
    return sealAsItStands(block);
  }
  const take = draft.asSaid ?? (proposal ? said : null);
  const heard = take ?? said;
  const request = draft.resealId ? { id: draft.resealId, text: words, flavour: draft.flavour } : { text: words, flavour: draft.flavour, after: block.srcEnd };
  try {
    const notice = await api.seal({
      ...request,
      hash: state.view.hash,
      spokenRanges: heard.spokenRanges.length ? heard.spokenRanges : undefined,
      asSaid: take && take.text !== words ? take.text : undefined,
      localTranscript: draft.localTranscript,
    });
    closePopover();
    toast(`🔏 ${draft.resealId ? "Sealed again" : "Sealed"} as ${notice.id}, lines ${notice.lines}.`);
  } catch (error) {
    toast(error.message, true);
  }
}

async function sealAsItStands({ srcStart, srcEnd }) {
  try {
    const notice = await api.seal({ hash: state.view.hash, blockStart: srcStart, blockEnd: srcEnd });
    toast(`🔏 Sealed as it stands: ${notice.id}, lines ${notice.lines}.`);
  } catch (error) {
    toast(error.message, true);
  }
}

/** ✏️: the sealed words open for editing as the reviewer's own; Seal puts them back sealed under the same id. */
function sayAnew(block, seal) {
  const label = sealLabel();
  if (!label) return toast("No 🔏 label in this review's labels, so nothing can seal.", true);
  if (seal.words == null) return toast(`${seal.id} has no closing marker: add <!-- /sealed ${seal.id} --> in the file first.`, true);
  const quote = block.querySelector(":scope > blockquote") ?? block;
  const span = blockSpan(quote);
  openPopover({ scope: "block", anchor: blockAnchor(quote, span), range: state.index.range(span.start, span.end), ...span, labels: [label.id], text: seal.words, resealId: seal.id, flavour: seal.flavour ?? "exact", flavourChosen: true });
}

/** 🗑: only the reviewer deletes sealed words, and only after saying so twice. */
async function deleteSeal(seal) {
  if (!confirm(`Delete your sealed words ${seal.id}?\n\n“${seal.words ?? ""}”\n\nThe server takes them out of the file; the ledger keeps them.`)) return;
  try {
    const notice = await api.unseal(seal.id, state.view.hash);
    toast(`🗑 ${notice.id} deleted; it stood at line ${notice.lines}.`);
  } catch (error) {
    toast(error.message, true);
  }
}

/** ↶ on a block changed since it was sealed: the server puts the words back from the ledger. */
async function restoreSeal(seal) {
  try {
    const notice = await api.restoreSeal(seal.id, state.view.hash);
    toast(`↶ ${notice.id} put back as you sealed it.`);
  } catch (error) {
    toast(error.message, true);
  }
}

ui.popText.addEventListener("input", syncSealing);

// 📂 Find & open (plan 15): the agent finds what the passage points at and the server opens it; the comment is a hint, and nothing is kept.
function findAndOpen(label) {
  const draft = state.draft;
  if (!draft) return;
  const { text, spokenRanges, alternatives } = popupBox.sources.read();
  const anchor = draft.anchor && { ...draft.anchor, ...(draft.range && draft.scope !== "block" ? sourceBlock(draft.range) : {}) };
  closePopover();
  askToOpen({ label: label.id, labels: [label.id], text, scope: draft.scope, anchor, ...spokenOnWire({ spokenRanges, alternatives }) });
}

async function askToOpen(request) {
  try {
    const accepted = await api.postEvent({ kind: "find", annotations: [{ id: `o${state.nextFind++}`, ...request }] });
    toast(accepted.agentListening ? "The agent is finding it…" : "The agent is busy; it opens when the agent is free.");
  } catch (error) {
    toast(error.message, true);
  }
}

function noteLaunched({ opened, refused, notOpened, problems, none }) {
  if (none) return toast(`Nothing opened: ${none}`, true);
  const named = (file) => `${fileNameOf(file.path)}${file.line ? `:${file.line}` : ""}`;
  const said = [
    opened.length === 1 ? (opened[0].alreadyOpen ? `${named(opened[0])} is already open in its own tab.` : OPENED[opened[0].way](named(opened[0])))
    : opened.length ? `Opened ${opened.length} files: ${opened.map(named).join(", ")}.` : "",
    refused?.length ? `Not opened: ${refused.map((one) => `${one.named} (${one.error})`).join("; ")}` : "",
    notOpened?.length ? `Too many at once; not opened: ${notOpened.join(", ")}` : "",
    problems?.length ? `(${problems.join("; ")})` : "",
  ];
  toast(said.filter(Boolean).join(" "), !opened.length || !!refused?.length);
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
  if (!sealing()) {
    ui.fixText.textContent = message.text;
    return;
  }
  // Words about to be sealed: each fix shown struck and inserted, as the change cards show words, so it is okayed one by one.
  state.draft.proposal = message.text;
  ui.fixText.replaceChildren(...wordDiffNodes(popupBox.sources.read().text, message.text));
}

ui.fix.addEventListener("click", askForFix);

ui.popover.addEventListener("click", (event) => {
  const actor = event.target.closest("[data-act]");
  const act = actor?.dataset.act;
  if (act === "fix-use") {
    // The agent checked it and the reviewer accepted it: nothing misheard is left, and what it corrected may be worth remembering.
    const suggested = state.draft.proposal ?? ui.fixText.textContent;
    const corrected = popupBox.sources.replacedBy(suggested);
    if (sealing()) state.draft.asSaid ??= popupBox.sources.read();
    state.draft.proposal = null;
    popupBox.sources.load({ text: suggested });
    remembering.offer(corrected);
    ui.fixSuggestion.hidden = true;
    ui.popText.focus();
  }
  if (act === "fix-dismiss") {
    ui.fixSuggestion.hidden = true;
    if (state.draft) state.draft.proposal = null;
  }
  if (act === "seal") sealDraft({ asSaid: false });
  if (act === "seal-as-said") sealDraft({ asSaid: true });
  const flavourChoice = event.target.closest("[data-flavour]");
  if (flavourChoice && state.draft) {
    state.draft.flavour = flavourChoice.dataset.flavour;
    state.draft.flavourChosen = true;
    syncSealing();
  }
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
// The comment box takes focus as soon as a selection ends; Ctrl+C must still copy the selected text, not the empty box.
// By ⚙ it copies as 📋 does, which needs the server for the Markdown, so the clipboard is written after the event.
document.addEventListener("copy", (event) => {
  const field = ui.popText;
  if (document.activeElement === field && field.selectionStart !== field.selectionEnd) return;
  const target = preference("copy.ctrlC", "text") === "rich" ? copyTarget() : null;
  if (target) {
    event.preventDefault();
    copySelection(target);
    return;
  }
  const quote = state.draft?.anchor?.quote;
  if (!quote) return;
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
  if (event.key !== "Escape" || closeOverview() || closeSkillPicker() || closePalette() || closeChatsMenu()) return;
  if (!ui.popover.hidden) {
    if (!closePlaceMenu()) closePopover();
  } else if (!closeThreadView()) dropPick();
});

ui.file.addEventListener("click", () => openPath(null));
$("#copy-doc").addEventListener("click", () => {
  const target = copyTarget();
  if (target) copySelection(target);
  else copyDocument();
});
document.addEventListener("selectionchange", () => showCopyTarget());

// What 📋 copies: the span or picked block the popup is open on, else a selection in the document, else the whole document.
// The popup drops the browser's selection as it opens and keeps the span in its draft.
function copyTarget() {
  if (!ui.popover.hidden && state.draft?.anchor && state.draft.range) return { anchor: state.draft.anchor, scope: state.draft.scope, range: state.draft.range };
  const selection = getSelection();
  if (!state.index || !selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!ui.doc.contains(range.commonAncestorContainer)) return null;
  const start = state.index.offsetOf(range.startContainer, range.startOffset);
  const end = state.index.offsetOf(range.endContainer, range.endOffset);
  return { anchor: { ...describe(state.index, start, end), ...sourceBlock(range) }, scope: "span", range };
}

const COPY_TITLES = {
  document: $("#copy-doc").title,
  selection: "Copy the selection: rich text, and its Markdown — widened to whole markup, or to whole lines across blocks",
};

function showCopyTarget() {
  const selected = !!copyTarget();
  const button = $("#copy-doc");
  button.classList.toggle("selection", selected);
  button.title = selected ? COPY_TITLES.selection : COPY_TITLES.document;
}

// A diagram's SVG styles itself by its own ids and classes, so only the page's attributes go.
function cleanedHtml(root) {
  for (const frontMatter of root.querySelectorAll("pre.front-matter")) frontMatter.remove();
  for (const node of [root, ...root.querySelectorAll("*")].filter((node) => !node.closest("svg")))
    for (const name of node.getAttributeNames()) if (name.startsWith("data-") || name === "class" || name === "id") node.removeAttribute(name);
  return root.innerHTML;
}

// Rich text for a mail and Markdown for a chat or an editor; the clipboard is written within the click, the Markdown arriving as it loads.
async function writeClipboard(html, markdown) {
  await navigator.clipboard.write([
    new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": markdown.then((text) => new Blob([text], { type: "text/plain" })),
    }),
  ]);
}

async function copyDocument() {
  try {
    await writeClipboard(withCodeColoursInline(ui.doc, () => cleanedHtml(ui.doc.cloneNode(true))), api.fetchSource());
    toast("Copied: rich text to paste into a mail, Markdown into a chat or an editor.");
  } catch (error) {
    toast(`Not copied: ${error.message}`, true);
  }
}

async function copySelection({ anchor, scope, range }) {
  const holder = document.createElement("div");
  const block = scope === "block" ? ui.doc.querySelector(`[data-src-start="${anchor.srcStart}"][data-src-end="${anchor.srcEnd}"]`) : null;
  withCodeColoursInline(ui.doc, () => holder.append(block ? block.cloneNode(true) : range.cloneContents()));
  const selectionSource = api.fetchSourceOf(anchor, scope);
  try {
    await writeClipboard(cleanedHtml(holder), selectionSource.then((source) => source.markdown));
    const { widened } = await selectionSource;
    toast(`Copied the selection: rich text, and its Markdown${widened ? ", widened to whole markup or whole lines" : ""}.`);
  } catch (error) {
    toast(`Not copied: ${error.message}`, true);
  }
}
onPreferenceChange("bar.fullPath", () => showFileName());
onPreferenceChange("links.paths", (on) => {
  if (on) linkPaths(ui.doc, state.view.paths);
  else unlinkPaths(ui.doc);
  reindex();
});
ui.seek.addEventListener("click", () => openPopover({ scope: "general", anchor: null, range: null, labels: ["seek"], text: "" }));
const openGeneral = () => openPopover({ scope: "general", anchor: null, range: null, labels: defaultLabels("general"), text: "" });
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
function showTheme() {
  const theme = preference("look.theme", "system");
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

// A diagram takes its theme when drawn, so a change of theme draws it again, and the anchors re-index over its new text.
const redrawInTheme = () => redrawDiagrams(ui.doc).then(() => ui.doc.querySelector("pre.mermaid") && reindex());
onPreferenceChange("look.theme", () => {
  showTheme();
  showCodeTheme();
  redrawInTheme();
});
onSystemThemeChange(() => {
  showCodeTheme();
  if (preference("look.theme", "system") === "system") redrawInTheme();
});
onPreferenceChange("look.codeTheme", showCodeTheme);
// Another highlighter paints every block anew: the document's, and the replies' in the panes, the thread views and the chips' hover cards.
onPreferenceChange("look.codeHighlighter", async () => {
  if (unpaintCode(document.body)) reindex();
  if (await paintCode(document.body)) reindex();
});

function showTextWidth() {
  const width = preference("look.docWidth", 0);
  document.documentElement.style.setProperty("--doc-width", width > 0 ? `${width}ch` : "none");
  document.documentElement.style.setProperty("--side-space", `${preference("look.sideSpace", 8)}%`);
}
showTextWidth();
onPreferenceChange("look.docWidth", showTextWidth);
onPreferenceChange("look.sideSpace", showTextWidth);
ui.repliesOnly.checked = preference("annotations.repliesOnly", false);
ui.repliesOnly.addEventListener("change", () => savePreference("pc", "annotations.repliesOnly", ui.repliesOnly.checked));
onPreferenceChange("annotations.repliesOnly", (repliesOnly) => {
  ui.repliesOnly.checked = repliesOnly;
  renderAnnotations();
});
bindChanges({
  undo: async (index) => {
    try {
      await api.undoChange(index, state.view.hash);
      toast("Undone: the block reads as before. The agent hears of it with your next send or submit.");
    } catch (error) {
      toast(error.message, true);
    }
  },
});
bindOverview({
  chats: () => chatList(),
  threadFor,
  activity: chatActivity,
  isPinned,
  isUnread,
  openChat: (id) => {
    const range = state.located.get(id)?.range ?? state.replies.find((reply) => threadIdOf(reply) === id && reply.located)?.located.range;
    if (range) reveal(range);
    openThreadPanel(id);
  },
});
nameOverviewKey();
bindShow({
  busy: () => !ui.popover.hidden || document.activeElement === replyBox.textarea,
  threadRange: (id) =>
    state.annotations.some((annotation) => annotation.id === id) || state.replies.some((reply) => threadIdOf(reply) === id)
      ? { range: state.located.get(id)?.range ?? state.replies.find((reply) => threadIdOf(reply) === id && reply.located)?.located.range ?? null }
      : null,
  openThread: (id) => openThreadPanel(id),
});
bindSettings({
  onPopupReset: () => toast("Kept popup positions are reset."),
  onAsk: (labelId) => openPopover({ scope: "general", anchor: null, range: null, labels: [labelId], text: "" }),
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
bindMarks({
  resolve: ({ hit, range, set, mark }) =>
    openPopover({ scope: "span", anchor: { ...describe(state.index, hit.start, hit.end), ...sourceBlock(range) }, range, start: hit.start, end: hit.end, labels: defaultLabels("span"), text: "", mark: { id: mark.id, set } }),
  focusChanged: () => paint(),
});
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
bindStamps({
  labels: () => allLabels().filter((label) => !label.hidden),
  popupOpen: () => !ui.popover.hidden,
  inReplyBox: () => document.activeElement === replyBox.textarea,
  pickInPopup: (label) => {
    if (!usableLabels(state.draft.scope).includes(label)) return;
    if (label.open) return findAndOpen(label);
    const picked = state.draft.labels;
    selectLabels(picked.includes(label.id) ? picked.filter((id) => id !== label.id) : [label.id]);
  },
  onBlocked: () => toast("Finish the open comment first."),
});
window.addEventListener("resize", () => paintPoints());
// Late layout shifts (images, diagrams, fonts) move the gutter marks without a resize.
new ResizeObserver(() => paintPoints()).observe(ui.doc);

// A list item whose own text wraps reads as a paragraph and gets room around it; one-line items stay packed.
function spaceWrappingItems() {
  for (const item of ui.doc.querySelectorAll("li:not(:has(> p))")) {
    const nested = [...item.children].filter((child) => child.matches("ul, ol"));
    const ownHeight = item.getBoundingClientRect().height - nested.reduce((sum, list) => sum + list.getBoundingClientRect().height, 0);
    item.classList.toggle("wraps", ownHeight > 1.5 * parseFloat(getComputedStyle(item).lineHeight));
  }
}
// Outside the observer's callback: the room it adds resizes the document, which would otherwise report a loop.
new ResizeObserver(() => requestAnimationFrame(spaceWrappingItems)).observe(ui.doc);

// On a narrow screen the pane stacks above the document, so it starts collapsed there; on a wide one it keeps the reviewer's choice.
const narrow = matchMedia("(max-width: 860px)");
let outlineWanted = preference("outline.shown", true);

function showOutline(open) {
  document.body.classList.toggle("outline-hidden", !open);
  ui.outlineToggle.setAttribute("aria-expanded", String(open));
  paintPoints();
  markCurrentSection();
}

ui.outlineToggle.addEventListener("click", () => {
  const opening = document.body.classList.contains("outline-hidden");
  if (!narrow.matches) savePreference("pc", "outline.shown", opening);
  showOutline(opening);
});
onPreferenceChange("outline.shown", (shown) => {
  outlineWanted = shown;
  if (!narrow.matches) showOutline(shown);
});
narrow.addEventListener("change", () => showOutline(!narrow.matches && outlineWanted));
showOutline(!narrow.matches && outlineWanted);

await refreshLabels();
await refreshButtons();
await loadSkills();
try {
  await loadDocument({ first: true });
  if (state.view.submitted) endReview("This review was already submitted.");
  else api.pollInbox(onInbox, onLink, catchUp);
} catch (error) {
  ui.doc.textContent = error.message;
  onLink(false, error.message);
}
