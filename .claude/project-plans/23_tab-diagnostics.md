---
feature: tab-diagnostics
status: landed
created: 2026-12-03
---
# 23 Tab diagnostics — when the page and the server disagree

## Goal
When a review tab says the server is dead while the server is up, the agent finds out why from the live tab instead of guessing (asked 2026-12-03).
It becomes part of the edit-md skill, used only when that disagreement shows; nothing of it runs in an ordinary review.

## What happened (2026-12-03)
- Round 5 of a review showed the server dead twice; the server never restarted, answered `status`, and saw the tab polling.
- Headless probes did not reproduce it: the same document, an isolated server, leftover replies, and the review profile's saved state against the live server for 70 s — connected throughout, no exception, caught or not.
- What did work: Chrome launched on the session's own profile with `--remote-debugging-port`, and a watcher attached over the DevTools protocol that logs the live tab.
- Found on the way: `pollInbox` (`client/api.js`) wraps the fetch *and* the page's own handling of each message in one `catch`, so any exception in the page shows as "edit-md server unreachable" and the error is thrown away.

## When the skill uses it
- The reviewer says the page shows the server gone, the dot red, or the page stuck, and `edit-md status` answers with the document open.
- Or `lost` and `resumed` events flap while `status` says the browser is connected.
- Never by default: the debugging port is open to any local process while the window lives.

## What the agent does
1. `edit-md status`: the server down is the existing `server-stopped` row, not this.
2. Ask what hovering the dot says: *edit-md server unreachable* or *This document is no longer open on the server*.
3. Have the reviewer close the session's review window: Chrome ignores a debugging port on a profile that is already running. Drafts survive in the profile.
4. `edit-md debug <docId>` in the background: opens the document in the session's profile with a debugging port and watches the tab until it closes.
5. When the reviewer says it died, or the watcher exits, read its log and name the cause.

## What the watcher logs
- The connection dot's state and title, and whether the tab is visible, on every change.
- Every exception, caught ones included, with the top of its stack: the debugger pauses on all exceptions and resumes at once.
- Every failed request, with its URL, how long it ran and Chrome's error text; every HTTP status of 400 or more.
- The page frozen or resumed by Chrome, and a crash.
- Repeats counted, not repeated: the first three of a kind, then every fiftieth.

## The page fix
`pollInbox` tells a network failure from an error in the page:
- a failed fetch keeps saying *edit-md server unreachable*;
- an exception in `onMessages` or `onCaughtUp` goes to `console.error`, and the dot's title says *page error: <message>*, so the next occurrence names its cause without the watcher.

## Tasks
- [x] `client/api.js`: the split above — moved to plan 24, step 1 (2026-12-04), landed with it in `a31a0c9`.
- [x] `edit-md debug <docId>` (`Cli/Commands.cs`): the server launches the browser with a free debugging port (`BrowserLauncher`, which knows the profile and the browser); the CLI attaches over `ClientWebSocket` and prints one JSON line per finding, exiting when the tab closes. Built 2026-12-11 — see *As built*.
- [x] Skill (`onboarding/skills/edit-md/SKILL.md`): a short section *When the page says the server is gone*, with the trigger and the steps above.
- [x] Tests: a handler that throws shows *page error*, not *unreachable* — in `roundtrip.mjs` since 24; `debug` logging a thrown and a caught exception, a 404 and a refused request — in `tests/e2e/debug.mjs`, its own script, as the server launches the browser there.
- [ ] Real use: the next time a tab says the server is gone while it is not.

## As built (2026-12-11)
- **Server** (`POST /api/docs/{docId}/debug`): refuses while any tab of the session is connected; otherwise `BrowserLauncher.OpenForDebuggingAsync` starts the session's profile with `--remote-debugging-port=0` and reads the port Chrome writes into `DevToolsActivePort`, up to 15 s. No port by then means a window of the profile is still open, and it says so.
- **Watcher** (`Cli/TabWatcher.cs`): finds the tab on that port, attaches, and logs until the tab closes. The dot, visibility, and Chrome freezing or resuming the tab come from a small probe in the page, reporting on change through a CDP binding; exceptions from the debugger's pauses, with `caught` and the top three frames; requests from the Network domain, with their time in ms.
- **Beyond the list above:** `console.error` lines, since the page's own caught failures go there, and navigations, so a reload shows.
- **Repeats** are keyed by everything but the timing and a URL's query, which the long poll changes every time.
- **The copy** goes to `<state>/debug/<docId>-<time>.jsonl`; the server deletes the folder when it stops.
- **Known noise:** each load logs a 404 for `/favicon.ico`.
- **`tests/e2e/debug.mjs`**, 6 checks, headless Chrome: the refusal while a tab is connected, the attach and the dot, a thrown and a swallowed exception, a 404 and a refused request, the repeat rule, the exit on close and `stop` deleting the copy. `roundtrip.mjs` (68 checks) and the 257 unit tests still pass; `grouping.mjs`, the one that covers the ordinary launch in headed windows, was not run.

## Decided in review (2026-12-11, "you can implement this")
1. **A CLI verb**, not a script beside the binary: no Node needed on the reviewer's PC, and the server already knows the profile and the browser.
2. **Named `edit-md debug`**, as it is for diagnosis only.
3. **The log** goes to the background task's output, one JSON line each, plus a copy in the server's state folder that `stop` deletes.
4. **Pausing on caught exceptions** slows the page a little; acceptable, as it runs only while diagnosing.

## Decisions / notes
- From the ask (2026-12-03): the debugging approach becomes part of the edit-md skill, used conditionally once such issues occur.
