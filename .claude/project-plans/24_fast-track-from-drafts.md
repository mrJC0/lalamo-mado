---
feature: fast-track-from-drafts
status: landed
created: 2026-12-04
---
# 24 Fast track — what the drafts hold for the review page today

## Goal
The writer (18), the repo corpus (21), the agent operating the page (`ideas/agent-operates-the-page.md`) and tab diagnostics (23) hold items that need neither a moving document nor many files (asked 2026-12-04).
They fit the review page as it is, so they move here and land now, while their sources stay parked.
Each source notes what moved.

## What moves, cheapest first
0. **The text uses the width it has** (review 2026-12-04, a1: the sides of the main text are too big, and it feels fixed every day).
   The text column is capped at `110ch` and centred (`.markdown` in `client/app.css`); at 15 px that is about 900 px of text, so a wide window or a collapsed outline leaves hundreds of pixels empty on each side.
   The fix of 2026-11-19 raised the cap and cut the padding: it moved the number, not the rule.
   Decided in the same review (a3–a6): fill, but not edge to edge — a share of the column stays empty on each side; and list items get room by what they are, not all alike.
   ⚙ *Look*: `look.sideSpace`, the space on each side in % of the column (8 by default, never under the 24 px the change bars and mark ticks need); `look.docWidth`, the longest line in characters, 0 filling the column (default), any other number capping and centring as 110 did.
   A list item whose own text wraps gets 0.5 em above and below it, measured as rendered; one-line items stay packed.
   ✅ Built 2026-12-04, seen in the review through the dev overlay folder; `roundtrip.mjs` checks the width settings.
   *Gate:* the text fills its column but for 8% on each side; a cap of 40 centres it; 0% still leaves 24 px; in this plan, the steps stand apart and the short bullets below them stay packed.
1. **A page error says so** (from 23).
   `pollInbox` (`client/api.js`) catches the fetch and the page's own handling in one `catch`, so any exception in the page shows as *edit-md server unreachable* and is thrown away.
   A failed fetch keeps that text; an exception in `onMessages` or `onCaughtUp` goes to `console.error`, and the dot's title says *page error: <message>*.
   *Gate* (`roundtrip.mjs`): a handler that throws shows *page error*, not *unreachable*.
   ✅ Built 2026-12-04; `roundtrip.mjs` makes the page's own handling throw and sees the dot amber and named.
2. **`custom.css`** (from the idea, rung 4).
   `index.html` links `/custom.css` after `app.css`; the server answers it from the overlay folder (`~/.claude/edit-md/client/`), else with an empty stylesheet, so a page without one logs no 404.
   The skill's 🎨 row: a setting first, then `custom.css`, and a copied page file only when neither can carry the change.
   *Gate:* a rule in the overlay's `custom.css` shows after a reload; with none, the console stays clean.
   ✅ Built 2026-12-04; `roundtrip.mjs` fetches the empty sheet, then sees a rule of the overlay's on the page.
3. **The repo's icon and colour** (from the idea, *Repo colour*).
   The server reads the icon as `/setup-repo-icon` writes it: the first emoji of `<git root>/.claude/rules/repo-icon.md`, else `<git root>/.claude/repo-icon.md`; the colour from `~/.claude/repo-registry.json` (under `CLAUDE_CONFIG_DIR` when set), the key compared without case on Windows.
   The tab title leads with the icon (`🖍️ plan.md — edit-md`, `[dev]` still first), and the bar shows it before the file name, its hover naming `/setup-repo-icon`.
   ⚙ `look.repoColor`: a chip behind the file name (default) | a stripe along the bar | a tint of the side panes | off.
   *Gate:* a document in this repo opens as `🖍️ … — edit-md`; with a colour in the registry the chip takes it; a repo with neither file looks as today.
   ✅ Built 2026-12-04 (`Server/RepoIdentity.cs`); `RepoIdentityTests` for the emoji, `roundtrip.mjs` for the title, the bar, the chip and ⚙'s stripe; every other document in the suite has neither file and looks as before.
4. **📋 Copy the document** (from 18).
   A 📋 beside the file name puts the document on the clipboard as rich text, the rendered page without the review's marks, and as plain text, for pasting into a mail or a chat.
   *Gate:* the clipboard holds `text/html` and `text/plain`, and the HTML carries no `data-` attributes or highlight markup.
   ✅ Built 2026-12-04; `roundtrip.mjs` reads both types off a stubbed clipboard: HTML without the page's attributes, plain text equal to the file.
5. **Why each change happened** (from 21, round 6, and its impact-ordered summary).
   After Apply & review, the agent opens round N+1 and marks what it changed in a set `applied`: one mark per annotation it acted on, in that annotation's label and colour, its note saying what was done and naming the annotation (`a3`).
   The change bars say where; the `applied` set says why, clickable in the left pane, and the next round replaces it.
   Skill only, plus ⚙ `review.explainChanges` (on by default), stamped on the `submit` event, since the marks cost the agent tokens.
   *Gate:* a lorem round with three notes applied reopens with an `applied` set of three marks on changed blocks, each in its note's label; with the setting off, none.
   ◐ Built 2026-12-04: the setting, the `explainChanges` flag and the hint on the `submit` event, and the skill's row; `roundtrip.mjs` sees the flag on by default and gone with ⚙ off.
   Open: the marks themselves are the agent's work, so the gate's first half waits for a real Apply & review round.
6. **The agent shows you a place** (from the idea, rung 1, single stops).
   `edit-md show <docId>` with one target: `--line N`, `--quote "…"`, `--heading "…"`, `--mark <set>[/n]`, `--thread aN`.
   The target lands a third down the screen and flashes, as a change card's click already does; no mark, no left-pane row.
   Never yank: with the popup open, typing or dictating, or a scroll in the last few seconds, a chip *The agent wants to show you: Risks ▸* waits for a click instead.
   ⚙ `agent.show`: jump unless you're busy (default) | always offer a chip.
   The answer says `{"shown": true}` or `{"shown": "offered"}`.
   *Gate:* `show --heading` scrolls an idle page; with the popup open it offers the chip; `--thread` opens the thread.
   ✅ Built 2026-12-04 (`client/show.js`, `/show` and `/shown`); `roundtrip.mjs` shows a heading, a line, a mark and a thread, offers the chip with the popup open and by ⚙, and refuses a place not found.
7. **Words in the Changes list** (from 18, step 2).
   `Markdown/WordDiff.cs`: an LCS over words inside each `changed` pair `BlockDiff` already makes.
   A change card shows the new text with inserted words tinted and removed ones struck, instead of the new and the old text one under the other.
   The document body stays block-level, as 01c settled; the writer's ghost text in the body stays in 18, which reuses `WordDiff`.
   ⚙ `changes.detail`: words (default) | before and after.
   *Gate* (`WordDiffTests`, `roundtrip.mjs`): a one-word edit shows exactly that word struck and its replacement tinted.
   ✅ Built 2026-12-04; `WordDiffTests` and `roundtrip.mjs` (*nightly* struck, *hourly* tinted; before and after by ⚙).
8. **↶ Undo one change** (from 18, step 3, and 21, round 4's revert).
   ↶ on a change card puts that block back as it was, mechanically and without the agent: the server splices `before` over the change's span (an added block removed, a removed one put back at its anchor), and the page re-renders as on ↻.
   Refused when the file differs from what the page shows (*the file changed since — ↻ first*).
   The agent is not woken for it: the next event of any kind, `submit` and `aborted` included, carries `undone` — each block's lines and the text put back — and the skill says not to redo it unless asked.
   Behind ⚙ `changes.undo`, off by default (review 2026-12-04, a7): off, no change card shows ↶.
   *Gate:* off, no ↶; on, ↶ on a changed block leaves the file equal to the previous version in that block only; the next `send` carries it, and so does a `submit` with nothing else sent.
   ✅ Built 2026-12-04; `BlockDiffUndoTests` puts every kind of change back byte for byte, `ReviewDocumentTests` the refusal and `undone` told once, `roundtrip.mjs` the click, the file and the next `send`; the `submit` case rides on the same `Raise`.

## How we proceed
As run (2026-12-04): `/implement` built steps 1–8 in one go after the review, with the tests per step; the tries on throwaway pages and the per-step commits come at the hand-back.

- **On `main`, one step per commit**, the plan's step ticked in the same commit; no branch, since nothing here changes how the review loop works.
- **Steps 1–4 as one batch:** each small and page-side, built one after another, then tried together on one throwaway test page.
- **Step 5 next, on its own:** a skill change and one setting, tried on a real Apply & review round — this plan's next one, if it comes in time.
- **Steps 6, 7 and 8 one at a time,** each with its own throwaway test page, since each changes something you look at all the time.
- **Each step's loop:** build, unit tests and `roundtrip.mjs` green, `scripts/deploy-dev.ps1`, the test page in `/edit-md-dev`, your try, then the commit.
- **The release** installs from a named commit (`install.ps1 -Ref`) after the batch and after step 8, not after every step.
- **Stop and ask** when a step turns out bigger than written here, rather than widening it silently.

## What stays where it is
- **18:** versions, the slider, roll-out, Restore, Bring back, ghost text in the body, editing a block yourself — they need the document to move, which the review page must not do.
- **21:** corpus views, the graph, the git timeline — they need many files.
- **The idea:** tours, Look, Attention, extensions, the master switch, the agent panel, CDP screenshots — still undecided there, and Look and Attention need the switch first.
- **23:** `edit-md debug` and its skill section — only if step 1 does not name the cause next time.

## Decisions / notes
- From the ask (2026-12-04): what the drafts hold that the single-file review page can take easily goes on a fast track.
- From review (2026-12-04), the open questions' recommendations, unannotated: 📋's plain text is the Markdown source; ↶ stays here, last; 11's reply shine and end card stay in 11; 24 sits before 01c's leftovers in 01's *Next*.
- From review (2026-12-04, a1–a6): step 0 added and built in the review itself — see step 0.
- From review (2026-12-04, a7): ↶ behind a ⚙ switch, off by default.
- From the try on a throwaway page (2026-12-04, a3): "everything works" — `show` to the table, the word cards and ↶ on a removed list item among them.
- From the same try (a1), next and not built: 📋 for a selection — the selected part as rich text, and its Markdown from the server by the selection's source span; planned in 25.

### As built — deviations (2026-12-04)
- **Step 1:** the page error stays on the dot, amber, until a reload, and its title says to reload; the plan had only the title, which the next good poll would have wiped within 25 s.
- **Step 3:** a new ⚙ section, *Look*, holds the repo colour with step 0's two settings; a registry colour other than `#rrggbb` is ignored, as `/setup-repo-icon` writes only that form; the closed page's title leads with the icon too.
- **Step 4:** the rich text leaves out the front matter, and keeps a diagram's SVG whole, whose styles hang on its own ids and classes; the 📋 sits right after the saved time.
- **Step 5:** the flag goes only with Apply & review that carries notes, and the hint spells the `mark` call, so the agent needs no skill lookup; *Agent* is a new ⚙ section, with step 6's setting.
- **Step 6:** a sleeping tab answers nothing within 10 s, and `show` then says `"unanswered"`; a document with no tab is refused (*open it first*); a heading matches without case, whole first, then in part.
  Dictating counts as busy through where it happens, the popup or a reply box, rather than a check of its own.
- **Step 7:** the words compared are the block's Markdown, as its old text always was; a block too long to compare word by word (over 250,000 word pairs) keeps before and after.
- **Step 8:** the splice is wider than written: the stretch between the change's neighbouring blocks in the new version gives way to the same stretch of the old one, separators and list markers included, so a lone change comes back byte for byte (`BlockDiff.Undo`); after an undo the other changes stay marked against the same version; `undone` carries `kind`, `lines`, `putBack` and `takenOut`, and the event's hint names it.
- **Tests:** `roundtrip.mjs`'s re-open check now reads a changed card's struck and inserted words, the new default, instead of its old text.
- **Step 8, from the try:** `undone` first reported the stretch it spliced, separators included (`putBack: "- two\n-"`, `takenOut: "-"`, `lines: "23-24"` for a list item); it now reports the whole lines of the blocks only (`- two`, line 23). The file itself was right throughout.

### Lessons
- A long Python heredoc through Bash was cut short and nothing ran; edits went through script files from then on.
- ASP.NET's static files step aside when an endpoint matches a path, so `/custom.css` is an endpoint that looks in the overlay itself.
- Changing an element's size inside a `ResizeObserver` callback reports a loop: the list spacing waits for the next frame.
- `roundtrip.mjs` is one long block: a new check's `const` names must not repeat earlier ones.
- The try caught what the tests did not: they compared the file after an undo, never what the agent is told about it; `BlockDiffUndoTests` now checks that too, for a list item and a table row.
