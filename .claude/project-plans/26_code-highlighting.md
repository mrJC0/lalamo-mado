---
feature: code-highlighting
status: landed
created: 2026-12-07
---
# 26 Code highlighting

## Goal
Fenced code in a reviewed document is coloured by its language, in the page's light or dark theme (01c step 3, decided next 2026-12-07).
Every plan and skill under review carries JSON, Bash, PowerShell, C# or JS, and today it renders flat.
Nothing about reviewing code changes: quotes, `lines`, stamps, marks and the change bars work inside it as they do now.

## Shape — highlighters behind one adapter, switched in ⚙ (review rounds 1 and 2)
- **Not one library but an adapter** (round 2, a1): the page talks to a highlighter through one small contract, and ⚙ *Look* → `look.codeHighlighter` picks which; the agent switches it like any setting.
- **Shipped variants:**
  - **Shiki** (default): the TextMate grammars and themes VS Code itself uses, so code looks as it does in the editor (round 1, a1).
  - **highlight.js:** smaller and simpler, with its own grammars and a VS Code–like pair of its themes.
  - **Off:** plain code, as today.
- **The contract, one file per highlighter** in `client/highlighters/`: `load()` once, `languages` it knows, and `paint(code, language)`, which rewrites a `<code>` element's children into spans whose text is exactly the code's text; colours as inline styles or as its own stylesheet, its choice.
- **The core holds what every variant needs,** so a new one is only its own file: finding the fences, loading lazily, the text check, re-indexing, the theme, the copy.
- **The text check:** after `paint`, the element's text must equal the code's; if not, the block goes back to plain and the console names the highlighter, so a variant can never break quotes or `lines`.
- **The choices are the adapters the server finds,** in the installed client and in the overlay folder, as Local's models are the ones installed: a fourth variant — Prism, or your own VS Code theme through Shiki — is one file dropped into `~/.claude/edit-md/client/highlighters/`, and ⚙ lists it.
- **Loaded only when a fence names a language the variant knows**, as mermaid loads only for a diagram; a document without such a fence fetches nothing.
- **A fence without a language stays plain**; front matter and mermaid fences are never touched.
- **Spans inside our own `<code>`:** its `data-src-*` stay; the text index is rebuilt after painting, as after mermaid, so a quote inside code maps to its exact line.
- **The theme:** code blocks take ⚙ *Look* → `look.codeTheme` — **Dark+ by default, whatever the page's theme, as VS Code's editor shows code** (your call, 2026-12-07), or *Follow the page*, or *Light* — set as `data-code-theme` on the page; Shiki colours by its dual themes' variables, highlight.js by its two stylesheets scoped to it; a switch of theme recolours without a repaint, and a switch of variant repaints every fence live, without a reload.
- **📋 is the core's:** the rich copy writes each token's colour inline from what the page shows before `cleanedHtml` strips the classes, so every variant copies with its colours.

### Shiki, vendored
- Shiki ships as many ES modules and the page has no build step, so a single-file bundle is made once at dev time (esbuild) and committed in `client/vendor/` beside mermaid, with its licence (MIT) and the command that made it: `scripts/vendor-shiki.ps1`, the only place that needs npm.
- The JavaScript regex engine, not Oniguruma's WebAssembly: one file less; checked against each shipped language when vendoring.
- Languages: JSON, Bash and shell, PowerShell, C#, JavaScript and TypeScript, YAML, XML and HTML, CSS, SQL, diff, Markdown, Python; others when asked. Shiki does not guess a language.

### highlight.js, vendored
- Its prebuilt browser file with the common languages, plus PowerShell if that set leaves it out, committed beside it with its licence (BSD-3-Clause).

## Steps & gates
1. ✅ **Vendor Shiki.** The bundle with the languages above, VS Code's two themes and the JavaScript engine.
   *Gate:* each shipped language highlights a sample in a scratch page with no console error; the bundle's size is noted here. If it disappoints, highlight.js becomes the default and Shiki waits.
   *Done 2026-12-07:* `client/vendor/shiki-4.6.1.min.js` (esbuild 0.28.2) and its `.LICENSE`, 23 packages, all MIT.
   1.0 MB, 170 KB gzipped, a fifth of mermaid.
   In headless Chrome, all 14 languages and 7 aliases painted in both themes with no console error: import 18 ms, highlighter 19 ms, the 21 samples twice 0.34 s, a language's first block 30–90 ms as its grammar compiles.
   Java comes along, embedded by the XML grammar.
   Shiki stays the default.
2. ✅ **The adapter, the core and Shiki.** `client/code.js` and `client/highlighters/shiki.js`; ⚙ `look.codeHighlighter`, its choices from the adapters found, `shiki` by default, `off` always there; code in the agent's replies, in the thread panel and the chip's hover card, painted the same way.
   *Gate* (`roundtrip.mjs`): a JSON, a PowerShell and a C# fence get coloured spans, a bare fence and front matter get none; a document without code requests nothing; a quote across a keyword and a string inside code arrives with its exact `lines`; a stamp on the code block still takes the whole block; a test adapter that changes the text leaves its block plain; `off` leaves every fence plain, live.
   *Done 2026-12-07,* tried on a throwaway page ("looks like a charm"): the gate holds in four e2e checks, Alt+click standing in for the stamp, as both pick the block the same way; ⚙ `look.codeTheme` too, Dark+ by default.
   The choices come from `Server/CodeHighlighters.cs`; ⚙ lists a highlighter dropped into the overlay after a reload of the page, `edit-md settings` at once.
3. ✅ **highlight.js, the second variant.** `client/highlighters/highlightjs.js`.
   *Gate:* `edit-md settings --set look.codeHighlighter=highlightjs` repaints every fence on an open page without a reload, and back; an adapter file in the overlay folder shows in `edit-md settings` and in ⚙.
   *Done 2026-12-07:* `scripts/vendor-highlightjs.ps1` vendors 11.12.0's ES module (126 KB, 37 common languages), PowerShell (4 KB) and its `vs` / `vs2015` themes, which the adapter scopes to `data-code-theme`; the gate holds in one e2e check, the reply repainted too.
4. ✅ **The theme and the copy.**
   *Gate:* with either variant, ⚙ dark on a light system shows a keyword in the dark colour, and ⚙ light on a dark one the light colour; 📋 of a code block puts `text/html` on the clipboard with inline colours and no `class`; the Markdown copy is unchanged.
   *Done 2026-12-07:* the theme came with step 2 as `look.codeTheme` (Dark+ by default on any page), and its gate holds for both variants in steps 2 and 3's checks.
   📋, of the document or a selection, copies each block in its background and each token in its colour as plain inline styles, read from what the page shows (`withCodeColoursInline` in `code.js`), so any variant copies alike; no `class` and no CSS variable reach the mail.
   Tried 2026-12-07: pasted into Outlook and Word the code kept no colours; a minor feature to you, so left there — the text and the Markdown copy as before.

## Not in this plan
- **KaTeX:** left out until a document needs math (01, 2026-12-07).
- **The Changes list's code cards:** the struck and tinted words are the colour that matters there.
- **TextMateSharp in the server** (VS Code's grammars in .NET): it would fit "the server renders HTML", but needs Oniguruma as a native library per platform, as Whisper does, for what the page can do without one.

## Decided in review (2026-12-07, round 3)
1. **Shiki's themes:** VS Code's own *Light+* and *Dark+*, as a default VS Code (👍 a1).
2. **Your own VS Code's colours:** not now; with the adapter it is one more variant file whenever the difference shows.
3. **Code in the agent's replies,** in the thread panel and the chip's hover card, is painted the same way — in step 2.
4. **📋 in the dark theme** copies the colours shown; revisit if a pasted mail looks wrong — Outlook and Word took none of them (step 4), and you called it minor, so it rests.

## How we proceed
- On `main`, one step per commit, the plan's step ticked in the same commit.
- Each step: build, unit tests and `roundtrip.mjs` green, `scripts/deploy-dev.ps1`, a throwaway page in `/edit-md-dev`, your try, then the commit.
- Step 1 first, alone: it settles whether Shiki is worth its size before anything depends on it.

## Decisions / notes
- From the next-phase review (2026-12-07), approved unannotated: highlighting in the page, not the server; KaTeX left out; the change cards stay without colour.
- From review round 1 (2026-12-07, a1): reuse what VS Code already has instead of building our own → Shiki, VS Code's TextMate grammars and themes.
- From review round 2 (2026-12-07, a1): don't hinge on one library → an adapter with Shiki, highlight.js and off behind ⚙ `look.codeHighlighter`, more variants as files.
- From review round 3 (2026-12-07): applied silently — *Light+* and *Dark+* approved, the other recommendations unannotated; `draft` → `active`.
- From the chat (2026-12-07, after step 1's page): Dark+ by default, as it fits the editor; following the page stays one ⚙ choice away (`look.codeTheme`), built in step 2.
