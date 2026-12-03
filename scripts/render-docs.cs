#:package Markdig@1.4.2
// Renders every docs/*.md to a standalone docs/*.html beside it, for GitHub Pages: GitHub's own Markdown view drops the
// {style="…"} attributes the documents use to size their rating icons, which edit-md and a real page both render.
// usage: dotnet run scripts/render-docs.cs
using System.Text.RegularExpressions;
using Markdig;

var pipeline = new MarkdownPipelineBuilder()
    .UseAdvancedExtensions()
    .UseYamlFrontMatter()
    .DisableHtml()
    .Build();

const string Template = """
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
  :root {
    --text: #1f2328; --muted: #59636e; --background: #ffffff; --surface: #f6f8fa; --rule: #d1d9e0; --accent: #0969da;
  }
  @media (prefers-color-scheme: dark) {
    :root { --text: #e6edf3; --muted: #9198a1; --background: #0d1117; --surface: #151b23; --rule: #3d444d; --accent: #4493f8; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--background); color: var(--text);
    font: 16px/1.6 -apple-system, "Segoe UI", system-ui, sans-serif; }
  main { max-width: 72rem; margin: 0 auto; padding: 2rem 16px 4rem; }
  h1 { font-size: 2rem; line-height: 1.25; margin: 0 0 1rem; }
  h2 { font-size: 1.5rem; margin: 2.5rem 0 0.75rem; padding-bottom: 0.3rem; border-bottom: 1px solid var(--rule); }
  h3 { font-size: 1.2rem; margin: 2rem 0 0.5rem; }
  a { color: var(--accent); }
  code { font: 0.875em ui-monospace, "Cascadia Code", Consolas, monospace; background: var(--surface); padding: 0.1em 0.35em; border-radius: 4px; }
  blockquote { margin: 1rem 0; padding: 0.25rem 1rem; border-left: 4px solid var(--rule); color: var(--muted); }
  table { display: block; overflow-x: auto; border-collapse: collapse; margin: 1rem 0; font-size: 0.9375rem; }
  th, td { border: 1px solid var(--rule); padding: 0.4rem 0.6rem; vertical-align: top; text-align: left; }
  th { background: var(--surface); }
  td em, td strong { font-style: normal; }
  .footnotes { margin-top: 3rem; font-size: 0.9375rem; color: var(--muted); }
  .source { margin-top: 3rem; font-size: 0.875rem; color: var(--muted); }
</style>
</head>
<body>
<main>
{body}
<p class="source">Rendered from <a href="https://github.com/mrJC0/lalamo-mado/blob/main/docs/{source}">docs/{source}</a>, which you can also review in edit-md itself.</p>
</main>
</body>
</html>
""";

var docs = Path.Combine(AppContext.GetData("EntryPointFileDirectoryPath") as string ?? ".", "..", "docs");
foreach (var source in Directory.GetFiles(docs, "*.md"))
{
    var markdown = File.ReadAllText(source);
    var title = Regex.Match(markdown, @"^# (.+)$", RegexOptions.Multiline) is { Success: true } heading
        ? heading.Groups[1].Value.Split(" — ")[0]
        : Path.GetFileNameWithoutExtension(source);
    var page = Template
        .Replace("{title}", System.Net.WebUtility.HtmlEncode(title))
        .Replace("{source}", Path.GetFileName(source))
        .Replace("{body}", Markdown.ToHtml(markdown, pipeline));
    var target = Path.ChangeExtension(source, ".html");
    File.WriteAllText(target, page.ReplaceLineEndings("\n"));
    Console.WriteLine($"{Path.GetFileName(source)} -> {Path.GetFileName(target)}");
}
