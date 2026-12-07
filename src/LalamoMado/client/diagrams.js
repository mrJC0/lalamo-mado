// Mermaid is heavy, so it loads only for docs that contain a diagram.
// The rendered SVG replaces the contents of <pre class="mermaid"> but keeps the element and its data-src-* offsets,
// so a selection inside a diagram still maps to the fenced block's source lines.

const MERMAID_SCRIPT = "/vendor/mermaid-12.1.0.min.js";
const systemDark = matchMedia("(prefers-color-scheme: dark)");
let loading;

/** The page's theme: ⚙'s choice on <html>, else the system's. */
export const pageIsDark = () => (document.documentElement.dataset.theme ?? (systemDark.matches ? "dark" : "light")) === "dark";

export const onSystemThemeChange = (listener) => systemDark.addEventListener("change", listener);

// Each diagram keeps its source, so a change of theme can draw it again.
export async function renderDiagrams(root) {
  const blocks = [...root.querySelectorAll("pre.mermaid")];
  if (blocks.length === 0) return;
  for (const block of blocks) block.dataset.diagram ??= block.textContent;
  const mermaid = await load();
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: pageIsDark() ? "dark" : "default" });
  try {
    await mermaid.run({ nodes: blocks, suppressErrors: true });
  } catch (error) {
    console.warn("mermaid:", error);
  }
}

export function redrawDiagrams(root) {
  for (const block of root.querySelectorAll("pre.mermaid[data-diagram]")) {
    block.removeAttribute("data-processed");
    block.textContent = block.dataset.diagram;
  }
  return renderDiagrams(root);
}

function load() {
  return (loading ??= new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), { src: MERMAID_SCRIPT });
    script.onload = () => resolve(globalThis.mermaid);
    script.onerror = () => reject(new Error("mermaid failed to load"));
    document.head.append(script);
  }));
}
