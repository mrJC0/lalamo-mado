// The HTML review page (plan 31, steps 3 and 4): an .html file reviewed in a frame on its own origin, against a real server.
// A comment on selected text and one on an Alt+clicked box reach the agent with their lines, start tag and viewport; travel from the popup widens a pick;
// a reply lands in the thread; a save of the page or its stylesheet reloads the frame with the highlights back in place; the page's script reaches
// neither the review page nor the API; Submit ends the review. The frame is out of process (site isolation), reached as html-bridge.mjs reaches it.
// usage: node tests/e2e/html.mjs <edit-md executable> [chrome executable]
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const exe = resolve(process.argv[2] ?? "src/LalamoMado/bin/Debug/net10.0/edit-md");
const chrome = process.argv[3] ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome");
const workDir = mkdtempSync(join(tmpdir(), "edit-md-html-"));
mkdirSync(join(workDir, ".git"));
const env = {
  ...process.env,
  CLAUDE_CODE_SESSION_ID: "edit-md-e2e-html",
  EDIT_MD_HOME: join(workDir, "state"),
  EDIT_MD_PREFS: join(workDir, "prefs.json"),
  EDIT_MD_USER_LABELS: join(workDir, "comment_labels.json"),
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ALT = 1;

// A folder of its own: the frame reloads on any save in the page's folder, and the server's state and Chrome's profile write all the time.
const site = join(workDir, "site");
mkdirSync(site);
const html = join(site, "page.html");
const css = join(site, "page.css");
// The page's own script tries the review page and the API, the way a prompt injection through the page would.
writeFileSync(html, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Pricing</title>
<link rel="stylesheet" href="page.css">
</head>
<body>
<h1>Plans and pricing</h1>
<p id="intro">Every plan includes <b>unlimited</b> projects and nightly backups.</p>
<div class="cards">
  <div class="card" id="basic"><h2>Basic</h2><p class="price">9 € a month</p></div>
  <div class="card" id="team">
    <h2>Team</h2>
    <p class="price">29 € a month</p>
  </div>
</div>
<footer>Questions? Write to us.</footer>
<script>
  window.probes = {};
  try { probes.parent = parent.document.title; } catch (error) { probes.parent = error.name; }
  const reviewOrigin = "http://127.0.0.1:" + location.port;
  fetch(reviewOrigin + "/api/status").then((response) => (probes.api = "read " + response.status), (error) => (probes.api = error.name));
  fetch("/api/status").then((response) => (probes.sameOrigin = response.status), (error) => (probes.sameOrigin = error.name));
  fetch(reviewOrigin + "/api/docs/" + location.pathname.split("/")[2] + "/events", { method: "POST", mode: "no-cors", body: '{"kind":"submit","decision":"approve"}' })
    .then((response) => (probes.forged = response.type), (error) => (probes.forged = error.name));
</script>
</body>
</html>
`);
writeFileSync(css, `body { font: 16px/1.5 sans-serif; margin: 24px; }
.cards { display: flex; gap: 16px; }
.card { padding: 12px; border: 1px solid #ccc; width: 220px; }
`);
const source = () => readFileSync(html, "utf8");
const lineOf = (offset) => source().slice(0, offset).split("\n").length;
/** As the server reports an element's lines: from its start tag to its last character. */
const linesOf = (startTag) => {
  const start = source().indexOf(startTag);
  const end = source().indexOf("</div>", start) + "</div>".length;
  return `${lineOf(start)}-${lineOf(end - 1)}`;
};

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

const frameHelpers = `
window.__textRange = (needle) => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let text = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) { nodes.push([node, text.length]); text += node.data; }
  const found = new RegExp(needle.split(/\\s+/).map((word) => word.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&")).join("\\\\s+")).exec(text);
  if (!found) throw new Error("not in the page: " + needle);
  const position = (at, isEnd) => { const [node, start] = nodes.findLast(([, start]) => (isEnd ? start < at : start <= at)); return [node, at - start]; };
  const range = document.createRange();
  range.setStart(...position(found.index, false));
  range.setEnd(...position(found.index + found[0].length, true));
  return range;
};
window.__select = (needle) => {
  getSelection().removeAllRanges();
  getSelection().addRange(__textRange(needle));
  document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
};
window.__centre = (selector) => {
  const { left, top, width, height } = document.querySelector(selector).getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};
window.__boxes = () => [...(document.querySelector("edmd-layer")?.shadowRoot.querySelectorAll(".edmd-box:not(.edmd-pick)") ?? [])];
// A drawn box sits 2px outside its element on every side.
window.__boxAround = (selector) => {
  const element = document.querySelector(selector).getBoundingClientRect();
  return __boxes().some((box) => {
    const drawn = box.getBoundingClientRect();
    return Math.abs(drawn.left - (element.left - 2)) < 1 && Math.abs(drawn.top - (element.top - 2)) < 1 && Math.abs(drawn.width - (element.width + 4)) < 1 && Math.abs(drawn.height - (element.height + 4)) < 1;
  });
};
window.__highlighted = (name) => [...(CSS.highlights.get(name) ?? [])].map((range) => range.toString());
true`;

const pageHelpers = `
window.__type = (text) => {
  const field = document.querySelector("#popover textarea");
  field.value = text;
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
};
window.__act = (act) => document.querySelector('#popover [data-act="' + act + '"]').click();
window.__popupOpen = () => !document.querySelector("#popover").hidden;
window.__altArrows = 0;
document.addEventListener("keydown", (event) => { if (event.altKey && event.key.startsWith("Arrow")) __altArrows++; }, true);
true`;

class Tab {
  #lastId = 0;
  #pending = new Map();
  errors = [];
  // Where the framed page's scripts run: a flattened session when it is out of process, else its execution context.
  frame = null;

  constructor(frameOrigin) {
    this.frameOrigin = frameOrigin;
  }

  static async open(port, frameOrigin) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const tab = new Tab(frameOrigin);
    tab.ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r) => tab.ws.addEventListener("open", r, { once: true }));
    tab.ws.addEventListener("message", (m) => tab.#receive(JSON.parse(m.data)));
    await tab.send("Runtime.enable");
    await tab.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await tab.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    return tab;
  }

  #receive(message) {
    if (message.id && this.#pending.has(message.id)) {
      this.#pending.get(message.id)(message);
      this.#pending.delete(message.id);
      return;
    }
    const { method, params, sessionId } = message;
    if (method === "Runtime.exceptionThrown") this.errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    // The review page has one frame; out of process, it is attached as it commits, its address not always known yet.
    else if (method === "Target.attachedToTarget" && params.targetInfo.type === "iframe") {
      this.frame = { sessionId: params.sessionId };
      this.send("Runtime.enable", {}, params.sessionId);
    } else if (method === "Runtime.executionContextCreated" && !sessionId && !this.frame?.sessionId && params.context.origin === this.frameOrigin && params.context.auxData?.isDefault) {
      // In process, a reloaded frame runs in a new context.
      this.frame = { contextId: params.context.id };
    }
  }

  send(method, params = {}, sessionId = undefined) {
    const id = ++this.#lastId;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }));
    return new Promise((r) => this.#pending.set(id, r));
  }

  async #evaluate(expression, where = {}) {
    const answer = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, ...(where.contextId && { contextId: where.contextId }) }, where.sessionId);
    if (answer.error) throw new Error(answer.error.message);
    if (answer.result.exceptionDetails) throw new Error(answer.result.exceptionDetails.exception?.description ?? answer.result.exceptionDetails.text);
    return answer.result.result.value;
  }

  inPage = (expression) => this.#evaluate(expression);
  inFrame = (expression) => this.#evaluate(expression, this.frame);

  async waitFor(probe, what, timeoutMs = 10000) {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      if (await probe().catch(() => false)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for ${what}${this.errors.length ? `; a page threw: ${this.errors.join(" | ")}` : ""}`);
  }

  /** A point in the frame, in the tab's own coordinates, where CDP input lands. */
  async inTab({ x, y }) {
    const frame = await this.inPage(`(() => { const { left, top } = document.querySelector("#frame").getBoundingClientRect(); return { left, top }; })()`);
    return { x: frame.left + x, y: frame.top + y };
  }

  async click(point, modifiers = 0) {
    const { x, y } = await this.inTab(point);
    for (const type of ["mousePressed", "mouseReleased"]) await this.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, modifiers });
  }

  async key(key, keyCode, modifiers = 0) {
    const common = { key, code: key, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, modifiers };
    await this.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...common });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...common });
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
  const { docId, url } = cli(["open", html, "--no-browser"]);
  const base = url.replace(/\/d\/.*$/, "");
  const frameOrigin = base.replace("127.0.0.1", "localhost");
  const frameUrl = `${frameOrigin}/html/${docId}/`;
  const debugPort = 9800 + Math.floor(Math.random() * 150);
  browser = spawn(chrome, ["--headless=new", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${join(workDir, "chrome")}`, "--no-first-run", "about:blank"]);
  for (let i = 0; ; i++) {
    try {
      await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      break;
    } catch {
      if (i > 50) throw new Error("Chrome did not start");
      await sleep(200);
    }
  }
  const tab = await Tab.open(debugPort, frameOrigin);
  await tab.send("Page.navigate", { url });

  /** The frame (re)loaded: its bridge is up and the review page heard it say ready. */
  const frameLoaded = async (what) => {
    await tab.waitFor(async () => tab.frame && (await tab.inFrame(`!!window.__edmdBridge && !window.__beforeReload`)) && (await tab.inPage(`!!document.querySelector("#frame")?.dataset.viewport`)), what);
    await tab.inFrame(frameHelpers);
  };
  await frameLoaded("the frame and its bridge");
  await tab.inPage(pageHelpers);
  await tab.inFrame(`window.__firstLoad = true`);
  const viewport = await tab.inPage(`Number(document.querySelector("#frame").dataset.viewport)`);
  assert.deepEqual(
    await tab.inPage(`[document.querySelector("#frame").src, document.querySelector("#frame").clientWidth, !!document.querySelector("#doc, #left"), document.title.endsWith("page.html — edit-md")]`),
    [frameUrl, viewport, false, true],
  );
  assert.equal(await tab.inFrame(`getComputedStyle(document.querySelector(".cards")).display`), "flex", "the stylesheet beside the page loads in the frame");
  check("the page loads in a frame on its own origin, its stylesheet beside it; the review page hears ready with the frame's width");

  await tab.waitFor(() => tab.inFrame(`["api", "sameOrigin", "forged"].every((probe) => probe in probes)`), "the page's own probes settling");
  assert.deepEqual(await tab.inFrame(`probes`), { parent: "SecurityError", api: "TypeError", sameOrigin: 404, forged: "opaque" });
  const status = await (await fetch(`${base}/api/status`)).json();
  assert.deepEqual(status.docs.map(({ submitted, pendingEvents }) => [submitted, pendingEvents]), [[false, 0]], "the forged submit never reached the server's queue");
  check("the page's own script reaches neither the review page nor the API: not across origins, not on its own, not by a forged submit");

  let event = waitForEvent(docId);
  await sleep(300);
  await tab.inFrame(`__select("unlimited projects")`);
  await tab.waitFor(() => tab.inPage(`__popupOpen() && document.activeElement === document.querySelector("#popover textarea")`), "the popup on the selected words");
  await tab.inPage(`__type("Say how many."); __act("send")`);
  const spanEvent = await event;
  const [span] = spanEvent.annotations;
  assert.deepEqual(
    [spanEvent.kind, spanEvent.mode, span.id, span.scope, span.quote, span.text, span.lines, span.exact, span.html],
    ["send", "reply", "a1", "span", "unlimited projects", "Say how many.", String(lineOf(source().indexOf("unlimited"))), true, { element: `<p id="intro">`, viewport }],
  );
  await tab.waitFor(() => tab.inFrame(`__highlighted("edmd-sent").join() === "unlimited projects" && getSelection().isCollapsed`), "the sent words highlighted in the page, the selection they were made on gone");
  check("a comment on selected text reaches the agent with its quote, lines, the start tag of its element and the frame's width");

  cli(["push", docId, "--to", "a1"], "**Unlimited** means no cap at all.");
  await tab.waitFor(() => tab.inPage(`document.querySelector('.item[data-id="a1"] .reply')?.textContent.includes("Unlimited means no cap at all.")`), "the reply under a1");
  await tab.waitFor(() => tab.inFrame(`__highlighted("edmd-reply").join() === "unlimited projects"`), "the highlight turned to a reply");
  await tab.click(await tab.inFrame(`__centre("b")`));
  await tab.waitFor(() => tab.inPage(`!document.querySelector("#thread-panel").hidden && document.querySelector("#thread-panel .thread-turns").textContent.includes("no cap at all")`), "the thread opened from its highlight");
  await tab.inPage(`document.querySelector('#thread-panel [data-act="close"]').click()`);
  check("push --to lands in the thread; the highlight turns to a reply, and a click on it opens the chat");

  const teamTag = `<div class="card" id="team">`;
  const teamStart = source().indexOf(teamTag);
  const priceStart = source().indexOf(`<p class="price">29`);
  await tab.click(await tab.inFrame(`__centre("#team .price")`), ALT);
  await tab.waitFor(() => tab.inPage(`__popupOpen() && document.activeElement === document.querySelector("#popover textarea")`), "the popup on the picked box, holding the focus");
  assert.equal((await tab.inFrame(`__edmdBridge.state()`)).outline, priceStart);
  await tab.inPage(`__type("Make this card stand out.")`);
  for (const [key, code, outline] of [["ArrowUp", 38, teamStart], ["ArrowDown", 40, priceStart], ["ArrowUp", 38, teamStart]]) {
    await tab.key(key, code, ALT);
    await tab.waitFor(async () => (await tab.inFrame(`__edmdBridge.state()`)).outline === outline, `Alt+${key} travelling the pick`);
  }
  assert.deepEqual(
    await tab.inPage(`[__altArrows, __popupOpen(), document.querySelector("#popover textarea").value]`),
    [3, true, "Make this card stand out."],
    "the keys pressed in the review page went on to the frame; the popup stayed with its words",
  );
  check("Alt+click picks a box and opens the popup; Alt+↑ and Alt+↓ pressed there travel the pick in the frame, and the popup follows it");

  event = waitForEvent(docId);
  await sleep(300);
  await tab.inPage(`__act("send")`);
  const boxEvent = await event;
  const [box] = boxEvent.annotations;
  assert.deepEqual(
    [box.id, box.scope, box.quote, box.lines, box.exact, box.html],
    ["a2", "block", "Team 29 € a month", linesOf(teamTag), true, { element: teamTag, viewport }],
  );
  await tab.waitFor(async () => (await tab.inFrame(`__edmdBridge.state()`)).outline === null && (await tab.inFrame(`__boxAround("#team")`)), "the outline gone, the box drawn");
  check("the comment on the box travelled to reaches the agent with its whole element's lines, start tag and viewport");

  assert.equal(await tab.inFrame(`window.__firstLoad`), true, "nothing reloaded the frame before the first save");
  const reloads = async (save, what) => {
    await tab.inFrame(`window.__beforeReload = true`);
    save();
    await frameLoaded(what);
    await tab.waitFor(() => tab.inFrame(`__highlighted("edmd-reply").join() === "unlimited projects" && __boxAround("#team")`), `the highlights back in place after ${what}`);
  };
  await reloads(() => writeFileSync(html, source().replace("<h1>Plans and pricing</h1>\n", `<h1>Plans and pricing</h1>\n<p class="note">New: yearly billing.</p>\n`).replace("nightly backups", "hourly backups")), "a save of the page");
  assert.deepEqual(await tab.inFrame(`[document.querySelector(".note")?.textContent, document.querySelector("#intro").textContent]`), ["New: yearly billing.", "Every plan includes unlimited projects and hourly backups."]);
  assert.equal(await tab.inPage(`document.querySelectorAll(".item .state.orphan").length`), 0, "every annotation still placed");
  check("a save of the .html reloads the frame, and the highlights move with their elements past the edit");

  await reloads(() => writeFileSync(css, readFileSync(css, "utf8").replace("padding: 12px", "padding: 40px")), "a save of the stylesheet");
  assert.equal(await tab.inFrame(`getComputedStyle(document.querySelector("#team")).paddingTop`), "40px");
  check("a save of the .css reloads the frame with its new look, the highlights back in place");

  // No `wait` is armed here, so anything the forgery raised would sit in the queue.
  await tab.inFrame(`parent.postMessage({ edmd: 1, type: "selected", quote: "forged", prefix: "", suffix: "", srcStart: 0, srcEnd: 10 }, "*"); true`);
  await tab.waitFor(() => tab.inPage(`__popupOpen()`), "the forged pointer opening the popup");
  await sleep(300);
  assert.equal((await (await fetch(`${base}/api/status`)).json()).docs[0].pendingEvents, 0, "a forged message is a pointer: nothing reaches the agent");
  await tab.key("Escape", 27);
  await tab.waitFor(async () => !(await tab.inPage(`__popupOpen()`)), "Esc closing the popup");
  check("a message the page's own script forges only points: the popup opens, and nothing goes to the agent without the reviewer");

  event = waitForEvent(docId);
  await sleep(300);
  await tab.inPage(`document.querySelector("#submit").click()`);
  const submitted = await event;
  assert.deepEqual([submitted.kind, submitted.decision, submitted.annotations ?? []], ["submit", "apply-review", []]);
  await tab.waitFor(() => tab.inPage(`document.querySelector("main.ended h1")?.textContent === "Review submitted"`), "the page ending the review");
  assert.deepEqual(tab.errors, []);
  check("Submit ends the review; nothing threw");

  console.log(`\n${passed} checks passed`);
} finally {
  browser?.kill();
  cli(["stop"]);
  server.kill();
}
