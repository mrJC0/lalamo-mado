using LalamoMado.Html;
using LalamoMado.Markdown;

namespace LalamoMado.Server;

/// <summary>An anchor placed in the source, whatever the format.</summary>
/// <param name="Lines">1-based: <c>"12"</c> or <c>"12-14"</c>.</param>
/// <param name="Exact">false when the quote was not found and the place falls back to the range the page sent.</param>
public sealed record AnchorPlace(string Lines, int SourceStart, int SourceEnd, bool Exact);

/// <summary>
/// What a review does by its document's format (plan 31): what the page is given for the source, and where an anchor the page sends lies in it.
/// A document has one for its life and reads every version into it on load; the queue, threads, rounds, labels and runs never ask it.
/// </summary>
public interface IDocumentFormat
{
    /// <summary>One of <see cref="DocumentFormats"/>.</summary>
    string Name { get; }

    /// <summary>A freshly loaded version: every other member answers for it until the next.</summary>
    /// <returns>The page's HTML for it; empty where the page shows the file itself.</returns>
    string Read(string source);

    /// <summary>What the page marks as changed since <paramref name="before"/>.</summary>
    BlockChange[] ChangesSince(string before);

    /// <summary>A span by its quote within <c>[start, end)</c>, the range the page sent; a picked block as that range itself, exact.</summary>
    AnchorPlace Locate(ClientAnchor anchor, int start, int end, bool picked);

    /// <summary>What only this format tells the agent of an annotation made at <paramref name="start"/>, or on no element when null.</summary>
    HtmlTarget? TargetOf(int? start, ClientHtml? html);

    static IDocumentFormat For(string path) =>
        DocumentFormats.Of(path) == DocumentFormats.Html ? new HtmlFormat() : new MarkdownFormat();
}

/// <summary>Rendered here with its source map, which also places marks, shown places, 📋, sealed words and ↶ — all Markdown's alone for now.</summary>
public sealed class MarkdownFormat : IDocumentFormat
{
    string source = "";

    public string Name => DocumentFormats.Markdown;

    public SourceMap Map { get; private set; } = new("");

    public string Read(string source)
    {
        this.source = source;
        Map = new SourceMap(source);
        return MarkdownRendering.ToAnnotatableHtml(source);
    }

    public BlockChange[] ChangesSince(string before) => BlockDiff.Between(before, source);

    public AnchorPlace Locate(ClientAnchor anchor, int start, int end, bool picked)
    {
        var location = picked ? Map.LocateBlock(start, end) : Map.Locate(new TextQuote(anchor.Quote, anchor.Prefix, anchor.Suffix, start, end));
        return new(location.Lines, location.SourceStart, location.SourceEnd, location.Exact);
    }

    public HtmlTarget? TargetOf(int? start, ClientHtml? html) => null;
}

/// <summary>
/// The page renders in a frame that loads its own stamped copy, so nothing is rendered here; the range the page sends is an element's,
/// read from the stamp on its start tag. Change marks come later (plan 31, build order 3).
/// </summary>
public sealed class HtmlFormat : IDocumentFormat
{
    string source = "";

    public string Name => DocumentFormats.Html;

    public string Read(string source)
    {
        this.source = source;
        return "";
    }

    public BlockChange[] ChangesSince(string before) => [];

    public AnchorPlace Locate(ClientAnchor anchor, int start, int end, bool picked)
    {
        var location = HtmlStamping.Locate(source, start, end, picked ? "" : anchor.Quote, anchor.Prefix, anchor.Suffix);
        return new(location.Lines, location.SourceStart, location.SourceEnd, location.Exact);
    }

    public HtmlTarget? TargetOf(int? start, ClientHtml? html)
    {
        var element = start is { } at ? HtmlStamping.StartTagOf(source, at) : "";
        return element.Length == 0 && html?.Viewport is null ? null : new(element.Length > 0 ? element : null, html?.Viewport);
    }
}
