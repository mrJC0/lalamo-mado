---
feature: session-wait
status: active
created: 2026-11-23
---
# 20 Session wait — one `wait` for all tabs, and each tab says whether anyone listens

## Goal
With several documents open in one session, each tab tells the reviewer truthfully whether the agent will pick up what they send, and the agent needs one `wait`, not one per tab.
The agent stays free to leave the queue alone while it does other work; this makes the page honest and the wiring simpler, not the agent faster.

## Today
- One event queue per server, so per session and build, shared by every tab (`AgentEventQueue`, `Feeds.cs`).
  Each event names its document; `wait <docId>` takes only that document's events, and `wait` without a document already takes anyone's.
- Nothing is lost: an unwatched document's events queue, an event taken but not acknowledged goes back after 10 s, and `status` counts `pending` per document.
- The skill teaches one `wait` per document, and every `hint` says `wait <docId>`.
- **The bug:** whether the agent listens is counted per server (`AgentListening`, `Feeds.cs:71`).
  With `wait d2` armed and d1 left alone, a Send on d1 shows **sent**, not **queued · agent busy**, and stays so until the agent arms `wait d1`: the tab looks stuck.
- A smaller gap: `wait` asks the server again every 50 s, and between two asks no waiter is counted, so a Send landing there says *agent busy* although the event is taken a moment later.

## The fix: listening per document
- A waiter counts for the document it waits on; a `wait` without a document counts for all of them.
- A waiter stays counted for 2 s after its 50-second ask ends, so the CLI's next ask is no gap.
- The page needs no change: its *sent* and *queued · agent busy* now hold for each tab.
- `status` and `open` report `listening` per document, so the agent sees which tabs no `wait` covers when it comes back from other work.

## One `wait` for the session
The server already serves it; what changes is what the skill teaches and what the hints say.
- After the first `open`, the agent arms one `edit-md wait`, without a document, in the background.
  A later `open` answers `listening: true` and needs no `wait` of its own.
- After each event the agent re-arms it while any document is still open; `status` says which are.
- Events reach the agent in the order the reviewer made them, across tabs.
- `wait <docId>` stays, for when the agent chooses to work one document while the others queue; the per-document count keeps those other tabs honest.

What it buys:
- One background task instead of one per tab, so no tab is left unwatched by oversight — a document opened while the agent was busy, or reopened for the next round.
- A shorter skill: one rule for one tab or ten.

What it does not change:
- The agent handles one event at a time, as it does today: it is one conversation, so a second tab's event waits until the first one's is handled.

## Decisions
- **Hints say "then re-arm `wait`"**, not `wait <docId>`, so they are right for either kind of `wait`.
- **No *idle* event when the last document closes.** A `wait` still armed then is harmless, and it serves the next `open` — which is what one `wait` per session means.
- **Session means server.** With plan 19 the release and the dev build run separate servers, so a session using both keeps one `wait` per build.

## Built (2026-11-30)
- A waiter counts for its document, or for all when it names none; the 2 s grace applies only to an ask that ran out empty — a `wait` that took an event, or was killed, stops counting at once, so a send while the agent handles an event still says *agent busy*.
- `open` prints `listening`, and its `next` says to arm one session `wait` only when none covers the document.
- `AgentEventQueueTests` (five new) and `tests/e2e/session-wait.mjs`, which talks to the server as the page does, with no browser.

## Tasks
- [x] `AgentEventQueue`: count waiters per document, a `wait` without one for all, each for 2 s past its ask; `EventAccepted.AgentListening` asks for the event's document.
  Unit tests: one document's `wait` does not count for another; a session `wait` counts for all; the gap between two asks still counts.
- [x] `status` and `open` report `listening` per document.
- [x] Hints: "then re-arm `wait`" in `ReviewServer`, `Decisions.FollowUp` (`Contracts.cs`) and `DelegatedRuns`.
- [x] Skill (`onboarding/skills/edit-md/SKILL.md`): one session `wait` in §3; the re-arm column of §4 says "while any document is open"; the example hint.
- [x] e2e `tests/e2e/session-wait.mjs`: two documents and one session `wait` — sends from both tabs arrive in order; with only `wait d2` armed, a Send on d1 is accepted as not listened to.
- [ ] Try it in `/edit-md-dev`, then install the release from its commit with `install.ps1 -Ref`.
