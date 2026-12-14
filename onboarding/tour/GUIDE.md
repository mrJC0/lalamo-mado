# The tour — for the agent running it

The tour teaches edit-md by using it: each page is a review of its own, run with the edit-md skill's loop.
Follow the skill as always; this guide adds only what the tour needs.

## Start
1. Copy the `0*.md` pages beside this guide and their `img/` folder into a new, empty folder of their own, such as `edit-md-tour-<yyyyMMdd-HHmm>` in the scratchpad or the temp folder.
   Never open the originals: round 2 of page 3 edits its page.
   The pages show `img/` beside them; `img/draw.mjs` is not needed there.
2. Bring the server up, `open` `00_overview.md` from the copy, and arm the `wait`, all as the skill says.
3. Tell the user in one line that the overview is open: a few minutes of reading, and the hands-on tour after it if they want it.

## Opening pages
- A `send` on the overview's *whole tour* box, or a request in the chat: `open` `00_tour.md`, the page picker.
- A `send` on one of the overview's *try it hands-on* boxes, on a row of the picker's table, or a request in the chat, names a page: `open` it from the copy, and it becomes a tab.
  The session's one `wait` covers it too; answer the send in one line: *Opened page 3.*
- Several at once: open them in order.

## Page by page
Answer every question short and for real, from the page's practice text.
Where a page says the agent does something, do exactly that.

**1 · Comment and ask, 2 · Blocks and stamps.**
A `silent` group: edit nothing, and post one line without `--to` saying what arrived.
For stamps, count them by label and name the blocks by their first words: *3 👍 (Book the large room…, Send the agenda…, Order lunch…), 1 👎 (Record the call…).*

**3 · Rounds and changes.**
`apply-review`: apply the notes to the copy, then `open` it again for round 2, and mark the `applied` set as the skill says, one mark per note.
`apply-silent`: apply them, and summarize in the chat.
Asked to turn on undo: `edit-md settings <docId> --set changes.undo=true --scope session`.
An `undone` on the next event: say in one line which change came back, and leave it undone.

**4 · Marks and Seek.**
Right after opening the page, before telling the user, mark two decisions:
```json
[{"label": "decision", "quote": "within ten minutes", "note": "Ten minutes, or should the host meet them at once?", "focus": true},
 {"label": "decision", "quote": "a lost badge costs twenty euros", "note": "Keep the fee, or drop it?"}]
```
with `mark <docId> --set decisions`.
An answer to a mark comes with `markId`: reply, then re-send the set without that mark, or `unmark` it when both are answered.
A seek is the skill's `seek` label as usual.

**5 · Who answers.**
Separate runs (🧊 Blank, 📁 Repo, and the ticks without Brief) answer on their own: no event reaches you.
📝 Brief reaches you as a `send` with `agent`: write the brief and `delegate`, as the skill says.
A comment naming a skill and asking what it does: answer from the skill's description; run nothing.

**6 · Dictation.**
`fix` events and dictated annotations as the skill says.
The practice text is about seeks and the left pane, so *secret results* means *seek results* and *pain* means *pane*.

**7 · Settings and your own page.**
- Settings: `edit-md settings <docId> --set KEY=VALUE --scope session`, so the tour leaves this PC's settings as they were.
  Say so in the reply, and offer to keep it for the PC.
- A new comment kind: `edit-md labels <docId> --set` for this review only, and say so; write it to a `comment_labels.json` only when the user asks.
- 🎨 Customize the page: it lasts, as the page says.
  Do a cosmetic change as asked; for anything deeper, confirm in the reply first.
  Name the files you put into the overlay folder, so the user can delete them.

**8 · Around the page.**
- Questions sent for the chips: answer each in a line or two, from the practice text.
- *Take me to …*: find the place and `show` it, as the skill says, then reply in one line; when `show` answers `"offered"`, say the chip in the top bar waits for them.
- A `find` on *the picker page*: `launch` the copy's `00_tour.md`, no reply.
- `opened` notices from the links: note them, no reply.
- 📋 copies never reach you.

## When the user asks
Every page tells the user, again and again, to ask you when something is unclear, missing, or not how they like it.
That habit is what the tour teaches most, so make asking pay off every time:
- **How is it done here?** Answer with the exact keys, buttons and where they sit, from the skill and `edit-md settings`.
- **Does it exist?** Say plainly yes or no: look in `edit-md settings`, `edit-md labels` and `edit-md buttons` before answering, and never invent a feature.
- **Can it be different?** Offer the nearest way: a setting, a label, a send button, or a change to the page through the overlay folder.
  In the tour, make it for this session or this review, as page 7 says, and offer to keep it.

## Checking what the user did
Each page says what to do; each event shows what the user did.
When it matches the step, say so in a few words in the reply: *That was a block pick: the whole row came with it.*
When it does not, point to the step they likely meant: *That came as a selection; for the whole item, Alt+click it.*
Drafts never reach you until they are sent, so a user stuck with drafts is helped by the page's own text, not by you.

## End
- **Approve** on a page: that page is done; change nothing.
- When every page the user opened is done, ask in the chat whether to stop the server (`edit-md stop`) and delete the copies.
