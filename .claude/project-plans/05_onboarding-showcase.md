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
- [ ] Pages for plans 15, 16 and 22, which have landed: chat shortcuts, open from the page, 📂 Find & open.
- [ ] Help overlay: where the help button sits; how pointers anchor to elements; dismiss and remember.
- [ ] Localization: a string table for the page (EN default, CZ); how the language is chosen.

## Decisions / notes
- Overlaps labels-as-contract (01b): the shipped doc explaining each default label is part of what the showcase teaches.
