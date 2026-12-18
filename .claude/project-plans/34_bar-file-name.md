---
feature: bar-file-name
status: landed
created: 2026-12-18
---
# 34 The file's name in the bar, led by its repo

> **A quick plan, 2026-12-18,** reviewed in two rounds and the chat, approved and built the same day; your try on the dev build is next.

## Goal
The bar's top left names only the file (`33_solo-filter.md`), so tabs from several repos, or two `README.md`s, look alike.
It should start with the repo's folder; its own folder or its full path on request, each by a ⚙ setting of its own; and a click on each part opens what that part names.

## The ask (2026-12-18)
Your request as it came in the chat, word for word.

> additional small fix left top of the screen where the file name is mentioned, should always start with the repository folder under which it is listed. Or respectively, if that cannot be deduced, then the folder where the session of AI basically started. Also, it could show a first direct parent folder or a full path and this should be configurable by settings. Each item separately.

## Today
- `showFileName` in `client/app.js`, copied in `client/html-app.js`: the file's name, or with ⚙ `bar.fullPath` on, its folders before it in small type, cut from the left when the bar is short.
- The hover gives the full path; a click shows the file in its folder.

## How it reads
- **Default:** `lalamo-mado › 33_solo-filter.md`, the repo's folder in the small type the folders use today.
- **With its own folder:** `lalamo-mado › … › project-plans › 33_solo-filter.md`; `…` where folders lie between; a file at the repo's top shows its folder once.
- **With the full path:** as `bar.fullPath` does today; the other two have nothing to add then.
- **Not in a git repo:** the folder this session's `serve` started in leads instead, its hover saying *not in a git repo: the folder this session started in*.
- **Outside the session's folder,** in another repo or in none: our own arrow, pointing up-left, white on a red tile, leads the bar.
  `[↖] other-repo › notes.md`; a scratch file in Temp, `[↖] lalamo-mado › notes.md`.
  The page draws it, a small inline SVG, the page's first, its other icons being emoji: no emoji or glyph takes this shape in red.
  The leading folder's name is red beside it, without blinking.
  One icon, defined once in `client/filename.js`, for wherever the page later names a file outside the session.
  Its hover names the situation, with both folders:
  - *In another repo: other-repo (S:\GitHub\other-repo), outside this session's folder, S:\GitHub\mrJC0\lalamo-mado.*
  - *In no git repo and outside this session's folder, S:\GitHub\mrJC0\lalamo-mado: the folder shown is the session's, not the file's.*
- **When the bar is short:** the file's name never cuts; the folders between cut first, then its own folder, then the repo's.
- The repo's colour chip tints the whole, as now.

## The clicks
Each part does one thing, each hover saying what; no AI in the path.
- **The file's name** opens the file in its program: the one `openers.json` names for its extension; with none, VS Code in the session's window (`code "{sessionFolder}" -g "{path}"`), as your `.cs` entry does; without VS Code, the system's default app.
  Today this click shows it in its folder; Ctrl+click or Shift+click still does, as on a link.
- **📂 after the name,** always there, and the folders when shown (`…`, its own folder): show the file in its folder, as the click does today.
- **The leading folder** opens in VS Code when VS Code has opened it as a workspace before, else in the file manager.
  VS Code keeps a record of each folder it opened (`%APPDATA%\Code\User\workspaceStorage\*\workspace.json`, `"folder": "file:///s%3A/GitHub/mrJC0/lalamo-mado"`); the server looks the folder up there and runs `code "<folder>"`, which brings its window up.
  This repo has no `.vscode/`, so that record is the test that holds.
  `openers.json` takes a `workspace` entry, in the shape of `folder`, for another editor.

## Claude's own files (step 3, asked in the showcase, 2026-12-18)
> I would like to have another explicit icon for this temporary md's file that lay inside the user dot cloud folder should be pretty easy to distinguish again should be no AI trigger rate it should be derived from the path that's probably only user per PC using this

Dictated; read as *the user's .claude folder* and *no AI trigger whatsoever*. Taken with the recommendations, as you chose *Apply silently*.
- **Which files:** under your Claude folder (`CLAUDE_CONFIG_DIR`, else `%USERPROFILE%\.claude`), or under Claude's temporary folder, where the session's scratchpad sits: `CLAUDE_CODE_TMPDIR`, else the system's temp folder, plus `claude` on Windows or `claude-<uid>` elsewhere (`/private/tmp` on macOS), as [the docs](https://code.claude.com/docs/en/claude-directory#session-scratchpad-directory) give it; worked out from the path alone.
  The layout beneath it is not documented, so anything in it counts.
- **Only outside the session's repo:** a session working in `~/.claude` itself sees its files as any repo's.
- **They come before the repo rule:** `~/.claude` is itself a git repo here, so a plan in `~/.claude/plans` would otherwise read as *another repo*, red.
- **What the bar shows:** Claude's own icon in place of the red arrow (showcase round 2, "let's just use small image of claude icon"); nothing red; the Claude folder leads, its own folder and the full path by ⚙ as for any file.
- **The hover** says which: *Your Claude folder, …: plans, skills and settings* or *Claude's temporary folder, …: the sessions' scratchpads and other throwaway files*.
- **A click on the leading folder** goes the workspace way, as any leading folder's does.
- **The icon comes from this PC,** not the repo: the logo is Anthropic's trademark and this repo is public, so the server serves the newest `resources/claude-logo.svg` of the Claude Code extension installed for VS Code (`/claude-icon.svg`); without the extension the page draws its own tile, blue with a white hourglass.

## The settings
Under *Panes*, beside `bar.fullPath`:
- `bar.repo` — *Start with the repo's folder*: on.
- `bar.parent` — *Show the file's own folder*: off.
- `bar.fullPath` — as today: off; on, it wins over the other two.

## Where it lives
- `Server/Contracts.cs`: `DocumentView` takes `Root`, the repo's folder or else the one `serve` started in, `RootIsRepo`, and `OutsideSession` with `SessionFolder` for the hover.
- `Server/ReviewDocument.cs`: `ServeView` fills them from `GitRoot.Of(Path)` and `serveFolder`, comparing paths as Windows does, case aside.
- `Server/Settings.cs`: `bar.repo`, `bar.parent`.
- `Server/Openers.cs`: the `workspace` entry and `OpenWays.Workspace`, VS Code's record read for the folder; the open request says which part was clicked (name, folder, leading folder), so the name of an `.md` opens in its program rather than as a review.
- `client/filename.js`: one `showFileName` for both pages, replacing the two copies, with the parts' clicks and hovers; `client/app.css`: the segments and their cutting order.
- `tests/e2e/roundtrip.mjs`: beside the `bar.fullPath` check, the clicks through `fake-open.mjs`; unit tests for the workspace lookup.
- Step 3: `Server/ClaudeFolders.cs`, read by `DocumentPlace` before the repo rule; `Server/ClaudeIcon.cs` and `/claude-icon.svg` in `Server/ReviewServer.cs`; `client/filename.js` the tile and its hovers; `CLAUDE_CODE_TMPDIR` in the e2e's environment points Claude's temp folder at a throwaway one outside its session.

## Not in
- **The agent:** the server finds the folder and the page draws it, the same every time; no skill or rule changes, no AI in the path.
- **The tab's title:** the repo's emoji already leads it.

## Steps & gates
1. **The bar.**
   *Gate:* e2e — a doc in a git repo reads `repo › file.md`; with `bar.parent` the folder and `…` show; `bar.repo` off leaves the file's name alone; `bar.fullPath` still gives the full path; a doc outside any repo leads with the session's folder and says so on hover; a doc outside the session's folder shows the red arrow with its hover and its folder's name in red, one inside it neither; in a narrow window the file's name stays whole.
2. **The clicks.**
   *Gate:* unit — a folder named in a `workspace.json` opens in VS Code, one not named opens in the file manager, a `workspace` entry wins over both; e2e — the name opens the `.md` in its program, 📂 and Ctrl+click show it in its folder, the leading folder goes the workspace way.
   Then your try on the dev build: a click on `lalamo-mado` brings this VS Code window up.
3. **Claude's own files.**
   *Gate:* unit — a file in the Claude folder, one in it while it is a git repo, and one in Claude's temporary folder each read as Claude's, not outside, the folder leading; e2e — a doc there shows the blue hourglass tile with its hover and nothing red.
   Then your try on the dev build: the next showcase, in the scratchpad, shows it in its own bar.

## Open for review
None.

## Decided in review
- **› between the parts,** distinct from a full path (a5).
- **No AI in the path:** the server and the page work it out (a1).
- **The name of a file with no program in `openers.json`** opens in VS Code in the session's window, not the system's default app (a7).
- **`bar.parent` off by default** (a2).
- **A file outside the session's folder** still leads with a folder, marked by one icon used everywhere for it (a3).
- **A file in another repo** gets the icon too: one rule, anything outside the session's folder (chat, 2026-12-18).
- **The icon** is our own arrow, pointing up-left, white on a red tile, chosen in the chat from a longer list of pictograms, signs and arrows; red always, so no ⚙ for its colour (2026-12-18).
- **The leading folder's name is red,** not blinking, for a file outside the session's repo (chat, 2026-12-18).

## Tasks
- [x] Draft (2026-12-18).
- [x] Review in edit-md, round 1.
- [x] Review in edit-md, round 2, approved.
- [x] Step 1: the bar — `Server/DocumentPlace.cs`, `client/filename.js`, both pages on it; `DocumentPlaceTests`, and `roundtrip.mjs` *the bar: …* with screenshot `17-bar-outside`.
- [x] Step 2: the clicks — `ChooseOwnFile` and `ChooseWorkspace` in `Server/Openers.cs`, `Server/VsCodeWorkspaces.cs`; `OpenersTests`, and the same e2e check.
- [x] Step 3: Claude's own files (asked in the showcase) — `Server/ClaudeFolders.cs`, the tile in `client/filename.js`; five `DocumentPlaceTests`, the icon's lookup among them, and the e2e's scratchpad file with screenshot `18-bar-claude`, Claude's icon or the hourglass by what this PC has installed.
- [x] Your try on the dev build: showcase round 2, 2026-12-18, "proposed works".

## Decisions / notes
- **Outside** is measured against the session's repo, the git root above the folder `serve` started in, else that folder: a session started in `src/` still counts the whole repo as its own.
- **VS Code's record** writes the drive as `s%3A`, which .NET reads as `/s:/GitHub/…`; `VsCodeWorkspaces` turns that back into a Windows path.
- **Not in the e2e,** in the unit tests only: `…` for folders between, and a file in no repo inside the session's folder (the e2e work folder is itself a repo). The narrow-window cutting is CSS and untested: one for your try.
- **Step 3's gate, as covered:** the Claude folder as a git repo, the temp folder, a session working in the Claude folder, and a folder merely named like Claude's, in the unit tests; the e2e has the temp folder only, as its Claude folder sits inside its session's repo.
- **The showcase's own page moved:** it lives in the scratchpad, so its bar now shows the hourglass; the next round's *another repo* and *no repo* examples sit in the system's temp folder instead, outside Claude's.
- **Also updated:** the edit-md skill's `openers.json` part (`workspace`), and the tour's page 8 (the name opens the file, 📂, the leading folder).
