// The bridge inside a reviewed HTML page (plan 31). The server injects it into the stamped copy it serves on the frame's own origin;
// it speaks to the review page only by postMessage, so a script of the page reaches neither the review page nor its API.
// A selection or an Alt+click becomes an anchor by the source offsets every start tag carries; what the review page sends is drawn over the page.
// It must never break the page: capture-phase listeners, every handler guarded, nothing in the layout flow, every name prefixed edmd-.
(() => {
  const parentOrigin = document.currentScript?.dataset.edmdParent;
  const reviewPage = window.parent;
  // Opened on its own, outside the review page's frame, the page stays as it is.
  if (!parentOrigin || reviewPage === window) return;

  const STAMPED = "[data-src-start]";
  const KINDS = new Set(["draft", "sent", "reply", "mark"]);
  // The agent's marks sit under the reviewer's annotations; the focused one rises above all.
  const PRIORITY = { "edmd-mark": -1, "edmd-draft": 1, "edmd-focus": 2 };
  const CONTEXT_LENGTH = 32;
  const TEXT_LIMIT = 500;
  const OUTLINE_GAP = 3;
  const BOX_GAP = 2;
  const WHEEL_NOTCH = 50;
  const TOUCHPAD_STEP = 120;
  const WHEEL_QUIET_MS = 250;
  const RESIZE_QUIET_MS = 150;
  const READY_LATEST_MS = 1000;
  const TRAVEL_KEYS = { ArrowUp: "wider", ArrowDown: "narrower", ArrowLeft: "previous", ArrowRight: "next" };
  const TRAVEL_STEPS = { up: "wider", down: "narrower", left: "previous", right: "next" };
  const UNSEEN = new Set(["script", "style", "noscript", "template", "title"]);
  // A reader sees a break at these, so the text reads a space there even where the source has none, as in "one<br>two".
  const BREAKS = new Set(
    "address article aside blockquote br caption dd details dialog div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr legend li main nav ol option p pre section summary table tbody td tfoot th thead tr ul".split(" "),
  );

  const sent = [];
  const errors = [];

  // A throw in here must never surface as the page's own error.
  const guarded = (handler) =>
    function (...args) {
      try {
        return handler.apply(this, args);
      } catch (error) {
        errors.push(String(error?.stack ?? error));
        console.warn("edit-md bridge:", error);
      }
    };

  /** Every message to the review page: `{edmd: 1, type, …}`, to its origin only. */
  function post(type, fields = {}) {
    const message = { edmd: 1, type, ...fields };
    sent.push(message);
    reviewPage.postMessage(message, parentOrigin);
  }

  const sourceOf = (element) => ({ srcStart: Number(element.dataset.srcStart), srcEnd: Number(element.dataset.srcEnd) });
  const bySrcStart = (srcStart) => (Number.isInteger(srcStart) ? document.querySelector(`[data-src-start="${srcStart}"]`) : null);

  // The innermost stamped element holding a node; never <html> or <head>, which a reviewer does not point at.
  function stampedAt(node) {
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    const stamped = element?.closest?.(STAMPED);
    return stamped && document.body?.contains(stamped) ? stamped : null;
  }

  /**
   * An element's text with whitespace runs read as one space and none at either end, as quotes are compared on both sides of the frame;
   * each character keeps the text node and offset it came from, and each text node the flat offset before each of its characters.
   */
  function flatten(root, limit = Infinity) {
    const flat = { text: "", nodes: [], offsets: [], before: new Map() };
    let spacePending = false;
    const add = (char, node, offset) => {
      flat.text += char;
      flat.nodes.push(node);
      flat.offsets.push(offset);
    };
    const walk = (parent) => {
      for (let child = parent.firstChild; child && flat.text.length <= limit; child = child.nextSibling) {
        if (child.nodeType === 3) {
          const data = child.data;
          const before = new Uint32Array(data.length + 1);
          for (let i = 0; i < data.length && flat.text.length <= limit; i++) {
            before[i] = flat.text.length;
            if (/\s/.test(data[i])) spacePending = true;
            else {
              // The space is written only once a character follows it, so the text never ends in one.
              if (spacePending && flat.text) add(" ", child, i);
              spacePending = false;
              add(data[i], child, i);
            }
          }
          before[data.length] = flat.text.length;
          flat.before.set(child, before);
        } else if (child.nodeType === 1 && !UNSEEN.has(child.localName)) {
          const breaks = BREAKS.has(child.localName);
          spacePending ||= breaks;
          walk(child);
          spacePending ||= breaks;
        }
      }
    };
    walk(root);
    return flat;
  }

  function flatOffset(flat, container, offset) {
    const before = flat.before.get(container);
    if (before) return before[Math.min(offset, before.length - 1)];
    // A boundary between elements, or inside text no reader sees: the first text at or after it.
    const boundary = document.createRange();
    boundary.setStart(container, offset);
    for (const [node, nodeBefore] of flat.before) if (boundary.comparePoint(node, 0) >= 0) return nodeBefore[0];
    return flat.text.length;
  }

  // Both ends fall on a visible character: a quote never starts or ends with a space.
  function domRange(flat, start, end) {
    const range = document.createRange();
    range.setStart(flat.nodes[start], flat.offsets[start]);
    range.setEnd(flat.nodes[end - 1], flat.offsets[end - 1] + 1);
    return range;
  }

  function quoteRange(element, quote) {
    const needle = String(quote).replace(/\s+/g, " ").trim();
    if (!needle) return null;
    const flat = flatten(element);
    const at = flat.text.indexOf(needle);
    return at < 0 ? null : domRange(flat, at, at + needle.length);
  }

  // A cut through an emoji keeps half its surrogate pair, which the server's JSON parser refuses.
  const isLowSurrogate = (text, at) => /[\uDC00-\uDFFF]/.test(text[at] ?? "");
  const isHighSurrogate = (text, at) => /[\uD800-\uDBFF]/.test(text[at] ?? "");

  function around(text, start, end) {
    let from = Math.max(0, start - CONTEXT_LENGTH);
    if (from > 0 && isLowSurrogate(text, from)) from--;
    let to = Math.min(text.length, end + CONTEXT_LENGTH);
    if (to < text.length && isHighSurrogate(text, to - 1)) to++;
    return { prefix: text.slice(from, start), suffix: text.slice(end, to) };
  }

  function clipped(text, length) {
    if (text.length <= length) return text;
    return text.slice(0, isHighSurrogate(text, length - 1) ? length - 1 : length).trimEnd();
  }

  // One element outside <body>, its boxes in a shadow root so the page's CSS cannot reach them; it takes no space and no clicks.
  let layerHost = null;
  let layer = null;
  function overlayLayer() {
    if (!layerHost) {
      layerHost = document.createElement("edmd-layer");
      layerHost.style.cssText =
        "all: initial !important; display: block !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; overflow: visible !important; pointer-events: none !important; z-index: 2147483647 !important;";
      layer = layerHost.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = `
        .edmd-box { position: absolute; box-sizing: border-box; border: 2px solid; border-radius: 3px; pointer-events: none; box-shadow: 0 0 0 1px rgb(255 255 255 / 0.7); }
        .edmd-box[hidden] { display: none; }
        .edmd-draft { border-color: rgb(230 180 0); background: rgb(255 214 10 / 0.12); }
        .edmd-sent { border-color: rgb(230 180 0 / 0.7); border-style: dashed; }
        .edmd-reply { border-color: rgb(47 111 222); background: rgb(47 111 222 / 0.08); }
        .edmd-mark { border-color: rgb(128 128 128 / 0.7); border-style: dotted; }
        .edmd-box.edmd-focus { border: 4px solid rgb(255 140 0); background: rgb(255 170 0 / 0.12); }
        .edmd-pick { border-color: rgb(47 111 222); border-radius: 4px; }`;
      layer.append(style);
    }
    // A page that rewrites its whole document takes the layer with it; it comes back on the next draw.
    if (!layerHost.isConnected) document.documentElement.append(layerHost);
    return layer;
  }

  let highlightStyle = null;
  function ensureHighlightStyle() {
    if (highlightStyle?.isConnected) return;
    highlightStyle ??= Object.assign(document.createElement("style"), {
      id: "edmd-highlights",
      textContent: `
        ::highlight(edmd-draft) { background-color: rgb(255 214 10 / 0.38); }
        ::highlight(edmd-sent) { background-color: rgb(255 214 10 / 0.2); text-decoration: underline dotted rgb(200 150 0); }
        ::highlight(edmd-reply) { background-color: rgb(47 111 222 / 0.22); }
        ::highlight(edmd-mark) { background-color: rgb(128 128 128 / 0.2); }
        ::highlight(edmd-focus) { background-color: rgb(255 170 0 / 0.65); }`,
    });
    (document.head ?? document.documentElement).append(highlightStyle);
  }

  function drawBox(box, element, gap) {
    if (!element.isConnected || !element.getClientRects().length) {
      box.hidden = true;
      return;
    }
    const { left, top, width, height } = element.getBoundingClientRect();
    box.hidden = false;
    Object.assign(box.style, { left: `${left - gap}px`, top: `${top - gap}px`, width: `${width + 2 * gap}px`, height: `${height + 2 * gap}px` });
  }

  let placing = 0;
  function schedulePlacing() {
    if (placing || (!boxes.size && !pick)) return;
    placing = requestAnimationFrame(
      guarded(() => {
        placing = 0;
        for (const [id, box] of boxes) drawBox(box, placed.get(id).element, BOX_GAP);
        if (pick) drawBox(pickBox, pickedElement(), OUTLINE_GAP);
      }),
    );
  }

  // Layout moves without a scroll or a resize too: images loading, fonts, the page's own scripts.
  const layoutWatch = typeof ResizeObserver === "function" ? new ResizeObserver(guarded(schedulePlacing)) : null;
  function watchLayout(elements) {
    if (!layoutWatch) return;
    layoutWatch.disconnect();
    if (document.body) layoutWatch.observe(document.body);
    for (const element of elements) layoutWatch.observe(element);
  }

  /** What the review page asked to show, as found in this page: id → { kind, element, ranges } — a quote found is a range, anything else a box. */
  const placed = new Map();
  const boxes = new Map();
  let focusedId = null;

  /** `highlight {items: [{id, kind, srcStart, srcEnd, quote?}]}` replaces every highlight. */
  function receiveHighlight({ items }) {
    placed.clear();
    for (const item of Array.isArray(items) ? items : []) {
      const element = bySrcStart(item?.srcStart);
      if (!element || item.id == null) continue;
      const kind = KINDS.has(item.kind) ? item.kind : "mark";
      // A quote no longer found in its element still shows where it was, as a box.
      const range = item.quote && window.CSS?.highlights ? quoteRange(element, item.quote) : null;
      placed.set(item.id, { kind, element, ranges: range ? [range] : [] });
    }
    paint();
  }

  function paint() {
    if (window.CSS?.highlights) {
      const rangesByName = { "edmd-draft": [], "edmd-sent": [], "edmd-reply": [], "edmd-mark": [], "edmd-focus": [] };
      for (const [id, spot] of placed) {
        rangesByName[`edmd-${spot.kind}`].push(...spot.ranges);
        if (id === focusedId) rangesByName["edmd-focus"].push(...spot.ranges);
      }
      for (const [name, ranges] of Object.entries(rangesByName)) {
        if (!ranges.length) {
          CSS.highlights.delete(name);
          continue;
        }
        ensureHighlightStyle();
        const highlight = new Highlight(...ranges);
        highlight.priority = PRIORITY[name] ?? 0;
        CSS.highlights.set(name, highlight);
      }
    }
    for (const box of boxes.values()) box.remove();
    boxes.clear();
    for (const [id, spot] of placed) {
      if (spot.ranges.length) continue;
      const box = document.createElement("div");
      box.className = `edmd-box edmd-${spot.kind}${id === focusedId ? " edmd-focus" : ""}`;
      overlayLayer().append(box);
      drawBox(box, spot.element, BOX_GAP);
      boxes.set(id, box);
    }
    watchLayout([...boxes.keys()].map((id) => placed.get(id).element).concat(pick ? [pickedElement()] : []));
  }

  /** `focus {id}` scrolls that annotation to the middle and marks it strongly; an unknown id only drops the focus. */
  function receiveFocus({ id }) {
    focusedId = id ?? null;
    paint();
    const spot = placed.get(focusedId);
    if (!spot) return;
    const words = spot.ranges[0]?.getBoundingClientRect();
    // A quote deep in an element taller than the window: centre the words, not the element.
    if (words && spot.element.getBoundingClientRect().height > window.innerHeight) {
      window.scrollBy({ top: words.top + words.height / 2 - window.innerHeight / 2, behavior: "smooth" });
    } else spot.element.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
  }

  // The most specific annotation under a point: a quote before a box, the shorter quote, the smaller box.
  function highlightAt(x, y) {
    const inside = (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    let best = null;
    for (const [id, spot] of placed) {
      let rank = null;
      if (spot.ranges.length) {
        if (spot.ranges.some((range) => [...range.getClientRects()].some(inside))) rank = [0, spot.ranges[0].toString().length];
      } else {
        const box = spot.element.getBoundingClientRect();
        if (inside(box)) rank = [1, box.width * box.height];
      }
      if (rank && (!best || rank[0] < best.rank[0] || (rank[0] === best.rank[0] && rank[1] < best.rank[1]))) best = { id, rank };
    }
    return best?.id ?? null;
  }

  let selectionPosted = false;

  function onSelectionEnd() {
    const selection = getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    const holder = stampedAt(range.commonAncestorContainer);
    if (!holder) return;
    const flat = flatten(holder);
    let start = flatOffset(flat, range.startContainer, range.startOffset);
    let end = flatOffset(flat, range.endContainer, range.endOffset);
    if (flat.text[start] === " ") start++;
    if (end > start && flat.text[end - 1] === " ") end--;
    if (start >= end) return;
    // A selection and a pick open the same popup; the newer one stands.
    dropPick();
    selectionPosted = true;
    post("selected", { quote: flat.text.slice(start, end), ...around(flat.text, start, end), ...sourceOf(holder) });
  }

  // The path travelled, innermost first; `at` is where the pick is now, so narrowing walks back down the same way.
  let pick = null;
  let pickBox = null;
  const pickedElement = () => pick.trail[pick.at];
  const isRendered = (element) => element.getClientRects().length > 0;

  function showPick(element) {
    pick = { trail: [element], at: 0 };
    drawPick();
  }

  function drawPick() {
    pickBox ??= Object.assign(document.createElement("div"), { className: "edmd-box edmd-pick" });
    overlayLayer().append(pickBox);
    drawBox(pickBox, pickedElement(), OUTLINE_GAP);
    watchLayout([...boxes.keys()].map((id) => placed.get(id).element).concat(pickedElement()));
  }

  function dropPick() {
    if (!pick) return;
    pick = null;
    pickBox?.remove();
  }

  function postPick() {
    const element = pickedElement();
    post("picked", { ...sourceOf(element), text: clipped(flatten(element, TEXT_LIMIT).text, TEXT_LIMIT) });
  }

  function pickAt(element) {
    // The text selected before is no longer what the reviewer points at; dropped quietly, as the pick replaces it.
    selectionPosted = false;
    getSelection()?.removeAllRanges();
    showPick(element);
    postPick();
  }

  function stampedSibling(element, forward) {
    for (let sibling = forward ? element.nextElementSibling : element.previousElementSibling; sibling; sibling = forward ? sibling.nextElementSibling : sibling.previousElementSibling) {
      // A <script> or a hidden element is stamped too, but there is nothing to see.
      if (sibling.matches(STAMPED) && document.body.contains(sibling) && isRendered(sibling)) return sibling;
    }
    return null;
  }

  function travel(step) {
    const here = pickedElement();
    if (step === "wider") {
      if (pick.at + 1 === pick.trail.length) {
        const wider = stampedAt(here.parentElement);
        if (!wider) return;
        pick.trail.push(wider);
      }
      pick.at++;
    } else if (step === "narrower") {
      if (pick.at === 0) return;
      pick.at--;
    } else {
      const sibling = stampedSibling(here, step === "next");
      if (!sibling) return;
      // The way down led into the element left behind; the way up holds for its sibling.
      pick.trail = [sibling, ...pick.trail.slice(pick.at + 1)];
      pick.at = 0;
    }
    drawPick();
    postPick();
  }

  /**
   * `outline {srcStart, srcEnd}` puts the pick's outline on that element, to travel on from there; without a srcStart it removes it,
   * and the selection reported last goes too: the popup opened on either has closed, and a selection left standing would swallow the next click on a highlight.
   */
  function receiveOutline({ srcStart }) {
    const element = bySrcStart(srcStart);
    if (element) return showPick(element);
    dropPick();
    if (selectionPosted) getSelection()?.removeAllRanges();
  }

  /** `travel {step}`: the review page's popup holds the focus, so Alt+↑↓←→ pressed there step the pick as they would in here. */
  function receiveTravel({ step }) {
    if (pick && TRAVEL_STEPS[step]) travel(TRAVEL_STEPS[step]);
  }

  const altPickTarget = (event) => event.altKey && !event.ctrlKey && !event.metaKey && event.button === 0 && stampedAt(event.target);
  const isPlainClick = (event) => !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0;

  // An Alt+click is the reviewer's, never the page's: none of its handlers or links see any part of it, and it starts no selection or drag.
  for (const type of ["pointerdown", "pointerup", "mousedown", "dblclick"]) {
    window.addEventListener(
      type,
      guarded((event) => {
        if (!altPickTarget(event)) return;
        if (!type.startsWith("pointer")) event.preventDefault();
        event.stopImmediatePropagation();
        // The prevented press no longer moves focus into this frame, where the keys that travel from the pick must land.
        if (type === "mousedown") window.focus();
      }),
      true,
    );
  }

  window.addEventListener(
    "mouseup",
    guarded((event) => {
      if (altPickTarget(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (event.button === 0) setTimeout(guarded(onSelectionEnd), 0);
    }),
    true,
  );

  window.addEventListener(
    "click",
    guarded((event) => {
      const picked = altPickTarget(event);
      if (picked) {
        event.preventDefault();
        event.stopImmediatePropagation();
        pickAt(picked);
        return;
      }
      if (!isPlainClick(event) || getSelection()?.isCollapsed === false) return;
      const id = highlightAt(event.clientX, event.clientY);
      if (id !== null) post("clicked", { id });
    }),
    true,
  );

  window.addEventListener(
    "keydown",
    guarded((event) => {
      if (event.key === "Escape") {
        if (pick) {
          event.preventDefault();
          event.stopImmediatePropagation();
          dropPick();
          post("cleared");
        } else if (selectionPosted) getSelection()?.removeAllRanges();
        return;
      }
      const step = TRAVEL_KEYS[event.key];
      if (!pick || !step || !event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      travel(step);
    }),
    true,
  );

  // Listening from the start, not from the pick on: Chrome sends wheel events to a page only once its compositor knows of a listener,
  // which a pick made a moment before may not yet have told it. Only the first event of a gesture waits for this one.
  let wheelTravel = 0;
  let wheelQuiet = 0;
  window.addEventListener(
    "wheel",
    guarded((event) => {
      if (!pick || !event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const direction = Math.sign(event.deltaY);
      if (!direction) return;
      // A mouse sends one notch per event, a step each; a touchpad many small deltas, a step once they add up, counted afresh after a pause or a turn.
      const isNotch = event.deltaMode !== 0 || Math.abs(event.deltaY) >= WHEEL_NOTCH;
      if (!isNotch) {
        if (Math.sign(wheelTravel) !== direction) wheelTravel = 0;
        wheelTravel += event.deltaY;
        clearTimeout(wheelQuiet);
        wheelQuiet = setTimeout(() => (wheelTravel = 0), WHEEL_QUIET_MS);
        if (Math.abs(wheelTravel) < TOUCHPAD_STEP) return;
      }
      wheelTravel = 0;
      travel(direction < 0 ? "wider" : "narrower");
    }),
    { capture: true, passive: false },
  );

  document.addEventListener(
    "selectionchange",
    guarded(() => {
      if (!selectionPosted || getSelection()?.isCollapsed === false) return;
      selectionPosted = false;
      post("cleared");
    }),
    true,
  );

  window.addEventListener("scroll", guarded(schedulePlacing), { capture: true, passive: true });
  window.addEventListener("load", guarded(schedulePlacing), true);
  let resizeQuiet = 0;
  window.addEventListener(
    "resize",
    guarded(() => {
      schedulePlacing();
      if (!announced) return announce();
      clearTimeout(resizeQuiet);
      resizeQuiet = setTimeout(
        guarded(() => post("resized", { width: window.innerWidth })),
        RESIZE_QUIET_MS,
      );
    }),
    true,
  );

  const RECEIVERS = { highlight: receiveHighlight, focus: receiveFocus, outline: receiveOutline, travel: receiveTravel };
  window.addEventListener(
    "message",
    guarded((event) => {
      // Only the review page's own messages: a script of this page posts from this frame's origin and is refused here.
      if (event.origin !== parentOrigin || event.source !== reviewPage || event.data?.edmd !== 1) return;
      const receive = RECEIVERS[event.data.type];
      if (!receive) return;
      event.stopImmediatePropagation();
      receive(event.data);
    }),
    true,
  );

  // A frame out of process learns its size a moment after its document is parsed: ready waits for a width, its first resize, or at most READY_LATEST_MS.
  let announced = false;
  function announce(withoutWidth = false) {
    if (announced || (!window.innerWidth && !withoutWidth)) return;
    announced = true;
    post("ready", { width: window.innerWidth });
  }
  const onParsed = guarded(() => {
    announce();
    if (!announced) setTimeout(guarded(() => announce(true)), READY_LATEST_MS);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onParsed, { once: true, capture: true });
  else onParsed();

  window.__edmdBridge = {
    lastSent: sent,
    errors,
    state: () => ({
      highlights: window.CSS?.highlights ? [...CSS.highlights.keys()].filter((name) => name.startsWith("edmd-")) : [],
      boxes: boxes.size,
      outline: pick ? sourceOf(pickedElement()).srcStart : null,
    }),
  };
})();
