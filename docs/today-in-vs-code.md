# Today in VS Code or the Claude Code app — what is wrong with it, and what edit-md does instead

*A document about saving time.*
*Reading it takes some; it may save you a great deal more.*

> What it says of Claude Code is checked against code.claude.com and its changelog as of 2026-12-03 (version 2.1.335); some of the newest parts need the extension's opt-in *new look*.
> **[report]** marks a community report, not documented behaviour.

## The point
- The chat is where the work gets driven forward: a turn of text in, a turn of text out, is how a language model works in the end.
- Whether it is even good at that — at keeping you engaged in what the work knows and has decided — is open to doubt; but that is not what this document challenges.
- What this document challenges is the rest: most of the practical time in development goes into getting the plan and the specification right.
- That is editing files: reading them, questioning them, settling them.
- edit-md does that part with care — in the file, where it lasts — and leaves the chat to drive.
- edit-md is a showcase: how far one review gets when ergonomics are pushed properly — every key, every pointer trip, every lost place taken seriously.

## How to read this
The default is VS Code with the Claude Code extension, the stronger of the two everyday surfaces: the Claude Code desktop app generally loses to it.
So the case is made against the harder opponent, and where the app does better, it says so.

Every part is one table, one argument per row, in four columns:
- **What the default offers** — VS Code with the Claude Code extension, as documented.
- **What people end up doing** — a projection: what a capable person ends up doing, given what the tool offers.
- **How edit-md mitigates it** — what the review page does instead.
- **What it buys** — ⏱ speed, 🎯 focus, 🧘 sanity, each icon sized by how much and followed by a few words on what it buys in that row: **⏱**{style="font-size:1.6em"} much, **⏱**{style="font-size:1.05em"} some, **⏱**{style="font-size:.7em;opacity:.25"} none.
  - **⏱ speed** — seconds and keystrokes saved; the part the Keystroke-Level Model can count.
  - **🎯 focus** — eyes and mind stay on the text: no place lost, no trip to the chat, no switch of view.
  - **🧘 sanity** — less to hold in your head, nothing lost, no surprises, trust that what you sent arrived and was understood.

The ratings are a judgement, not a measurement.
In edit-md itself, a row is the smallest block the review page picks: Alt+click or stamp a row to answer one argument.

Part 0 is the ground the rest stands on: where the work lives, the two rhythms of agent and reviewer, and what gets pushed away.
The parts after it follow one review from start to finish, then the keys, then making the tool your own.
After them: one strongman review, counted step by step; the objection that writing by hand makes you think; what already exists elsewhere; where VS Code still wins; questions for your own experience; and, to end, an invitation to try it yourself.

## Who this is for
Two audiences, and the case is made to each differently.
- **People who do not program**: git, repositories, the terminal and the editor are a wall, and they are lost in this way of working.
  Here they read a rendered page, point and speak; the agent handles the files and git, and steers them into keeping their work in files, the new way, with AI backing.
  The file still lands in the repository as the contract; they never have to touch git for it.
  Part 0's *Where the work lives* is written for them.
- **Seasoned developers**: the tooling is no problem; the habits are.
  They stick to the old ways of thinking, take the chat plus their editor as already optimal, and believe typing it out is where the thinking happens.
  They would gain as much; they just do not think it can work for them.
  The strongman review and the objection are written for them.

## 0. The ground

### Where the work lives — for people who do not program
Developers keep what lasts in files by habit: code, commits, a README.
This part is for everyone else.

| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| A chat that steers the session | keep their decisions in the chat, the only place they know | every review ends in the file: the agent applies the notes to it | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} decisions kept in the file |
| The session as the memory, gone or blurred on `/clear`, a compaction or a new session | start every session by explaining it all again | the file is read again by every later session: nothing to explain twice | **⏱**{style="font-size:1.6em"} no explaining it all again · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} every session starts informed |
| A transcript nobody else sees | have nothing to hand a colleague; "what did we agree" has no answer | the file is shared and versioned, and a repo's labels, glossary and settings live beside it in `.claude/edit-md/` | **⏱**{style="font-size:1.05em"} nothing to retell a colleague · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} one shared answer to what was agreed |
| Git, a repository and a terminal as the way to share files | stay out of git, and so out of the team's shared work | the agent writes the file and commits it when asked; they only ever see the rendered page | **⏱**{style="font-size:1.05em"} no git to learn · **🎯**{style="font-size:1.05em"} only the page to look at · **🧘**{style="font-size:1.6em"} in the team's work without git |

The chat stays for starting and steering work; what must last goes into the file.

### Two rhythms: the agent's turns, your reading
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| A chat that runs in turns: you speak, the agent works, the agent answers | fall into the agent's rhythm: speak when it is their turn, then wait or watch | the page never waits on the agent: you read on, and notes queue on the server | **⏱**{style="font-size:1.05em"} no waiting on the agent · **🎯**{style="font-size:1.6em"} reading never stops · **🧘**{style="font-size:1.6em"} you set the pace |
| The agent's turn at the bottom of the chat | stop reading to read the agent's turn, then find their place again | the agent's answer lands under the note it answers; the document never moves | **⏱**{style="font-size:1.05em"} no trip to the chat · **🎯**{style="font-size:1.6em"} place kept · **🧘**{style="font-size:1.05em"} the answer is where you asked |
| Messages queued into the running turn | push several topics into one turn, and get one mixed answer | the agent is woken one event at a time, in the order you acted | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.05em"} one topic at a time · **🧘**{style="font-size:1.6em"} no mixed answers |
| One way to talk: the next message | pick between asking now and losing the thought | *Send now* for what needs an answer now, drafts for what can wait, the end of the review for the rest | **⏱**{style="font-size:1.05em"} the right channel at once · **🎯**{style="font-size:1.05em"} no holding a thought · **🧘**{style="font-size:1.6em"} nothing lost between turns |

The rule behind it: where the two rhythms clash, the reviewer's sanity and focus win over being AI-friendly at all cost, even when that costs the agent a wake-up or some tokens.

In practice the cost is smaller than it looks:
- The server costs the agent something of its own: a wake-up per event, a short CLI call per answer, the event's JSON.
- Against that, the agent goes over the whole document far less often: it reads only the lines a note points at, never re-prints the document, and settles a note in fewer turns, because the note carries its place and its intent.
- The wake-ups come more often, but each is small; the whole-document passes they replace are the large cost.

### Nothing you had goes missing
Much of today's searching is for things nobody needed to search for: they were there a moment ago, and something pushed them away.

| what gets pushed away | what people end up doing | how edit-md keeps it in place | what it buys |
|---|---|---|---|
| The answer, by the next message in the chat | scroll the chat back up to find it | it stays under its note, beside its passage (part 3) | **⏱**{style="font-size:1.05em"} no scrolling back · **🎯**{style="font-size:1.6em"} the answer where you asked · **🧘**{style="font-size:1.05em"} nothing to look for |
| Your reading place, by every trip to the chat | find the passage again | the document never moves (part 3) | **⏱**{style="font-size:1.05em"} no refinding · **🎯**{style="font-size:1.6em"} reading never breaks · **🧘**{style="font-size:.7em;opacity:.25"} |
| An earlier decision, by a long chat or a compaction | search the history, or ask again | its thread, anchored to its passage (part 4) | **⏱**{style="font-size:1.05em"} no history search · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} decisions stay findable |
| The chat about one topic, by newer chats | hunt through the history or the tabs | a chip that keeps its slot, or 📌 (part 4) | **⏱**{style="font-size:1.6em"} one click to it · **🎯**{style="font-size:1.05em"} no hunting · **🧘**{style="font-size:1.05em"} every chat in sight |
| The agent's open questions, by its next answer | map "1. … 2. …" back to the text by hand | marks, listed under their heading until settled (part 9) | **⏱**{style="font-size:1.05em"} no mapping back · **🎯**{style="font-size:1.05em"} questions shown in place · **🧘**{style="font-size:1.6em"} nothing overlooked |
| What changed, by the next revision | re-read the whole document | the round's changes, marked (part 8) | **⏱**{style="font-size:1.6em"} read only what moved · **🎯**{style="font-size:1.05em"} straight to the changes · **🧘**{style="font-size:1.6em"} nothing re-checked twice |

## 1. Reading the document
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| A long answer as a chat message, in a narrow pane | read 200 lines of plan in a column built for short turns | any Markdown file renders in a wide column, in its own browser window per session, each document a tab | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.6em"} a wide page, its own window · **🧘**{style="font-size:1.05em"} long text reads as text |
| A chat that fills with the agent's work between the answers: tool calls, file reads, edits, status lines; the focus view (Ctrl+Alt+F) hides tool calls, tool results and thinking behind expandable rows, but the turns still stack up | scroll past the chatter to find the content, and see a few lines of answer per screen | the agent's work never reaches the page: the screen holds the document, your notes and the answers, nothing else | **⏱**{style="font-size:1.05em"} no scrolling past chatter · **🎯**{style="font-size:1.6em"} a whole screen of content · **🧘**{style="font-size:1.05em"} nothing to filter out |
| Plan mode's plan as a Markdown document with inline comments | comment on the plan, and on nothing else: for any other `.md` it is an open feature request ([#82643](https://github.com/anthropics/claude-code/issues/82643)) | any Markdown file, in every round | **⏱**{style="font-size:1.6em"} comments on any file · **🎯**{style="font-size:1.6em"} no quoting in a chat · **🧘**{style="font-size:1.05em"} one way for every document |
| Plan comments, sent before Claude begins | give feedback once; the docs describe no answer under a comment, no follow-up, no next round; [report] comments sometimes never arrived ([#72234](https://github.com/anthropics/claude-code/issues/72234)) | each note gets its answer under it, can be followed up, and the next round shows what changed | **⏱**{style="font-size:1.05em"} follow-ups in place · **🎯**{style="font-size:1.6em"} answers under the notes · **🧘**{style="font-size:1.6em"} feedback arrives and is answered |
| The source view | read pipes, hashes and fences; lose the thread in tables and nested lists | rendered, Mermaid diagrams and front matter included, all of it commentable | **⏱**{style="font-size:1.05em"} no parsing markup · **🎯**{style="font-size:1.6em"} read what was meant · **🧘**{style="font-size:1.05em"} tables readable |
| The Markdown preview, read-only | read in the preview, act in the source, with the chat beside them — three panes sharing one window, each a third of it — and keep the two views in step in their head | the rendered page is where you act: every block maps back to its file lines | **⏱**{style="font-size:1.6em"} no second view · **🎯**{style="font-size:1.6em"} read and act in one place · **🧘**{style="font-size:1.6em"} nothing to keep in step |

## 2. Pointing at the spot
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| A selection in the source editor, shared with Claude; Alt+K inserts `@file#5-10` | read in the preview, then find the same lines again in the source to select them; for the preview the docs describe nothing | select in the rendered page: the selection is the reference | **⏱**{style="font-size:1.6em"} no finding lines in the source · **🎯**{style="font-size:1.6em"} select what you read · **🧘**{style="font-size:1.05em"} the reference is exact |
| The prompt box | retype or paste the passage, often not exactly; take the eyes off the text and find the place again | the note box opens on the selection: no menu, no copy, no quote | **⏱**{style="font-size:1.6em"} no retyping or pasting · **🎯**{style="font-size:1.6em"} eyes stay on the text · **🧘**{style="font-size:1.05em"} the quote is exact |
| A quote as plain text | send a phrase that occurs twice, and leave the agent to guess which | the place you selected decides; `exact: false` says when only the block could be placed | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} no guessing which occurrence |
| The agent re-reading the file for the context around a spot | pay for the whole file on every read: since 2.1.317 an unchanged file is no longer cut short | the agent gets `{label, text, quote, lines, sourceStart, sourceEnd, exact}`, never the document | **⏱**{style="font-size:1.05em"} shorter agent turns · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} context kept for the work |
| Selection by dragging | drag carefully across a whole item to point at it | Alt+click takes a whole block, a table row being the smallest; Alt+G a note on the whole document | **⏱**{style="font-size:1.6em"} one click for a whole block · **🎯**{style="font-size:1.05em"} no careful dragging · **🧘**{style="font-size:.7em;opacity:.25"} |

## 2b. Pointing, in depth: what exact targeting gains over naming it in the chat
In the chat you *name* a place: "the retention part", "where it says export".
In edit-md you *point* at it, and the note carries the place itself: the quote, the exact file lines, the character offsets, and whether the match was exact.
Naming asks the agent to find the place; pointing hands it over.
The difference matters most where it is least visible: in a long document the agent has not read whole.

| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Naming a place in words: "the retention part", "where it says export" | leave the agent to find it: a search, a read, a pick among the hits | the note carries the exact lines and offsets; the agent reads those lines and nothing else | **⏱**{style="font-size:1.6em"} no search turn · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} the agent starts where you are |
| One term used in several places, in different senses | ask "change export to sync", and have it changed in places they never meant, or in the wrong one only | the change is bound to the one occurrence selected; the others stay untouched | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} only what you pointed at changes |
| An agent that has not read the whole document, and edits by matching text | have it change passages it never read in context, and they never saw, because the words matched | it edits where it was pointed, and reads around that spot when it needs the context | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} no edits outside what you read |
| The agent's own Edit tool, whose old text must be unique in the file unless it replaces every occurrence | have the agent widen the text until it is unique, or replace them all — a choice made without them | the lines and offsets make the target unique before the agent reads a word | **⏱**{style="font-size:1.05em"} no widening round trips · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} no blind replace-all |
| One sentence carrying both the where and the what | have the agent split the place from the instruction, sometimes wrongly: "move the note under retention" — which note, and under which? | the where is the anchor; the what is the label and the text: separate fields, nothing to parse | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} no misread requests |
| The where dictated along with the what | have the place go through speech recognition too: "the secret results section" | the place is selected, never spoken: a misheard word can blur the instruction, never the location | **⏱**{style="font-size:1.05em"} say only what changes · **🎯**{style="font-size:1.05em"} eyes stay on the spot · **🧘**{style="font-size:1.6em"} the place is never misheard |
| Places with no good name: a table row, a diagram label, a line of front matter, the point between two sentences | describe them: "the third row of the second table", "after the sentence about badges" | Alt+click the row, select the diagram label, mark an insert point at an exact offset | **⏱**{style="font-size:1.6em"} no describing structure · **🎯**{style="font-size:1.05em"} pointing, not describing · **🧘**{style="font-size:1.05em"} exact even without words |
| A file that changed since they read it: the agent's own edit, another run's, a colleague's | point by a name that now matches something else, or nothing | the note carries the quote as well as the lines; when the file changed, the agent finds the place by quote, and `exact: false` says when only the block could be placed | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} a stale reference flagged, not guessed |
| Checking that the right place changed | read the agent's summary, or the whole document again | the next round marks exactly the blocks that changed, so a change outside what you pointed at stands out | **⏱**{style="font-size:1.6em"} no re-reading to verify · **🎯**{style="font-size:1.05em"} straight to the changes · **🧘**{style="font-size:1.6em"} every stray edit visible |
| The agent reading the whole file to be sure which place was meant | pay for the whole file on every read, since 2.1.317 | it reads only the lines a note points at | **⏱**{style="font-size:1.05em"} shorter turns · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} context kept for the work |
| The agent naming a place back: "see the part on retries" | go and look for it | marks put the agent's pointer on the exact span in the page, and its answer sits under your note | **⏱**{style="font-size:1.6em"} no looking for it · **🎯**{style="font-size:1.6em"} the place is lit · **🧘**{style="font-size:1.05em"} both sides point the same way |

In short: a name is a search the agent runs on your behalf, and every search can land somewhere else.
An agent that has not read the whole document cannot know where else the words occur, nor what they mean there.
Pointing removes the search: the reviewer's intent arrives with its place attached, and the edit stays inside it.

## 3. Asking mid-read, and where the answer lands
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Alt+Y to the prompt box, a message, Enter | leave the document to ask | Send now (Ctrl+Shift+Enter) from the note on the passage itself | **⏱**{style="font-size:1.05em"} one key from the note · **🎯**{style="font-size:1.6em"} never leave the passage · **🧘**{style="font-size:.7em;opacity:.25"} |
| The prompt box: in our use, cramped for a long note; [report] in VS Code it grows over the latest reply with no way to resize it ([#86152](https://github.com/anthropics/claude-code/issues/86152)), and Up at its top replaces the draft with the previous message ([#89928](https://github.com/anthropics/claude-code/issues/89928), open); the CLI moves the cursor within the prompt first, and only then through history | write long notes in a slot, and lose their text, or their patience, when the cursor moves up | the note box is large, docked over the lower third of the document column and resizable; the arrow keys only move the cursor; a note once added survives a reload | **⏱**{style="font-size:1.05em"} no fighting the box · **🎯**{style="font-size:1.05em"} the whole note in view · **🧘**{style="font-size:1.6em"} no text lost to the history |
| The answer at the bottom of the chat | leave the document again to read it; watch a second answer push the first one up | the answer lands under its note, beside its highlight, while you read on | **⏱**{style="font-size:1.05em"} no scrolling for answers · **🎯**{style="font-size:1.6em"} read on while it answers · **🧘**{style="font-size:1.05em"} each answer by its question |
| Messages queued while Claude works, delivered within the running turn | mix two topics in one turn | each note an event of its own; a send already on its way cannot go twice | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.05em"} topics stay apart · **🧘**{style="font-size:1.6em"} no double sends, no mixed turns |
| A chat that is busy or not, seen only in the chat | glance at the chat to see whether anything is happening | *waiting for the answer 0:12* on the card; each tab says whether the agent listens or is busy | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.6em"} no glancing at the chat · **🧘**{style="font-size:1.6em"} you know it was heard |
| Every question a turn of the main session | ask fewer questions than they should | asking costs a selection and a key; side questions can go to separate runs (part 11) | **⏱**{style="font-size:1.05em"} asking is cheap · **🎯**{style="font-size:1.05em"} ask while it is fresh · **🧘**{style="font-size:1.05em"} everything worth asking gets asked |

## 4. Several topics at once
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| One conversation, in order; the docs describe no threads | interleave topics; scroll and search to get back to one | a thread per note, anchored to its passage; follow-ups stay in it; ⤢ or a double-click opens it large | **⏱**{style="font-size:1.05em"} no scroll-and-search · **🎯**{style="font-size:1.6em"} a topic stays by its passage · **🧘**{style="font-size:1.6em"} topics never interleave |
| *Quote* and *Side question* on text in a reply (new look) | carry a piece of an old answer into a new message at the bottom, where the topic continues in the one line of the chat | the thread continues where it started | **⏱**{style="font-size:1.05em"} no carrying quotes over · **🎯**{style="font-size:1.05em"} context stays in the thread · **🧘**{style="font-size:1.05em"} one place per topic |
| Conversations in tabs | split the work across tabs: what one tab settles, the others do not know | one session answers every thread, so what is settled in one carries into the others and into the edit | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} one session knows it all |
| Searchable session history | hunt for the conversation, then scroll within it | a chip per chat in the top bar: slots that never move, `+N ▾` for the rest, 📌, ⏳ waiting, ● unread, 🤖 started by the agent | **⏱**{style="font-size:1.6em"} every chat one click away · **🎯**{style="font-size:1.05em"} no hunting · **🧘**{style="font-size:1.05em"} state seen at a glance |
| Compaction: up to five recent files read again, a file over 5,000 tokens as its path only | lose an early decision without noticing | threads live on the server; `edit-md thread` prints one back for an agent that lost it | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} decisions survive compaction |

## 5. Collecting notes, then handing them over
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Plan comments, sent together | batch notes on the plan, and only on the plan | Add (Ctrl+Enter) keeps a draft on any document; Send drafts (N) hands the drafts over as one group, mid-read | **⏱**{style="font-size:1.6em"} notes on any document · **🎯**{style="font-size:1.05em"} hand over without stopping · **🧘**{style="font-size:1.05em"} groups stay coherent |
| One long prompt | describe every place in words, scrolling between the document and the prompt for every remark | each draft carries its place already | **⏱**{style="font-size:1.6em"} no describing places · **🎯**{style="font-size:1.6em"} no shuttling to the prompt · **🧘**{style="font-size:1.05em"} each note where it belongs |
| One message per remark | let the agent edit after each, and the file moves under them while they read | drafts wait until you send them; nothing moves until you say | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.6em"} the text holds still · **🧘**{style="font-size:1.6em"} nothing moves until you say |
| "Accept this plan?" in plan mode; elsewhere nothing | end with "looks good, go on" in the chat | Approve, Apply & review or Apply silently; closing the tab means not approved; a sleeping laptop is told apart from a closed tab | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} a clear end, nothing approved by accident |

## 6. Quick verdicts on many items
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| The prompt box | type "1 ok, 2 drop, 3 ok …", though the items have no numbers | Alt+5 arms 👍 and every block you click is stamped, with no text; Alt+6 switches to 👎; a tap on Alt ends it | **⏱**{style="font-size:1.6em"} a click per verdict · **🎯**{style="font-size:1.05em"} no typing lists · **🧘**{style="font-size:1.05em"} nothing to number |
| Their own numbering | act on the wrong item when a number slips, and find out only afterwards | no numbers: you click the item itself, and the stamp carries its block and lines | **⏱**{style="font-size:1.05em"} no numbering · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} the right item, every time |
| Words chosen anew each time | write "approved" or "drop this" in full, a little differently each time | labels are fixed instructions, a repo's own if it wants; tap Ctrl+Shift for the palette, twice for the last label again | **⏱**{style="font-size:1.05em"} a key per label · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} one shared vocabulary |

## 7. Asking for changes
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| The editor: change a large text by typing and deleting, a character at a time | rework by hand everything that follows from one changed decision, and miss some of it | move the pivot in one sentence — *retention is 30 days, not 90* — and the agent carries every implication through the document; the next round marks each place it touched | **⏱**{style="font-size:1.6em"} one sentence instead of an hour · **🎯**{style="font-size:1.6em"} think about the pivot, not the keystrokes · **🧘**{style="font-size:1.6em"} no implication missed, every one shown |
| The prompt box | describe where, what goes and what comes; for a removal the *where* is all of it | ✏️ Change takes the selection and the new wording; 🗑️ Remove needs no text; ➕ Insert marks a point | **⏱**{style="font-size:1.6em"} the where comes free · **🎯**{style="font-size:1.05em"} no describing places · **🧘**{style="font-size:.7em;opacity:.25"} |
| The source editor | fix a typo by hand, fast; keep a change consistent through the document by hand, slowly | the agent carries a change through the whole document; a typo is still faster by hand | **⏱**{style="font-size:1.05em"} consistent edits done for you · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} no spot missed |
| A request phrased anew each time | ask for the same kind of change in different words, and get different results | each label is a plain instruction, shown on hover, which you can rewrite | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} same request, same result |

### What one character moves
- **Typed into the raw file**, a keystroke changes one character at most, and most keystrokes — arrows, selections, deletes to get there — change none: under one character moved per character typed.
- **Said to the agent**, measured on this very document: a 280-character note, *list the three ratings with a brief summary each, drop the summing up*, spoken and not typed, became 3,818 characters written into 169 cells across 73 rows, plus a whole section removed — about 14 characters of document per character said, and no keystroke at all.
- **The lever creates the review problem:** one sentence can move a whole document, and nobody re-reads a whole document after every sentence.
- **So the review has to be as fast as the lever:** the next round marks every block the sentence touched, lists each with its old text under its heading, and lets you question any of them in place — you read what moved, not what stayed.
- That is why parts 7 and 8 come as a pair: moving the pivot pays only when seeing what moved is just as cheap.

## 8. Seeing what changed
In practice, working through the chat alone, people spend a good share of their time re-reading text they already checked, because nothing shows what moved since they last read it.
That makes the change marks one of the most important things in edit-md: the bigger the lever of part 7, the more re-reading they save.

| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| A side-by-side diff per edit in manual mode, per change since 2.1.275, though not above 100 changes | review one edit at a time, as it lands, in the source | the next round opens with everything that changed since you last saw it marked, in the rendered page | **⏱**{style="font-size:1.6em"} one pass per round · **🎯**{style="font-size:1.05em"} changes seen as you read · **🧘**{style="font-size:1.05em"} nothing reviewed twice |
| Auto and Accept-edits modes, in which Claude edits most files without asking | let edits through unseen | the round's changes are marked whatever the permission mode | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} no edit slips by unseen |
| Rewind; the CLI's per-turn `/diff`; no per-turn diff in the VS Code docs; `git diff` after a commit | re-read the whole document after a revision, or skip it | the baseline is what you last saw, kept on disk per document, across sessions and reinstalls | **⏱**{style="font-size:1.6em"} no re-reading the whole · **🎯**{style="font-size:1.6em"} straight to what moved · **🧘**{style="font-size:1.6em"} holds across days and sessions |
| A line diff of prose | read a reflowed paragraph as wholly changed | blocks are compared as text: a reflow is no change; code keeps its indentation as meaningful | **⏱**{style="font-size:1.05em"} no false changes · **🎯**{style="font-size:1.05em"} real changes stand out · **🧘**{style="font-size:1.05em"} a diff you can trust |
| A diff of the source | map source lines back to what they read | bars in the margin, a tick where a block was removed, and a list in the left pane with the old text under each heading | **⏱**{style="font-size:1.6em"} no mapping lines back · **🎯**{style="font-size:1.6em"} changes in the rendered page · **🧘**{style="font-size:1.05em"} old text beside new |

The agent gets only a count of the changes, no diff in its context, and any changed block can be questioned in place.

The desktop app does better than VS Code here: you comment on lines of a diff, submit the comments together, and Claude answers with a new diff — still a diff of the source, one turn at a time.

## 9. The agent pointing back
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| "Open questions: 1. … 2. …" at the end of an answer | map each item back to its place in the document by hand | marks: highlights with a note, in named sets, listed under their heading, with a dot in the outline; one focused at a time | **⏱**{style="font-size:1.6em"} no mapping back by hand · **🎯**{style="font-size:1.6em"} decisions shown in place · **🧘**{style="font-size:1.05em"} nothing overlooked |
| Answers by number | answer "re 2: …", and watch the list scroll away | Resolve on a mark opens a note linked to it; marks follow edits and rounds until the agent drops them | **⏱**{style="font-size:1.05em"} answer from the mark · **🎯**{style="font-size:1.05em"} no "re 2" · **🧘**{style="font-size:1.6em"} marks stay until settled |

## 10. Finding by meaning
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Ctrl+F | miss the same idea in other words | 🔍 Seek: describe what you want to see, as to a colleague, and every place found is highlighted as one set | **⏱**{style="font-size:1.05em"} one ask finds all · **🎯**{style="font-size:1.05em"} hits shown in place · **🧘**{style="font-size:1.05em"} meaning, not strings |
| Asking the agent "where do we assume X?" | get quotes in the chat, then Ctrl+F each one back | each hit is one click away in the left pane; several seeks live side by side | **⏱**{style="font-size:1.6em"} no Ctrl+F per quote · **🎯**{style="font-size:1.6em"} a click per hit · **🧘**{style="font-size:.7em;opacity:.25"} |

## 11. Keeping the session's context clean
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Every question in the main session's context | fill the context the real work needs, and bring compaction closer | per note, who answers: 💬 the session, 🧊 a blank run, 📁 a run with the repo's context, 📝 a run briefed by the session, 🔨 a run that may edit | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} the session's context kept for the work |
| `/btw` and *Side question*: one kind of aside, answered in a side panel | ask an aside away from the passage it is about | the answer lands in the note's thread, beside the passage; the model and the effort are picked per send | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.6em"} the aside stays by its passage · **🧘**{style="font-size:1.05em"} you pick who answers |
| A new conversation for more than an aside | paste the document and explain it all again | 📝 Brief: the session writes the brief, a separate run answers, and the session never sees the answer | **⏱**{style="font-size:1.6em"} no briefing by hand · **🎯**{style="font-size:1.05em"} stay in the page · **🧘**{style="font-size:1.05em"} the session stays clean |
| The same set-up typed for the same kind of answer | type the same instructions every time they want, say, a counter-argument | a way of answering becomes a send button of its own, by asking for it | **⏱**{style="font-size:1.6em"} one click for a set-up · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} the same way every time |

## 12. Skills from where you read
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| `/skill-name` in the prompt box | leave the document to name a skill | Ctrl+Space in any note: the repo's skills and your own, a search, each one's description | **⏱**{style="font-size:1.05em"} names from a list · **🎯**{style="font-size:1.6em"} never leave the note · **🧘**{style="font-size:.7em;opacity:.25"} |
| A skill whose front matter says `disable-model-invocation: true` — an invisible switch: only you can start it, by typing `/name`; Claude never sees it, and Claude Code blocks it if Claude tries; no surface documents a mark for it | ask for it in words, and the agent cannot even see that the skill exists; after a compaction, type `/name` again without knowing why | ❗ marks such a skill in the picker until the session has run it; the agent says it cannot start it, and asks you to type it in the chat once | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} the switch made visible |

## 13. Opening what the document names
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| A file name Claude sends in the chat, opened in the editor with a click | use it: it works | the same for any path written in the document | **⏱**{style="font-size:1.05em"} any path, one click · **🎯**{style="font-size:1.05em"} no leaving the page · **🧘**{style="font-size:.7em;opacity:.25"} |
| A written link in a Markdown file opens; a path written as plain text does not | press Ctrl+P and type a name they can already see | links, plain paths (`client/app.js:143`, `C:\notes\todo.txt`) and the file's own name in the top bar open with one click | **⏱**{style="font-size:1.6em"} no Ctrl+P typing · **🎯**{style="font-size:1.05em"} open from where you read · **🧘**{style="font-size:.7em;opacity:.25"} |
| Asking the agent to open a file | spend a model turn and tokens on a mechanical act | the server opens by a fixed rule, no model, no tokens: an `.md` as a review tab, a folder in the file manager, code at the line in the session's VS Code window, a script only shown in its folder; the agent hears of it afterwards | **⏱**{style="font-size:1.6em"} opens at once · **🎯**{style="font-size:1.05em"} no agent turn to wait for · **🧘**{style="font-size:1.05em"} no tokens spent |
| Nothing for "the runner" or "the files behind this bug" | search the repository by hand | 📂 Find & open: the agent names the files, and they open the same way | **⏱**{style="font-size:1.6em"} no repo search · **🎯**{style="font-size:1.05em"} the files come to you · **🧘**{style="font-size:.7em;opacity:.25"} |

## 14. Speaking instead of typing
Speaking and typing mix freely here: talk, type a term or a symbol, talk on — the microphone never stops for the keyboard.
The reviewer of this document kept a guitar in their hands throughout.

| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Claude Code's dictation: in the CLI's tap mode typing ends the recording until the prompt is sent or cleared; in hold mode one held Space per phrase; in VS Code, in our use, typing stops the microphone | start the microphone again after every typed correction, hold a key for every phrase, or give up and type | the microphone stays on while you type: speak, type a term or a symbol, speak on; each word lands at its place, never doubled, tagged as spoken or typed | **⏱**{style="font-size:1.6em"} no restarting the microphone · **🎯**{style="font-size:1.6em"} talk and type without a break · **🧘**{style="font-size:1.05em"} each word where you put it |
| The project's name and the git branch as recognition hints; no glossary of your own | get "Jason" for *JSON* and "secret" for *seek*, every time | a glossary of your terms and known mishearings corrects as you speak; type over a misheard word and the page offers to remember it; optional local Whisper takes the glossary as its prompt, and nothing leaves the PC | **⏱**{style="font-size:1.05em"} no fixing the same word again · **🎯**{style="font-size:1.05em"} fewer corrections mid-thought · **🧘**{style="font-size:1.6em"} your terms come out right |
| No documented sign that the agent is told which words were dictated | send misheard words that the agent takes as typed instructions | every character tagged as spoken or typed; the recognizer's second guesses travel as `maybe`; ✨ Fix corrects against the document, as a suggestion | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} misheard words read as misheard |
| Ctrl+D or 🎤 into the prompt box, transcribed on Anthropic's servers | dictate away from the passage they are talking about | Ctrl+D, the same key, in any note or reply on the passage; the microphone follows you from box to box | **⏱**{style="font-size:1.05em"} speak on the spot · **🎯**{style="font-size:1.6em"} talk about what you see · **🧘**{style="font-size:.7em;opacity:.25"} |
| Czech among twenty languages | dictate Czech with English terms, the hardest case for any recognizer, with nothing to teach it | the glossary, the remembered corrections and two engines on one take, reconciled by the agent | **⏱**{style="font-size:1.05em"} fewer retakes · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} Czech and English both understood |

### Heard, and meant
Real lines from the review of this document.
The agent knew which words were spoken, had the recognizer's second guesses, and had the passage each note pointed at.

| heard | meant |
|---|---|
| AI just does work intern … respect the trans | the AI works in turns … respect the turns |
| how beaches have to find a way | how we just have to find a way |
| even this season Dev stand to stick to their old ways | even seasoned devs tend to stick to their old ways |
| when people will work through chath mando alone | when people work through the chat window alone |
| documents the same town maybe put in several places | the same term may be put in several places |

## 15. Keys
This is where the click-by-click habit costs most, and where people notice it least.

| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Alt+Y, Alt+K, Ctrl+D, Ctrl+Shift+T, Ctrl+Alt+F, and Ctrl+N once a setting allows it | get into the chat by key, then do the review by mouse: none of the documented keys comments on a passage, gives a verdict or answers a point | a key for every frequent review action: Ctrl+Enter adds, Ctrl+Shift+Enter sends now, Alt+click picks a block, Alt+digit a label, Ctrl+Shift tapped the palette, Ctrl+D, Ctrl+Space, Alt+G, Esc closes the topmost thing | **⏱**{style="font-size:1.6em"} a key per review action · **🎯**{style="font-size:1.6em"} eyes on the text · **🧘**{style="font-size:1.05em"} no hunting for buttons |
| *Quote* and *Side question* as buttons, a right-click menu and the Command Palette | travel between keyboard and mouse: about 0.4 s each way, 1.1 s to point, 1.35 s to decide where (Keystroke-Level Model, Card, Moran and Newell 1980); hundreds of times a review, each pulling the eyes off the text | the hand stays on the keys; the pointer is for selecting | **⏱**{style="font-size:1.6em"} no hand trips · **🎯**{style="font-size:1.6em"} no pointer hunts · **🧘**{style="font-size:.7em;opacity:.25"} |
| Rebinding in the Keyboard Shortcuts editor; `keybindings.json` read in part | rarely rebind: finding the command and a free key is a detour of its own | ask the agent to rebind a key, for the PC, the repo, the session or the document; a collision shows as shadowed | **⏱**{style="font-size:1.05em"} rebinding by asking · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} keys fit your hands |
| Key hints in menus and the Command Palette | learn only the few keys they happen to see | one table binds every key and every hint reads from it, so a rebound key shows everywhere at once; ⚙ lists them all | **⏱**{style="font-size:1.05em"} keys learnt as you go · **🎯**{style="font-size:1.05em"} hints where you look · **🧘**{style="font-size:1.05em"} hints never lie |
| Shortcuts named after an English keyboard | guess the key on another layout: the Czech digit row prints `ě š č ř ž ý á í é`, and Z and Y swap | letters are matched by what the key prints, digits by their place | **⏱**{style="font-size:1.05em"} the right key first time · **🎯**{style="font-size:1.05em"} no layout guessing · **🧘**{style="font-size:1.6em"} works on your keyboard |
| Modes held down by a key — edit-md's own first design for stamping | tire the hand: "highly inconvenient" | modes are tapped: stamping runs until a tap on Alt or Esc; Alt+digit toggles a label off again | **⏱**{style="font-size:1.05em"} no held keys · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} a rested hand |

## 16. Settings
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| VS Code's settings, the extension's, Claude Code's `settings.json`, searched by name | change only the settings they know exist and can name; live with the rest | say what you want, in the chat or with ⚙ *Ask for a setting…*; the agent finds the setting and changes it | **⏱**{style="font-size:1.6em"} no searching settings · **🎯**{style="font-size:1.05em"} ask without leaving · **🧘**{style="font-size:1.05em"} no names to know |
| A settings page apart from the work | leave the work to change it, then come back | the open page shows the change at once: the control moves and flashes; every setting is described for you and the agent alike | **⏱**{style="font-size:1.05em"} no settings detour · **🎯**{style="font-size:1.6em"} stay in the work · **🧘**{style="font-size:1.05em"} see the change happen |

## 17. Making it yours
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| Extensions from a marketplace, configured as far as each allows | adapt to the tool | a label is a name, an icon and an instruction to the agent: rewrite one or add your own; labels, send buttons and file openers are JSON, yours or a repo's | **⏱**{style="font-size:1.05em"} labels say what you mean · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} the tool fits you |
| Forking an extension to change its behaviour | never change it | 🎨 *Customize the page*: say it, and the agent edits copies of the page's files that a reinstall keeps; plain HTML, JavaScript and CSS, no build step | **⏱**{style="font-size:1.6em"} a change by asking · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} changes survive updates |

## 18. Windows and sessions
| what the default offers | what people end up doing | how edit-md mitigates it | what it buys |
|---|---|---|---|
| The chat in a side pane of the VS Code window | read long text in a side pane, or give the editor's width to the chat | a browser window per session, in its own profile, never the everyday one; each document a tab in it | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.6em"} a full window for reading · **🧘**{style="font-size:1.05em"} code and review apart |
| Conversations in tabs, several at once | tell the windows of several sessions and repos apart by reading them | one window per session keeps its documents together; the microphone is allowed up front in that profile | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:1.05em"} one window per session · **🧘**{style="font-size:1.05em"} no microphone prompt |

## A strongman review, counted
The strongest case for today's way: a skilled developer who knows every shortcut, types fast, and fixes typos in the source by hand.
Even done this fast, the strongman pays where seconds do not show: in focus, and in effort.
Speed is their best ground; it hides the cost, it does not remove it.
Numbers are Keystroke-Level Model estimates, generous to VS Code: a keystroke 0.2 s (a good typist), pointing 1.1 s, a click 0.2 s, a hand trip between keyboard and mouse 0.4 s, a mental step 1.35 s.
What both sides share — reading, selecting, typing the comment itself — is left out; only the difference is counted.
A screencast of both, timed, should replace these numbers.
This review counts only the small moves; for the large lever, one sentence that moves a whole document, see *What one character moves* under part 7.

**The review:** a 160-line plan, eight sections and a ten-item checklist.
The reviewer asks four questions, changes three sentences, removes one, inserts one, judges the ten checklist items (seven yes, three no), and asks where the plan assumes UTC.
Then one revision round, and approval.

| step | VS Code, strongman | edit-md | what it buys |
|---|---|---|---|
| 4 questions | per question, selected in the source view so Claude sees it: hand to keys 0.4, Alt+Y 1.75, Enter 0.2, eyes and hand back to the document, refind the place 2.65 ≈ 5 s | per question: hand to keys 0.4, Ctrl+Shift+Enter 1.95 ≈ 2.35 s; the document never moved | **⏱**{style="font-size:1.05em"} ≈ 11 s · **🎯**{style="font-size:1.6em"} no trip to the chat and back · **🧘**{style="font-size:1.05em"} each answer by its question |
| the 4 answers | messages queue, so no waiting; each answer is read at the bottom of the chat, away from the document, and a queued question joins the running turn | each answer lands under its note; you read on | **⏱**{style="font-size:1.05em"} the trips to the chat and back · **🎯**{style="font-size:1.6em"} read on while it answers · **🧘**{style="font-size:1.05em"} one topic per turn |
| 10 verdicts | a short handle per item typed in one prompt, 10 × (1.35 + 3.0) ≈ 44 s | Alt+5, 7 clicks, Alt+6, 3 clicks, tap Alt ≈ 17 s | **⏱**{style="font-size:1.6em"} ≈ 27 s · **🎯**{style="font-size:1.05em"} no typing lists · **🧘**{style="font-size:1.6em"} no numbering mistakes |
| 3 changes, 1 removal, 1 insertion | typos fixed by hand: faster | describe by label: comparable, slower for a typo | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.05em"} consistent through the document; a typo is faster by hand in VS Code |
| where we assume UTC | Ctrl+F misses the other wordings; asking gives 6 quotes, each Ctrl+F'd back ≈ 25 s | 🔍 Seek, then a click per hit ≈ 11 s | **⏱**{style="font-size:1.05em"} ≈ 14 s · **🎯**{style="font-size:1.05em"} hits shown in place · **🧘**{style="font-size:1.6em"} the hits Ctrl+F missed |
| round 2 | per-edit diffs of the source as they land, none asked for in Auto mode; or a git diff where a reflowed paragraph is all red; or re-read the plan | changed blocks marked, listed with their old text | **⏱**{style="font-size:1.6em"} minutes, on a real plan · **🎯**{style="font-size:1.6em"} straight to what moved · **🧘**{style="font-size:1.6em"} nothing re-read twice |
| context | each re-read of the plan costs its full length again; every question a session turn unless asked as an aside | only notes and lines reach the agent; side questions go to separate runs | **⏱**{style="font-size:.7em;opacity:.25"} · **🎯**{style="font-size:.7em;opacity:.25"} · **🧘**{style="font-size:1.6em"} the session's context kept for the work |

If the plan comes from plan mode, the strongman can comment on it inline instead, which is closer to edit-md — for that one file, with no answers under the comments, threads or next round described in the docs.

What the table shows:
- Even at full speed, every trip to the chat is a distraction, however quick, and the expert works harder to go as fast; the seconds are the smallest part of the difference.
- Per question, keys alone save little — about 3 s.
- The large savings are the ones people do not count: finding your place again, going to the chat for every answer, re-reading after a revision, and context spent on copies.
- Where the reviewer gives many short verdicts, the stamp beats typing by more than two to one.

## The objection: "when I write it by hand, I think it through"
**The strongest form of it**
- Writing is thinking: putting a thought into your own words exposes what you do not yet understand.
- What you produce yourself, you remember better than what you only read (the generation effect, Slamecka and Graf 1978).
- A tool that does the writing for you can let you approve what you never really thought about.

**Where it goes wrong**
- The thinking is in *what* you write, not in the mechanics around it.
- Retyping a quote, finding a line number, pasting a passage, scrolling the chat for an answer: none of that is thinking about the matter.
- Those mechanics are what eat a review's time, and they pull the eyes and the mind off the text each time.

**What edit-md keeps, and what it takes away**
- Every note is still yours, in your own words, typed or spoken: the part that makes you think stays.
- What goes is the transcription: the *where*, the quote, the paste, the scroll back.
- The matter stays still in front of you, rendered, with your notes and the answers beside it, not in a chat scrolling past.
- So the time saved goes into thinking: reading the passage again, questioning it, settling it.
- The thinking that matters most is choosing the pivot; the keystrokes that follow from it are not thinking, and the agent carries them (part 7).
- Working in the page slows you down where it should, and nowhere else.

## What already exists elsewhere
The need is not ours alone; others answer parts of it.
- **VS Code plan mode** — inline comments on the plan document: the same idea, for the one file plan mode writes.
- **A feature request** for those comments on any Markdown file ([#82643](https://github.com/anthropics/claude-code/issues/82643)), open since 2026-07-30; [report] its thread lists workarounds.
- **The desktop app** — comments on lines of a diff, submitted together; Claude answers with a new diff.
- **Artifacts** — a page published to claude.ai, with comment threads that reach the session; it needs a claude.ai login, and the VS Code extension is not among its listed surfaces.
- **Plannotator** — the closest, and the most mature: about 16k GitHub stars, Apache-2.0 or MIT, a local browser review for Claude Code, Codex, Copilot CLI, Gemini CLI and more.
  It annotates plans, any Markdown, HTML, folders, URLs and the agent's last message, and reviews code diffs and pull requests.
  It shows what changed between plan versions, does not keep Claude waiting, offers Vim-style keys, and shares plans by link or exports them to Obsidian, Bear and Notion.
  In our hands-on view its ergonomics are less polished, and its weight lies in breadth and sharing more than in working one document efficiently — a judgement from use, not a measurement.
- What none of them describes, as far as their docs go: an answer under a note while you read on, in one session that hears every thread; what changed since you last looked, across sessions; marks and seeks by the agent; who answers per note; spoken and typed words told apart, with a glossary; exact lines handed to the agent; paths opened by rule with no model.

## Where VS Code still wins
- The code is right there: go to definition, search across the repo, the terminal, git.
- You can type into the file yourself; edit-md has no direct editing, and a typo goes through the agent.
- Plan comments are built in, with nothing to install, for the plan.
- It runs on every OS; edit-md is tested on Windows only — it is a showcase of how far a review gets when ergonomics are pushed all the way, not yet a product for every platform.
- For changes to code, the editor's own diff and review are the right tool; edit-md is for documents.

## Questions to ask yourself
The parts no comparison can tell you:
- Which actions in a VS Code review still make you reach for the mouse, and how often per review?
- Where do you lose your place most: switching between editor and chat, after an answer, after a revision?
- Which small questions do you skip asking because a chat turn costs too much, or clutters the session?
- After a revision, do you re-read the whole document, or trust the summary?
- Which hotkeys changed your speed the most once they became habit, here or anywhere?
- What did the click-by-click way feel like at the time, and when did you notice what it cost?
- How many reviews a day, and how long is a typical one?

## Also shipped, smaller
- The left pane's outline tracks the scroll and counts notes per section; categories filter it; both panes resize.
- The right pane orders notes by document, newest, last edited or last active; *Compact* shows one line each; *Replies* only the answered ones.
- The comment box docks low in the document column, lifts the selection above itself, and moves and resizes, remembered per document, session or PC.
- The top bar shows when the file was saved, so two tabs of one document tell which is newer.
- A file changed on disk by something else is flagged to the agent, which then finds the place by quote.

## Try it, then judge
- Everything above is an argument; the experience is not in it.
- Have your agent install it: point Claude Code at https://github.com/mrJC0/lalamo-mado and ask it to follow `onboarding/README.md`, the installer guide written for the agent.
- Then run `/edit-md tour`: a few minutes of overview, then hands-on pages on copies that touch none of your files.
- Then review one real plan of yours in it.
- Judge it by how the review felt, not by what you expected it to be.
- Still not convinced? Take one thing you do with the agent every day, and ask it to build you a small piece of interface for it: a page, a button, a key.
- Underneath, the agent is a command line; whatever stands between you and it is yours to shape, and the agent will build it with you.
- edit-md is one such piece, pushed far; yours can start much smaller.

This document was made that way: eleven review rounds, by a reviewer holding a guitar and playing it between notes.
The strumming hand went to the mouse now and then; everything else was spoken.
The transcripts came through rough, and every note was still read right.[^numbers]

edit-md is a showcase: how far one review gets when ergonomics are pushed properly — every key, every pointer trip, every lost place taken seriously.

[^numbers]: **This review, in numbers** — counted from the server's event log, the session's transcript and the document itself.

    **What you put in**

    - **In the page:** 36 notes, 1,328 words; 1,235 of them spoken and 93 typed — 93 % by voice.
    - **In the chat:** 19 messages, 595 words; whether those were typed or dictated, the chat does not record.
    - **To start it:** the first draft, 4,042 words, came from 261 words of yours — the opening request and two messages sent while it was being written; about 15 words of draft for each of them.

    **What it became**

    - **The document now:** 8,131 words of prose — about 4 words standing for each word you put in, page and chat together.
    - **What the agent wrote to get there:** about 24,800 words over 32 writes, edits and scripts — three words written for every one that stands; the rest was rewritten or dropped on the way. An estimate: the text of each script is counted, its code is not.
    - **What the page marked as changed:** 637 blocks across the rounds, each one shown to you instead of re-read.

    **Round by round**

    | round | your notes | your words | blocks marked changed when the next round opened |
    |---|---|---|---|
    | 1 | 5 | 243 | 140, and 75 more from the docs check within the round |
    | 2 | 3 | 45 | 131 |
    | 3 | 2 | 29 | 98 |
    | 4 | 2 | 105 | 102 |
    | 5 | 2 | 80 | 15, part 2b, from a note sent through the chat while the page was down |
    | 6 | 3 | 74 | 9 |
    | 7 | 1 | 90 | 3 |
    | 8 | 4 | 84 | 8 |
    | 9 | 7 | 247 | 32 |
    | 10 | 3 | 81 | 5 |
    | 11 | 2 | 51 | 10 |
    | 12 | 1 | 80 | 9 |
    | 13 | 1 | 119 | this footnote |
    | **all** | **36** | **1,328** | **637** |

    **Time**

    - A little over three hours of session; 2 h 46 min in the review page, 13:26 to 16:12, about 40 minutes of which went to finding and fixing a bug in the page itself.
    - The 1,235 spoken words take about 8 minutes at a conversational 150 words a minute. The page does not yet record how long the microphone was on, so this is an estimate — to measure later.

    **Against the alternatives**

    - **Typing the document word for word by hand:** about 2 h 36 min at 52 words a minute, the average over 168,000 typists (Dhakal et al. 2018), or 1 h 42 min at a fast 80 — transcription alone, with no composing, no research and no checking.
    - **Driving it through the chat, with attention counted as free:** your 1,900 words typed, plus some ten words naming the place for each of the 36 notes — about 44 minutes of typing, against 8 of talking.
    - **Left out on purpose:** reading each answer at the bottom of the chat, finding the place again, and re-reading after every revision — the costs this document argues are the real ones.
