// 🔏 Sealed words (plan 29): the reviewer's own words go into the file through the server, never through the agent.
// This module draws what the page adds to a sealed block, ✏️, 🗑, ↶ and the words as sealed beside a changed one, the history in its hover,
// and the words struck and inserted in a proposal.

import * as api from "./api.js";

/** Word for word when every word was typed, In my words once any of them were dictated (decided in review, 2026-12-14). */
export const defaultFlavour = (spokenRanges) => (spokenRanges?.length ? "fixed" : "exact");

/**
 * ✏️ and 🗑 on each sealed block, and the ledger's history in its hover; `onSayAnew(block, seal)` opens the words for editing, `onDelete(seal)` takes them out.
 * A block changed since it was sealed shows the words as sealed beside it, and ↶, `onRestore(seal)`, when the ledger has them.
 */
export async function decorateSeals(root, { onSayAnew, onDelete, onRestore }) {
  const blocks = [...root.querySelectorAll(".sealed[data-seal]")];
  if (!blocks.length) return;
  const seals = await api.fetchSeals().catch(() => []);
  for (const block of blocks) {
    const seal = seals.find((candidate) => candidate.id === block.dataset.seal);
    const caption = block.querySelector(":scope > .sealed-caption");
    if (!seal || !caption || caption.querySelector(".sealed-edit")) continue;
    // No text of its own, as the caption has none: the page's text is what the file says.
    const edit = Object.assign(document.createElement("button"), {
      type: "button",
      className: "sealed-edit",
      title: "Say it anew: your words open for editing, typed or dictated, and Seal puts them back sealed; this version stays in the history",
    });
    edit.setAttribute("aria-label", "Say it anew");
    edit.addEventListener("click", (event) => {
      event.stopPropagation();
      onSayAnew(block, seal);
    });
    const remove = Object.assign(document.createElement("button"), {
      type: "button",
      className: "sealed-delete",
      title: "Delete these sealed words: asks once, then the server takes the block out of the file; the ledger keeps the words",
    });
    remove.setAttribute("aria-label", "Delete these sealed words");
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      onDelete(seal);
    });
    caption.append(edit, remove);
    const sealedWords = seal.versions.findLast((version) => version.way !== "deleted")?.words;
    if (block.dataset.state === "broken" && sealedWords) {
      // Drawn by CSS from the attribute, as the caption is: the words as sealed are not the file's text.
      block.dataset.original = sealedWords;
      const restore = Object.assign(document.createElement("button"), {
        type: "button",
        className: "sealed-restore",
        title: "Put back the words as you sealed them; the server writes them, with no AI in the path",
      });
      restore.setAttribute("aria-label", "Put back the words as sealed");
      restore.addEventListener("click", (event) => {
        event.stopPropagation();
        onRestore(seal);
      });
      caption.append(restore);
    }
    if (seal.versions.length) caption.title = `${caption.title}\n\n${historyOf(seal.versions)}`;
  }
}

const WAYS = {
  comment: "sealed from a comment",
  standing: "sealed as it stood",
  chat: "sealed from the chat, copied by the agent",
  rephrased: "said anew by you",
  deleted: "deleted by you",
};

function historyOf(versions) {
  const lines = versions.map((version, index) => {
    const when = new Date(version.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const how = [WAYS[version.way] ?? version.way, spokenOrTyped(version), version.asSaid && "fixes taken"].filter(Boolean).join(", ");
    const earlier = index < versions.length - 1 ? `: “${clipped(version.words)}”` : "";
    return `${when} — ${how}${earlier}`;
  });
  return ["History:", ...lines].join("\n");
}

function spokenOrTyped({ spokenRanges, asSaid, words }) {
  if (!spokenRanges?.length) return "typed";
  const spoken = spokenRanges.reduce((sum, [from, to]) => sum + (to - from), 0);
  return spoken >= (asSaid ?? words).trim().length ? "dictated" : "partly dictated";
}

const clipped = (text) => (text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text);

/** The proposal against what was said: removed words struck, added ones marked, as the change cards show them. */
export function wordDiffNodes(before, after) {
  const was = before.split(/(\s+)/);
  const now = after.split(/(\s+)/);
  const common = Array.from({ length: was.length + 1 }, () => new Array(now.length + 1).fill(0));
  for (let i = was.length - 1; i >= 0; i--)
    for (let j = now.length - 1; j >= 0; j--) common[i][j] = was[i] === now[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
  const nodes = [];
  let i = 0;
  let j = 0;
  const push = (tag, text) => (tag ? nodes.push(Object.assign(document.createElement(tag), { textContent: text })) : nodes.push(document.createTextNode(text)));
  while (i < was.length || j < now.length) {
    if (i < was.length && j < now.length && was[i] === now[j]) {
      push(null, was[i++]);
      j++;
    } else if (j < now.length && (i >= was.length || common[i][j + 1] >= common[i + 1][j])) push("ins", now[j++]);
    else push("del", was[i++]);
  }
  return nodes;
}
