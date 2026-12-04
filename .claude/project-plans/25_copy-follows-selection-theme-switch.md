---
feature: copy-follows-selection-theme-switch
status: landed
created: 2026-12-04
---
# 25 📋 follows the selection, and the theme switch

## Goal
Two small things for the review page, taken together (decided 2026-12-04).
- **📋 copies what you mean.** With nothing selected it copies the document, as now; with a selection in the document it copies the selection, as rich text and as its own Markdown (asked in the plan-24 try, a1).
- **⚙ picks the theme:** follow the system, light, or dark (01c step 7, its last open piece of look).

## 📋 — one button that follows the selection (shape decided 2026-12-04)
Same button, same place beside the saved time; what it does, and how it looks, follow the context.
- **Nothing selected:** it copies the document, rich text and Markdown source, as plan 24 built it.
- **A selection in the document,** or a block picked with Alt+click while the popup is open on it: the button gets a small corner mark in the accent colour, its hover says *Copy the selection: rich text, and its Markdown*, and a click copies just that.
- **The signal is the selection itself:** the button follows `selectionchange`, so it switches the moment you select and switches back when the selection goes.
- **The rich text** is the selected part of the rendered page, cloned and cleaned as the whole document is: no attributes of the page, diagrams whole.
- **The Markdown comes from the server,** which already places a selection in the source for every annotation (`SourceMap.Locate`): the page sends the same anchor it would send for a comment, and gets back the source of that span.
  Within one block the exact span is widened to whole inline markup; across blocks it takes the whole lines of each; the toast says when it widened.
- **Only the document counts:** a selection inside the comment box, a reply or a pane leaves 📋 copying the document.
- **The comment popup opens on a selection,** as it always has; 📋 still copies the selection while the popup is open, since the selection stays.
- **Ctrl+C** is not 📋: it keeps copying the selected quote as plain rendered text, and a ⚙ switch makes it copy as 📋 does.

## Theme switch
- ⚙ *Look* → `look.theme`: follow the system (default) | light | dark.
- **Half of it is there:** the dark colours already sit under `prefers-color-scheme: dark`, guarded by `:root:not([data-theme="light"])`, so a forced light theme only needs the attribute; a forced dark one needs the same colours under `:root[data-theme="dark"]` too.
- **The page sets `data-theme` on `<html>`** from the setting, and follows a change live, from ⚙ or the agent.
- **Diagrams follow:** mermaid picks its theme once from the system today (`client/diagrams.js`); it takes the page's theme instead, and diagrams re-render when it changes.
- **`custom.css` (plan 24)** can then target either theme by the same attribute.

## Steps & gates
1. **📋 follows the selection.** A route that returns the Markdown of an anchor (`/api/docs/{docId}/source-of`, beside plan 24's `/source`); the button's two states; the copy of a selection.
   *Gate* (`roundtrip.mjs`): with nothing selected, 📋 copies the document as before; a phrase selected in a paragraph switches the button and its hover, and copies that phrase as HTML and as its exact Markdown; a selection with half a bold word copies the bold whole; a selection across two list items copies both items with their markers; clearing the selection switches the button back; a selection in the comment box leaves it on the document.
   ✅ Built 2026-12-04 (`Markdown/SelectionMarkdown.cs`, `ReviewDocument.SourceOf`, `/source-of`); `SelectionMarkdownTests` for the widening, a link and a table row too, and a picked block; `roundtrip.mjs` for every point of the gate.
2. **Ctrl+C as 📋, by ⚙.** `copy.ctrlC`: the plain rendered text (default) | as 📋, rich text and Markdown.
   *Gate:* by default Ctrl+C on a selection copies the rendered text as today; switched, it copies the same two formats as 📋.
   ✅ Built 2026-12-04; `roundtrip.mjs` fires a copy event both ways.
3. **Theme switch.** *Gate:* on a light system, ⚙ dark shows the dark colours, and on a dark one ⚙ light the light ones; `edit-md settings --set look.theme=dark` flips an open page at once; a mermaid diagram re-renders in the new theme.
   ✅ Built 2026-12-04; `roundtrip.mjs` emulates a light and a dark system, flips the theme through `edit-md settings`, and reads the diagram's own colours.

## Not in this plan
- **Code highlighting and math** (highlight.js, KaTeX; 01c step 3): their own plan next, as the biggest of 01c's leftovers.
- **Feedback notes** (01c step 6): parked until plan 24's step 5, the agent's `applied` marks, proves itself in a real round; it likely retires them.
- **Dock side and a right-pane collapse** (01c step 1): only if missed, as decided.

## Decisions / notes
- From the plan-24 try (2026-12-04, a1): copying a portion of the text, its Markdown provided by the server.
- From the chat (2026-12-04): one button in the same place, doing different things by the context and its signals, and changing its look when something is selected.
- From the chat (2026-12-04): planned and reviewed in `/edit-md` now; not built in this round.
- From review (2026-12-04), approved with the recommendations, unannotated:
  1. 📋's selection state is a small corner mark in the accent colour, with the button's border in it; the width never changes, so the bar never shifts.
  2. A selection's Markdown: within one block, the exact span widened to whole inline markup; across blocks, the whole lines of each block, list markers and table rows included.
  3. Ctrl+C keeps copying the plain rendered text; a ⚙ switch makes it copy as 📋 does — step 2 builds that switch.
  4. A block picked with Alt+click counts as a selection while the popup is open on it, and 📋 copies the whole block.
  5. The theme follows the system by default.

- From the try on a throwaway page in the dev build (2026-12-04, a1): "without a fault".

### As built — deviations (2026-12-04)
- **The selection the popup is open on.** The plan said the selection stays while the popup is open; the page in fact drops the browser's selection as the popup opens and keeps the span in its draft. 📋 follows that draft — the span, or a picked block — and a live selection in the document otherwise; what you see is as planned.
- **A picked block copies as the block itself:** the rich text is the block's element, not the text range inside it, so a list item stays a list item.
- **A quote the server cannot place** comes back as the whole lines of its blocks, called widened.
- **Ctrl+C by ⚙** leaves the browser's own copy event empty and writes the clipboard right after, as the Markdown needs a round trip to the server.
- **Diagrams also follow a change of the system's theme** while ⚙ follows the system; the plan named only a change of ⚙.
- **The forced dark colours repeat the system's dark list** in `app.css`, with a line saying the two change together; one list for both would need the page to pick the theme before its first paint.
- **`SourceLines.Around`** is now the one helper for whole lines, in `BlockDiff` too; at a span ending in a line break it no longer reaches into the next line.
- **`copy.ctrlC`** sits in ⚙ *Comments*, beside the comment popup it acts on.

### Lessons
- This PC runs a dark Windows, so headless Chrome starts dark: a check about the system's theme sets it first.
- The same lesson as plan 24, again: `roundtrip.mjs`'s one long block made a second `cancelPopup`; `node --check` caught it before the run.
