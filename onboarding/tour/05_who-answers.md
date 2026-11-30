# 5 · Who answers

![You hand a question to a separate run; it answers under your card](img/p5-runs.svg "You send with 🧊 Blank, 📁 Repo or 📝 Brief; a separate claude -p run answers under your card, and your session's context stays clean")

- By default, the agent in your chat answers, in its own context.
- Hand a question to a separate run instead: your session's context stays clean.
- Or ask the same thing twice, and compare.

## Try it
Every step works on [the practice text](#practice-text) at the end of this page.

### A blank run
- ![select] The first sentence of [the practice text](#practice-text).
- ![type] *What is a sensible default here?*
- ![see] In the popup, between the text box and the buttons: the send row.
- ![click] **🧊 Blank**.
- ![agent] A separate `claude -p` run answers, with nothing loaded but your request and this file.
- ![see] Its answer lands under the card like any other; your session never sees that thread.

> ![mic] **Say it, don't type it.**\
> *Here:* say the question instead of typing it: **Ctrl+D**, then **📁 Repo**.

### With the repo's context
- ![select] The second sentence.
- ![type] The same question.
- ![click] **📁 Repo**.
- ![agent] A separate run answers, with the repo's and your own CLAUDE.md and rules.

### Briefed by your session
- ![select] The third sentence.
- ![type] The same question.
- ![click] **📝 Brief**.
- ![agent] Your session writes a brief from what it knows; a separate run answers from it.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Which of these should I use for a quick fact check?" — the agent explains the trade-offs: context, cost, and what your session gets to see.\
> *The shift:* you are not limited to one assistant; you decide who answers, question by question.

### By hand
- ![see] The ticks in the same row: **New agent**, **Repo context**, **Brief**, the model, the effort.
- They compose the same setups; the buttons are shortcuts to the ones you use often.
- ![click] 💾, in the same row, keeps the ticks as this PC's default.

### Skills in a comment
- ![key] **Ctrl+Space** in any comment, or **/ Skills** along the popup's bottom.
- ![see] The repo's skills and your own.
- ![click] One of them: its `/name` goes into the comment.
- ![type] *What does this skill do?*
- ![click] **Send now**.
- ![agent] Answers; a comment that asks for a skill gets it run.
- ![see] ❗ marks the skills you type in the chat once first.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Make me a button that has a fresh agent argue against my note" — the agent writes the button, with its own prompt.\
> *The shift:* a way of working you keep repeating becomes one click, made by asking.

### Good to know
- 🔨 **Do it** and the **May edit** tick start a run that edits files by itself, at once, without your session knowing: leave them for real work.
- ![chat] Ask the agent to turn a way of answering you keep using into a button of its own.

## Practice text
[↑ Back to the steps](#try-it)

### Calendar sync

A room's calendar syncs with the booking system every five minutes.
A booking made in the calendar app shows up in the system at the next sync.
When both change at once, the later edit wins.

[select]: img/select.svg "Select: drag across the text"
[click]: img/click.svg "Click: a button, a chip, or a block with Alt held"
[key]: img/key.svg "Press keys"
[type]: img/type.svg "Type"
[speak]: img/speak.svg "Speak"
[chat]: img/chat.svg "Say it in your Claude Code chat"
[agent]: img/agent.svg "The agent does this"
[see]: img/see.svg "What you should see"
[ask]: img/ask.svg "Ask your agent, in the chat or in a comment: it explains how things work here, says whether what you want exists, and adjusts the system to you"
[mic]: img/mic.svg "Use the mic: Ctrl+D in any comment or reply box, and say it; speaking is three to five times faster than typing"
