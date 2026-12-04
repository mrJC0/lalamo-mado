---
feature: repo-corpus
status: parked
created: 2026-11-27
---
# 21 Repo corpus — review a whole repository of Markdown through one window

## Goal
Keep the reviewer in the picture when one comment on one file makes the agent edit many files, or restructure folders.
Today's review works over a single file, which hides how far a single edit reaches across the repo.

**Parked 2026-11-30:** kept in the background while the review editor is honed (see 01, *Next*).
Round 1's single-file items — the path in the top bar, a click opening its folder, AI-free links between files — moved to plan 22.
Rounds 4 and 6's single-file items — undoing one change, and marks saying why each change happened — moved to plan 24 (2026-12-04).

## Ideas so far (round 1, raw — more to follow)
- Merge the two approaches: the single-file review, where dictation is the precision input, and a view of the repo as one thing.
- WYSIWYG fits one focal point (an email, an exact file); this plan is about editing the corpus as a whole.
- The browser as a proxy for a file explorer: the server loads the repo's folder tree and the page makes it browsable.
- Smallest first step, even for today's single-file editor: show the file's full path in the label.
- Clicking the path opens it in Explorer, through the server.
- Generalize: a server-side config maps a file (by type or pattern) to any program or action; the agent can adjust that config.
- Mechanical, AI-free links: a link between Markdown files in the rendered page resolves algorithmically to a file the server knows, and clicking it runs a preconfigured action.
- First actions: open the referenced file in a new window for annotation; open it in Explorer; run any configured program over it.
- With the agent allowed to tinker, links can do more, but the base stays AI-free or nearly so.
- Overlaps with IDEs, from another angle; we already have commands to open a file or its folder.
- To explore: server and client generate action links over files one-to-one, with no AI in the loop.

## Ideas so far (round 2)
- Over a whole repo the work is step-by-step editing: the process moves in stages, even more than today's single-file diff.
- One window keeps track of progress throughout the session.
- It borrows the timeline concept, but the steps are not equal.
- Once the agent's turn is done, the changes can be presented per file in several ways, and the reviewer picks:
  - the diff, kept as today;
  - an AI-composed summary, ordered by impact (order selectable), explaining what needs explaining;
  - a file overview: which files were touched, where they sit in the tree, how many lines changed, and a short brief of what happened in each.
- The whole edit step as a graph, built by the agent as part of its summary: clickable, nodes are files, edges are whatever the step needs (links, moves, dependencies).
- That costs extra agent work, but the scarce resource is the reviewer's attention, and a large corpus edit has to direct it.
- Every one of these views (diffs, summaries, graph nodes) stays commentable, as the annotator is today.

## Ideas so far (round 3)
- Two ways to review a corpus:
  - annotate the existing files directly, several of them;
  - or, more conveniently, the agent composes a temporary working MD, and the changes are pushed back from it into the individual files.
- Either way, approval happens over several files, so the reviewer needs a way to travel through them.
- Beyond a static folder tree to click through, the core is asking the agent, in the background, for a set of clickable links to walk.
- Links into originals carry what the annotator already does: marks on the parts the reviewer should look at.
- In the composed file, the agent's further work is solid, clickable links into the original files.
- The composed file feels like the better approach, but tastes differ, so build both: the folder tree, and a composed temporary MD whose links to the originals are the mainstay.
- With a composed file, the agent also prepares the originals silently in the background, highlights included, in case the reviewer opens them.
- A click must not wait seconds for that, so the agent prepares ahead and spends the extra tokens; it is cheap, there is time, and it can run in parallel.
- This rules out parallel work by others on the same corpus, which is hardly a problem: people can't keep up anyway.
- Parallelizing was only ever a proxy for getting this kind of overview.

## Ideas so far (round 4) — timeline and git
- The timeline holds two kinds of nodes:
  - an annotate node: review the files as they stand; the agent asks for input and supports the reviewer with read-only queries and highlights, and avoids editing;
  - a review-changes node: review and annotate the changes that landed, efficiently, with a quick revert button.
- Approval is implicit; what the second node offers is an optional revert, not an Approve.
- Git could carry the story: per-file commits whose messages already describe the change, transposed mechanically into the page and the graph.
- A chain of semantic per-file commits could then be squashed into one commit once the step is approved.
- Whether leaning on git is optimal is not settled.
- Either way the agent needs pointers for building its changes in a shape that displays well.
- The timeline also shows what happened in git, and when in the review each stage landed, so every stage traces back.
- Keeping the page truthful is hard when the agent, another process or another session changes the same repo in the background.
- The agent is still seen as the git master user.
- People should not be afraid to make changes, because they see the changes are easy to reverse.
- Changes land in place: the files are already in the state the page shows (as far as we can ensure, with one worker on the corpus), and the timeline only records how they got there.
- A revert button, easy to grasp for someone not schooled in programming or git.

## Ideas so far (round 5) — open fast, enrich in parallel
- Links to files translate directly, so build them first; the existing seek mechanism then runs in parallel, and the page shows it as running.
- A file opens for inspection at once, while its highlights may still be pending; AI support never stands in the way of opening the editor.
- Minimize the time from "editing can begin" to "full support is in": the reviewer's time is the precious part, and slow AI features run in parallel.
- Delegate generously in corpus mode: other agents can compute the support information.

## Ideas so far (round 6) — what a step produces, and why
- A step's results are not only edits to files in the repo: it may write an email, or change a file on SharePoint through the Graph API.
- Activity can reach well outside the domain of files.
- Describing those results falls mostly to the agent's summary, but some of it may be formalized into something steadier and faster to process.
- At the least, the report formally separates changes by category (repo files, mail, remote files, …).
- In the review-changes node, the summary traces cause to effect: which prompt, or combination of prompts, led to which edits across several files.
- Shown as a graph, or by restating the input next to the changed files it led to.
- Each intention, as the agent understood it, gets a label and a colour, and a seek-like highlight that shines through every document it touched.
- The result is a composed picture of how the agent processed the reviewer's input, with colours to follow and links into the files it changed.
- The summary is not one static report but views from the side of intentions:
  - the reviewer picks one or several intentions;
  - the rollout of file changes switches to the ones the agent believes serve them.

## Graph drawing — a separate part, maybe its own plan
- Mermaid lays out files poorly, with overlaps; the graphs in the onboarding tour look far better.
- Make the tour's style the default graph drawing; Mermaid stays available.
- Investigate a proper layout algorithm for it: the tour pictures (`onboarding/tour/img/draw.mjs`) are placed by hand today, so there is no layout engine yet to reuse.

## Open questions
- Could the page URL carry the file's path, so a link names the file itself?
  A link can't outlive the server session it points into, so this may be pointless; undecided.
- Git as the backbone of the timeline (per-file commits, squashed on approve), or a record of the server's own?

## Tasks
- [ ] Wait for the next round of ideas before shaping this.
- [x] Round 1's single-file items moved to plan 22 (2026-11-30).

## Decisions / notes
- Timeline buttons: the agent is git master and runs them.
  Hard-wired git commands come in only if the agent proves unreliable even at the most basic operations, as a direct fallback.
- A reverted node: the agent marks it as reverted and moves it off the main track as a sidestep.
  There is no way forward from it in git terms; it stays only to comment on what was there and what should have been different.
- The revert's main job is a clear signal, for a reviewer not versed in git, that they are giving those changes up.
- A revert does not roll the session back.
  Rolling back the session could arrive late as an expert feature, like spinning off a new agent; ordinary reviewers aren't expected to need it.
