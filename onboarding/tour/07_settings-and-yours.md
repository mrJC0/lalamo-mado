# 7 · Settings and your own page

![You ask for a setting in plain words; the agent changes it live](img/p7-settings.svg "You ask for compact cards in plain words; the agent changes the setting, and the tick in ⚙ moves while you watch")

- Settings are best changed by asking the agent.
- It finds the setting and changes it; an open page shows the change at once.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* this whole page: every step is one sentence to the agent.\
> *The shift:* settings are not a screen you study; they are a conversation.

## Try it
Every step works on [the practice text](#practice-text) at the end of this page.

### Ask for a setting
- ![click] **⚙** in the top right corner.
- ![type] *compact* into its search; leave ⚙ open where you see the tick.
- ![chat] *make the cards one line each*, or **⚙ Ask for a setting…** and say it there.
- ![agent] Changes it, for this session only in the tour, and offers to keep it for good.
- ![see] The tick in ⚙ moves and flashes; the cards in the right pane go one line each.
- ![chat] *show full cards again*

> ![mic] **Say it, don't type it.**\
> *Here:* **⚙ Ask for a setting…**, then **Ctrl+D**: *make the cards one line each*.

### Look
- ![chat] *Switch to the dark theme*, or to the light one if the page is dark already.
- ![agent] Changes ⚙ → *Look* → *Theme*, for this session only in the tour.
- ![see] The page changes colour while you watch.
- ![see] The JSON block in [the practice text](#practice-text) stays in VS Code's Dark+ whatever the theme, as VS Code's editor shows code.
- ![chat] *Code in the page's colours*: ⚙ → *Look* → *Colours of code blocks* → *Follow the page's theme*.
- ![chat] *More space beside the text*: ⚙ → *Look* → *Space beside the text, in % of its column*.
- ![see] In your own repos, `/setup-repo-icon` gives each its icon and colour: the icon leads the tab's title, and the colour shows behind the file name, as ⚙ → *Look* → *How the repo's colour shows* says. The tour's copies sit outside any repo, so they show neither.

### Hotkeys
- ![see] **Hotkeys**, a section of ⚙: every key the page reacts to, read-only.
- ![chat] Ask the agent to rebind one: every hint in the page follows.

### Your own label
- ![click] **🏷 New comment kind…**, in ⚙ under *Expert*, at the bottom.
- ![type] A label you would use, such as *⏰ Deadline: add a due date to this*.
- ![see] What you type becomes the label's instruction to the agent: it can ask for anything you can describe.
- ![agent] Adds it, for this review only in the tour.
- ![see] A reload shows it among the chips.

### Advanced: labels for you, for a repo, for one review
- Labels come in layers, each adding to the ones above it in this table; a label with the same id overrides.

| layer | where it lives | who gets it |
|---|---|---|
| shipped | the install | everyone |
| you | `~/.claude/edit-md/comment_labels.json` | you, in every review on this PC |
| repo | `<repo>/.claude/edit-md/comment_labels.json` | everyone who reviews a file in that repo, once it is committed |
| this review | set by the agent while the page is open | this review only, as the tour does |

- A repo's labels are its team's shared vocabulary: ⏰ Deadline in one repo, 🔒 Security in another, each with the instruction that repo needs.
- `"replace": true` in a file drops the layers above it, for a repo that wants only its own set.
- You don't edit these files: say *add ⏰ Deadline for this repo*, or *for me*, and the agent writes it to the right one.

### Your own page — optional, and it lasts
- ![click] **🎨 Customize the page…**, in ⚙ under *Expert*, at the bottom.
- ![type] How the page should look or behave, such as *a larger font in the right pane*.
- ![agent] Writes the change into `custom.css` in your overlay folder, `~/.claude/edit-md/client/`, which a reinstall keeps; only what a stylesheet cannot do goes into copies of the page's files there.
- ![chat] To undo, ask it to, or delete what it wrote there.

### Good to know
- The page is plain HTML, JavaScript and CSS, with no build step.
- Labels and send buttons are JSON files the agent edits for you, for yourself or for the whole repo.
- A label is a name, an icon and that instruction; change a built-in one's instruction the same way, by asking.
- The README's *Make it yours* has the rest.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Can the right pane sit on the left?" — the agent says whether a setting does it, and if none does, changes the page's files for you.\
> *The shift:* the tool is not finished when it is installed; it keeps fitting itself to you.

## Practice text
[↑ Back to the steps](#try-it)

### Your review, your way

Some read with the outline open; some hide it.
Some send every note at once; some batch them.
The page should fit how you read.

```json
{ "outline": "open", "notes": "batched", "theme": "dark" }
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
