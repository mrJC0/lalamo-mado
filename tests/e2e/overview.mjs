// The chat overview (plan 27): every chat of the document on one screen, with a search across them all.
// Its gate: with twenty chats, a word said once in one reply finds that chat in under three keystrokes after a double-click on the strip, its card first.
// usage: node tests/e2e/overview.mjs <edit-md executable> [chrome executable]
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const exe = resolve(process.argv[2] ?? "src/LalamoMado/bin/Debug/net10.0/edit-md");
const chrome = process.argv[3] ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome");
const workDir = mkdtempSync(join(tmpdir(), "edit-md-overview-"));
mkdirSync(join(workDir, ".git"));
const env = {
  ...process.env,
  CLAUDE_CODE_SESSION_ID: "edit-md-e2e-overview",
  EDIT_MD_HOME: join(workDir, "state"),
  EDIT_MD_PREFS: join(workDir, "prefs.json"),
  EDIT_MD_USER_LABELS: join(workDir, "comment_labels.json"),
};
const md = join(workDir, "chats.md");
writeFileSync(md, "# Chats\n\nA document the agent talks about a lot.\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cli(args, input) {
  try {
    return JSON.parse(execFileSync(exe, args, { env, windowsHide: true, input, encoding: "utf8" }).trim().split("\n").pop());
  } catch (failure) {
    if (failure.stdout) return JSON.parse(failure.stdout.trim().split("\n").pop());
    throw failure;
  }
}

class Page {
  #lastId = 0;
  #pending = new Map();
  errors = [];

  static async open(port, url) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: "PUT" })).json();
    const page = new Page();
    page.ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => page.ws.addEventListener("open", r, { once: true }));
    page.ws.addEventListener("message", (m) => {
      const message = JSON.parse(m.data);
      if (message.id && page.#pending.has(message.id)) {
        page.#pending.get(message.id)(message);
        page.#pending.delete(message.id);
      } else if (message.method === "Runtime.exceptionThrown") page.errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    });
    await page.send("Runtime.enable");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    return page;
  }

  send(method, params = {}) {
    const id = ++this.#lastId;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((r) => this.#pending.set(id, r));
  }

  async eval(expression) {
    const { result } = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }

  async waitFor(expression, what, timeoutMs = 10000) {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      if (await this.eval(expression)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for ${what}${this.errors.length ? `; the page threw: ${this.errors.join(" | ")}` : ""}`);
  }
}

let passed = 0;
const check = (name) => {
  passed++;
  console.log(`  ✓ ${name}`);
};

const server = spawn(exe, ["serve"], { env, windowsHide: true, cwd: workDir });
let browser;
try {
  const { docId, url } = cli(["open", md, "--no-browser"]);
  const port = 9600 + Math.floor(Math.random() * 150);
  browser = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${join(workDir, "chrome")}`, "--no-first-run", "about:blank"]);
  for (let i = 0; ; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/json/version`);
      break;
    } catch {
      if (i > 50) throw new Error("Chrome did not start");
      await sleep(200);
    }
  }
  const page = await Page.open(port, url);
  await page.waitFor(`document.querySelector("#doc h1")?.textContent === "Chats"`, "doc render");

  // Twenty chats of the agent's own, one of them the only one to say "zeppelin".
  const threads = [];
  for (let n = 1; n <= 20; n++)
    threads.push(`r${cli(["push", docId, "--text", n === 7 ? "Chat 7: the zeppelin lands on Tuesday." : `Chat ${n}: nothing special here.`]).seq}`);
  const zeppelin = threads[6];
  await page.waitFor(`document.querySelectorAll("#chats .chat-chip").length > 0 && document.querySelector("#chats .chats-more")`, "the strip with +N ▾");
  assert.equal(await page.eval(`!!document.querySelector("#chats-overview") && getComputedStyle(document.querySelector("#chats-overview")).display !== "none"`), true, "the button beside the strip");
  assert.match(await page.eval(`document.querySelector("#chats-overview").title`), /Every chat on one screen/);
  check("with chats in the strip, the overview's button sits beside it and says what it does");

  await page.eval(`document.querySelector("#chats").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))`);
  await page.waitFor(`!document.querySelector("#chat-overview").hidden`, "a double-click on the strip's empty space opens it");
  assert.equal(await page.eval(`document.activeElement === document.querySelector("#chat-overview input")`), true, "the search has the focus");
  assert.equal(await page.eval(`document.querySelectorAll("#chat-overview .overview-card").length`), 20, "every chat a card");
  assert.equal(await page.eval(`document.querySelector("#chat-overview .overview-card").dataset.thread`), threads[19], "last active first");
  for (const key of "zep") {
    await page.send("Input.dispatchKeyEvent", { type: "keyDown", key, text: key });
    await page.send("Input.dispatchKeyEvent", { type: "keyUp", key });
  }
  await page.waitFor(`document.querySelectorAll("#chat-overview .overview-card").length === 1`, "three keystrokes leave one card");
  assert.equal(await page.eval(`document.querySelector("#chat-overview .overview-card").dataset.thread`), zeppelin, "the chat that said it");
  assert.equal(await page.eval(`document.querySelector("#chat-overview .overview-card mark")?.textContent.toLowerCase()`), "zep", "its hit marked");
  check("the gate: a word said once among twenty chats, three keystrokes after the double-click, its card alone and first, the hit marked");

  await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await page.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await page.waitFor(`document.querySelector("#chat-overview").hidden && !document.querySelector("#thread-panel").hidden`, "Enter opens the first card's chat");
  assert.match(await page.eval(`document.querySelector("#thread-panel .thread-turns").textContent`), /zeppelin/);
  check("Enter closes the overview and opens that chat");

  await page.eval(`document.querySelector('#thread-panel [data-act="close"]').click(); document.querySelector("#chats-overview").click()`);
  await page.waitFor(`!document.querySelector("#chat-overview").hidden && document.querySelector("#chat-overview input").value === ""`, "the button opens it, the search empty");
  await page.eval(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))`);
  assert.equal(await page.eval(`document.querySelector("#chat-overview").hidden`), true, "Esc closes it");
  await page.eval(`document.querySelector("#chats-overview").click()`);
  await page.eval(`document.querySelector("#chat-overview").click()`);
  assert.equal(await page.eval(`document.querySelector("#chat-overview").hidden`), true, "a click on its bare background closes it");
  assert.equal(page.errors.length, 0, page.errors.join(" | "));
  check("the button opens it with an empty search; Esc or a click on its bare background closes it");

  console.log(`\n${passed} checks passed`);
} finally {
  browser?.kill();
  cli(["stop"]);
  server.kill();
}
