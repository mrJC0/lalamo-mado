// The bridge inside a reviewed HTML page (plan 31, step 3), on its own: a stand-in review page on 127.0.0.1, the stamped page framed from localhost.
// Selection and Alt+click to anchors, travel through the tree, highlights, focus and outline from the review page, and the walls between the two.
// The frame is out of process (site isolation), so its scripts are reached through a flattened CDP session from Target.setAutoAttach.
// usage: node tests/e2e/html-bridge.mjs [chrome executable]
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const chrome = process.argv[2] ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "google-chrome");
const bridgeFile = new URL("../../src/LalamoMado/client/html-bridge.js", import.meta.url);
const workDir = mkdtempSync(join(tmpdir(), "edit-md-html-bridge-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ALT = 1;

const FIXTURE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Fixture</title>
<style>body { font: 16px/1.5 sans-serif; margin: 24px; } .card { padding: 12px; border: 1px solid #ccc; margin-bottom: 600px; } .spacer { height: 1400px; }</style>
</head>
<body>
<h1>Quarterly report</h1>
<p id="intro">The export runs <b>nightly</b> against the read replica.</p>
<ul>
  <li>First item</li>
  <li>Second item</li>
  <li>Third item</li>
</ul>
<p id="lines">Numbers follow.<br>On two lines.</p>
<p id="out"><a href="https://example.com/">A link out</a></p>
<div class="spacer"></div>
<div class="card"></div>
<script>
  window.pageClicks = 0;
  document.addEventListener("click", () => window.pageClicks++);
  try { window.reached = parent.document.title; } catch (error) { window.blocked = error.name; }
</script>
</body>
</html>
`;

// As the server stamps: each start tag gets its element's place in the file. This fixture closes every element it opens but the void ones.
const elements = [];
function stamp(source) {
  const open = [];
  for (const match of source.matchAll(/<(\/?)([a-z][a-z0-9]*)[^>]*>/g)) {
    const [tag, closing, name] = match;
    if (closing) {
      const element = open.pop();
      assert.equal(element.name, name, "the fixture nests its tags");
      element.srcEnd = match.index + tag.length;
      continue;
    }
    const element = { name, srcStart: match.index, tagEnd: match.index + tag.length - 1 };
    elements.push(element);
    if (["meta", "br"].includes(name)) element.srcEnd = match.index + tag.length;
    else open.push(element);
  }
  let stamped = source;
  for (const { srcStart, srcEnd, tagEnd } of [...elements].reverse()) stamped = `${stamped.slice(0, tagEnd)} data-src-start="${srcStart}" data-src-end="${srcEnd}"${stamped.slice(tagEnd)}`;
  return stamped;
}
const stampedFixture = stamp(FIXTURE);
/** The source span of the element whose start tag begins with `startTag`, as the bridge reports it. */
const span = (startTag) => {
  const { srcStart, srcEnd } = elements.find((element) => element.srcStart === FIXTURE.indexOf(startTag));
  return { srcStart, srcEnd };
};

const server = createServer((request, response) => {
  const path = new URL(request.url, "http://host").pathname;
  const pages = {
    "/parent.html": ["text/html", parentPage],
    "/frame.html": ["text/html", () => stampedFixture.replace("</body>", `<script src="/html/bridge.js" data-edmd-parent="${parentOrigin}"></script>\n</body>`)],
    "/html/bridge.js": ["text/javascript", () => readFileSync(bridgeFile, "utf8")],
  };
  const [type, body] = pages[path] ?? [];
  response.writeHead(body ? 200 : 404, { "content-type": `${type ?? "text/plain"}; charset=utf-8` });
  response.end(body ? body() : "not found");
});
await new Promise((r) => server.listen(0, r));
const httpPort = server.address().port;
const parentOrigin = `http://127.0.0.1:${httpPort}`;
const frameOrigin = `http://localhost:${httpPort}`;

// Records every message, and holds a sandboxed frame of an opaque origin that posts to the review frame on demand.
const parentPage = () => `<!doctype html>
<html><head><meta charset="utf-8"><title>Review page</title>
<script>
  window.received = [];
  addEventListener("message", (event) => received.push({ origin: event.origin, ...event.data }));
  window.toFrame = (message) => document.querySelector("#frame").contentWindow.postMessage({ edmd: 1, ...message }, "${frameOrigin}");
  window.fromStranger = (message) => document.querySelector("#stranger").contentWindow.postMessage(message, "*");
</script></head>
<body style="margin: 0">
<iframe id="frame" src="${frameOrigin}/frame.html" style="border: 0; width: 800px; height: 500px; display: block"></iframe>
<iframe id="stranger" sandbox="allow-scripts" srcdoc="<script>onmessage = (event) => parent.frames[0].postMessage(event.data, '*');<\/script>" style="display: none"></iframe>
</body></html>`;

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
window.__centre = (target) => {
  const { left, top, width, height } = (typeof target === "string" ? document.querySelector(target) : target).getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};
window.__boxes = () => [...(document.querySelector("edmd-layer")?.shadowRoot.querySelectorAll(".edmd-box:not(.edmd-pick)") ?? [])];
true`;

class Tab {
  #lastId = 0;
  #pending = new Map();
  errors = [];
  // Where the framed page's scripts run: a flattened session when it is out of process, else its execution context.
  frame = null;

  static async open(port) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const tab = new Tab();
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
    else if (method === "Target.attachedToTarget" && params.targetInfo.type === "iframe" && !params.targetInfo.url.startsWith("about:")) {
      this.frame = { sessionId: params.sessionId };
      this.send("Runtime.enable", {}, params.sessionId);
    } else if (method === "Runtime.executionContextCreated" && !sessionId && params.context.origin === frameOrigin && params.context.auxData?.isDefault) {
      this.frame ??= { contextId: params.context.id };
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

  inParent = (expression) => this.#evaluate(expression);
  inFrame = (expression) => this.#evaluate(expression, this.frame);

  async waitFor(probe, what, timeoutMs = 5000) {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      if (await probe()) return;
      await sleep(50);
    }
    throw new Error(`Timed out waiting for ${what}${this.errors.length ? `; a page threw: ${this.errors.join(" | ")}` : ""}`);
  }

  /** A point in the frame, in the tab's own coordinates, where CDP input lands. */
  async inTab({ x, y }) {
    const frame = await this.inParent(`(() => { const { left, top } = document.querySelector("#frame").getBoundingClientRect(); return { left, top }; })()`);
    return { x: frame.left + x, y: frame.top + y };
  }

  async click(point, modifiers = 0) {
    const { x, y } = await this.inTab(point);
    for (const type of ["mousePressed", "mouseReleased"]) await this.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, modifiers });
  }

  async wheel(point, deltaY, modifiers) {
    const { x, y } = await this.inTab(point);
    await this.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY, modifiers });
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

let browser;
try {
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
  const tab = await Tab.open(debugPort);
  await tab.send("Page.navigate", { url: `${parentOrigin}/parent.html` });
  await tab.waitFor(async () => tab.frame && (await tab.inFrame(`!!window.__edmdBridge`).catch(() => false)), "the bridge in the frame");
  await tab.inFrame(frameHelpers);
  const frameReach = tab.frame.sessionId ? "an out-of-process frame, through Target.setAutoAttach" : "an in-process frame, through its execution context";

  /** The first message of `type` the review page receives after `action`. */
  async function after(action, type) {
    const seen = await tab.inParent(`received.length`);
    await action();
    const probe = `received.slice(${seen}).find((message) => message.type === ${JSON.stringify(type)}) ?? null`;
    await tab.waitFor(async () => await tab.inParent(probe), `${type} from the frame`);
    return tab.inParent(probe);
  }
  const fields = ({ origin, edmd, type, ...rest }) => rest;
  const state = () => tab.inFrame(`__edmdBridge.state()`);

  await tab.waitFor(async () => await tab.inParent(`received.some((message) => message.type === "ready")`), "ready");
  const ready = await tab.inParent(`received.find((message) => message.type === "ready")`);
  assert.deepEqual([ready.origin, ready.edmd, ready.width], [frameOrigin, 1, 800]);
  check(`ready arrives from the frame's origin with its width (${frameReach})`);

  assert.deepEqual(await tab.inFrame(`[window.blocked, "reached" in window]`), ["SecurityError", false]);
  check("the page's own script cannot reach parent.document");

  let message = await after(() => tab.inFrame(`__select("nightly against")`), "selected");
  assert.deepEqual(fields(message), { quote: "nightly against", prefix: "The export runs ", suffix: " the read replica.", ...span(`<p id="intro">`) });
  message = await after(() => tab.inFrame(`__select("First item Second")`), "selected");
  assert.deepEqual(fields(message), { quote: "First item Second", prefix: "", suffix: " item Third item", ...span("<ul>") }, "whitespace runs read as one space");
  message = await after(() => tab.inFrame(`__select("follow.On")`), "selected");
  assert.deepEqual([message.quote, message.srcStart], ["follow. On", span(`<p id="lines">`).srcStart], "a <br> reads as a space");
  check("a selection becomes the quote, its context and the innermost stamped element holding it");

  await after(() => tab.inFrame(`getSelection().removeAllRanges()`), "cleared");
  check("a selection collapsing after selected says cleared");

  // The tab's very first press races the browser focusing its main frame against the frame taking focus; a reviewer has always used
  // the review page before, so focus starts there, and the Alt+click must move it into the frame for the keys that follow.
  for (const type of ["mousePressed", "mouseReleased"]) await tab.send("Input.dispatchMouseEvent", { type, x: 1000, y: 700, button: "left", clickCount: 1 });
  message = await after(async () => tab.click(await tab.inFrame(`__centre("b")`), ALT), "picked");
  assert.deepEqual(fields(message), { ...span("<b>"), text: "nightly" });
  assert.deepEqual([await tab.inFrame(`pageClicks`), (await state()).outline], [0, span("<b>").srcStart], "the page never sees the Alt+click; the outline is drawn at once");
  check("Alt+click picks the innermost stamped element, unseen by the page's handlers");

  message = await after(() => tab.key("ArrowUp", 38, ALT), "picked");
  assert.deepEqual(fields(message), { ...span(`<p id="intro">`), text: "The export runs nightly against the read replica." });
  message = await after(() => tab.key("ArrowDown", 40, ALT), "picked");
  assert.deepEqual(fields(message), { ...span("<b>"), text: "nightly" });
  check("Alt+↑ widens to the stamped parent, Alt+↓ narrows back");

  const boldCentre = await tab.inFrame(`__centre("b")`);
  message = await after(() => tab.wheel(boldCentre, -100, ALT), "picked");
  assert.equal(message.srcStart, span(`<p id="intro">`).srcStart);
  message = await after(() => tab.wheel(boldCentre, 100, ALT), "picked");
  assert.equal(message.srcStart, span("<b>").srcStart);
  await sleep(200);
  assert.deepEqual(await tab.inFrame(`[scrollX, scrollY]`), [0, 0], "Alt+wheel travels, it does not scroll");
  check("Alt+wheel reaches the frame: up widens, down narrows, nothing scrolls");

  message = await after(async () => tab.click(await tab.inFrame(`__centre(document.querySelectorAll("li")[1])`), ALT), "picked");
  assert.equal(message.text, "Second item");
  const travelled = [];
  for (const [key, code] of [["ArrowRight", 39], ["ArrowLeft", 37], ["ArrowLeft", 37], ["ArrowUp", 38], ["ArrowDown", 40]]) travelled.push((await after(() => tab.key(key, code, ALT), "picked")).text);
  assert.deepEqual(travelled, ["Third item", "Second item", "First item", "First item Second item Third item", "First item"]);
  check("Alt+← and Alt+→ step through stamped siblings; Alt+↑ then Alt+↓ comes back to the same one");

  await after(() => tab.key("Escape", 27), "cleared");
  assert.equal((await state()).outline, null);
  check("Esc drops the pick and says cleared");

  message = await after(async () => tab.click(await tab.inFrame(`__centre("a")`), ALT), "picked");
  assert.deepEqual(fields(message), { ...span("<a "), text: "A link out" });
  await sleep(200);
  assert.deepEqual(await tab.inFrame(`[location.pathname, pageClicks]`), ["/frame.html", 0], "the link was not followed");
  await after(() => tab.key("Escape", 27), "cleared");
  check("Alt+click on a link picks it and does not follow it");

  const layoutBefore = await tab.inFrame(`[document.documentElement.scrollHeight, document.body.childElementCount]`);
  const items = [
    { id: "a1", kind: "draft", ...span(`<p id="intro">`), quote: "runs  nightly" },
    { id: "a2", kind: "reply", ...span(`<div class="card">`) },
    { id: "a3", kind: "mark", ...span(`<p id="lines">`), quote: "follow. On two" },
  ];
  await tab.inParent(`toFrame(${JSON.stringify({ type: "highlight", items })})`);
  await tab.waitFor(async () => (await state()).boxes === 1, "the highlights drawn");
  assert.deepEqual((await state()).highlights.sort(), ["edmd-draft", "edmd-mark"]);
  assert.deepEqual(await tab.inFrame(`["edmd-draft", "edmd-mark"].map((name) => [...CSS.highlights.get(name)][0].toString())`), ["runs nightly", "follow.On two"], "quotes found across text nodes and a <br>");
  assert.deepEqual(await tab.inFrame(`[document.documentElement.scrollHeight, document.body.childElementCount]`), layoutBefore, "nothing drawn takes space in the page");
  check("highlight paints quotes with the Custom Highlight API, one name per kind, and boxes the rest, outside the page's layout");

  await tab.inParent(`toFrame({ type: "focus", id: "a2" })`);
  await tab.waitFor(
    () => tab.inFrame(`(() => { const card = document.querySelector(".card").getBoundingClientRect(); return scrollY > 0 && Math.abs(card.top + card.height / 2 - innerHeight / 2) < 4; })()`),
    "the card scrolled to the middle",
  );
  await tab.waitFor(
    () =>
      tab.inFrame(`(() => {
        const [box] = __boxes(), card = document.querySelector(".card").getBoundingClientRect(), drawn = box.getBoundingClientRect();
        return box.classList.contains("edmd-focus") && Math.abs(drawn.top - (card.top - 2)) < 1 && Math.abs(drawn.left - (card.left - 2)) < 1;
      })()`),
    "the focused box marked and moved with the scroll",
  );
  check("focus scrolls a box to the middle, marks it strongly, and the box follows the scroll");

  message = await after(async () => tab.click(await tab.inFrame(`__centre(".card")`)), "clicked");
  assert.equal(message.id, "a2");
  await tab.inParent(`toFrame({ type: "focus", id: "a1" })`);
  await tab.waitFor(async () => (await state()).highlights.includes("edmd-focus") && (await tab.inFrame(`scrollY === 0`)), "the quote focused and scrolled back into view");
  message = await after(async () => tab.click(await tab.inFrame(`__centre("b")`)), "clicked");
  assert.equal(message.id, "a1");
  assert.equal(await tab.inFrame(`pageClicks`), 2, "plain clicks still reach the page");
  check("focus marks a quote with edmd-focus; a plain click on a box or a quote says clicked with its id");

  await tab.inParent(`toFrame(${JSON.stringify({ type: "outline", ...span("<h1>") })})`);
  await tab.waitFor(async () => (await state()).outline === span("<h1>").srcStart, "the outline from the review page");
  await tab.inParent(`toFrame({ type: "outline", srcStart: null })`);
  await tab.waitFor(async () => (await state()).outline === null, "the outline removed");
  check("outline draws the pick's outline on an element, and outline null removes it");

  const outlineOn = async (startTag) => {
    await tab.inParent(`toFrame(${JSON.stringify({ type: "outline", ...span(startTag) })})`);
    await tab.waitFor(async () => (await state()).outline === span(startTag).srcStart, `the outline on ${startTag}`);
  };
  const travelStep = (step) => tab.inParent(`toFrame(${JSON.stringify({ type: "travel", step })})`);
  await outlineOn("<b>");
  message = await after(() => travelStep("up"), "picked");
  assert.deepEqual(fields(message), { ...span(`<p id="intro">`), text: "The export runs nightly against the read replica." });
  message = await after(() => travelStep("down"), "picked");
  assert.deepEqual(fields(message), { ...span("<b>"), text: "nightly" });
  await outlineOn("<li>Second");
  const steppedTo = [];
  for (const step of ["right", "left", "up", "down"]) steppedTo.push((await after(() => travelStep(step), "picked")).text);
  assert.deepEqual(steppedTo, ["Third item", "Second item", "First item Second item Third item", "Second item"]);
  await tab.inParent(`toFrame({ type: "outline", srcStart: null })`);
  await tab.waitFor(async () => (await state()).outline === null, "the outline removed before travelling without one");
  const receivedBefore = await tab.inParent(`received.length`);
  await travelStep("up");
  await travelStep("sideways");
  await sleep(200);
  assert.equal(await tab.inParent(`received.length`), receivedBefore, "travel with no pick, or a step it does not know, does nothing");
  check("travel from the review page steps the pick as Alt+arrows do in the frame, from the outline it set, and says picked");

  await after(() => tab.inFrame(`__select("Numbers follow")`), "selected");
  await after(() => tab.inParent(`toFrame({ type: "outline", srcStart: null })`), "cleared");
  assert.equal(await tab.inFrame(`getSelection().isCollapsed`), true);
  check("outline null drops the selection reported last too, as the popup opened on it closed, and says cleared");

  await tab.inFrame(`window.seenByPage = []; addEventListener("message", (event) => seenByPage.push(event.origin)); true`);
  const stateBefore = await state();
  await tab.inFrame(`postMessage({ edmd: 1, type: "highlight", items: [] }, "*"); true`);
  await tab.inParent(`fromStranger({ edmd: 1, type: "highlight", items: [] })`);
  // The bridge's listener runs before the page's in the same dispatch, so once the page saw them the bridge has had its say.
  await tab.waitFor(async () => (await tab.inFrame(`seenByPage.length`)) === 2, "both strangers' messages delivered");
  assert.deepEqual([(await tab.inFrame(`seenByPage`)).sort(), await state()], [[frameOrigin, "null"].sort(), stateBefore], "a script of the page and an opaque origin are ignored");
  await tab.inParent(`toFrame(${JSON.stringify({ type: "outline", ...span("<h1>") })})`);
  await tab.waitFor(async () => (await state()).outline === span("<h1>").srcStart, "the review page's own message taken");
  await tab.inParent(`toFrame({ type: "outline", srcStart: null })`);
  await tab.waitFor(async () => (await state()).outline === null, "the outline removed again");
  assert.equal(await tab.inFrame(`seenByPage.length`), 2, "the review page's messages never reach the page's own listeners");
  check("messages from any origin but the review page's are ignored, and the page's listeners never see the bridge's");

  message = await after(() => tab.inParent(`document.querySelector("#frame").style.width = "640px"`), "resized");
  assert.equal(message.width, 640);
  check("a resized frame says resized with its new width");

  const fromFrame = await tab.inParent(`received.filter((message) => message.origin === ${JSON.stringify(frameOrigin)}).length`);
  assert.deepEqual([await tab.inFrame(`__edmdBridge.lastSent.length`), await tab.inParent(`received.length`)], [fromFrame, fromFrame], "every message came from the frame, and lastSent holds each");
  assert.deepEqual([await tab.inFrame(`__edmdBridge.errors`), tab.errors], [[], []]);
  check("lastSent mirrors what the review page received; nothing threw");

  console.log(`\n${passed} checks passed`);
} finally {
  browser?.kill();
  server.close();
}
