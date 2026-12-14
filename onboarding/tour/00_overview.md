# LaLaMo-Mado — an overview

The name: **La**rge **La**nguage **Mo**del, **Ma**rk**do**wn.
窓 (*mado*) is also Japanese for "window", which is what it opens. {.muted}

![You, the review page and the agent](img/roles.svg "You point at the text in the review page; the agent gets only your notes and their lines, answers in the page, and edits the file on disk")

- You read a Markdown file in this page, and mark it up where you read it.
- The agent in your Claude Code chat gets only your notes, anchored to the file's lines.
- It answers here, next to what you marked, while you keep reading.
- This page is reading only: a few minutes, no exercises.
- The hands-on tour is one short page per group of features, and optional.
  Wherever a big **try it hands-on** box appears, its page is one click away: hold **Alt**, click the box, then **Send now**, and the agent opens it in a new tab.

> ![ask] **Not sure, or want it different? Just ask.**\
> This is the one habit the whole tool is built on: your agent knows how everything here works, whether what you want exists, and how to change it.\
> *The shift:* from learning a tool's menus and putting up with its defaults, to saying what you want in one sentence.

## Why it works this way

### Know what you are building
- Starting to build is easy these days: one sentence, and the agent is writing code.
- So it is just as easy to start before you know what exactly you are building.
- This tool is for the step before: the plan.
  You read it, question it and settle it with the agent, and the code starts from something you agreed on.
- It takes the chat for what it is: a distraction from good planning, and from thinking.
  The chat stays where work is started and steered; the plan is read and settled here.
- Working in this page naturally slows you down, and gives you time to think clearly.
  What it saves you on typing and scrolling goes into thinking.
- A plan is cheap to change; code built on the wrong plan is not.

### The most precious resource
*Children are our most precious resource*, they say.\
The cynics say ~~children~~ petroleum.\
Scratch both: ~~children~~ ~~petroleum~~ **AI-powered developer attention** is.

- In a chat pane you quote lines back, scroll for the answer to your third question, and lose your place.
- Here you point at the exact spot, and the answer appears right there.
- You don't scroll, and you don't lose focus.
- The chat stays free while you read: the agent waits in the background until you send something.

> ![try]\
> **Page 1 · Comment and ask.** Select a sentence, ask about it, and get the answer under your note; then follow up, and collect drafts.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### You read while the agent works
- Send a note and read on: the answer lands under it when it is ready, and nothing on the page waits for it.
- **Send drafts** hands over a group, and the agent acts on it while you keep reading.
- Questions sent to separate runs (🧊 Blank, 📁 Repo, 📝 Brief) are answered at the same time, each in its own run.
- Time saved on both sides: the agent doesn't wait for you to finish reading, and you don't wait for it to finish answering.

> ![try]\
> **Page 5 · Who answers.** Ask one question three ways — a blank run, one with the repo's context, one briefed by your session — and compare. It starts a few separate `claude -p` runs.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### The file stays on disk
- The page renders the file; nobody pastes it back and forth.
- The agent receives `{label, text, quote, lines}` and reads only the lines it needs.
- Its context stays clean for the work, instead of filling with copies of the document.
- A link or a path written in the text opens with a click: another `.md` as a review tab of its own, any other file in its program, with no AI in the path.

### You decide when the agent acts
- **Send now** asks one thing and gets one answer, mid-read.
- **Send drafts** hands over a group of notes to act on, without a reply.
- The review ends only when you say so: **Approve**, **Apply & review**, or **Apply silently**.

> ![try]\
> **Page 2 · Blocks and stamps.** Alt+click a whole item, stamp a list 👍 and 👎 in seconds, and hand them over as one group.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### Threads keep your thinking apart
- Each note is a thread of its own, anchored to its passage, and its follow-ups stay with it.
- Topics don't interleave in one long chat: every question sits with its answer, where it belongs in the text.
- One session answers all of them: the agent that makes the edits has heard every thread, so what you settle in one carries into the others and into the edit.
- The page and the chat are that one session too: what you say in either, the agent knows.
- Each chat keeps a chip in the top bar, and hovering one shows where it stands; *take me to …* has the agent show you any place, in the page or in a thread.

> ![try]\
> **Page 8 · Around the page.** Find a chat among many in the top bar, have the agent take you to a place, open what the text points at, and copy what you read.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### Every round shows what changed
- The agent edits the file and opens it again as the next round.
- Blocks changed since you last saw the document are marked, even days later, in a new session.

> ![try]\
> **Page 3 · Rounds and changes.** Ask for a change, a removal and an insertion, then **Apply & review**, and see round 2 mark what changed.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### The agent points back
- It highlights spans for you: decisions to take, risks, what you asked it to find.
- Each highlight carries a note, and is listed in the left pane until it is settled.

> ![try]\
> **Page 4 · Marks and Seek.** Answer the two decisions the agent marks for you, then 🔍 Seek every time limit in the text.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### Say it, and keep control of it
- Speaking is three to five times faster than typing: dictate your comments, and keep your eyes on the text.
- The microphone is the page's own: with a comment or reply box open, **Ctrl+D** starts and stops it; it follows you from one box to the next, and you pick Czech or English.
- Run it on your own PC if you like: the optional local Whisper model transcribes there, and nothing leaves it.
- Teach it your words: a glossary of your terms and their known mishearings, which corrects as you speak and which Whisper also takes as its prompt.
  In the end-to-end test, a Czech voice saying *JSON* comes out as "Jaxen" from plain Whisper, and as `JSON` with the glossary.
- Dictated words are tagged as spoken, so the agent reads a misheard word as misheard; what you typed, it takes exactly as written.
- **✨ Fix** has the agent correct the misheard words against the document before you send.
- Dictation built into your system or editor, Claude Code's own included, in the terminal and in its VS Code extension, knows neither your document nor your terms: it takes no glossary of yours.
  This one knows both.

> ![mic] **Say it, don't type it.**\
> *Here:* in any comment, press **Ctrl+D** and talk; press it again when you are done.\
> *The shift:* from typing notes to talking them through, as you would with a colleague beside you.

> ![try]\
> **Page 6 · Dictation.** **Ctrl+D** and talk, ✨ Fix what was misheard, and teach the glossary a word. It needs Chrome or Edge, and a microphone.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### Ask, don't configure
- Settings, labels and the page itself are changed by asking the agent, in the chat or in the page.
- An open page shows a change at once.
- Labels are yours too: each carries a plain instruction to the agent, and that instruction is what the label does.
  ❓ Question's reads *answer it in the page; do not edit the file*: rewrite it, or add a label that does whatever you please.
  Advanced: a label can be yours, in every review on this PC, or a repo's, shared with everyone who reviews there.

### The page is yours
- Plain HTML, JavaScript and CSS, no build step, on a server that does the heavy lifting.
- The agent changes it for you, and your changes survive a reinstall.
- **You no longer need a third-party IDE: you can build one yourself.** This page is a start, and your agent builds the rest with you.

> ![try]\
> **Page 7 · Settings and your own page.** Ask for a setting in plain words and watch ⚙ change, add a comment kind of your own, and restyle the page.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

### Nothing runs behind your back
- The install is one skill and one binary: no rules, hooks or settings.
- A review starts only when you type `/edit-md`; the agent never starts one on its own.

## One review, start to finish

```mermaid
sequenceDiagram
  actor You
  participant Page as Review page
  participant Agent as Agent (your chat)
  You->>Agent: /edit-md plan.md
  Agent->>Page: opens the file, waits in the background
  You->>Page: select, label, comment
  You->>Page: Send now
  Page->>Agent: your note, with its quote and lines
  Agent->>Page: the answer, under your note
  You->>Page: more notes, then Apply & review
  Page->>Agent: all your notes
  Agent->>Agent: edits plan.md
  Agent->>Page: round 2, changes marked
  You->>Page: Approve
```

## Who does what

| you | the agent |
|---|---|
| start a review: `/edit-md path/to/file.md` | opens the page in its own browser window, then waits, leaving your chat free |
| read, select, label, comment — spoken, with Ctrl+D | gets only your notes, each with its quote and lines, and which words you spoke |
| **Send now** | answers under that note |
| **Send drafts** | acts on the group, without a reply |
| **Approve** | changes nothing |
| **Apply & review** | edits the file and opens the next round |
| **Apply silently** | edits the file and reports in the chat |
| ask for a setting, a label, a change to the page | makes it; the open page shows it |

## When to go back to the chat
- The page is a window onto your chat's session, not a replacement for it.
- **Starting a review:** `/edit-md` is typed in the chat.
- **User-only skills:** a skill marked user-only can't be started by the agent until you have typed it in the chat once in this session; after that, a comment in the page can ask for it.
  The skill picker in a comment marks those with ❗.
- **Anything beyond this document:** other files, other tasks, a new direction; the chat is still where the session lives.

## Where it fits
- Plans, specs and docs you review with the agent, before any code.
- Long answers the agent wrote, which you would otherwise quote back line by line.
- Anything you want to read in one place and comment on where you read it.
- **Advanced:** the file need not be a document you keep.
  Ask the agent to write a throwaway page that gathers what you are orchestrating — open questions, results from several runs, decisions waiting on you — and work through it here.
  Think of it as a second chat, with a thread per topic.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Which of this would help with the plan I'm writing?" — it answers from your own work, not from a manual.\
> *The shift:* the agent is not only the one that writes; it is also your guide to the tool you read in.

## Next
> ![try]\
> **The whole tour, to pick from.** One short page per group of features, each with its own practice text.\
> *Open it:* hold **Alt**, click this box, then **Send now**.

- ![chat] **Or start for real:** `/edit-md path/to/your-file.md` in the chat.

[select]: img/select.svg "Select: drag across the text"
[click]: img/click.svg "Click: a button, a chip, or a block with Alt held"
[key]: img/key.svg "Press keys"
[type]: img/type.svg "Type"
[speak]: img/speak.svg "Speak"
[chat]: img/chat.svg "Say it in your Claude Code chat"
[agent]: img/agent.svg "The agent does this"
[see]: img/see.svg "What you should see"
[try]: img/try.svg "Try it hands-on: hold Alt, click this box, then Send now, and the agent opens this page of the tour in a new tab"
[ask]: img/ask.svg "Ask your agent, in the chat or in a comment: it explains how things work here, says whether what you want exists, and adjusts the system to you"
[mic]: img/mic.svg "Use the mic: Ctrl+D in any comment or reply box, and say it; speaking is three to five times faster than typing"
