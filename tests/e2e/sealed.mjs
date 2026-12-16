// 🔏 Sealed words (plan 29, steps 2 and 3): the server writes the reviewer's words into the file, never the agent, and watches them.
// Typed words sealed after a passage, a block sealed as it stands, dictated words through the agent's fixes, ✏️ saying them anew, 🗑;
// then the watch: a change on disk warned, shown red and put back with ↶, put back at once by ⚙, a block gone missing, a file checked on open.
// usage: node tests/e2e/sealed.mjs <edit-md executable> [chrome executable]
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const exe = resolve(process.argv[2] ?? "src/LalamoMado/bin/Debug/net10.0/edit-md");
const chrome = process.argv[3] ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome");
const workDir = mkdtempSync(join(tmpdir(), "edit-md-sealed-"));
mkdirSync(join(workDir, ".git"));
const env = {
  ...process.env,
  CLAUDE_CODE_SESSION_ID: "edit-md-e2e-sealed",
  EDIT_MD_HOME: join(workDir, "state"),
  EDIT_MD_PREFS: join(workDir, "prefs.json"),
  EDIT_MD_USER_LABELS: join(workDir, "comment_labels.json"),
};
const md = join(workDir, "plan.md");
// The format's hash, as SealedBlocks.HashOf makes it: NFC, the quote's "> " dropped, whitespace runs one space.
const hashOf = (quoted) => createHash("sha256").update(quoted.replace(/^ {0,3}> ?/gm, "").normalize("NFC").replace(/\s+/g, " ").trim()).digest("hex").slice(0, 16);
const byHand = `<!-- 🔏 sealed h1 exact · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it · sha256:${hashOf("> Sealed by hand, before the ledger.")} -->\n> Sealed by hand, before the ledger.\n<!-- /sealed h1 -->\n`;
writeFileSync(md, `# Sealing\n\nThe export runs nightly against the read replica.\n\nThe tour stays optional.\n\nLast paragraph.\n\n${byHand}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const source = () => readFileSync(md, "utf8");

async function until(probe, what, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await probe()) return;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

function cli(args, input) {
  try {
    return JSON.parse(execFileSync(exe, args, { env, windowsHide: true, input, encoding: "utf8" }).trim().split("\n").pop());
  } catch (failure) {
    if (failure.stdout) return JSON.parse(failure.stdout.trim().split("\n").pop());
    throw failure;
  }
}

function waitForEvent(docId, timeout = 20) {
  return new Promise((resolveEvent, reject) => {
    const child = spawn(exe, ["wait", docId, "--timeout", String(timeout)], { env, windowsHide: true });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.on("exit", () => {
      try {
        resolveEvent(JSON.parse(out.trim()));
      } catch {
        reject(new Error(`wait printed: ${out}`));
      }
    });
  });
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

const helpers = `
window.__rangeOf = (needle) => {
  const doc = document.querySelector("#doc");
  const at = doc.textContent.indexOf(needle);
  if (at < 0) throw new Error("not in doc: " + needle);
  const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let seen = 0, startSet = false;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!startSet && at < seen + n.length) { range.setStart(n, at - seen); startSet = true; }
    if (startSet && at + needle.length <= seen + n.length) { range.setEnd(n, at + needle.length - seen); break; }
    seen += n.length;
  }
  return range;
};
window.__select = (needle) => {
  getSelection().removeAllRanges();
  getSelection().addRange(__rangeOf(needle));
  document.querySelector("#doc").dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
};
window.__type = (text) => {
  const field = document.querySelector("#popover textarea");
  field.value = text;
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
};
window.__fakeMic = () => {
  window.__sessions = [];
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    constructor() { __sessions.push(this); }
    start() {}
    stop() { this.onend?.(); }
    abort() { this.onend?.(); }
  };
};
window.__heard = (transcript) => __sessions.at(-1).onresult({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal: true })] });
window.__flavour = () => document.querySelector('#popover .seal-flavours [aria-pressed="true"]').dataset.flavour;
window.__act = (act) => document.querySelector('#popover [data-act="' + act + '"]').click();
true`;

let passed = 0;
const check = (name) => {
  passed++;
  console.log(`  ✓ ${name}`);
};

const server = spawn(exe, ["serve"], { env, windowsHide: true, cwd: workDir });
let browser;
try {
  const { docId, url } = cli(["open", md, "--no-browser"]);
  const base = url.replace(/\/d\/.*$/, "");
  const port = 9800 + Math.floor(Math.random() * 150);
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
  await page.waitFor(`document.querySelector("#doc h1")?.textContent === "Sealing"`, "doc render");
  await page.eval(helpers);
  const seals = async () => (await fetch(`${base}/api/docs/${docId}/seals`)).json();

  await page.eval(`__select("read replica")`);
  await page.waitFor(`!document.querySelector("#popover").hidden`, "the comment popup");
  await page.eval(`document.querySelector('#popover [data-label="seal"]').click()`);
  assert.deepEqual(await page.eval(`[document.querySelector("#popover .seal-row").hidden, getComputedStyle(document.querySelector('#popover [data-act="send"]')).display, __flavour(), document.querySelector('#popover [data-act="seal"]').textContent]`),
    [false, "none", "exact", "🔏 Seal as it stands"], "🔏 turns the popup to sealing: no Send now, Word for word while nothing is dictated, and with no words it seals the passage as it stands");
  await page.eval(`__type("Keep it on the replica,\\nalways.")`);
  let event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`__act("seal")`);
  const sealedEvent = await event;
  assert.deepEqual([sealedEvent.kind, sealedEvent.sealed.id, sealedEvent.sealed.way, sealedEvent.sealed.flavour], ["sealed", "s1", "comment", "exact"], "the agent hears of it, and only after the server wrote it");
  assert.match(source(), /read replica\.\n\n<!-- 🔏 sealed s1 exact · the reviewer's own words, typed \d{4}-\d\d-\d\d · do not edit; comment beside it · sha256:[0-9a-f]{16} -->\n> Keep it on the replica,\n> always\.\n<!-- \/sealed s1 -->\n\nThe tour/, "typed words land after the passage, as a quote between the markers");
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"][data-state="ok"] .sealed-caption')?.dataset.caption.startsWith("🔏 Word for word · typed")`, "the page shows the sealed block");
  check("typed words sealed after the passage they were said on: the server writes them, the page shows them, the agent hears of it");

  await page.eval(`(() => { const block = [...document.querySelectorAll("#doc p")].find((p) => p.textContent === "The tour stays optional."); block.dispatchEvent(new MouseEvent("click", { altKey: true, bubbles: true })); })()`);
  await page.waitFor(`!document.querySelector("#popover").hidden`, "block pick");
  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`document.querySelector('#popover [data-label="seal"]').click(); __act("seal")`);
  assert.deepEqual([(await event).sealed.id, (await event).sealed.way], ["s2", "standing"]);
  await page.waitFor(`document.querySelector('.sealed[data-seal="s2"][data-state="ok"]')`, "the block sealed as it stands");
  assert.match(source(), /<!-- 🔏 sealed s2 exact · the reviewer's own words, sealed [\d-]+ · do not edit; comment beside it · sha256:[0-9a-f]{16} -->\n> The tour stays optional\.\n<!-- \/sealed s2 -->/);
  check("a picked block with no words is sealed exactly as it stands");

  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`(async () => {
    __fakeMic();
    __select("Last paragraph");
    await new Promise((r) => setTimeout(r, 50));
    document.querySelector('#popover [data-label="seal"]').click();
    document.querySelector("#popover .mic").click();
    __heard("the secret results stay mine");
  })()`);
  assert.equal(await page.eval(`__flavour()`), "fixed", "dictated words start as In my words");
  await page.eval(`__act("seal")`);
  const fixRequest = await event;
  assert.deepEqual([fixRequest.kind, fixRequest.sealing], ["fix", "fixed"], "Seal on dictated words asks the agent for its fixes first, saying the flavour");
  assert.match(fixRequest.hint, /In my words.*never condense/);
  assert.ok(!source().includes("secret results"), "nothing is written before the reviewer's OK");
  cli(["push", docId, "--fix", fixRequest.fixId, "--text", "The seek results stay mine."]);
  await page.waitFor(`[...document.querySelectorAll("#popover .fix-text del")].map((d) => d.textContent).join("|") === "the|secret|mine" && [...document.querySelectorAll("#popover .fix-text ins")].map((i) => i.textContent).join("|") === "The|seek|mine."`,
    "the proposal, struck and inserted");
  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`__act("seal")`);
  assert.equal((await event).sealed.flavour, "fixed");
  assert.match(source(), /<!-- 🔏 sealed s3 fixed · the reviewer's own words, dictated [\d-]+ ·[^\n]*\n> The seek results stay mine\.\n<!-- \/sealed s3 -->/, "Seal takes the proposal");
  const s3 = (await seals()).find((seal) => seal.id === "s3");
  assert.deepEqual([s3.versions[0].asSaid, s3.versions[0].spokenRanges], ["the secret results stay mine", [[0, 28]]], "the ledger keeps the take as heard and what was spoken");
  check("dictated words get the agent's fixes, struck and inserted, sealed only on Seal; the ledger keeps the take as heard");

  await page.eval(`document.querySelector('.sealed[data-seal="s1"] .sealed-edit').click()`);
  await page.waitFor(`!document.querySelector("#popover").hidden && document.querySelector("#popover textarea").value === "Keep it on the replica,\\nalways."`, "✏️ opens the words for editing");
  await page.eval(`__type("Keep it on the replica, always, unless it lags.")`);
  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`__act("seal")`);
  assert.deepEqual([(await event).sealed.id, (await event).sealed.way], ["s1", "rephrased"], "the agent hears that the words were said anew");
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"] blockquote')?.textContent.includes("unless it lags")`, "said anew, sealed again");
  assert.equal(source().match(/🔏 sealed s1 /g).length, 1, "the same id, once");
  const s1 = (await seals()).find((seal) => seal.id === "s1");
  assert.deepEqual(s1.versions.map((version) => version.way), ["comment", "rephrased"]);
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"] .sealed-caption').title.includes("said anew by you")`, "the hover tells the history");
  check("✏️ says the words anew: the same id, sealed again, every version in the ledger and its hover");

  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`(() => { const block = [...document.querySelectorAll("#doc p")].find((p) => p.textContent === "Sealed by hand, before the ledger."); block.dispatchEvent(new MouseEvent("click", { altKey: true, bubbles: true })); })()`);
  await page.waitFor(`!document.querySelector("#popover").hidden`, "block pick on the block sealed by hand");
  await page.eval(`document.querySelector('#popover [data-label="seal"]').click(); __act("seal")`);
  assert.deepEqual([(await event).sealed.id, (await event).sealed.way], ["h1", "standing"]);
  assert.ok(source().endsWith(byHand), "the file is left as it was");
  assert.deepEqual((await seals()).find((seal) => seal.id === "h1").versions.map((version) => version.words), ["Sealed by hand, before the ledger."], "the ledger records it as it stands");
  assert.deepEqual(cli(["verify", md]), { verified: 4, broken: 0 });
  check("a block sealed by hand with its hash, stamped later, enters the ledger as it stands; the file is left alone");

  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`window.confirm = (asked) => (window.__asked = asked, true); document.querySelector('.sealed[data-seal="s3"] .sealed-delete').click()`);
  assert.deepEqual([(await event).sealed.id, (await event).sealed.way], ["s3", "deleted"], "the agent hears that the reviewer deleted them");
  assert.match(await page.eval(`window.__asked`), /^Delete your sealed words s3\?\n\n“The seek results stay mine\.”/, "it asks first, quoting the words");
  await page.waitFor(`!document.querySelector('.sealed[data-seal="s3"]')`, "the deleted block gone from the page");
  assert.ok(!source().includes("The seek results stay mine.") && !source().includes("sealed s3"), "the server took the block out of the file");
  check("🗑 deletes sealed words through the server, after asking; the agent hears of it");

  const fromChat = cli(["seal", docId, "--after-line", "1", "--flavour", "exact"], "Words from the chat.");
  assert.deepEqual([fromChat.id, fromChat.way], ["s4", "chat"], "a new block never takes the deleted one's id, which the ledger still holds");
  assert.match(source(), /# Sealing\n\n<!-- 🔏 sealed s4 exact · the reviewer's own words, sealed from the chat [\d-]+ ·/);
  assert.match(cli(["seal", docId, "--after-line", "999"], "x").error, /has lines 1–/);
  assert.equal(page.errors.length, 0, page.errors.join(" | "));
  check("edit-md seal puts words from the chat after a line, marked as from the chat");

  // Step 3: the watch. Anyone's write, here this test's own, standing in for an agent's Edit.
  const sealedS1 = "> Keep it on the replica, always, unless it lags.";
  event = waitForEvent(docId);
  await sleep(300);
  writeFileSync(md, source().replace(sealedS1, "> Keep it on the primary."));
  const changedEvent = await event;
  assert.equal(changedEvent.kind, "seal-changed");
  assert.deepEqual(changedEvent.sealChanges.map(({ id, change, before, after }) => [id, change, before, after]),
    [["s1", "changed", "Keep it on the replica, always, unless it lags.", "Keep it on the primary."]], "the agent hears which block, and its words before and after");
  assert.match(changedEvent.hint, /if you did it, put the words back exactly/);
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"]')?.dataset.state === "broken" && document.querySelector('.sealed[data-seal="s1"]').dataset.original === "Keep it on the replica, always, unless it lags." && document.querySelector('.sealed[data-seal="s1"] .sealed-restore')`,
    "the page shows it red, beside the words as sealed, with ↶");
  event = waitForEvent(docId);
  await sleep(300);
  await page.eval(`document.querySelector('.sealed[data-seal="s1"] .sealed-restore').click()`);
  assert.deepEqual([(await event).sealed.id, (await event).sealed.way], ["s1", "restored"]);
  assert.ok(source().includes(sealedS1), "↶ put the words back from the ledger");
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"]')?.dataset.state === "ok"`, "back to sealed");
  check("the watch: sealed words changed on disk warn the agent within a second, show red beside the words as sealed, and ↶ puts them back");

  cli(["settings", docId, "--set", "seal.onBroken=restore", "--scope", "document"]);
  event = waitForEvent(docId);
  await sleep(300);
  writeFileSync(md, source().replace(sealedS1, "> Keep it anywhere."));
  const restoredEvent = await event;
  assert.deepEqual(restoredEvent.sealChanges.map(({ id, restored }) => [id, restored]), [["s1", true]]);
  await until(() => source().includes(sealedS1), "the server putting the words back by itself");
  cli(["settings", docId, "--unset", "seal.onBroken", "--scope", "document"]);
  check("⚙ seal.onBroken: put back at once, and the agent is told so");

  event = waitForEvent(docId);
  await sleep(300);
  writeFileSync(md, source().replace(sealedS1, "> Keep it nowhere."));
  assert.equal((await event).sealChanges[0].after, "Keep it nowhere.");
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"]')?.dataset.state === "broken"`, "red again");
  writeFileSync(md, source().replace("> Keep it nowhere.", sealedS1));
  await page.waitFor(`document.querySelector('.sealed[data-seal="s1"]')?.dataset.state === "ok"`, "the agent putting the words back, as the warning asks, turns the block ordinary again");
  check("words the agent puts back as the warning asks show sealed again, with no ↶");

  event = waitForEvent(docId);
  await sleep(300);
  writeFileSync(md, source().replace(byHand, ""));
  const missing = (await event).sealChanges;
  assert.deepEqual(missing.map(({ id, change }) => [id, change]), [["h1", "missing"]], "a block gone from the file warns too");
  assert.equal(missing[0].block, byHand.trimEnd(), "carrying the whole block as it stood, to be put back exactly");
  writeFileSync(md, `${source().trimEnd()}\n\n${missing[0].block}\n`);
  await page.waitFor(`document.querySelector('.sealed[data-seal="h1"]')?.dataset.state === "ok"`, "the block pasted back checks ok");
  check("a sealed block gone missing warns the agent with the whole block, and pasted back it checks ok");

  const elsewhere = join(workDir, "elsewhere.md");
  writeFileSync(elsewhere, `# Elsewhere\n\n<!-- 🔏 sealed e1 exact · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it · sha256:${hashOf("> As said.")} -->\n> As said, then changed.\n<!-- /sealed e1 -->\n`);
  const other = cli(["open", elsewhere, "--no-browser"]);
  const onOpen = await waitForEvent(other.docId);
  assert.deepEqual([onOpen.kind, onOpen.sealChanges[0].id, onOpen.sealChanges[0].before], ["seal-changed", "e1", undefined], "a file changed while no review had it open warns on open");
  assert.equal(page.errors.length, 0, page.errors.join(" | "));
  check("open checks a file no review was watching, and warns then");

  console.log(`\n${passed} checks passed`);
} finally {
  browser?.kill();
  cli(["stop"]);
  server.kill();
}
