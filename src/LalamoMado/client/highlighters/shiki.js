// Shiki: the TextMate grammars and themes VS Code itself uses, vendored as one file by scripts/vendor-shiki.ps1.
// Each token carries both themes' colours as variables, so a change of code theme is a change of stylesheet, never a repaint.

export const name = "Shiki — VS Code's own grammars, in Light+ and Dark+";

export const languages = ["bash", "c#", "cjs", "cs", "csharp", "css", "cts", "diff", "html", "java", "javascript", "js", "json", "markdown", "md", "mjs", "mts",
  "powershell", "ps", "ps1", "pwsh", "py", "python", "sh", "shell", "shellscript", "sql", "ts", "typescript", "xml", "yaml", "yml", "zsh"];

const THEMES = { light: "light-plus", dark: "dark-plus" };
let highlighter;

export async function load() {
  const shiki = await import("/vendor/shiki-4.6.1.min.js");
  highlighter = await shiki.createHighlighterCore({ themes: [shiki.themes.light, shiki.themes.dark], langs: shiki.languages, engine: shiki.createJavaScriptRegexEngine() });
  document.head.append(Object.assign(document.createElement("style"), { id: "highlighter-shiki", textContent: Object.keys(THEMES).map(themeRule).join("\n") }));
}

const themeRule = (theme) => `:root[data-code-theme="${theme}"] pre[data-painted="shiki"] span {
  color: var(--shiki-${theme}); font-style: var(--shiki-${theme}-font-style); font-weight: var(--shiki-${theme}-font-weight); text-decoration: var(--shiki-${theme}-text-decoration);
}`;

export function paint(code, language) {
  const { tokens } = highlighter.codeToTokens(code, { lang: language, themes: THEMES, defaultColor: false });
  return tokens.flatMap((line, at) => (at < tokens.length - 1 ? [...line.map(tokenSpan), "\n"] : line.map(tokenSpan)));
}

function tokenSpan({ content, htmlStyle }) {
  const span = document.createElement("span");
  span.textContent = content;
  for (const [property, value] of Object.entries(htmlStyle ?? {})) span.style.setProperty(property, value);
  return span;
}
