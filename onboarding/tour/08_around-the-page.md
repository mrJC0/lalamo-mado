# 8 · Around the page

![You ask to be taken somewhere; the agent shows you](img/p8-around.svg "You ask to be taken to the table; the agent finds it and answers with edit-md show; the page scrolls there and flashes it, and each chat keeps its chip in the top bar")

- Find your way around a review: your chats, the places the agent shows you, the files the text points at.
- Take what you read with you: 📋 copies it as the page shows it, and as Markdown.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Where did we settle the coffee question?" — in the chat or in a comment; the agent finds the thread and takes you to it.\
> *The shift:* don't search the page for a place; say what you are looking for.

## Try it
Every step works on [the practice text](#practice-text) at the end of this page.

### Chats in the top bar
- ![select] The sentence in [the practice text](#practice-text) that starts "Coffee is free".
- ![type] Any question about it.
- ![click] **Send now**, at the popup's bottom right.
- ![see] A chip for this chat, in the middle of the top bar: ⏳ while the answer is due, ● once it has come and you have not opened it.
- ![select] The next sentence, and ask about it too: a second chip.
- ![see] Hover a chip: a card shows its whole label, your last follow-up and the agent's last reply.
- ![click] A chip opens its chat in the large panel.
- ![click] **📌**, at a chip's right end while you hover it: the chat stays at the front, left of a thin line, and is never pushed out.
- ![see] With more chats than fit, the rest wait under **+N ▾**, at the strip's right end.

### Take me there
- ![click] **+ General**, at the top right.
- ![type] *Take me to the table.*
- ![click] **Send now**.
- ![agent] Finds the table and shows it to you.
- ![see] The page scrolls there and the table flashes; nothing stays marked, unlike a 🔍 Seek.
- ![click] **+ General** again.
- ![type] *Take me to the code block.*
- ![click] **Send now**, then at once select any word, so the comment popup is open when the answer comes.
- ![see] The page stays where you are; a chip in the middle of the top bar offers the jump instead: 👉 *The agent wants to show you: …* ▸
- ![click] The chip: now it goes there.

> ![mic] **Say it, don't type it.**\
> *Here:* *take me to …* is quicker said: **Ctrl+D** in the comment, and name the place.

### Links that open
- ![click] [The tour's contents](00_tour.md), a link in [the practice text](#practice-text).
- ![see] It opens as a review tab of its own; no agent is in the way.
- ![click] The file name *06_dictation.md* in the practice text: a path the text only writes opens the same way.
- ![key] Hold **Ctrl** or **Shift** while you click either one: it shows in its folder instead.
- ![click] The file name at the top left of the top bar: this page's own file, opened in its program; **📂** beside it shows it in its folder.
- ![click] The folder before it, the repo's: it opens in VS Code if VS Code has opened it before, else in the file manager.

### 📂 Find & open
- ![select] *the picker page* in [the practice text](#practice-text), which names no file.
- ![click] 📂 **Find & open**, last among the label chips along the popup's top, after a thin rule; or **Alt+7**.
- ![agent] Works out which file the passage means, and opens it.
- ![see] The picker opens in a new tab, and the middle of the top bar says what opened.

### 📋 Take it with you
- ![click] **📋**, right of the file name and the saved time at the top left: the whole page.
- ![see] Pasted into a mail, it is the page as shown; into a chat or an editor, its Markdown.
- ![select] One sentence.
- ![click] **📋** again: now only the selection.
- ![click] Hold **Alt** and click the code block: a comment opens on the whole block.
- ![click] **📋**: the block, in the colours the page shows it.
- ![chat] *Make Ctrl+C copy like 📋* — or ⚙ → *Comments* → *What Ctrl+C copies from a selection* → *As 📋: rich text and Markdown*.

### Good to know
- A chat the agent starts gets a chip too, marked 🤖.
- *Take me to …* works from the chat as well: the agent shows the place in the open page.
- While you type, dictate, scroll or have the popup open, the agent never moves the page; it offers the chip.
  For the chip every time: ⚙ → *Agent* → *When the agent shows you a place* → *Always offer a chip*.
- Links and paths open with no AI in the path; the agent only hears what opened.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Can a click on a `.cs` path open it in my IDE, at its line?" — the agent finds the program on this PC and writes that into your openers.\
> *The shift:* a link in a plan is a way into your work, not just a reference.

## Practice text
[↑ Back to the steps](#try-it)

### Around the office

Coffee is free on every floor.
Desks by the window are kept for visitors on Fridays.
The picker page lists every page of this tour.
The dictation page is 06_dictation.md, in this folder.
Back to [the tour's contents](00_tour.md).

| room | seats | screen |
|---|---|---|
| Orion | 12 | yes |
| Lyra | 6 | no |
| Vega | 4 | yes |

```json
{ "room": "Orion", "seats": 12, "screen": true }
```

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
