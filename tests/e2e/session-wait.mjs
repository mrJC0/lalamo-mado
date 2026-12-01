// One `wait` for the session, and each document told truthfully whether a `wait` covers it (plan 20).
// Talks to the server as the page does, so no browser runs.
// usage: node tests/e2e/session-wait.mjs <edit-md executable>
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const exe = resolve(process.argv[2] ?? "src/LalamoMado/bin/Debug/net10.0/edit-md");
const workDir = mkdtempSync(join(tmpdir(), "edit-md-session-wait-"));
mkdirSync(join(workDir, ".git"));
const session = `edit-md-e2e-session-wait-${process.pid}`;
const env = { ...process.env, CLAUDE_CODE_SESSION_ID: session, CLAUDE_CONFIG_DIR: join(workDir, "claude-home"), EDIT_MD_HOME: join(workDir, "state"), EDIT_MD_PREFS: join(workDir, "prefs.json"), EDIT_MD_USER_LABELS: join(workDir, "comment_labels.json"), EDIT_MD_USER_BUTTONS: join(workDir, "send_buttons.json") };
const stateDir = join(tmpdir(), "edit-md", session);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cli(args) {
  try {
    return JSON.parse(execFileSync(exe, args, { env, windowsHide: true, encoding: "utf8" }).trim().split("\n").pop());
  } catch (failure) {
    if (failure.stdout) return JSON.parse(failure.stdout.trim().split("\n").pop());
    throw failure;
  }
}

async function until(probe, what, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value) return value;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

function armWait(docId) {
  const child = spawn(exe, docId ? ["wait", docId, "--timeout", "30"] : ["wait", "--timeout", "30"], { env, windowsHide: true });
  let out = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  const event = new Promise((resolveEvent) => child.on("exit", () => resolveEvent(JSON.parse(out.trim().split("\n").pop()))));
  return { child, event };
}

function writeDoc(name) {
  const path = join(workDir, `${name}.md`);
  writeFileSync(path, `# ${name}\n\nSession wait test document ${name}.\n`);
  return path;
}

const listening = (docId) => cli(["status"]).docs.find((d) => d.docId === docId).listening;

let base;
async function send(docId, id) {
  const response = await fetch(`${base}/api/docs/${docId}/events`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind: "send", mode: "reply", annotations: [{ id, label: "question", text: `question ${id}`, scope: "general" }] }),
  });
  assert.equal(response.status, 200, `send ${id} on ${docId}`);
  return response.json();
}

const server = spawn(exe, ["serve"], { env, windowsHide: true, cwd: workDir, stdio: "ignore" });
const waits = [];
try {
  base = (await until(() => cli(["status"]).url, "the server"));
  const first = cli(["open", writeDoc("first"), "--no-browser"]);
  const second = cli(["open", writeDoc("second"), "--no-browser"]);
  assert.equal(first.listening, false, "no wait armed yet");
  console.log(`ok - two documents open: ${first.docId}, ${second.docId}`);

  const onlySecond = armWait(second.docId);
  waits.push(onlySecond.child);
  await until(() => listening(second.docId), `a wait on ${second.docId}`);
  assert.equal(listening(first.docId), false, "a wait on one document does not cover another");
  assert.equal((await send(first.docId, "a1")).agentListening, false, "a send on the unwatched document is accepted as not listened to");
  assert.equal((await send(second.docId, "a2")).agentListening, true);
  assert.equal((await onlySecond.event).docId, second.docId, "the document's wait takes only its own event");
  console.log("ok - with only one document's wait armed, the other tab is told the agent is busy");

  const sessionWait = armWait(null);
  waits.push(sessionWait.child);
  const queued = await sessionWait.event;
  assert.deepEqual([queued.docId, queued.annotations[0].id], [first.docId, "a1"], "the session wait takes what queued meanwhile");
  console.log("ok - a session wait picks up the event that queued while nobody listened");

  const armed = armWait(null);
  waits.push(armed.child);
  await until(() => listening(first.docId) && listening(second.docId), "the session wait to cover both");
  assert.equal(cli(["open", join(workDir, "first.md"), "--no-browser"]).listening, true, "open says a wait already covers it");
  assert.equal((await send(second.docId, "a3")).agentListening, true);
  await send(first.docId, "a4");
  const firstOut = await armed.event;
  const next = armWait(null);
  waits.push(next.child);
  const secondOut = await next.event;
  assert.deepEqual([firstOut, secondOut].map((e) => e.annotations[0].id), ["a3", "a4"], "events from both tabs arrive in the order they were sent");
  console.log("ok - one session wait serves both tabs, in order");
} finally {
  for (const child of waits) child.kill();
  cli(["stop"]);
  server.kill();
  await sleep(500);
  for (const dir of [stateDir, workDir]) rmSync(dir, { recursive: true, force: true });
}
