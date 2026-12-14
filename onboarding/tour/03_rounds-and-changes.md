# 3 · Rounds and changes

![You mark changes; the agent applies them and opens round 2](img/p3-rounds.svg "You mark changes and press Apply & review; the agent edits the file and opens round 2, where bars show what changed")

- Mark what should change, and let the agent apply it.
- The next round shows exactly what moved.

## Try it
Every step works on [the practice text](#practice-text) at the end of this page.

### Change
- ![select] *every Monday* in [the practice text](#practice-text).
- ![click] ✏️ **Change**, among the label chips along the popup's top.
- ![type] *every Friday*.
- ![click] **Add**, or Ctrl+Enter.

### Remove
- ![select] The sentence "Coffee is provided in every room."
- ![click] 🗑️ **Remove**, with no text.
- ![click] **Add**.

### Insert
- ![select] The word *projector*.
- ![click] ➕ **Insert here**.
- ![type] *, a whiteboard*
- ![click] **Add**.
- ![see] An insertion goes right after what you selected.

> ![mic] **Say it, don't type it.**\
> *Here:* a Change is often a whole new sentence: **Ctrl+D**, and say the new wording.

### Hand them over
- ![see] The button at the top right now says **Apply & review**, since you have notes.
- ![click] **Apply & review**.
- ![agent] Applies your notes to the file, and opens it as round 2 in a new tab.

### Round 2
- ![see] A bar in the document's left margin, beside a block: added or changed.
- ![see] A short tick in the same margin, between blocks: one was removed there.
- ![see] The left pane: each change under the heading it falls in, its removed words struck and the new ones tinted.
- ![chat] *Show me before and after instead* — or ⚙ → *Changes* → *What a changed block's card shows* → *Before and after*.
- ![see] A mark on each change in the agent's *applied* set, listed in the left pane: which of your notes it answers, and what the agent did for it.
- ![click] **Changes** at the top left, beside the file name, hides and shows the marks of what changed.

### Optional: take a change back
- ![chat] *Turn on undo for changes*: it is off by default, as ⚙ → *Changes* → *↶ on a change puts its block back*.
- ![click] **↶**, at the top right of a change's card in the left pane.
- ![see] The block says again what it said before, written into the file with no AI in the path.
- ![agent] Hears of it with your next send, or with **Approve**, and says which change you took back.

### Done
- ![click] **Approve**, at the top right: nothing more to change.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* select a changed block in round 2 and ask *why this wording?* — the agent answers next to the change.\
> *The shift:* a diff is not the end of the conversation; every change can be questioned right where it is.

### Good to know
- The marks show what changed since you last saw the document, even days later.
- ✏️ Change, 🗑️ Remove and ➕ Insert do what their instructions to the agent say; reword one, and the label does something else.
- **Apply silently**, beside Apply & review, skips the next round: the agent applies your notes and reports in the chat.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Can I see what changed since yesterday's version, not since I last looked?" — the agent tells you plainly whether that exists, and what it would take.\
> *The shift:* asking *does it do this?* costs one sentence, and spares you the hunt through menus.

## Practice text
[↑ Back to the steps](#try-it)

### Facilities update

The cleaning crew comes every Monday after six.
Coffee is provided in every room.
Every room has a projector and a speakerphone.
Report a broken device at the front desk.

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
