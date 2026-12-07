// highlight.js: its own grammars, smaller and simpler than Shiki's, in Visual Studio's pair of themes; vendored by scripts/vendor-highlightjs.ps1.
// Its themes colour .hljs-* classes; scoped to a code theme each, a change of code theme is a change of stylesheet, never a repaint.

export const name = "highlight.js — its own grammars, in Visual Studio's colours";

export const languages = ["atom", "bash", "c", "c#", "c++", "cc", "cjs", "console", "cpp", "cs", "csharp", "css", "cts", "cxx", "diff", "gemspec", "go", "golang", "gql",
  "graphql", "gyp", "h", "h++", "hh", "hpp", "html", "hxx", "ini", "ipython", "irb", "java", "javascript", "js", "json", "json5", "jsonc", "jsp", "jsx", "kotlin", "kt",
  "ktm", "kts", "ktx", "less", "lua", "mak", "make", "makefile", "markdown", "md", "mjs", "mk", "mkd", "mkdown", "mm", "mts", "obj-c", "obj-c++", "objc",
  "objective-c++", "objectivec", "patch", "perl", "php", "php-template", "pl", "plist", "pluto", "pm", "podspec", "powershell", "ps", "ps1", "pwsh", "py", "pycon",
  "python", "python-repl", "r", "rb", "rs", "rss", "ruby", "rust", "scss", "sh", "shell", "shellsession", "sql", "svg", "swift", "thor", "toml", "ts", "tsx",
  "typescript", "vb", "vbnet", "wasm", "wsf", "xhtml", "xjb", "xml", "xsd", "xsl", "yaml", "yml", "zsh"];

const VENDOR = "/vendor/highlight-11.12.0";
const THEMES = { light: "vs", dark: "vs2015" };
let hljs;

export async function load() {
  const [{ default: core }, { default: powershell }] = await Promise.all([import(`${VENDOR}.min.js`), import(`${VENDOR}-powershell.min.js`)]);
  core.registerLanguage("powershell", powershell);
  hljs = core;
  const sheets = await Promise.all(Object.entries(THEMES).map(async ([codeTheme, theme]) => scoped(await (await fetch(`${VENDOR}-${theme}.min.css`)).text(), codeTheme)));
  document.head.append(Object.assign(document.createElement("style"), { id: "highlighter-highlightjs", textContent: sheets.join("\n") }));
}

function scoped(css, codeTheme) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  const scope = `:root[data-code-theme="${codeTheme}"] pre[data-painted="highlightjs"]`;
  return [...sheet.cssRules]
    .filter((rule) => rule instanceof CSSStyleRule)
    .map((rule) => `${rule.selectorText.split(",").map((selector) => `${scope} ${selector.trim()}`).join(", ")} { ${rule.style.cssText} }`)
    .join("\n");
}

export function paint(code, language) {
  const holder = document.createElement("template");
  holder.innerHTML = hljs.highlight(code, { language, ignoreIllegals: true }).value;
  return [...holder.content.childNodes];
}
