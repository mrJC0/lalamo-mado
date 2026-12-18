// The top bar names the document by where it lives (plan 34): its repo, else the folder the session started in, then its own folder or its full path by ⚙.
// Each part opens what it names: the name the file in its program, 📂 and the folders its place in the file manager, the leading folder the workspace.

import { onPreferenceChange, preference } from "./prefs.js";

// A file outside the session's repo: our own arrow, up and away to the left, white on red; no emoji or glyph takes this shape in red.
const OUTSIDE_ARROW = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect width="16" height="16" rx="3" fill="currentColor"/><path d="M11.5 11.5 5 5m0 0h5.5M5 5v5.5" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// A file in Claude Code's own folders: Claude's icon, served from the extension on this PC; without it, the same tile as the arrow, blue, with an hourglass.
const CLAUDE_ICON = "/claude-icon.svg";
const CLAUDE_HOURGLASS = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect width="16" height="16" rx="3" fill="currentColor"/><path d="M4.5 3.5h7M4.5 12.5h7M5.5 3.5c0 2.6 2.5 3.2 2.5 4.5s-2.5 1.9-2.5 4.5M10.5 3.5c0 2.6-2.5 3.2-2.5 4.5s2.5 1.9 2.5 4.5" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CLAUDE_FOLDER = {
  config: (root) => `Your Claude folder, ${root}: plans, skills and settings`,
  temp: (root) => `Claude's temporary folder, ${root}: the sessions' scratchpads and other throwaway files`,
};

let shown = null;
let claudeIconInstalled = null;
const claudeIconProbed = new Promise((resolve) => {
  const probe = new Image();
  probe.onload = () => resolve((claudeIconInstalled = true));
  probe.onerror = () => resolve((claudeIconInstalled = false));
  probe.src = CLAUDE_ICON;
});

/** Call once per page; `open(bar, reveal)` asks the server to open that part. */
export function bindFileName(container, open) {
  container.addEventListener("click", (event) => {
    const part = event.target.closest("[data-bar]");
    if (!part) return;
    event.preventDefault();
    open(part.dataset.bar, part.dataset.bar === "name" && (event.ctrlKey || event.metaKey || event.shiftKey));
  });
}

export function showFileName(container, view) {
  shown = { container, view };
  const { path, fileName, place } = view;
  container.title = path;
  const parts = [];
  if (place?.outsideSession) parts.push(outsideArrow(place));
  else if (place?.claudeFolder) parts.push(claudeTile(place));
  if (preference("bar.fullPath", false)) {
    // The folders in small type, cut from the left when the bar is short, so the file's own name always shows.
    parts.push(segment("file-folder", `\u200E${path.slice(0, path.length - fileName.length)}\u200E`, "folder", `${folderOf(path)}\nClick: show the file in its folder`));
  } else {
    if (place?.root && preference("bar.repo", true)) parts.push(rootSegment(place), separator());
    if (preference("bar.parent", false)) parts.push(...parentSegments(path, place));
  }
  parts.push(
    segment("file-name", fileName, "name", `${path}\nClick: open it in its program · Ctrl+click: show it in its folder`),
    Object.assign(document.createElement("button"), { type: "button", className: "file-reveal", textContent: "📂", title: "Show the file in its folder" }),
  );
  parts.at(-1).dataset.bar = "folder";
  container.replaceChildren(...parts);
}

function rootSegment({ root, rootIsRepo, outsideSession, claudeFolder }) {
  const opens = "Click: open it in VS Code if VS Code has opened it before, else in the file manager";
  const where = claudeFolder ? CLAUDE_FOLDER[claudeFolder](root) : rootIsRepo ? root : `Not in a git repo: the folder this session started in, ${root}`;
  const node = segment("file-root", nameOf(root), "root", `${where}\n${opens}`);
  node.classList.toggle("outside", outsideSession);
  return node;
}

// Its own folder, with … for any between it and the root; none when it sits in the root.
function parentSegments(path, place) {
  const folders = place?.folders;
  if (folders?.length === 0) return [];
  const own = segment("file-parent", nameOf(folderOf(path)), "folder", `${folderOf(path)}\nClick: show the file in its folder`);
  const between = !folders || folders.length > 1 ? [segment("file-gap", "…", "folder", "Folders between, cut for room\nClick: show the file in its folder"), separator()] : [];
  return [...between, own, separator()];
}

function outsideArrow({ root, rootIsRepo, session }) {
  const node = Object.assign(document.createElement("span"), { className: "file-outside", innerHTML: OUTSIDE_ARROW });
  node.title = rootIsRepo
    ? `In another repo: ${nameOf(root)} (${root}), outside this session's folder, ${session}.`
    : `In no git repo and outside this session's folder, ${session}: the folder shown is the session's, not the file's.`;
  return node;
}

function claudeTile({ root, claudeFolder }) {
  const node = Object.assign(document.createElement("span"), { className: "file-claude", innerHTML: CLAUDE_HOURGLASS });
  node.title = `${CLAUDE_FOLDER[claudeFolder](root)}.`;
  const showIcon = () => node.replaceChildren(Object.assign(document.createElement("img"), { src: CLAUDE_ICON, width: 14, height: 14, alt: "" }));
  if (claudeIconInstalled) showIcon();
  else if (claudeIconInstalled === null) claudeIconProbed.then((installed) => installed && showIcon());
  return node;
}

function segment(className, text, bar, title) {
  const node = Object.assign(document.createElement("span"), { className, textContent: text, title });
  node.dataset.bar = bar;
  return node;
}

const separator = () => Object.assign(document.createElement("span"), { className: "file-sep", textContent: " › " });
const folderOf = (path) => path.slice(0, Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/")));
const nameOf = (path) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

for (const key of ["bar.repo", "bar.parent", "bar.fullPath"]) onPreferenceChange(key, () => shown && showFileName(shown.container, shown.view));
