// Links in the rendered document (plan 22): a local one opens through the server, whether written as a link
// or as a plain path the server found on disk; the web opens in a new tab.

const HINT = "Click: the server opens it — an .md as a review tab, a folder in the file manager, anything else in its app\nCtrl+click or Shift+click: shows it selected in its folder";
const KEPT_AS_IS = "a, pre, script, style, .mermaid";

const isLocalPath = (href) => !/^[a-z][a-z0-9+.-]+:/i.test(href) || /^file:/i.test(href);

export function prepareLinks(root) {
  for (const link of root.querySelectorAll("a[href]")) {
    const href = link.getAttribute("href");
    if (href.startsWith("#")) continue;
    if (isLocalPath(href)) markLocal(link, href);
    else Object.assign(link, { target: "_blank", rel: "noopener" });
  }
}

function markLocal(link, target) {
  link.dataset.local = "";
  link.title = `${target}\n${HINT}`;
}

/** @param paths `{text, path, href}` per token the server resolved; the same boundaries as its regex keep a token whole. */
export function linkPaths(root, paths) {
  if (!paths?.length) return;
  const byText = new Map(paths.map((found) => [found.text, found]));
  const tokens = [...byText.keys()].sort((a, b) => b.length - a.length).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(?<![\\w/\\\\.:~@+-])(?:${tokens.join("|")})(?![\\w/\\\\-])`, "g");
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.parentElement.closest(KEPT_AS_IS) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const texts = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node);
  for (const text of texts) {
    for (const match of [...text.data.matchAll(pattern)].reverse()) {
      const token = text.splitText(match.index);
      token.splitText(match[0].length);
      const found = byText.get(match[0]);
      const link = Object.assign(document.createElement("a"), { href: found.href, className: "path-link" });
      markLocal(link, found.path);
      token.replaceWith(link);
      link.append(token);
    }
  }
}

export function unlinkPaths(root) {
  for (const link of root.querySelectorAll("a.path-link")) link.replaceWith(...link.childNodes);
  root.normalize();
}
