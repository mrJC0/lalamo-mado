---
feature: html-review
status: landed
created: 2026-12-11
---
# 31 HTML review — layouts explored and refined in the browser

> **A plan since 2026-12-16, fast-tracked**, moved from `.claude/ideas/` after four review rounds on 2026-12-11 and a note on 2026-12-16.
> The design below stands as reviewed; *Fast track* and *Open — before building* are new, and the full build order further down stays the roadmap.

## Fast track — the first slice (2026-12-16)
The smallest page you can review a real `.html` in, with nothing of the Markdown page at risk: build order steps 1 and the core of 2.

**In the slice**
- `edit-md open page.html` opens an HTML review in the session's window, as an `.md` opens today; one `wait`, one queue, threads, replies, the chat strip, dictation and the send row as they are.
- The page rendered in a frame on its own origin, its folder's CSS, images and fonts served beside it, the agent's scripts running; reload on save of the file or a stylesheet it links.
- Commenting as on the Markdown page (*The comment stays as it is*): select text for a quote; Alt+click picks the innermost box, Alt+wheel and Alt+↑↓←→ travel the tree from there; either opens the same popup.
- The agent gets `quote`, `lines` and `exact` as ever, plus `html.element` (the start tag) and `html.viewport` (the frame's width).
- HTML's own label list, lean — 💬 ❓ ✏️ ➡️ ✅ ❌ — and a short HTML guide beside the binary, read on the first HTML event.

**Later, in build order:** ⏸; viewport presets; a point on empty space; `mark` and `show` by element; HTML's own ⚙ set; variants and change marks; sets, arrows and regions; screenshots and images; the mock skill.

### Steps & gates
1. **Stamping** — `Html/HtmlStamping.cs`: a positional tokenizer that puts `data-src-start` and `data-src-end` on every start tag of the served copy, leaving the file untouched; the bridge script injected before `</body>`; an anchor located to `lines` by quote within its element, else the element's own range with `exact: false`.
   *Gate:* unit tests — every element's range in the source, void and self-closing elements, comments, `<script>` and `<style>` bodies, an unclosed `<p>` or `<li>`, a quote found inside its element.
2. **The server** — `.html` opens as an HTML review behind a format seam in `ReviewDocument` (render, locate); `/html/{docId}/…` serves the stamped page and its folder, scoped to it, on the frame's origin; a file watcher reloads the page on save; `DocumentView` says `format: "html"` and where the frame lives; HTML's labels layered as Markdown's are.
   *Gate:* `roundtrip.mjs` and the unit tests stay green; `open page.html` answers as an `.md` does; nothing outside the document's folder can be fetched.
3. **The bridge** — `client/html-bridge.js`, injected into the frame: selection to an anchor, Alt+click pick and its travel with the outline, annotations highlighted in the frame, all through the message contract below.
4. **The page** — `client/html.html` and its own module, importing the shared ones unchanged (popup, labels, threads, chats, mic, hotkeys, prefs, send row) and copying from `app.js` what is Markdown's.
   *Gate for 3 and 4:* in `tests/e2e/html.mjs`, a comment on selected text and one on an Alt+clicked box reach the agent with the right `lines` and `html.element`; a reply lands in the thread; a save on disk reloads the frame with the highlights back in place; a script in the page cannot reach the review page or the API.
5. **The agent's side** — the HTML guide; a line in the edit-md skill pointing to it on the first HTML event.
   *Gate:* a fresh session reviewing a small HTML page with you edits the right element from your comments.

### Delegation
Orchestrated by the session; parts with no shared files run in parallel as subagents, each with its own tests; the session integrates, runs every suite and deploys the dev build between rounds.
- **Round A, in parallel:** stamping (step 1); the bridge (step 3) against the contract below; HTML's label list and its layering.
- **Round B:** the server (step 2), on stamping's API.
- **Round C:** the page (step 4), on the server's view and the bridge.
- **Round D:** the e2e test and the agent's guide (step 5), then your try on the dev build.

### The contract between the page and the frame
`postMessage` both ways, one shape: `{edmd: 1, type, …}`; the page checks the frame's origin, the bridge the page's.
- frame → page: `ready {width}`; `selected {quote, prefix, suffix, srcStart, srcEnd}`; `picked {srcStart, srcEnd, text}` (the server reads the start tag from `srcStart`); `clicked {id}`, a plain click on a highlight, to open its card; `cleared`; `resized {width}`.
- page → frame: `highlight {items: [{id, kind, srcStart, srcEnd, quote?}]}`; `focus {id}`; `outline {srcStart, srcEnd} | null`; `travel {step: "up" | "down" | "left" | "right"}`, added 2026-12-16, as Alt+arrows reach the frame only while it has focus and the popup takes it.
- As built (round A): quotes read as the browser renders them — whitespace runs one space, `<br>` and block boundaries a space, script and style left out; `outline X` makes X the current pick, so travel goes on from it; a quote not found falls back to a box around its element; a pick and a selection replace each other without `cleared`.
- The reviewed page's own scripts share the frame's origin and can post `selected`, `picked` or `clicked` too: the page takes them only as pointers, and nothing reaches the agent without the reviewer acting in the popup.

## Open — before building
1. **The slice:** is *In the slice* the right first cut, or should something from *Later* — ⏸, viewport presets, `mark` and `show` by element — come in now?
   → As listed: it is the loop end to end, and every *Later* item adds to it without changing it.
   **Decided in review (2026-12-16, a1):** as listed.
2. **The frame's own origin:** the same server reached as `localhost` while the review page is on `127.0.0.1` — two origins, one listener — or a second port?
   → `localhost`: no second listener to start, find a free port for, or keep alive; `AllowedHosts` already admits it.
   **Decided in review (2026-12-16, a2):** `localhost`. Mostly against accidents rather than attacks: on one origin a mock's own code clearing storage would take your drafts with it.
3. **Stamping:** a tokenizer of our own, or AngleSharp's parser with its source positions?
   → Our own: no dependency, start tags exact; an element's end from its end tag, an implicitly closed one ending where its parent or next sibling starts. AngleSharp gives only a start position, so its tree would not spare us the ends.
   **Decided in review (2026-12-16, a3):** our own — we never build a tree; the browser builds it from the stamped copy, each element keeping its own start tag's position.
4. **HTML's labels now, or Markdown's until use settles them?**
   → A short list of HTML's own now, as decided in round 4.
   **Decided in review (2026-12-16, a8):** HTML's own, kept lean and extended as use asks, never ahead of it: 💬 comment, ❓ question, ✏️ change, ➡️ move here, ✅ keep, ❌ drop.
5. **Where it is built:** on `main`, the Markdown page untouched and every suite green at each round, or on a branch merged once the slice works?
   → `main`: the only shared server code moves behind the seam in round B, covered by `roundtrip.mjs` and the unit tests; a branch would only delay finding a break.
   **Decided in review (2026-12-16, a9):** `main`.
6. **The left pane:** an outline of the page's headings now, or later?
   → Later: the right pane (annotations and replies) is the loop; the outline is a nicety.
   **Decided in review (2026-12-16, a10):** later.

## Tasks
- [x] Settle *Open — before building* in review (2026-12-16): all six as proposed, the label list leaner.
- [x] Round A: stamping; the bridge; HTML's labels.
  - [x] Stamping (`Html/HtmlStamping.cs`, 16 unit tests) and HTML's labels (`client/html_comment_labels.json`, layered under `html_comment_labels.json`, 3 unit tests) — built 2026-12-16 by a subagent; 307 unit tests green.
    Known approximations: misnested formatting tags (`b`, `i`, `a`) not repaired as the browser does, so a quote in a cloned one falls back to `exact: false`; elements the browser invents (`tbody`, an implied `body`) unstamped, falling back to the nearest stamped ancestor; a copy saved from a stamped page keeps its old stamps.
  - [x] The bridge (`client/html-bridge.js`) — built 2026-12-16 by a subagent, with its own headless test, `tests/e2e/html-bridge.mjs`, 17 checks; Alt+wheel and Alt+arrows reach the frame through CDP, a real mouse and keyboard on Windows not yet tried.
- [x] Round B: the server — built 2026-12-16 by a subagent; 318 unit tests, `sealed.mjs` green, `roundtrip.mjs` green with the committed page files.
  - **The seam:** `IDocumentFormat` (`Server/DocumentFormat.cs`) — `Read`, `ChangesSince`, `Locate`, `TargetOf` — with `MarkdownFormat` making exactly today's calls and `HtmlFormat` beside it; `.html`/`.htm` are HTML.
  - **On the frame's origin only `/html/` answers;** files beside an HTML page are not served on the review origin; `/api` refuses the frame's `Origin`.
  - **Reload on save** (`Server/HtmlReload.cs`): the page or any web asset under its folder, settled 300 ms; other `.html` files are variants of their own and reload nothing.
  - **Refused for HTML for now:** mark, show, `push --quote`, sealed words, copying a selection's source.
  - Not yet: `html.element` in a delegated run's prompt.
- [x] Round C: the page — built 2026-12-16 by a subagent: `client/html.html`, `html-app.js`, `html.css`, the shared modules imported unchanged; `tests/e2e/html.mjs`, 10 checks; the bridge's test 19.
  - **Beyond the brief:** after a save the page re-anchors every annotation against the new source (by the element's whole source, then its start tag), and one not found goes to the agent by its quote alone; the frame is sandboxed without top navigation, so a `_top` link cannot take the review away; `outline null` also drops the bridge's last selection.
  - **Known:** a reload puts the frame back at the top; Esc inside the frame does not reach the review page; ⚙ still lists Markdown's settings; the overview (27) is not wired into the HTML page yet; a page folder with files changing often reloads the frame often.
- [x] Round D: the e2e test, the guide, your try.
  - [x] The guide, `onboarding/html/GUIDE.md`, shipped beside the binary as `html/GUIDE.md` by `publish.ps1`; the edit-md skill reads it before the first HTML event.
  - [x] Your try on the dev build (2026-12-16): a selected sentence and a picked card arrived with exact `lines` and their element, replies landed in their threads, splitting the pricing card into a section of three reloaded the frame on each save of the page and its stylesheet — "everything ok".

## What it is
- **The loop:** the agent writes an `.html` file, you see it rendered, point, draw and talk, and the agent edits the source. Review always works on that file, never on a live page.
- **Three ways in** (round 4): a stylish page out of the blue, which the agent drafts and you massage into its final details; a static page to edit, where the text matters as much as the layout; a faithful mock of an existing page.
- **You point and talk; the agent handles the source.** The page never shows you elements, tags or CSS: no inspector, no "this is the div". Labels, too, the agent makes as the review needs them.
- **Places as much as text:** "this gap", "that column", "this, under that" — feedback chat carries badly — beside the wording of the page itself.
- **One page at a time:** a screen of an app, not a whole site to walk through.
- **Two different pages.** The HTML page is not the Markdown page: what a selection, a pick, a change or a round means differs profoundly. Even a gesture both offer means something else — Alt+click picks a block there and the innermost box here. They share a toolbox behind them, never a page.
- **Markdown never pays for HTML.** The Markdown page, its settings and its behaviour stay exactly as they are.

## Explore and refine
For HTML both are needed, and they do not conflict.

| | **Explore** — spin out variants | **Refine** — work one page |
|---|---|---|
| on screen | each variant in its own browser tab | one page |
| you | ✅ good on a header here, ❌ reject on a density there | annotate, draw |
| the agent returns | the next variants, or a merge | the page, edited |

- **A variant is a file, and a file is a tab.** The page builds nothing to compare them; you switch tabs as in any browser. The file name says the intent — `b-denser-grid.html`.
- **Variants come from separate runs in parallel,** through the runs and send buttons the page already has.
- **Breadth or evolution is your call, and there is no mode to pick.** The page follows from the file and says which case it is in its top bar: a page you have not seen shows no change marks; one you have seen shows what changed since; one with a parent — a variant evolved from another, or a mock from its copy of the original page — shows what changed against that parent and names it. Unrelated variants are never diffed against each other.
- **A winner, or a merge** the agent makes from your picks, becomes the page you refine.

## What the agent gets
- **Events, as from the Markdown page.** What you did — clicks, drags, regions — arrives as an annotation event carrying the elements it targets, as the page computed them (see *Computed by the page*). The agent reads the result; it never reasons from source about what a rectangle meant.
- **A screenshot with each annotation:** the page as rendered, cropped to what it targets, drawings included; ⚙ `html.screenshots`, on by default.
- **The images inside** the targeted elements — their `<img>` and background files, by path.
- **Its own render check:** `edit-md html screenshot <docId> [--width N]`, for when it is unsure how an edit plays out.
- The agent `Read`s screenshots and images when the look matters; one it does not need costs nothing.

## Anchors
**The server makes them; the agent writes no ids for us.**
- **The served copy is stamped:** a positional HTML parser gives each element its place in the file, and `data-src-start` / `data-src-end` go onto its start tag; nothing else is re-serialized, and the file on disk stays untouched. It works on any HTML, a colleague's file included.
- **For the agent's edit, exact:** `lines` point at the element in the version the page shows. A box with no text has an empty `quote`, so the event carries its start tag, `html.element: "<div class=\"card\">"`, to find it by when `fileChanged: true`.
- **Ids the agent would have to write decay** — forgotten, duplicated, renamed on the next rewrite. An `id` already there is used as one more selector.
- **Weakest: a mark or thread on a textless box after a rewrite.** Text re-anchors by its quote; a box by its `id`, its origin id in a mock of an existing page, else a fingerprint — tag, classes, attributes, place among siblings. How often that misses is to measure.
- **Elements a script creates** have no source: they fall back to the nearest stamped ancestor with `exact: false`.
- **The agent points back the same way:** `mark` and `show` take `--element` or `--origin` besides a line.

## In the page
### The comment stays as it is (2026-12-16)
- **Commenting is Markdown's, reused whole:** the popup with its free text and dictation, labels, threads and the send row work on the HTML page as they do today. What differs is what a comment points at and which labels it offers (see *Labels*).
- **Visual annotations are new targets, not a new kind of comment:** a pick, a point, a set, an arrow or a region opens the same popup, so whatever you draw you can still say in your own words.
- **They come in beside text selection, never in its place:** selecting and typing work as on the Markdown page, and a plain drag still selects text. The visual gestures sit on keys of their own or behind a mode you switch on and off — which, to settle on the running page; their keys rebind from the hotkeys table like any other.
- **Alternatives may grow beside it** — a one-click label, a drawing that needs no words — without taking the free text away.

### Pointing
- **Select text,** as on the Markdown page: a quote, anchored to its element, for the wording — a static page is mostly text.
- **Pick a box:** Alt+click picks the innermost element.
- **Travel the DOM tree from there (round 4)** — as Visual Studio's Expand and Contract Selection do for code: Alt+wheel up widens the pick to the parent, Alt+wheel down narrows it back along the same path; Alt+↑ and Alt+↓ do the same by key, Alt+← and Alt+→ step to the previous and next sibling. The pick's outline on the page shows where you are — no element names. Whether the browser leaves Alt+wheel free is to verify.
- **A point on empty space:** "this gap" is the innermost element under it plus the point, measured to the pixel within its box and as a fraction of it — the pixels exact at this width, the fraction landing in the same gap at another.
- **Viewport presets** — phone, tablet, desktop; the width rides on each annotation.
- **Reload on save** of the `.html` and the stylesheets it links.
- **📋** copies what you picked as it renders; the outline lists the page's headings.

### Arrows, sets and regions
- **Sets of places (round 4).** Shift+Alt+click collects picks and points into one annotation, in one of two modalities chosen in the popup:
  - **a group,** unordered — "these three: the same padding";
  - **a sequence,** numbered and chained on the page — "this reading order", "tab through them like this".
- **An arrow is a sequence of two.** Drag from one place to another, as on a screenshot — with its key held or the mode on, since a plain drag selects text — or pick the subject and arm 🎯 in the popup so the next pick is the target; both give the same two-item sequence.
- **Regions:** drag a rectangle over an area, the same way — "this whole band is too dense".
- **Several in one annotation,** numbered on the page and in the comment ("1 → 2, and tighten region A"); hovering one says what it links. A `move` label makes the common case one click.
- **A drag moves annotations, never the document.** The page never edits the file; whether the agent acts at once — Send now — or later is the skill's and your instructions' business.

### Computed by the page, never guessed by the agent
- **Each place in a set or an arrow:** the innermost element under it, the point in pixels and as a fraction of its box, and `at` — before, after or on — from where on the box it lands. The event carries them as `html.sets: [{ordered, places: […]}]`.
- **A region:** the smallest element that holds it; the elements it covers fully, only the outermost; the ones it cuts, each with how much lies inside.
- **Each element named is a full anchor** — `lines`, start tag, text — and the viewport width and scroll position ride along.

### Labels (round 4)
- **HTML has its own default label list,** separate from Markdown's, as its settings are: `html_comment_labels.json` beside each `comment_labels.json`, the repo's and yours.
- **Its vocabulary is layout's,** to draft in the plan and settle by use: ➡️ move here, ↔️ align with, 🟰 same as, 📏 bigger or smaller, 🫧 too dense or too sparse, ✅ keep, ❌ drop. It may well turn out that an arrow and a plain sentence carry most of it.
- **Ad hoc labels matter more here than anywhere.** The agent makes a set for one review on the fly — "🟢 goes green", "🅰️ take from A" — and it lives only as long as that review. `edit-md labels <docId> --set` does this already, for that review only; the HTML guide tells the agent to offer such a set when it opens a round of variants.

### Scripts
- **The original page's scripts are never replayed:** without its backend they cannot work, and that is not the goal.
- **The agent's scripts run.** Animation, a toggle, a tab strip: it writes a `<script>` into the file or a `.js` beside it, and the page runs it and reloads it on save. The file is the channel, so the script persists and carries back with the rest.
- **Safe because the frame has its own origin.** Same-origin, a script in the reviewed file could post an annotation the agent takes as yours — a prompt injection through the page. On its own origin it reaches neither the review page nor the API.
- **⏸ freezes the frame** while you draw or pick, so an animation does not move the target.

## From an existing page to a mock
Point at an existing rendered page — any app, any stack — and get a mock as faithful as possible, reworked freely, then carried back.
- **The original page is never opened for review** (round 4): the agent makes the mock first, and every review works on that file.
- **For now a skill, not a feature of edit-md** (round 4). The way from a running page to a decent mock is left open and written as a skill the agent follows; edit-md only reviews what comes out. A page that is not static — behind a login, with a dialog open, with real data — may need you along the way, and that is understood.
- **What the skill does, roughly:**
  1. **Copy the page** as HTML and CSS, never as a picture: the DOM after its scripts ran, with form values and open `<details>` written in; stylesheets, images and fonts beside it; scripts removed; the URL, width and time recorded. Through the browser's DevTools protocol, a "save complete page" tool, whatever works.
  2. **Make it faithful:** fix what the copy missed, from the copy and the app's source.
  3. **Write origin ids:** a short `data-origin="o17"` on every element, and a table beside the file — `o17` → its path in the original DOM. The agent keeps them through every later rewrite; a new element has none, and a check flags an origin that vanished while its content survived.
- **You review the mock** as any HTML file — explore from it or refine it.
- **Carrying it back is the agent's** (round 4): from the reworked mock to the app's source, it finds its own way, as it manages such work well today. Nothing is built for it; the origin ids are its map — by them, each element was moved, changed, removed (its origin gone) or added (no origin).

## Architecture
- **One server.** The queue, threads, rounds, marks, labels, runs, dictation, Find & open, ↶ and the chat strip do not care what the document is; they are about 85 % of the code, and one `wait` serves every tab in one window.
- **HTML's own page** beside `index.html`. It imports the modules that work for it unchanged — threads, chats, mic, labels, hotkeys, the popup — and copies what hard-codes the Markdown view: `app.js`'s document half, `marks.js`, `show.js`, `changes.js`. No `if (html)` in a shared module: the alternative to a flag is a copy, and copies may drift on purpose.
- **The frame on its own origin,** for a real viewport, CSS that cannot touch the review chrome, and scripts that cannot reach the API. The document view runs inside it as a bridge script the server injects, talking `postMessage` to the review page.
- **On the server,** `Markdown/` moves as it is behind a format seam — render, locate an anchor, cut diff units, widen a selection for 📋 — and HTML gets the second implementation. Of the 39 API routes, 8 touch the format, and each gets a second implementation, not a second route; HTML's own routes — the stamped page and its assets, the bridge, screenshots, clones — sit under `/html/`. Unit tests and `tests/e2e` stay green at every step.
- **The browser launches with its debugging port** from the start, for screenshots through the DevTools protocol, which the mock skill can use too. `edit-md debug` can add one only after the window closes, since Chrome ignores the port on a profile already running.

### Settings
- **Two sets.** Each page has its own ⚙ and its own settings, even where both have one of the same name. Markdown keeps today's keys untouched; HTML has its own under `html.` — `html.look.theme`, `html.screenshots` — with its own values and defaults. `edit-md settings <docId>` lists the set of that document's page.
- **The one exception: dictation** (settled, round 4). The `dictation.*` settings describe your voice and this PC, not a page, so both pages share them.

### The agent's contract
**Settled (round 4):** one queue, routing and envelope; everything HTML adds in its own channel.

| layer | single | HTML's own |
|---|---|---|
| **the queue** | ✔ one `wait` for every tab, in the order you acted | — |
| **routing verbs** — `open`, `push`, `thread`, `events`, `delegate`, `launch`, `labels`, `settings`, `status` | ✔ unchanged | — |
| **event envelope** — kind, docId, round, label, text, scope, threads, dictation | ✔ unchanged | — |
| **anchor fields** — `quote`, `lines`, `sourceStart`, `exact` | ✔ one meaning everywhere | — |
| **what only HTML knows** | — | `html: {element, point, viewport, origin, sets, regions, screenshot, images}` — an arrow is an ordered set of two |
| **placing verbs** — `mark`, `show` | ✔ as they are | `--element`, `--origin`; refused on a Markdown document |
| **HTML-only verbs** | — | `edit-md html screenshot`, `edit-md html origins` |
| **the skill** | ✔ one skill, one event table | an HTML guide beside the binary, read on the first HTML event — as the tour's `GUIDE.md` is — so a Markdown-only session never loads it |

- **The queue stays single:** two queues need two background `wait`s, lose the order between tabs, and double the bookkeeping of which tab a `wait` covers.
- **What HTML adds stays under `html`:** shared fields keep one meaning, and a Markdown-minded reading of an event cannot misread HTML's.

## Build order
1. **HTML's own page and the format seam;** Markdown's client untouched.
2. **Static HTML:** stamped anchors, the page's folder served, the frame on its own origin with the bridge, the agent's scripts, ⏸, picks and points, viewport presets, reload on save, `mark` and `show` by element, the `html.` settings.
3. **Explore:** variants by parallel runs, one tab each; change marks since last seen and against a parent.
4. **Arrows, sets and regions,** with what they cover computed by the page.
5. **Screenshots and images:** the debugging port from the first launch; a screenshot with each annotation; `edit-md html screenshot`.
6. **The mock skill:** from a running page to a faithful mock, with origin ids. Carrying it back is left to the agent.

## Open questions (from the idea)
- Assets: serve the document's folder, scoped to it, so relative CSS, images and fonts load. → In the fast track, step 2.
- Change marks: a diff of the source misses a stylesheet change that moved everything. Is a before/after screenshot the real change mark, later?
- The bridge: how much of the copied document view runs inside the frame, and how small the `postMessage` protocol can stay.
- The name: `edit-md open layout.html` works as is; a rename can wait until it hurts.

## How we got here (2026-12-11)
- **Round 1.** You proposed a separate edit-html with ids the agent writes; I argued for one product and server-made anchors. Settled: one server, server-made anchors. Yours: linking two places, points on empty space, arrows and regions computed by the page.
- **Round 2.** I proposed refactoring Markdown's client first; you refused to put working code at risk. Settled your way: HTML's own page, shared only while unchanged, copied where it differs. Yours: running pages enter as a mock, with origin ids.
- **Round 3.** Yours: explore and refine; variants as tabs, not a board; the agent's scripts run, the original's never; a drag moves annotations only; two different pages with two sets of settings; HTML's specifics in a channel of their own; screenshots and images with each event.
- **Round 4.** Shortened and unified. Arrows for Markdown dropped: the Markdown page is not touched. A mock's copy of the original counts as its parent for change marks. Settled: the contract split as proposed, with a single queue; dictation settings shared by both pages; the original page is never opened for review — the agent makes a faithful mock first, by a skill for now; no MVC specifics.
- **Note, 2026-12-16.** Yours: commenting stays as it is, reused whole. Visual annotations are new targets that open the same popup, on keys of their own or behind a mode, beside text selection; alternatives may grow next to the free text, never in its place.
