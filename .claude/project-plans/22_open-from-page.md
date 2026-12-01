---
feature: open-from-page
status: draft
created: 2026-11-30
---
# 22 Open from the page — the server opens what the page names, the AI only hears of it

## Goal
Open a file or folder the page already names exactly, at once, with no AI in the path (asked in review 2026-11-30).
The counterpart of plan 15: 15's open labels go through the AI, which works out the file a passage means; here the target is exact, so the server opens it by a fixed rule.
The agent is told afterwards, so it can follow the work, but it is never asked and never waited for.
Split out of plan 21 (parked), whose first round asked for the path in the top bar and AI-free links between files.

## Today
- The top bar shows the file name (`#file` in `client/index.html`), the full path only on hover (`app.js:136`).
- Every link that is not `#…` gets `target="_blank"` (`app.js:141`), so a relative link to another `.md` opens as a dead URL under the server's origin.

## What opens
- **The document's own path** in the top bar: shown in full, a click opens its folder with the file selected.
- **A link to a local path** in the rendered page, resolved against the document's folder; a link that names nothing on disk stays a plain link, and `http(s)` links open in the browser as today.

## How it opens — one server config, by kind
- **`.md`** → a new review tab in this session's window, with its own `docId`, as `open` makes one; one already open is brought forward instead.
- **A folder** → the configured file manager; default `explorer.exe /select,` on Windows, `open -R` on macOS, `xdg-open` on the folder on Linux.
- **Any other extension** → the system's default app, unless the config names a program for that extension.
- **Runnable extensions** (`.exe .com .bat .cmd .ps1 .vbs .js .msi .lnk .scr`) never go to the system default, where "open" means run: they open only through an explicit entry, else they show in their folder.
- The config layers like the labels: shipped → user (`~/.claude/edit-md/`) → repo (`<git root>/.claude/edit-md/`), the most specific winning per key; the agent edits it on request.

## What the AI gets
- An `opened` event, a notice with no reply expected: the path, the new `docId` and url for an `.md`, where it was opened from (`fromDocId` and the link text, or *top bar*), and that the reviewer did it.
- With the session `wait` (plan 20, landed), a new tab's events reach the agent without it arming anything.
- The page never waits on the agent: the open happens first, the notice queues.

## Safety
- The server runs only the configured program, never through a shell of its own, the path as one argument (`BrowserLauncher.StartDetached`, moved where both can use it).
- The path must name an existing file or folder, in long form (plan 10 learnt 8.3 paths break arguments).
- Through a `.cmd` shim, `cmd.exe` parses the line, so a path holding `& | < > ^ % !` or `"` is refused there.

## Plan 15 builds on it
15's launching (`Server/Openers.cs`, placeholders, program resolution) and its ⚡ literal-path button use 22's opener; 15 adds only what needs the AI.
Build 22 first.

## Steps & gates
1. **The opener and its config.** `Server/Openers.cs` with the kinds above, the deny list and the layered config; `POST /api/docs/{docId}/open-path`; the `opened` event kind in `Contracts.cs`; a row in the skill's event table.
   *Gate:* `OpenersTests` — kind by extension, the deny list, the config's layering, relative resolution, refusals; `roundtrip.mjs` with a fake program that records its arguments.
2. **The page.** The full path in the top bar and its click; local links routed to the server instead of `target="_blank"`.
   *Gate:* a link to a sibling `.md` opens it as `d2` in the same window and the agent gets `opened` naming `d1` and the link; a click on the path opens Explorer with the file selected; a link to a `.ps1` shows it in its folder; a link to a missing file is left alone.

## Decided
- From review (2026-11-30): hard-wired in the server, not routed through the AI; which program opens a folder is configurable; any other extension opens in the system's default app, overridable per extension.
- From review (2026-11-30): the AI is told of an open — what, from where, by whom — so it can track the work, but is never in its path.
- From review (2026-11-30, approved as recommended): runnable extensions are denied the system default.
