// `edit-md debug` (plan 23): the server reopens a doc in the session's profile with a debugging port — headless here —
// and the watcher logs the tab until it closes: the dot, thrown and caught exceptions, a 404 and a refused request.
// usage: node tests/e2e/debug.mjs <edit-md executable>
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const exe = resolve(process.argv[2] ?? "src/LalamoMado/bin/Debug/net10.0/edit-md");
const workDir = mkdtempSync(join(tmpdir(), "edit-md-debug-"));
const profile = join(workDir, "profile");
const env = {
  ...process.env,
  CLAUDE_CODE_SESSION_ID: "edit-md-e2e-debug",
  EDIT_MD_HOME: join(workDir, "state"),
  EDIT_MD_PROFILE_DIR: profile,
  EDIT_MD_PREFS: join(workDir, "prefs.json"),
  EDIT_MD_USER_LABELS: join(workDir, "comment_labels.json"),
  EDIT_MD_BROWSER_ARGS: "--headless=new",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cli(args) {
  try {
    return JSON.parse(execFileSync(exe, args, { env, windowsHide: true, encoding: "utf8" }).trim().split("\n").pop());
  } catch (failure) {
    if (failure.stdout) return JSON.parse(failure.stdout.trim().split("\n").pop());
    throw failure;
  }
}

async function until(probe, what, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value) return value;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

class Cdp {
  #lastId = 0;
  #pending = new Map();

  static async connect(url) {
    const cdp = new Cdp();
    cdp.ws = new WebSocket(url);
    await new Promise((r) => cdp.ws.addEventListener("open", r, { once: true }));
    cdp.ws.addEventListener("message", (m) => {
      const message = JSON.parse(m.data);
      if (message.id && cdp.#pending.has(message.id)) {
        cdp.#pending.get(message.id)(message);
        cdp.#pending.delete(message.id);
      }
    });
    return cdp;
  }

  async send(method, params = {}) {
    const id = ++this.#lastId;
    this.ws.send(JSON.stringify({ id, method, params }));
    const reply = await new Promise((r) => this.#pending.set(id, r));
    if (reply.error) throw new Error(`${method}: ${reply.error.message}`);
    return reply.result;
  }
}

let passed = 0;
const check = (name) => {
  passed++;
  console.log(`  ✓ ${name}`);
};

const server = spawn(exe, ["serve"], { env, windowsHide: true });
let browser;
try {
  const doc = join(workDir, "watched.md");
  writeFileSync(doc, "# Watched\n\nA page the debugger watches.\n");
  const opened = cli(["open", doc, "--no-browser"]);
  const base = opened.url.replace(/\/d\/.*$/, "");
  const connected = () => cli(["status"]).docs.some((d) => d.browserConnected);

  const standIn = new AbortController();
  fetch(`${base}/api/docs/${opened.docId}/inbox?timeout=20&tab=stand-in`, { signal: standIn.signal }).catch(() => {});
  await until(connected, "the stand-in tab to count");
  assert.match(cli(["debug", opened.docId]).error, /window is open/);
  standIn.abort();
  await until(() => !connected(), "the stand-in tab to go");
  check("debug is refused while a tab of the session is connected, as Chrome would ignore the port");

  const watcher = spawn(exe, ["debug", opened.docId], { env, windowsHide: true });
  const lines = [];
  let partial = "";
  watcher.stdout.on("data", (chunk) => {
    partial += chunk;
    let end;
    while ((end = partial.indexOf("\n")) >= 0) {
      const line = partial.slice(0, end).trim();
      partial = partial.slice(end + 1);
      if (line) lines.push(JSON.parse(line));
    }
  });
  const exited = new Promise((r) => watcher.on("exit", r));
  const attached = await until(() => lines.find((l) => l.kind === "attached" || l.error), "the watcher to attach", 30000);
  assert.equal(attached.kind, "attached", JSON.stringify(attached));
  const [, browserPath] = readFileSync(join(profile, "DevToolsActivePort"), "utf8").trim().split(/\r?\n/);
  browser = await Cdp.connect(`ws://127.0.0.1:${attached.port}${browserPath}`);
  await until(() => lines.find((l) => l.kind === "dot" && l.state === "up"), "the dot, connected");
  await until(connected, "the reopened tab to poll");
  check(`debug reopens the doc in the session's profile with a debugging port (${attached.browser}), attaches, and reports the dot`);

  const tab = (await (await fetch(`http://127.0.0.1:${attached.port}/json/list`)).json()).find((t) => t.type === "page" && t.url.startsWith(opened.url));
  const page = await Cdp.connect(tab.webSocketDebuggerUrl);
  const closedPort = await new Promise((r) => {
    const listener = createServer().listen(0, "127.0.0.1", () => {
      const { port } = listener.address();
      listener.close(() => r(port));
    });
  });
  const refusedUrl = `http://127.0.0.1:${closedPort}/refused`;
  await page.send("Runtime.evaluate", {
    expression: `setTimeout(() => { throw new Error("thrown probe"); }, 0);
      try { JSON.parse("{"); } catch {}
      for (let i = 0; i < 60; i++) try { throw new Error("again"); } catch {}
      fetch("/api/docs/nope");
      fetch("${refusedUrl}").catch(() => {});`,
  });
  const thrown = await until(() => lines.find((l) => l.kind === "exception" && l.message === "Error: thrown probe"), "the thrown exception");
  const caught = await until(() => lines.find((l) => l.kind === "exception" && /^SyntaxError/.test(l.message)), "the caught exception");
  assert.deepEqual([thrown.caught, caught.caught], [false, true], "caught or not, from the pause");
  assert.ok(thrown.stack.length >= 1, "the top of the stack");
  const notFound = await until(() => lines.find((l) => l.kind === "http" && l.url === "/api/docs/nope"), "the 404");
  assert.equal(notFound.status, 404);
  assert.equal(typeof notFound.ms, "number");
  const refused = await until(() => lines.find((l) => l.kind === "request-failed" && l.url === refusedUrl), "the refused request", 20000);
  assert.match(refused.error, /ERR_CONNECTION_REFUSED/);
  check("a thrown and a swallowed exception, a 404 and a refused request each show, with where and how long");

  const again = await until(() => {
    const repeats = lines.filter((l) => l.kind === "exception" && l.message === "Error: again");
    return repeats.some((l) => l.repeat === 50) && repeats;
  }, "the fiftieth repeat");
  assert.deepEqual(again.map((l) => l.repeat ?? 1), [1, 2, 3, 50]);
  check("repeats are counted, not repeated: the first three, then every fiftieth");

  await fetch(`http://127.0.0.1:${attached.port}/json/close/${tab.id}`);
  assert.equal(await exited, 0);
  assert.equal(lines.at(-1).kind, "closed");
  assert.equal(readFileSync(attached.log, "utf8").trim().split("\n").length, lines.length, "the copy holds every line printed");
  check("the watcher exits when the tab closes, its copy in the server's state folder");

  cli(["stop"]);
  await until(() => !existsSync(attached.log), "stop to delete the copy");
  check("stop deletes the copy");

  console.log(`\n${passed} checks passed`);
} finally {
  try {
    await browser?.send("Browser.close");
  } catch {}
  try {
    cli(["stop"]);
  } catch {}
  server.kill();
}
