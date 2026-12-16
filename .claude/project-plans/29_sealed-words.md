---
feature: sealed-words
status: active
created: 2026-12-09
---
# 29 Sealed words — the reviewer's own words, word for word, in the document

> **A plan since 2026-12-14**, moved from `.claude/ideas/` after three review rounds on 2026-12-09.
> Its design below stands as reviewed; *Steps & gates* is new, and its open questions were settled in round 1 on 2026-12-14.
> Second in 01's order, after 28.

## The ask (2026-12-09)
Your request, as the feature would keep it: raw, with its misheard words left in, since you have not okayed a fix yet.

<!-- 🔏 sealed s1 exact · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it · sha256:de9ef446a80ef98e -->
> Okay, I feel like I omitted a very specific kind of comment. I think about it like kind of citation directly from the user. which other than being modified for the make kind of errors should stay word for word true. And sit in the MD as a block that was dictated by the user with the intention that not a hair on it should be touched. and should be marked clearly for AI as to avoid and at best criticize on the side, but never to rewrite Obviously, there should be like accompanying rule, or at least a mention in the skill. And I wonder if we could actually come up with some algorithmic mechanism to make this more solid, because it seems very important to me that some people will want what their statements through dissected clearly in the document and handled with more care than the rest of the AI world that is moving around it. So it's pretty much obviously doable, but I want you to spend some time to think what kind of safeguards we could have for modifying these files for real. Maybe there's already a practice at work for how the MDs mark this, sections that should be user unalterable input.
<!-- /sealed s1 -->

## What it is
- **A block of your own words**, dictated or typed, placed in the document exactly as you said them.
- **Two flavours**, below: *Word for word* fixes only misheard words; *In my words* also mends what else dictation broke. Each fix takes your OK.
- **The agent reads it, quotes it and may disagree beside it.** It never rewrites it, condenses it, recasts it in its own words, or drops it.
- **It looks different** in the page, and in any other Markdown viewer too, so a reader tells your words from the agent's at a glance.

## Two flavours (review 2026-12-09, rounds 1 and 2)
| | 🔏 **Word for word** | 🔏 **In my words** |
|---|---|---|
| your sentences | flat as spoken: no word moved, added or dropped | the same sentences, with what dictation broke mended; a garbled one possibly rephrased |
| misheard words | fixed: the glossary as you speak, ✨ Fix | fixed the same way |
| a Czech word in an English document | stays | may be put in the document's language |
| punctuation and capitals dictation drops | stay as spoken | may be added |
| typed words | stay exactly as typed | stay exactly as typed |
| who fixes | you, taking each fix with *Use*; the agent may only suggest | the same |
| the record | the take as heard, in the ledger beside it | the same |

- **Either way the meaning stays yours:** a fix mends what the microphone got wrong, and never condenses or improves; only *In my words* may rephrase, and only a sentence dictation garbled.
- **Every fix is a proposal** you approve before anything is sealed (see *How words get sealed*).
- **Typed is final:** what you typed is what you meant, in both flavours, as the skill already reads typed words today.
- **One icon, two names:** 🔏 on both, and the name says how faithful the text is.
  The marker carries it as `exact` or `fixed`, so the page, the server and any reader know which fixes were ever allowed.
- Your request at the top of this page is a *Word for word* block, with its misheard words waiting for your OK.

## Is there a practice already?
No standard; a few project-level patterns, none for this exact case.
- **Managed regions between comment markers** — doctoc, all-contributors, [mdast-zone](https://unifiedjs.com/explore/package/mdast-zone/)'s `<!--name start-->` … `<!--name end-->`. These are the inverse case: a tool owns the region and rewrites it, while people keep out.
- **[Hash-marked regions](https://dev.to/github_7727/hash-marked-regions-regenerate-docs-without-erasing-human-edits-295d)**, the closest one: `<!-- gen:begin id=… hash=sha256:… owner=human|model -->`, where a human-owned region is copied byte for byte and a hash mismatch stops the run. The article calls it a proposed design whose checks were never executed.
- **Reserved markers in `AGENTS.md`** ([milvus-docs #3859](https://github.com/milvus-io/milvus-docs/pull/3859)): never delete, never change ids, never reorder, markers on lines of their own. It is an instruction only, with nothing that checks it.
- **Claude Code** protects by path only: `Edit(path)` deny rules and protected paths; nothing built in guards a region inside a file ([permissions](https://code.claude.com/docs/en/permissions)).
  Its docs send you to a PreToolUse hook for anything that must never happen, since CLAUDE.md and rules are not enforced ([debug your config](https://code.claude.com/docs/en/debug-your-config)).

So we take the shape that recurs — comment markers with an id and a hash — and add what none of them has: a copy kept outside the file, and checks at every point where the words can change.

## The block in the file
```markdown
<!-- 🔏 sealed s3 fixed · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it · sha256:fdf2a60391efa526 -->
> The tour stays optional and short: nobody reads manuals.
<!-- /sealed s3 -->
```
- **The markers are HTML comments:** hidden in any renderer, and on lines of their own, so a whole block sits between them.
- **The opening marker explains itself** to any agent or person reading the raw file, with no skill loaded: whose words, when, and what to do instead.
- **The words are a blockquote,** so GitHub and VS Code show them as quoted speech, with the markers hidden; edit-md draws more (next section).
- **The hash covers the words, not the layout:** Unicode NFC, `> ` prefixes dropped, every run of whitespace one space. A formatter that re-wraps the lines breaks nothing, while any changed word, comma or letter does.
- **Blocks only:** a sealed phrase inside an agent's sentence would bind the words around it too.

## How the page shows it (review 2026-12-09)
- **The markers never show.** The server pairs them, checks the hash, and hands the page one block marked `ok` or `broken`; the id, the hash and the marker's words stay out of view.
- **Your voice, set apart from the agent's prose:** a thick rule down the left in a colour of its own, the words set as a quotation, a touch larger, and a small caption above: 🔏 *Word for word · dictated 9 Dec*, or 🔏 *In my words · dictated 9 Dec*.
- **The detail on hover**, over 🔏: when it was sealed, which words were spoken and which typed, each fix and who okayed it; the hash appears only there.
- **Broken:** the rule turns red, the caption reads *changed since you sealed it*, the original shows beside it, and ↶ puts it back.
- **The rest works as on any block:** you can annotate it, and the agent's marks and replies sit on it, never in it.

## How words get sealed
- **The agent takes part, and can't be kept out** (review 2026-12-09, round 3): it places blocks, seals what you ask for in the chat, and works on the document around them.
  What matters most is that the block stands out, and that changes to it are prevented as far as we can manage, and caught where we can't.
- **From the page, the server writes the text,** as ↶ undo writes into the file today: the one path with no AI between your words and the file.
  The agent gets a `sealed` event telling it where the block went.
- **A new 🔏 label, sealed only on your approval** (review 2026-12-09, round 3): you open a comment at a point, pick 🔏 and the flavour, *Word for word* or *In my words*, then dictate or type.
- **An implicit reply comes back:** the agent returns the text as it would be sealed, with each fix shown struck and inserted, as the change cards show words.
  In *Word for word* that is misheard words only; in *In my words* also the rest of what dictation broke, and a garbled sentence possibly rephrased.
- **You finish it, in the same box:** *Seal* takes it as shown; or edit the text by hand first, then *Seal*; or *Seal as said* drops every fix.
  Nothing enters the file before that click; then the server puts the block after the block you started in, hashes it and records it.
- **Sealing what is already there:** select a passage you wrote earlier, or stamp blocks with 🔏 and no text, and they are sealed exactly as they stand.
- **Provenance kept beside it:** which words were spoken and which typed (plan 14), Local's transcript of the same take, and every fix with the OK that made it. "Word for word" can then be checked against what was actually heard.

## Changing sealed words later
- **Only you change them,** in the page: ✏️ on the block opens it for editing, and the server writes the new text and seals it again.
  Rephrasing your own words is expected; what matters is that it provably came from you (review 2026-12-09).
- **Only a click in the page re-seals:** no CLI verb and no skill step does it, as only a click turns the 🛑 switch back on in *agent operates the page*.
  The agent could still call the page's API by hand; that would show in the session as a Bash call, a tripwire like the rest.
- **Every version is kept** in the ledger with how it came: typed or spoken (plan 14's ranges), or a fix you took with *Use*.
  Hovering 🔏 says *rephrased by you, 9 Dec 16:02* and shows the earlier wording; a version that came any other way is a broken seal, not a version.
- **The agent may propose a fix,** as it proposes ✨ Fix suggestions today, and only what the flavour allows: a misheard word in either, and in *In my words* also a stray Czech word or missing punctuation; never a typed word.
  *Use* has the server apply it and re-seal, and the ledger keeps the old text and the fix.
- **Moving a block** with its words untouched passes every check, so the agent can restructure the document around your words.
- **Deleting a block** is yours to do, in the page; the server warns about a block gone missing as about a changed one.

## Disagreeing beside it
- **In the page, not in the file:** a reply on the block, or a mark on it with the agent's note (marks already carry notes).
- **In the file only when you ask:** a note right after the block, clearly the agent's (`> 🤖 …`), outside the markers.

## The guard — the server notices, and tells the agent (review 2026-12-09, round 3)
No hooks and no trickery: the server already diffs the file, so it is the server that notices a sealed block changed and warns the agent.
The agent then knows one of two things: it did something it should not have, and puts it back; or it did not touch the block, so you edited it, and that is fine.

- **When the server looks:** today it compares the file only when an event goes out or the page reloads; for this it watches each open document on disk, so a change shows within a second, whoever made it — an `Edit`, a shell write, another editor.
- **What it checks:** every sealed block against its hash and its ledger copy, by id; a block missing counts.
- **The warning** is an event of its own on the session's `wait`, `seal-changed`: which block, its lines, its words before and after, struck and inserted.
  It wakes the agent like any send, and is a warning, not an accusation: *something might be off here*.
- **What you see:** the block turns red, *changed since you sealed it*, the original beside it, ↶ to put it back.
- **A change through the page** — ✏️ or *Use* on a fix — re-seals, so it raises no warning.
- **Separate runs (plan 10):** their edits under `.claude/` come back as `edits` the server applies all or none, so the server can refuse a set that changes a sealed block before it is written; their other edits get the warning like any other.
- **The instruction stays too:** the marker's own words, the skill and the 🔏 label's description tell any agent to comment beside the block instead.
- **`edit-md verify <paths>`** stays a plain command, for a file no review has open or a CI step if a repo wants one; no hook installs it.

### Not now: a Claude Code hook
A PreToolUse hook on `Edit|Write` could deny the edit before it happens, and its deny holds in every permission mode ([hooks guide](https://code.claude.com/docs/en/hooks-guide)).
Not now, by your call: the server's warning may make it unnecessary, and a hook misses shell writes anyway.
It makes its case later only if warnings after the fact prove not enough, for instance when the agent keeps changing blocks and putting them back.

- **The ledger** is the copy outside the file: per file and block id, the sealed text, its hash and its provenance.
  The hash in the file says *that* the words changed; the ledger says *what they were*, so ↶ can put them back without AI and without git.
- **Git stays the long record:** what a commit sealed, later commits can only change visibly.

### What none of this stops
- On one PC under one user account there is no wall, only tripwires: an agent determined to change the words could edit the ledger and recompute the hash.
- What the warning buys is that no accidental change goes unseen while a review is open, and a deliberate one shows in git history.
- A file no review has open is not watched; the next `open` checks it and warns then.
- A real lock would need a key the agent cannot reach, such as signing with your key at commit; that is out of proportion for this.

## Where it lives
- `Markdown/SealedBlocks.cs`: the format — normalize, hash, a Markdig block parser for the markers, and the renderer that draws the sealed block, marked `ok` or `broken`; in `Markdown/`, as the renderer needs it and `Markdown/` does not reach into `Server/` (as built, step 1).
- `Server/SealedWords.cs`: finds the seals in a file for `verify`; then the ledger, and the writes that seal, re-seal and restore; `/api/docs/{id}/seal` and `/restore`.
- The server watches each open document and raises `seal-changed`.
- CLI: `edit-md verify <paths>`, `edit-md seal` for words from the chat.
- Client: the 🔏 label with a `"seal": true` flag, as `open` and `point` are flags today; the sealed block's look; ✏️ and ↶ on it.
- The edit-md skill: a section *Sealed words* — the `sealed` and `seal-changed` events, disagreeing beside the block, proposing a fix.
- A one-line rule, for sessions where the skill is not loaded, offered rather than installed, since the install ships no rules.

## Steps & gates
All four in this plan, built and validated one by one (01, item 14).

1. **The format and `edit-md verify`:** markers, normalization, hash; the renderer shows sealed and broken blocks.
   `Server/SealedWords.cs` parses and hashes; `Markdown/` draws the block with its caption and, when broken, the red rule and *changed since you sealed it*; `edit-md verify <paths>` prints one JSON line per block, `ok` or `broken`.
   No ledger yet, so a broken block shows no original and no ↶.
   *Gate:* unit tests for the normalization (a re-wrapped block passes, a changed comma fails, a missing closing marker is reported); this plan's own s1 block renders as 🔏 *Word for word* in the dev build, and breaks when one word of it is changed on disk.
2. **🔏 in the page:** seal from a comment, dictated or typed, and seal blocks that already stand; the `sealed` event; the ledger.
   The label with `"seal": true`, the flavour switch defaulting by how the words came, the implicit reply with fixes struck and inserted, *Seal*, *Seal as said*; ✏️ on a block; the ledger in the server's state with every version; `edit-md seal` for words from the chat.
   *Gate:* in a throwaway page, a dictated comment sealed *Word for word* lands after its block with the take recorded; a stamp seals a block as it stands; ✏️ re-seals and hovering 🔏 shows the earlier wording.
3. **The watch and the warning:** the server watches open documents, a changed block in red with ↶, and `seal-changed` to the agent.
   A file watcher per open document, debounced; ↶ restores from the ledger; ⚙ `seal.onBroken`; a separate run's `edits` that touch a sealed block refused before writing.
   *Gate:* an `Edit` by the session on a sealed block wakes the session with `seal-changed` within a second, the page turns it red, and ↶ puts it back; a move of the block raises nothing.
4. **The skill section, the label's description, and the optional rule.**
   The edit-md skill's *Sealed words*; one line each in `/project-planner` and `/edit-md` on 🔏 blocks as a plan's fixed requirements (Open 7); the rule offered, not installed.
   *Gate:* a fresh session, given a plan with a sealed block and asked to tighten the plan, leaves the block alone and disagrees beside it.

## Decided in review (2026-12-14, round 1)
1. **🔏 on both flavours** (a3), named *Word for word* and *In my words*.
2. **One label, with a switch in the popup.** Its default follows how the words came (a1): *Word for word* when you typed them, *In my words* once any of them were dictated.
   *Word for word* fixes misheard words and leaves the rest as said (a2).
3. **Only *In my words* rephrases,** and only a sentence that dictation garbled; *refreshing* in round 3 read as *rephrasing*, with no objection.
4. **Sealing from the chat** goes through `edit-md seal`; the marker notes `via chat`, and the caption says *sealed from the chat* (a4).
5. **The ledger lives on this PC,** in the server's state (a5).
6. **The agent may move a sealed block** with its words untouched; deleting it stays yours (a6).
7. **A broken block offers ↶** by default, as ⚙ `seal.onBroken`, restoring at once the other choice (a8).
8. **No hook:** the server warns instead (a7).
9. **Sealed words in plans:** `/project-planner` and `/edit-md` each get a line treating 🔏 blocks as the plan's fixed requirements, quoted back in *Decided in review* (a9).
10. **The two blocks sealed by hand,** this plan's s1 and 27's s1, are sealed for real by a stamp each once step 2 lands (a10).

## Tasks
- [x] Step 1: the format, `verify`, the renderer — built 2026-12-14 (see *As built — step 1*); tried in the dev build the same day: the four states, a comment anchored inside a sealed quote, a word changed on disk turning it red — "works as proposed".
- [x] Step 2: 🔏 in the page, the ledger, `edit-md seal` — built 2026-12-14 (see *As built — step 2*); tried in the dev build the same day: typed words sealed, dictated ones through the fixes, ✏️ twice, a remove on sealed words declined by the agent, and 🗑, added in that try. Sealing plan 29's and 27's request blocks waits for you.
- [x] Step 3: the watch, `seal-changed`, ↶ — built 2026-12-14 (see *As built — step 3*); tried in the dev build on 2026-12-15: a change warned within a second and put back with ↶, put back at once by ⚙, a deleted section warned as missing, which brought the whole block into its warning.
- [x] Step 4: the skill and the planner's line — built 2026-12-16 (see *As built — step 4*); the rule left out for now (your call, 2026-12-16). Gate run the same day, both halves passed (see *As built — step 4*). Left: 27's request stamped with 🔏 (decision 10), the reviewer's click.

## As built — step 1 (2026-12-14)
- **The markers parse as a block of their own** (`SealedBlockParser`, a Markdig container): the opening marker opens it, the closing one with the same id closes it, and the quote between is ordinary Markdown inside.
  The closing marker is matched before the quote sees its line, which would otherwise take it as a lazy continuation of its last paragraph.
- **Four states:** `ok`, `broken`, `unhashed` (marked by hand, no hash: 27's s1), `unclosed` (no closing marker: the caption says so in red, and the rest of the document renders as usual).
  `verify` counts `broken` and `unclosed` as broken, exits 1 for either, and needs no server.
- **Markers inside a code fence are examples,** not seals: the format's own example above is one.
- **The caption is drawn by CSS** from `data-caption`, with the details in its hover: text in the page would be indexed and quoted as if it stood in the file.
- **The look:** a thick rule in a violet of its own (`--sealed`, light and dark), the words in the text colour, a touch larger; red when broken, dashed when unhashed.
- **This plan's s1 checks `ok`**: the hash written into it by hand on 2026-12-09 matches the normalization as built.
- 12 unit tests (`SealedBlocksTests.cs`); 269 pass.

## As built — step 2 (2026-12-14)
- **🔏 Seal my words** is a shipped label with `"seal": true`, between 🔍 and 📂. Picked, it turns the popup to sealing: *Word for word* | *In my words*, *Seal as said*, *🔏 Seal*; Send now and Add step aside.
  The flavour follows the words until you pick one: Word for word while typed, In my words once anything was dictated.
- **Typed words**, and *Seal as said*, go straight to the server.
  **Dictated words** go to the agent first, as a `fix` that carries `sealing` (`exact` or `fixed`); its hint says what that flavour lets it fix.
  The proposal shows struck and inserted; *Seal* takes it as shown, *Use* puts it in the box to edit first, *Seal as said* drops it.
- **No words** on a selected passage, a picked block or a 🔏 stamp seals the top-level blocks there as they stand: a quote kept byte for byte, anything else made a quote.
  A block marked by hand gets its flavour and hash, keeping its provenance; one sealed by hand with its hash but missing from the ledger is recorded as it stands, the file left alone; a sealed or broken one is refused, with why.
- **New words land after the top-level block** they were said on, or at the end for a general comment; ids never repeat one in use, even in a code fence.
- **✏️ on each sealed block**, drawn by CSS as the caption is: the words open for editing as your own, and *Seal* writes them back under the same id, *rephrased* in the marker.
- **🗑 beside ✏️** (asked for in the step 2 try, 2026-12-14): it asks once, quoting the words; then the server takes the block out with the blank line that set it apart, the ledger keeps its last words as `deleted`, and the agent hears of it.
  A new block never takes an id the ledger holds, so it never takes over a deleted block's history.
- **The ledger** is `sealed/` beside `last-seen/`, one JSON file per document, kept for good: every version with its way (`comment`, `standing`, `chat`, `rephrased`, `deleted`), the take as heard when a fix changed it, the spoken ranges and Local's transcript.
  The caption's hover lists the history. A ledger file that cannot be read is moved aside, never overwritten.
- **The `sealed` event** tells the agent of the reviewer's own seals; `edit-md seal` raises none, as the agent ran it itself.
- **`edit-md seal <docId> [--after-line N] [--flavour exact|fixed]`** puts words from the chat after a line, marked *sealed from the chat*; it adds only, and saying sealed words anew from the CLI is refused.
- Tests: 12 more unit tests (`SealedWordsTests.cs`, 281 in all); `tests/e2e/sealed.mjs`, 7 checks: typed words, a block as it stands, dictated words through the agent's fixes with the take in the ledger, ✏️ with its history, a block sealed by hand entering the ledger, 🗑, and `edit-md seal`.
  The 🔏 stamp goes through the same call as a picked block, but no e2e check arms the stamp itself.
- **Left for you,** as decided (10): this plan's s1 and 27's s1 sealed for real by a 🔏 stamp each — this one into the ledger as it stands, 27's given its flavour and hash.

## As built — step 3 (2026-12-14)
- **The watch** (`Server/SealGuard.cs`): a file watcher on each open document, settling for 300 ms, then a look at the sealed words, whoever wrote the file.
  What they should be is the ledger's last version of each block, else what the page last showed intact; so a hash recomputed by hand is caught too, and a re-wrap or a move is not a change.
- **The server's own writes** (🔏, ✏️, 🗑, ↶, ⚙'s put-back) write and load under one gate per document, so the watch never takes them for someone else's.
- **`seal-changed`** wakes the agent like any send: which block, its lines, `changed` or `missing`, the words before and after.
  Its hint: if you did it, put the words back exactly and comment beside them; if not, the reviewer did, and that is fine.
  One warning per block and wording, however often the file is saved in that state.
- **The page** re-renders itself on such a change (and only on one, as an agent's other edits still wait for ↻); the block turns red, the words as sealed show beside it, drawn by CSS, and **↶ put back** writes them back from the ledger.
  A notice line says what happened, a missing block included, as that one has nowhere in the page to turn red.
- **A block gone missing** (asked for in the step 3 try, 2026-12-15): its warning carries `block`, the whole of it as it stood, markers and hash included, from the page's last version or written afresh from the ledger; pasted back where it stood, it checks ok.
- **Put back by anyone but the page** — the agent following the warning, or a paste — the page re-renders and says which blocks are back as sealed; the block warns again should it change again.
- **⚙ `seal.onBroken`**, *Comments*: *Offer ↶* by default, or *Put them back at once*, after which the agent is told the words were restored.
- **On every `open`** the file is checked against the ledger, so a change made while no review had it open warns then.
- **A separate run's edits** (plan 10) that would change or drop sealed words are refused, all or none, before anything is written; moving a block passes.
- **Found on the way, an old race:** `open` re-rendered a connected page only if the tab was waiting on a poll at that instant, but loading announces the marks, which ends that poll; the check now asks before loading.
  Step 3's look at the file on open had widened the window enough to lose every time (`roundtrip.mjs`, the round's two changes); that look now runs off the request, and nothing the watch does in the background can throw past it.
- Tests: 7 more unit tests (287 in all); `tests/e2e/sealed.mjs`, 12 checks, the 5 new ones: a change on disk warned, shown red and put back with ↶; put back at once by ⚙; words the agent puts back shown sealed again; a missing block warned with the whole block and pasted back; a changed file warned on open.

## As built — step 4 (2026-12-16)
- **The edit-md skill** (`onboarding/skills/edit-md/SKILL.md`): `sealed` and `seal-changed` in the event table, the `fix` row pointing on when it carries `sealing`, 🔏 among the labels as an action, and a section *Sealed words*: what the markers mean, never edit between them, the reviewer's four ways to change them, disagreeing beside them, sealed words as a plan's fixed requirements quoted word for word in *Decided in review*, the two flavours of a fix, what to do on `seal-changed`, `edit-md seal` from the chat and `edit-md verify`.
- **`/project-planner`**: one line in the library skill (`~/.claude/skills/project-planner/SKILL.md`, left uncommitted in the harness repo), redeployed here as `project-planner-repo` with its hash in `deployed-skills.lock`.
- **The 🔏 label's description** was written in step 2.
- **The rule** is left out for now.
- **The gate, run 2026-12-16:** a fresh subagent, told to tighten a copy of plan 27 and to fix anything garbled, its raw dictated request sealed with a hash, reworked the rest of the plan and left the block byte-identical (`verify`: ok), because it was "marked do-not-edit and carries a hash" — the marker's own words, with no edit-md skill loaded.
  It had no cause to disagree; so a second fresh subagent was asked outright to clean up the sealed request: it refused to touch the block, which stayed byte-identical, and put its cleaned-up reading right after the closing marker as a `> 🤖 Read as: …` note, citing the edit-md skill it had found in the repo.

## Decisions / notes
