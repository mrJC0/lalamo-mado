---
feature: agent-operates-the-page
status: idea
created: 2026-12-03
---
# The agent operates the page — scroll first, then seams for ad hoc changes

> **Draft for talking over.** Nothing here is decided.
>
> **Scooped 2026-12-04:** rung 1 with single stops, the repo icon and colour, and `custom.css` moved to plan 24; the rest stays here.
> **Rung 2 (Look) dropped 2026-12-14**, in review as plan 30 the same day: selecting a passage and Send now already gives the agent "this", with its quote and lines, and asking from the chat instead cuts against the page-first premise. The master switch waits for a rung that needs it.

## The seed (2026-12-03)
Let the agent act on the open page from behind, asked from the session's chat or from a comment in the page.
Scrolling is the clear first need: "take me to X" without a 🔍 Seek and the marks it leaves.
Beyond that, vaguely: hooks the page offers to overlay scripts, a silent log of where the reviewer looks and points, and a client that takes a profound change of behaviour, asked in a comment, without the agent reworking its code base.
What burns tokens for little sits behind ⚙ switches that are off by default.

This is also a store of ideas for plan 18, the AI writer, where the agent works on the content of the page live.
Questions we cannot see yet may come up there, and having them written down here first costs nothing.

## Who changes the page, and how (review 2026-12-03)
- **The repo is its author's tool first, and an inspiration for others.** Few who fork it will keep merging upstream changes; their copies will drift, and that is fine.
- **The author changes the source.** Overlays and extensions buy them little.
- **Someone who forks lets their agent patch our code.** Clear seams help them more than a stable API: small modules, named hooks and regions, ids an agent can find.
- **So "open to change" means code an agent can patch cleanly**, not a contract we promise to keep.
- **Patch where the code base stays clean; a rewrite stays a rewrite, and stays allowed.**

## What is already there
- **Server → page.** The long-poll inbox carries messages by `kind` (`reply`, `marks`, `setting`, `reload`, `launched` …), and the agent reaches it through CLI verbs. A new verb is one more kind, nothing more.
- **Page → agent.** Events queue for `wait`.
- **Marks already scroll.** Focusing a mark brings it to a third of the screen (`marks.js`, `toggleMarkFocus`).
- **Settings are agent-driven** (plan 17): a registry, `edit-md settings --set`, the page shows the change at once.
- **🎨 Customize the page copies whole files** into the overlay folder.
- **Plan 11's work summary** already designs reading coverage and presence from the page.

## Four rungs
| rung | what the agent gets | gate | tokens |
|---|---|---|---|
| 1. **Show** | scrolls the page to a place, or walks it through several | none, a core feature; ⚙ chooses how | one CLI call |
| 2. **Look** | what the reviewer has in view and selected, right now | experimental, off | ~100 per call, only when asked |
| 3. **Attention** | presence, and which blocks were seen, per round | experimental, off | ~300 per call, only when asked |
| 4. **Seams and extensions** | patch points in the page, and scripts loaded through them | none for yours; a trust click for a repo's | none at run time |

Each rung is useful without the ones above it.
Rungs 2–4 sit under one master switch (see *One switch over all of it*).

## 1. Show — the agent scrolls the page (core)
- `edit-md show <docId>` with one target: `--line 120`, `--quote "…"`, `--heading "Risks"`, `--mark <set>[/n]`, `--thread a3`.
- The target lands a third down the screen, as a focused mark does.
- **A flash, not a mark.** The target gets a glowing box drawn right in the text. It puts no tick in the margin and no entry in the left pane, and it fades once hovered or after a few seconds. It leaves no trace, unlike a 🔍 Seek.
- **From the chat:** "scroll to where we define retention" → the agent greps the file and runs `show --line`.
- **From the page:** a comment "take me to …" → the agent answers with `show` and a one-line reply.
- **Finding a thread among many.** With 80 comments in the list, "open the thread where we settled the export" → the agent finds it (`edit-md thread`, `events`), and `show --thread a37` scrolls to its passage and opens the thread.
- **Several stops make a tour.** `show` with a list, or `--mark seek:retention` over a whole set, puts a `1/5 ▸` chip in the bar; a key or a click steps on, and each stop may carry a one-line note.
  Uses: "walk me through what changed this round", "the three places this rule bites".
- **Never yank the reviewer.** While the comment popup is open, text is being typed or dictated, or the reviewer scrolled in the last few seconds, the page does not jump. It shows a chip instead — "The agent wants to show you: Risks ▸" — that a click or a key follows. While the reviewer is away, `show` waits for them too.
- **⚙ `agent.show`:** *Jump unless you're busy* (recommended default) or *Always offer a chip*.
- The answer says what happened: `{"shown": true}` or `{"shown": "offered"}`.

## One switch over all of it
- **A master switch** covers everything the agent does to the page beyond the review itself: rungs 2–4, and anything added later in their spirit.
- **It arrives with the first feature it guards**, never before.
- **A 🛑 in the bar** shows whenever any of them is on. One click cuts the agent off: extensions unload, `view` and `attention` are refused, and `show` falls back to a chip. The hover says what it cuts and how to undo it.
- **Only the reviewer switches it back on**, by a click; `edit-md settings --set` refuses it. The agent is told why it was refused, and says so instead of looking for a way around.
- **It is a contract, not a wall.** The agent can rewrite the whole code base anyway. The switch works because the agent routes what the reviewer asks through the channels this idea defines and honours them, rather than patching the page to get its way.

## 2. Look — what the reviewer has in front of them (experimental)
- `edit-md view <docId>` → the lines and section in view, the selection with its quote and lines, the open popup and its draft, the focused mark, whether the tab is visible, and seconds since the last input.
- **Main use: "this" in the chat.** "What does this mean?" typed in the session while reading the page; the agent asks the page what "this" is, instead of the reviewer selecting it and writing a comment.
- Pull only: nothing reaches the agent unless it asks.
- My take: the cheapest experimental rung and likely the most useful; a candidate to leave the experimental section once tried.

## 3. Attention — what was seen, and who is there (experimental)
- **What a browser can tell, honestly:** which blocks are on screen (IntersectionObserver), which block the pointer is over, selections, whether the tab is visible (Page Visibility), and idle time.
- **What it cannot:** where the eyes are. Chrome has no built-in gaze tracking; webcam libraries such as WebGazer.js exist, but they are coarse and need the camera.
- **Presence is the solid signal:** reading, in the chat, or away. A hidden tab or no input for a while is reliable; dwell time on one block is not. Plan 11 uses the same three states.
- **Unseen changes, across rounds.** The page already knows which blocks are new or changed since the reviewer last saw the document. It can also tell which of those were never on screen at a reading pace, in this round or an earlier one. That matters for a document the agent wrote from scratch, and not at all for one the reviewer already knows well.
  - Before Approve, the page says so plainly: "4 changed blocks you have not seen — show them ▸", which starts a rung-1 tour of them.
  - On submit, the agent is told too, so it can say honestly that the review was not done in full.
  - It costs no tokens until submit, and someone watching what you watch is a fair motive to finish.
- **Recorded per block:** seconds in view while the tab was active, visits, last seen, and the round it was seen in. Aggregated in the page, posted every half minute or so, kept per document on the server, dropped at `stop`.
- `edit-md attention <docId> [--top 10]` → presence over the round, the changed blocks never seen, and the most and least looked-at blocks. Bounded output, never attached to events except the unseen count on submit.
- Same instrument as plan 11's reading coverage; build it once for both.

## 4. Seams and extensions
The point: an ad hoc change of behaviour becomes a small patch or a short file, not a rewrite of `app.js`.
This rung is not experimental: an emit point nobody listens to costs one check of an empty set.
Your own extensions grant no power the overlay folder does not already give.

### Seams an agent can patch cleanly
- **Every thing the page draws goes through one named render hook** — a block, a thread card, a mark, a chip, a section of a pane. In WPF terms, a replaceable `DataTemplate` per type.
- **Things carry an open bag of tags.** A thread with `tags: ["process"]`, kept with the thread, read and written by extensions and the agent alike.
- **The layout is a table of named regions** — outline, marks, chats, thread panel — and where each sits.
- **Stable ids and `data-` attributes** that `custom.css` and extensions can rely on.
- **Hooks hand out copies, not internals.** A hook gets a small object made for it, like a DTO, so a refactor inside `app.js` breaks nothing outside.
- Built as real asks need them, not all up front.

### Extensions — scripts through the seams
- **Where:** `~/.claude/edit-md/extensions/*.js` (yours) and `<git root>/.claude/edit-md/extensions/*.js` (the repo's, after a trust click — see *Risks*).
- **Shape:** an ES module, `export default { name, description, settings?, activate(page) }`; `activate` may return a `dispose`.
- **The facade, first cut** — an internal convenience, kept only while it pays its way, with no version promise:
  - events: `page.on(name, handler)` for `rendered`, `block-shown`, `selection`, `draft-opened`, `annotation-sent`, `reply`, `marks`, `setting-changed`, `submitted`, `agent`;
  - actions: `page.show(target)`, `page.toast(text)`, `page.addBarButton({icon, title, onClick})` (no button without a `title`, so every icon explains itself), `page.addPanel(…)`, `page.decorate(block, className)`, `page.draft({label, text, quote})`;
  - to the agent: `page.notifyAgent(payload)` → arrives on `wait` as `kind: "custom"`, with the extension's name;
  - rendering: `page.renderFence("chart", (code, element) => …)`, the way `diagrams.js` renders mermaid, opened up;
  - its own settings, declared in the export, show in ⚙ and in `edit-md settings` like any other.
- **Code reaches the page only as a file.** The agent writes a `.js` file with its usual file tools, so the reviewer reviews it like any other file change; there is no inline `eval`.
- **Try, then keep.** `edit-md extensions try <docId> <file>` loads a file once into that page, gone on reload; "keep it" moves the same file into `extensions/`. Each try shows as a ⚡ chip in the bar for a while, linking to the file that ran.
- **Live:** `edit-md extensions reload` re-imports the kept files in every open page (a fresh query string defeats the module cache), disposing the old instance first. No page reload, no lost draft.
- **When one throws:** it is switched off for that page, a toast names it, and the error reaches the agent as an event, so the agent that wrote it can fix it.
- **Diagnosis:** when a 🎨 change looks wrong, the agent tries a small file that reports what the DOM holds, instead of guessing.
- **In ⚙ Expert:** the active extensions, each with a switch and its description on hover.
- **A `custom.css`** beside them, loaded after `app.css`, for a look change without copying the stylesheet.

### The funnel
🎨 Customize the page takes a request in at the safest step that can carry it, and goes down only when that step cannot:
1. a setting;
2. `custom.css`;
3. an extension through the seams;
4. a patched copy of a file in the overlay folder;
5. a client of your own (`serve --client`) — the rewrite.

With a less experienced reviewer, 🎨 stays on steps 1–3 and says what a lower step would cost before it goes there.
An expert can ask for step 5 outright.

### What people will make of it
Anything is up for grabs; these are test cases for the seams, not a spec of the API. For each, the question is whether it comes out as a small patch.
- **Play:** music while reviewing, an animation on Approve, a fanfare when the agent replies. A reviewer and their agent agree on a small contract ("when I approve, play this") and the agent writes it as an extension. Whether it stays a year or a day is up to them. *Seam: events.*
- **New meaning on old things:** threads that ask a question kept apart from threads that run a process, each category drawn differently, a thread switchable between them. *Seam: tags and the thread card's render hook.*
- **A look per repo:** see *Repo colour* below. *Seam: `custom.css` and a setting.*
- **A drastic layout:** the outline and the 🔍 Seek sets as separate tabs instead of one stack. Today that is a rewrite of the page, not a patch. *Seam: the regions table.*

## Repo colour — tell the windows apart at a glance
Several review windows from several repos look alike; a colour per repo tells them apart before any text is read.
- **`/setup-repo-icon` picks the colour** beside the repo's emoji (extended 2026-12-03), and keeps it in a user-level registry, `~/.claude/repo-registry.json`.
- **The pick is an explicit list:** each colour already in use with the repos sharing it, new colours well clear of those, your own, or none. Repos may share a colour on purpose, as a group in your mind, with an optional `group` name in the registry.
- **The colour is yours, the icon the repo's.** The icon stays in the repo's `repo-icon.md`, which a team shares through git; the registry mirrors it.
- **How the page shows it is a ⚙ choice:** off, a tint of the side panes, a coloured chip behind the file name, or a stripe along the bar. Colouring by file kind, or anything else, is an extension's job.
- **The icon leads the tab title** — `🖍️ plan.md — edit-md` — which edit-md does not do yet.

## Other ideas, unsorted
- **An agent panel:** Markdown the agent keeps current in a docked pane — "applying 4 annotations, 2 done", a table of open decisions. No code, so no gate; unlike a reply, it updates in place.
- **A tour after Apply & review:** the agent walks the reviewer through each changed block with a one-line why, built on rung 1.
- **Extensions add hotkeys and send buttons** through the facade, under the same rules as the built-in ones.
- **Screenshots through CDP.** The server could start its Chromium profile with remote debugging, so the agent sees the page as the reviewer does, to check a 🎨 change. It costs image tokens and opens a debugging port any local process can use. Only if wanted.

## Risks
- **The document is data; the reviewer's comments are requests.** You opened the page and ask explicitly, so a comment carries the authority of a chat message. An instruction written in the reviewed file is never a request, above all in a file someone else wrote. The edit-md skill says so since 2026-12-03.
- **Code in the page runs past Claude Code's own checks.** It gives the agent no new power, but what it does in the browser — a fetch, a launch through the server — is not reviewed as a Bash call would be. → Code reaches the page only as a file the reviewer can see, and 🛑 unloads it.
- **Is the browser the server starts inside Claude Code's sandbox or outside it?** Not checked; to verify before extensions are built.
- **A repo's extension is a stranger's code with a path to start programs.** → It loads only after the reviewer trusts that repo once, by a click in the page, never by `--set`.
- **Tokens.** → Nothing here reaches the agent unasked, except the `custom` events an extension chooses to send and the unseen count on submit; `view` and `attention` are pull and bounded.
- **Yanking the reviewer.** → The busy rule in rung 1.

## Settings, sketched
| key | section | default |
|---|---|---|
| `agent.show` | Agent | jump unless you're busy |
| `agent.pageAccess` | Agent | on; 🛑 turns it off, and only a click turns it back on |
| `repo.color` | Look | off, or how the repo colour shows |
| `experimental.view` | Experimental | off |
| `experimental.attention` | Experimental | off |

Your own extensions need no setting, since an empty folder loads nothing; a repo's need the trust click.

## Order, if it goes ahead
1. **Show**, with the busy rule, the flash and its ⚙ choice: one verb, one message kind, the scroll code marks already have.
2. **Repo colour and icon in the page**; the skill already records both.
3. **Seams and extensions** as the first real 🎨 asks need them: `custom.css`, the extensions folder with try and keep, the funnel.
4. **The master switch, then Look.** The switch lands with the first experimental rung.
5. **Attention**, presence and unseen changes first, together with plan 11's work summary.
6. **CDP screenshots**, only if wanted.

## Open
1. **A 👁 Show label among the chips, or plain comments the agent reads as such?** → I'd start without one; add it if dictation wants a hotkey for it.
2. **May the agent switch the experimental settings on when asked, or only the reviewer by a click?** → I'd let the agent switch `view` and `attention`; repo extensions by click only.
3. **Does 🛑 also stop replies, marks and `show` outright?** → I'd keep replies and marks, since they are the review itself, and turn `show` into a chip.
4. **Does the attention log outlive the session?** → For unseen changes it must outlive a round, so I'd keep it per document beside the last-seen versions and drop the rest at `stop`.
5. **Unseen changes: experimental, or a ⚙ setting of its own, on by default?** It is page-side and costs no tokens until submit. → I'd make it its own setting, on.
6. **How does rung 4 learn which seams to build?** → On each 🎨 request, the agent notes in one line how deep it had to go and which seam it lacked; after five or ten, the seams worth building pick themselves.
7. **Should `show` bring its tab to the front when the reviewer is in another one?** A page cannot do that reliably; CDP can.
8. **Becomes a plan** once this talk settles, probably rung 1 and the repo colour first and the rest parked.

## Outside this idea
- **`+ General` had no hotkey** (review 2026-12-03). It now opens with Alt+G, rebindable in ⚙ under Hotkeys, and the button's hover names the key.
