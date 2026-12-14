---
feature: onboarding-showcase
status: active
created: 2026-10-29
---
# 05 Onboarding showcase — learn edit-md by doing

## Goal
A first-time user gets on board fast.
The help is not a manual but a real `.md` under review, so every capability is seen working, not described.

## Ideas from review (2026-10-29, lorem round 3, a1)
- **A real document in process.** A showcase `.md` edited across rounds with the diff showing; explanatory sentences can live in the diff itself — the old and new text explain what just happened. Possibly several pages, one per feature group.
- **A guided AI session.** The user is asked to do certain things through annotations; the agent approves when it sees what happened, or hints after.
- **A toggleable help overlay**, part of the regular page under a small help button: it points at the elements — toggles, draggable edges, panes, buttons — and says what each is for.
- **EN and CZ** variants of the page's buttons and texts.

## The shape (review 2026-11-18)
- **The tutorial is a review, run the way we work now** — "that's just the best possible tutorial": a skill opens `.md` pages in edit-md and the agent instructs the user to do what the system can, answering through the page as in any review.
- **Several pages, one per group of capabilities**, each saying what can be tried there; the user tries it, or skips a page that is not for them.
- **One brief page first, a table of contents**, perhaps opened from the chat only, so the user picks what to try.

## The tour (decided 2026-11-23)
- **Not waiting for 15 and 16** any more: the core loop, dictation and settings are stable, and a page per group lets 15 and 16 join as pages when they land.
- **Overview apart from the tour** (review 2026-11-23): `00_overview.md` is reading only — the principles, one review start to finish, who does what — and ends with a line that opens the tour or a real `/edit-md`.
  The hands-on tour is optional and tedious by nature, so it starts on its own picker page.
- **Ask your agent, everywhere** (review 2026-11-23): a standout robot badge, *ask your agent*, in a callout at least once per page.
  Each callout opens with the same sentence, *Not sure, or want it different? Just ask.*, then an example fitted to its page, then *The shift* from the old habit to the new one, so it repeats without reading as boilerplate.
  The guide tells the agent to make asking pay off: exact answers, an honest yes or no on whether something exists, and the nearest way to change it.
- **Try it hands-on, from the overview** (2026-11-23): a big *try it hands-on* badge in a box after each principle that a tour page teaches, naming that page and what you do there; Alt+click the box and Send now, and the agent opens the page.
  One more box under *Next* opens the picker.
- **Labels are instructions you own** (2026-11-23): the overview and pages 1–4 and 7 each say that a label is its instruction to the agent, shown on hover, which you can rewrite, or write a new label that does whatever you please.
  Page 7's *Advanced* section shows the layers — shipped, you, repo, this review — and pages 2 and the overview point to it.
- **Use the mic, everywhere** (review 2026-11-23): a second badge, *use the mic*, in a callout on every page next to a step where you would type, opening with *Say it, don't type it.*
  The overview sells dictation as something you control: the page's own microphone, a local model, a glossary Whisper learns from, ✨ Fix, and three to five times faster than typing.
- **The overview opens with the purpose:** the tool is for the planning phase, because starting to build is now easy before you know what exactly you are building; the chat is a distraction from planning and thinking; working in the page slows you down and gives you time to think.
- **The overview also says** that threads keep topics apart while one session answers them all, and when to go back to the chat: starting a review, a user-only skill the first time, anything beyond the document.
  Also that you no longer need a third-party IDE, since you can build one yourself; that you read while the agent works; and, as advanced use, that the file can be a throwaway page the agent writes to orchestrate several things: a second chat, a thread per topic.
- **Pages** in `onboarding/tour/`: `00_overview.md`, `00_tour.md`, the picker, then one page per group — comment and ask, blocks and stamps, rounds and changes, marks and Seek, who answers, dictation, settings and your own page.
  Each says what to try in numbered steps with the exact keys, and carries its own practice text to try it on, linked from the steps, with a link back up.
- **Bullets, not prose** (review 2026-11-23): each step is a short heading with one bullet per action.
- **Exact places** (2026-11-23 run): every step says where its control sits — *top right*, *along the popup's top*, *at the bottom of a mark's card* — never just *at the top* or *in the popup*; and the picker and page 1 say that hovering a button or icon says what it does.
- **An icon per kind of doing** opens each bullet, an SVG with its meaning on hover, explained in a legend on the contents page: select, click, press keys, type, speak, say it in the chat — all the reviewer's colour — the agent does this, in the agent's, and what you should see.
- **A role picture** under each page's title shows that page's exchange: what you do, what reaches the agent, what it does, what you see.
  Icons and pictures are drawn by `onboarding/tour/img/draw.mjs`, in light and dark.
- **The agent's part** is `onboarding/tour/GUIDE.md`: copy the pages to a fresh folder, open the contents, open a page on a send from its row, do each page's setup (marks on page 4, session-scoped settings on page 7), and say in each reply whether the event matches the step.
- **Started by** `/edit-md tour`: the edit-md skill reads the guide from the tool home, so the install adds no skill.

## Tasks
- [x] Pages and guide written (2026-11-23).
- [ ] Run the tour through, page by page, and fix what does not match the page (deferred 2026-12-01, see 01's *Next*).
- [x] `/edit-md tour` (2026-12-02): `scripts/publish.ps1` copies `onboarding/tour/` into the tool home, without `img/draw.mjs`, so the release and the dev build both carry it; the edit-md skill sends `tour` to the guide. The guide now leaves `wait` to the skill: one for the session (plan 20).
- [x] README's *Use* and the onboarding smoke test point at the tour (2026-12-02).
- [ ] The catch-up below: what landed since the pages were written — 15, 16, 22, 24, 25, 26 and 01's *Next* item 10.
- [ ] Help overlay: where the help button sits; how pointers anchor to elements; dismiss and remember.
- [ ] Localization: a string table for the page (EN default, CZ); how the language is chosen.

## Catch-up — proposed 2026-12-09
The pages date from 2026-11-23; seven features have landed since, and the tour teaches none of them.
Next in 01's order, before rung 2 of *agent operates the page*.

### What goes where
| landed | where it goes in the tour |
|---|---|
| Chat strip (16) and the chat card (10) | new page 8 |
| `edit-md show`, "take me to …" (24) | new page 8 |
| Links and plain paths that open (22) | new page 8 |
| 📂 Find & open (15) | new page 8 |
| 📋 copy: the page, a selection, a picked block; Ctrl+C by ⚙ (24, 25) | new page 8 |
| Words on change cards, why each change was made (`applied`), ↶ undo (24) | page 3, round 2 |
| The mic only in the window you are in (10) | page 6 |
| Theme, code colours, text width, the repo's icon and colour (24, 25, 26) | page 7, a new *Look* step |
| A look change lands in `custom.css` (24) | page 7, the 🎨 step |
| A page error named on the dot (24) | not in the tour: nothing to try |

### Page 8 · Around the page — new
- **Chats in the top bar:** ask two questions with Send now; each becomes a chip; ⏳ while the answer is due, ● when it is unread; hover a chip for the card with your comment and the last reply; 📌 keeps one at the front.
- **Take me there:** a comment *take me to the table*; the agent answers with `show`, the page scrolls and flashes; again with the popup open, and a chip offers the jump instead.
- **Links that open:** a link to another `.md` opens it as a tab; a path written plainly opens the same way; Ctrl+click or Shift+click shows it in its folder; a click on the file name in the top bar shows the document in its folder.
- **📂 Find & open:** on a passage that only hints at a file (*the picker page*), Alt+7; the agent finds it and opens it, and the top bar says what opened.
- **📋 Take it with you:** 📋 beside the saved time copies the page; with text selected, only that; paste into a mail for rich text and into a chat for Markdown; Ctrl+C copies the same by ⚙ → *Comments*.
- Its practice text links to the copy's own `00_tour.md`, writes one tour page's name as a plain path, has a table to be taken to, and a code block to copy in colour.

### Additions to pages 3, 6 and 7
- **Page 3, round 2:** the Changes cards show words struck and inserted (⚙ → *Changes* for before and after); each change carries the agent's `applied` mark saying why; optional: ⚙ → *Changes* → ↶ on, undo one change and see the file go back, and the agent says what it heard.
- **Page 6:** *Only where you are* — dictate, click into the chat and keep talking: 🎤 goes dashed red and nothing lands; come back and it carries on in the same box.
- **Page 7, Look:** ask the agent for the dark theme; a JSON block in the practice text shows Dark+ by default, *Follow the page* one ⚙ choice away; the space beside the text; the repo's icon in the tab and its colour, after `/setup-repo-icon`.
- **Page 7, 🎨:** says a look change lands in `custom.css`, which a reinstall keeps.

### Around the pages
- **The picker** gets row 8 and the new words on rows 3, 6 and 7.
- **The overview** gets a *try it hands-on* box for page 8 after *Threads keep your thinking apart*, and one line under *The file stays on disk*: a link or a path opens with a click, no AI in the path.
- **`GUIDE.md`** gets page 8: `show` for *take me to*, `launch` for a `find`, an `opened` notice noted with no reply; for page 3, the `applied` set after Apply & review and `undone` reported in one line.
- **The role picture** `img/p8-around.svg` from `draw.mjs`, in light and dark.

### Steps & gates
1. **Pages 3, 6 and 7, and the picker's rows.** *Built 2026-12-11; gate checked against `Settings.cs` and the page's own titles.*
   *Gate:* every new step names its control's exact place and the ⚙ wording as `Settings.cs` has it; every new icon explains itself on hover.
2. **Page 8, its picture, the overview's box and the guide.** *Built 2026-12-11; gate checked on a copy of the tour served by the dev binary: `00_tour.md` and `06_dictation.md` resolve there.*
   *Gate:* page 8 stands on its own, as every page does; its links and paths resolve inside the tour's copy folder.
3. **Walk the changed pages** — 3, 6, 7 and 8 — with `/edit-md-dev tour` after `scripts/deploy-dev.ps1`, and fix what does not match. *Looked over 2026-12-14 on the dev build from `1bff213-dirty`: fine, no fixes. The steps were not tried one by one: each feature they teach was tried in real use as it landed (24, 25, 26, 01's item 10).*
   *Gate:* each step does what its page says, in your run.
   This settles the deferred run-through for those pages; 1, 2, 4 and 5 are unchanged and stay as walked before.
4. **Release:** install from the commit that lands it, which also brings 26 to the release.

### Not in this step
- The help overlay and localization tasks above: they stay open in this plan, untouched.
- A page error (24, step 1): it shows only when something breaks.

### As built — steps 1 and 2 (2026-12-11)
- **Page 3:** round 2 shows the words on change cards, *Before and after* by asking, and the `applied` marks; *Optional: take a change back* with ↶; Approve moved to a short *Done* section, so skipping the optional part still ends the page.
- **Page 6:** *Only where you are* sits between *Speak a comment* and *Spoken and typed*, on the comment still open; the dashed 🎤 shows only while the page stays in view beside the chat, as coming back resumes at once.
- **Page 7:** *Look* — the theme, either way, so a page already dark still shows the change; the code colours on a JSON block added to the practice text; the space beside the text. The repo's icon and colour are a note, as the tour's copies sit outside any repo and show neither.
- **Page 8:** `08_around-the-page.md` as proposed; its practice text has two sentences to ask about, *the picker page*, `06_dictation.md` written plainly, a link to `00_tour.md`, a table and a JSON block. Picture `img/p8-around.svg`: *take me to the table*, the table flashed, two chat chips.
- **Overview:** under *Threads keep your thinking apart*, a line on the chips and *take me to …*, then page 8's box; under *The file stays on disk*, a line on links and paths.
- **`GUIDE.md`:** page 3's `applied` marks, undo turned on for the session, `undone` reported in one line; page 8's sends, `show`, the `find` on the picker, and `opened` noted.

### Decided in review (2026-12-09, approved unannotated)
1. **One new page 8**, not the new features spread over pages 1–7: none of the seven is about moving around the page, and page 1 stays the shortest way into the loop.
2. **📋 on page 8**, beside the other things that leave the page; page 1 keeps to comment and ask.
3. **↶ undo on page 3** is an optional step, turned on by asking the agent, as it is off by default.
4. **The walk-through covers only the changed pages**, as 01 deferred the full run on 2026-12-01.

## Decisions / notes
- Overlaps labels-as-contract (01b): the shipped doc explaining each default label is part of what the showcase teaches.
