using Markdig.Syntax;
using Markdig.Syntax.Inlines;

namespace LalamoMado.Markdown;

public static class SourceLines
{
    /// <returns>From the start of the line holding <paramref name="start"/> to the end of the line holding the span's last character, without its line break.</returns>
    public static (int Start, int End) Around(string source, int start, int end)
    {
        var lineEnd = source.IndexOf('\n', end > start ? end - 1 : start);
        return (start == 0 ? 0 : source.LastIndexOf('\n', start - 1) + 1, lineEnd < 0 ? source.Length : lineEnd);
    }
}

/// <summary>
/// The Markdown of a selection, for 📋: within one block the span, widened to whole inline markup it cuts through
/// (half a bold word brings the whole bold); across blocks the whole lines of each, so list markers and table rows come along.
/// </summary>
public static class SelectionMarkdown
{
    public static (int Start, int End) Widen(string source, int start, int end)
    {
        var leaves = MarkdownRendering.Parse(source).Descendants<LeafBlock>()
            .Where(leaf => !leaf.Span.IsEmpty && leaf.Span.Start < end && start <= leaf.Span.End)
            .ToList();
        if (leaves.Count > 1)
            return SourceLines.Around(source, leaves.Min(leaf => leaf.Span.Start), leaves.Max(leaf => leaf.Span.End) + 1);
        var markup = leaves.FirstOrDefault()?.Inline?.Descendants<Inline>()
            .Where(inline => inline is not LiteralInline and not LineBreakInline && !inline.Span.IsEmpty)
            .ToList() ?? [];
        for (var cutThrough = true; cutThrough;)
        {
            cutThrough = false;
            foreach (var inline in markup)
            {
                var (from, to) = (inline.Span.Start, inline.Span.End + 1);
                if (from < start && start < to || from < end && end < to)
                {
                    (start, end) = (Math.Min(start, from), Math.Max(end, to));
                    cutThrough = true;
                }
            }
        }
        return (start, end);
    }
}
