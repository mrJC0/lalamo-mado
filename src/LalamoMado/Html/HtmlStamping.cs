using System.Buffers;
using System.Collections.Frozen;
using System.Net;
using System.Text;

namespace LalamoMado.Html;

/// <param name="Tag">Lower-cased, as tags are matched.</param>
/// <param name="Start">The offset of the start tag's <c>&lt;</c>.</param>
/// <param name="StartTagEnd">Just past the start tag's <c>&gt;</c>.</param>
/// <param name="End">Exclusive: just past the end tag, or past the start tag for a void or self-closed element.</param>
/// <param name="ExactEnd">false when no end tag of its own closed it: <paramref name="End"/> is then where it was closed implicitly —
/// at a start tag that ends it, at an ancestor's end tag, or at the end of the source.</param>
public sealed record HtmlElement(string Tag, int Start, int StartTagEnd, int End, bool ExactEnd);

/// <param name="Lines">1-based over <c>\n</c>, so a <c>\r\n</c> file counts the same: <c>"12"</c> or <c>"12-14"</c>.</param>
/// <param name="Exact">false when the quote was not found and the location is its element's own range.</param>
public sealed record HtmlLocation(string Lines, int SourceStart, int SourceEnd, bool Exact);

/// <summary>
/// Anchors for an HTML review (plan 31). A positional tokenizer of our own gives every element its range in the file,
/// and the copy served to the frame carries that range on each start tag; the file itself is never touched.
/// No tree is built here: the browser builds it from the stamped copy, each element keeping its own start tag's stamp,
/// and implicit closes are approximated only to give each element an end.
/// </summary>
public static class HtmlStamping
{
    public const string StartAttribute = "data-src-start";
    public const string EndAttribute = "data-src-end";

    /// <summary>Every element with a start tag in the source, in document order; those the browser only implies, a missing <c>tbody</c> say, have none.</summary>
    public static IReadOnlyList<HtmlElement> Elements(string source) =>
        [.. HtmlTree.Of(source).Elements.Select(element => new HtmlElement(element.Tag, element.Start, element.StartTagEnd, element.End, element.ExactEnd))];

    /// <summary>
    /// The copy served to the frame: each start tag gets <c> data-src-start="Start" data-src-end="End"</c> before its closing <c>&gt;</c> or <c>/&gt;</c>,
    /// and <paramref name="inject"/> goes right before the last <c>&lt;/body&gt;</c>, else at the end of the source. Nothing else changes, byte for byte.
    /// </summary>
    public static string Stamp(string source, string inject)
    {
        var tree = HtmlTree.Of(source);
        var insertions = tree.Elements
            .Select(element => (At: element.StampAt, Text: $" {StartAttribute}=\"{element.Start}\" {EndAttribute}=\"{element.End}\""))
            .Append((At: tree.LastBodyEndTag ?? source.Length, Text: inject))
            .OrderBy(insertion => insertion.At);
        var stamped = new StringBuilder(source.Length + 48 * tree.Elements.Count + inject.Length);
        var copied = 0;
        foreach (var (at, text) in insertions)
        {
            stamped.Append(source, copied, at - copied).Append(text);
            copied = at;
        }
        return stamped.Append(source, copied, source.Length - copied).ToString();
    }

    /// <summary>The start tag at <paramref name="start"/> as written, for <c>html.element</c>; empty when no whole start tag begins there.</summary>
    public static string StartTagOf(string source, int start) =>
        start >= 0 && start < source.Length && new HtmlTokenizer(source).StartTagAt(start) is { Kind: TokenKind.StartTag } tag ? source[start..tag.End] : "";

    /// <summary>
    /// A text selection's place: <paramref name="quote"/> found in the element's text as the page shows it — tags, comments and script or style bodies skipped,
    /// entities decoded, whitespace collapsed — and where it occurs more than once, the occurrence <paramref name="prefix"/> and <paramref name="suffix"/> match best.
    /// Not found, the element's own range with <c>Exact</c> false. An empty quote, a box picked whole, is the element's own range, exact.
    /// </summary>
    public static HtmlLocation Locate(string source, int elementStart, int elementEnd, string quote, string prefix, string suffix)
    {
        var start = Math.Clamp(elementStart, 0, source.Length);
        var end = Math.Clamp(elementEnd, start, source.Length);
        if (string.IsNullOrWhiteSpace(quote))
            return LocationOf(source, start, end, exact: true);
        return RenderedText.Of(source, start, end).Find(quote, prefix, suffix) is (int from, int to)
            ? LocationOf(source, from, to, exact: true)
            : LocationOf(source, start, end, exact: false);
    }

    static HtmlLocation LocationOf(string source, int start, int end, bool exact)
    {
        var lastChar = end > start ? end - 1 : start;
        while (lastChar > start && char.IsWhiteSpace(source[lastChar]))
            lastChar--;
        var (firstLine, lastLine) = (LineOf(source, start), LineOf(source, lastChar));
        return new(firstLine == lastLine ? $"{firstLine}" : $"{firstLine}-{lastLine}", start, end, exact);
    }

    static int LineOf(string source, int offset) => source.AsSpan(0, Math.Min(offset, source.Length)).Count('\n') + 1;
}

enum TokenKind { Text, StartTag, EndTag, Other }

/// <param name="Name">Lower-cased; empty for text and other markup.</param>
/// <param name="StampAt">Where a start tag's stamp goes: its closing <c>&gt;</c>, or the <c>/</c> of <c>/&gt;</c>.</param>
readonly record struct HtmlToken(TokenKind Kind, int Start, int End, string Name = "", int StampAt = 0, bool SelfClosing = false);

/// <summary>
/// The HTML tokenizer as far as positions need it: tags and their attributes, comments, doctypes and other markup declarations,
/// and the raw text of a <c>script</c>, <c>style</c> and the like, skipped whole when the tree asks.
/// </summary>
sealed class HtmlTokenizer(string source)
{
    int position;

    /// <param name="foreign">Inside SVG or MathML, where <c>&lt;![CDATA[</c> runs to <c>]]&gt;</c> rather than to the first <c>&gt;</c>.</param>
    public HtmlToken? Next(bool foreign)
    {
        if (position >= source.Length)
            return null;
        if (StartsMarkup(position))
        {
            var markup = Markup(position, foreign);
            position = markup.End;
            return markup;
        }
        var start = position;
        do
            position = source.IndexOf('<', position + 1);
        while (position >= 0 && !StartsMarkup(position));
        if (position < 0)
            position = source.Length;
        return new(TokenKind.Text, start, position);
    }

    /// <summary>Past the raw text of <paramref name="name"/> and the end tag closing it; null when the source ends first.</summary>
    public int? SkipRawText(string name)
    {
        if (name == "plaintext")
        {
            position = source.Length;
            return null;
        }
        for (var at = source.IndexOf("</", position, StringComparison.Ordinal); at >= 0; at = source.IndexOf("</", at + 2, StringComparison.Ordinal))
        {
            var nameEnd = at + 2 + name.Length;
            if (nameEnd >= source.Length || string.Compare(source, at + 2, name, 0, name.Length, StringComparison.OrdinalIgnoreCase) != 0 || !EndsTagName(source[nameEnd]))
                continue;
            var endTag = Tag(at, TokenKind.EndTag, at + 2);
            position = endTag.End;
            return endTag.Kind == TokenKind.EndTag ? endTag.End : null;
        }
        position = source.Length;
        return null;
    }

    public HtmlToken StartTagAt(int at) =>
        at + 1 < source.Length && source[at] == '<' && char.IsAsciiLetter(source[at + 1]) ? Tag(at, TokenKind.StartTag, at + 1) : new(TokenKind.Other, at, at);

    // A lone < before a space, a digit or the end of the source is text, as in the browser.
    bool StartsMarkup(int at) =>
        source[at] == '<' && at + 1 < source.Length && source[at + 1] switch
        {
            '!' or '?' => true,
            '/' => at + 2 < source.Length,
            var next => char.IsAsciiLetter(next),
        };

    HtmlToken Markup(int at, bool foreign) => source[at + 1] switch
    {
        '!' when Follows(at + 2, "--") => new(TokenKind.Other, at, CommentEnd(at + 4)),
        '!' when foreign && Follows(at + 2, "[CDATA[") => new(TokenKind.Other, at, PastOrEnd("]]>", at + 9)),
        '!' or '?' => new(TokenKind.Other, at, PastOrEnd(">", at + 2)),
        '/' when source[at + 2] == '>' => new(TokenKind.Other, at, at + 3),
        '/' when !char.IsAsciiLetter(source[at + 2]) => new(TokenKind.Other, at, PastOrEnd(">", at + 2)),
        '/' => Tag(at, TokenKind.EndTag, at + 2),
        _ => Tag(at, TokenKind.StartTag, at + 1),
    };

    // <!--> and <!---> close at once; otherwise --> does, or --!>.
    int CommentEnd(int from)
    {
        if (Follows(from, ">"))
            return from + 1;
        if (Follows(from, "->"))
            return from + 2;
        for (var dashes = source.IndexOf("--", from, StringComparison.Ordinal); dashes >= 0; dashes = source.IndexOf("--", dashes + 1, StringComparison.Ordinal))
        {
            if (Follows(dashes + 2, ">"))
                return dashes + 3;
            if (Follows(dashes + 2, "!>"))
                return dashes + 4;
        }
        return source.Length;
    }

    /// <summary>A tag read attribute by attribute, so a <c>&gt;</c> inside a quoted value never ends it. Cut off by the end of the source, the browser drops it, and so does this.</summary>
    HtmlToken Tag(int at, TokenKind kind, int nameStart)
    {
        var p = nameStart;
        while (p < source.Length && !EndsTagName(source[p]))
            p++;
        var name = source[nameStart..p].ToLowerInvariant();
        while (p < source.Length)
        {
            switch (source[p])
            {
                case '>':
                    return new(kind, at, p + 1, name, StampAt: p);
                case '/' when p + 1 < source.Length && source[p + 1] == '>':
                    return new(kind, at, p + 2, name, StampAt: p, SelfClosing: true);
                case '/' or ' ' or '\t' or '\n' or '\f' or '\r':
                    p++;
                    break;
                default:
                    p = PastAttribute(p);
                    break;
            }
        }
        return new(TokenKind.Other, at, source.Length);
    }

    // An unquoted value runs to a space or the >, a / included: <img src=a/> is not self-closing.
    int PastAttribute(int p)
    {
        p++;
        while (p < source.Length && !EndsTagName(source[p]) && source[p] != '=')
            p++;
        p = PastTagSpace(p);
        if (p >= source.Length || source[p] != '=')
            return p;
        p = PastTagSpace(p + 1);
        if (p < source.Length && source[p] is '"' or '\'')
        {
            var close = source.IndexOf(source[p], p + 1);
            return close < 0 ? source.Length : close + 1;
        }
        while (p < source.Length && !IsTagSpace(source[p]) && source[p] != '>')
            p++;
        return p;
    }

    int PastTagSpace(int p)
    {
        while (p < source.Length && IsTagSpace(source[p]))
            p++;
        return p;
    }

    int PastOrEnd(string close, int from)
    {
        var at = source.IndexOf(close, Math.Min(from, source.Length), StringComparison.Ordinal);
        return at < 0 ? source.Length : at + close.Length;
    }

    bool Follows(int at, string text) => at + text.Length <= source.Length && source.AsSpan(at, text.Length).SequenceEqual(text);

    static bool EndsTagName(char c) => IsTagSpace(c) || c is '/' or '>';

    static bool IsTagSpace(char c) => c is ' ' or '\t' or '\n' or '\f' or '\r';
}

sealed class SourceElement(string tag, int start, int startTagEnd, int stampAt, bool foreign)
{
    public string Tag { get; } = tag;
    public int Start { get; } = start;
    public int StartTagEnd { get; } = startTagEnd;
    public int StampAt { get; } = stampAt;
    /// <summary>SVG or MathML, where <c>/&gt;</c> closes any element and nothing is raw text.</summary>
    public bool Foreign { get; } = foreign;
    public int End { get; private set; }
    public bool ExactEnd { get; private set; }

    public void Close(int at, bool exact) => (End, ExactEnd) = (at, exact);
}

/// <summary>
/// The stack of open elements, kept only far enough to give each element an end: end tags matched within the scope the HTML standard gives them,
/// and the common implicit closes — a <c>p</c> by a block, an item by the next, cells and rows by the next, an option by the next, the head by the body.
/// </summary>
sealed class HtmlTree
{
    readonly HtmlTokenizer tokens;
    readonly int sourceLength;
    readonly List<SourceElement> elements = [];
    readonly List<SourceElement> open = [];

    HtmlTree(string source) => (tokens, sourceLength) = (new HtmlTokenizer(source), source.Length);

    public IReadOnlyList<SourceElement> Elements => elements;

    /// <summary>Where the last <c>&lt;/body&gt;</c> starts: one in a comment or a script's text is no end tag, and does not count.</summary>
    public int? LastBodyEndTag { get; private set; }

    public static HtmlTree Of(string source)
    {
        var tree = new HtmlTree(source);
        while (tree.tokens.Next(tree.InForeignContent) is { } token)
        {
            if (token.Kind == TokenKind.StartTag)
                tree.OnStartTag(token);
            else if (token.Kind == TokenKind.EndTag)
                tree.OnEndTag(token);
        }
        tree.CloseFrom(0, source.Length);
        return tree;
    }

    string CurrentTag => open.Count > 0 ? open[^1].Tag : "";

    bool InForeignContent => open.Count > 0 && open[^1].Foreign && !HtmlNames.IntegrationPoints.Contains(open[^1].Tag);

    void OnStartTag(HtmlToken tag)
    {
        var foreign = InForeignContent;
        if (!foreign)
            CloseImplied(tag.Name, tag.Start);
        var element = new SourceElement(tag.Name, tag.Start, tag.End, tag.StampAt, foreign || tag.Name is "svg" or "math");
        elements.Add(element);
        if (element.Foreign ? tag.SelfClosing : HtmlNames.Void.Contains(tag.Name))
            element.Close(tag.End, exact: true);
        else if (!element.Foreign && HtmlNames.RawText.Contains(tag.Name))
        {
            var end = tokens.SkipRawText(tag.Name);
            element.Close(end ?? sourceLength, exact: end is not null);
        }
        else
            open.Add(element);
    }

    void OnEndTag(HtmlToken tag)
    {
        if (tag.Name == "body")
            LastBodyEndTag = tag.Start;
        var match = Matching(tag.Name);
        if (match < 0)
            return;
        var element = open[match];
        CloseFrom(match + 1, tag.Start);
        element.Close(tag.End, exact: true);
        open.RemoveAt(match);
    }

    /// <summary>The open element an end tag closes, or -1 when it closes none and is ignored, as the browser ignores it.</summary>
    int Matching(string name)
    {
        var isHeading = HtmlNames.Headings.Contains(name);
        var boundaries = HtmlNames.Special.Contains(name) ? HtmlNames.ScopeOf(name) : HtmlNames.Special;
        for (var i = open.Count - 1; i >= 0; i--)
        {
            var tag = open[i].Tag;
            if (tag == name || isHeading && HtmlNames.Headings.Contains(tag))
                return i;
            // A block's end tag looks as far as its scope; any other gives up at the first block, which it cannot close.
            if (boundaries.Contains(tag))
                return -1;
        }
        return -1;
    }

    void CloseImplied(string name, int at)
    {
        if (CurrentTag == "head" && !HtmlNames.InHead.Contains(name))
            CloseFrom(open.Count - 1, at);
        if (HtmlNames.ClosesParagraph.Contains(name))
            CloseInScope(tag => tag == "p", HtmlNames.ButtonScope, at);
        if (name == "li")
            ClosePreviousItem(tag => tag == "li", at);
        else if (name is "dd" or "dt")
            ClosePreviousItem(tag => tag is "dd" or "dt", at);
        else if (HtmlNames.Headings.Contains(name) && HtmlNames.Headings.Contains(CurrentTag))
            CloseFrom(open.Count - 1, at);
        if (HtmlNames.ClosesCell.Contains(name))
            CloseInScope(tag => tag is "td" or "th", HtmlNames.TableScope, at);
        if (HtmlNames.ClosesRow.Contains(name))
            CloseInScope(tag => tag == "tr", HtmlNames.TableScope, at);
        if (HtmlNames.ClosesSection.Contains(name))
            CloseInScope(tag => tag is "tbody" or "thead" or "tfoot", HtmlNames.TableScope, at);
        if (name is "option" or "optgroup" && CurrentTag == "option")
            CloseFrom(open.Count - 1, at);
        if (name == "optgroup" && CurrentTag == "optgroup")
            CloseFrom(open.Count - 1, at);
    }

    void CloseInScope(Func<string, bool> closes, FrozenSet<string> boundaries, int at)
    {
        for (var i = open.Count - 1; i >= 0; i--)
        {
            if (closes(open[i].Tag))
            {
                CloseFrom(i, at);
                return;
            }
            if (boundaries.Contains(open[i].Tag))
                return;
        }
    }

    // A nested list stands between: an li closes the li before it only when no block but address, div or p does.
    void ClosePreviousItem(Func<string, bool> closes, int at)
    {
        for (var i = open.Count - 1; i >= 0; i--)
        {
            if (closes(open[i].Tag))
            {
                CloseFrom(i, at);
                return;
            }
            if (HtmlNames.Special.Contains(open[i].Tag) && open[i].Tag is not ("address" or "div" or "p"))
                return;
        }
    }

    void CloseFrom(int index, int at)
    {
        for (var i = open.Count - 1; i >= index; i--)
            open[i].Close(at, exact: false);
        open.RemoveRange(index, open.Count - index);
    }
}

/// <summary>The HTML standard's element categories, as far as giving each element an end needs them.</summary>
static class HtmlNames
{
    public static readonly FrozenSet<string> Void = Names("area base basefont bgsound br col embed frame hr img input keygen link meta param source track wbr");

    /// <summary>Their content is text to the browser, never tags; the frame runs scripts, so <c>noscript</c> is among them.</summary>
    public static readonly FrozenSet<string> RawText = Names("iframe noembed noframes noscript plaintext script style textarea title xmp");

    public static readonly FrozenSet<string> Special = Names(
        "address applet area article aside base basefont bgsound blockquote body br button caption center col colgroup dd details dir div dl dt embed " +
        "fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header hgroup hr html iframe img input keygen li link listing main " +
        "marquee menu meta nav noembed noframes noscript object ol p param plaintext pre script search section select source style summary table tbody td " +
        "template textarea tfoot th thead title tr track ul wbr xmp mi mo mn ms mtext annotation-xml foreignobject desc");

    public static readonly FrozenSet<string> Headings = Names("h1 h2 h3 h4 h5 h6");

    /// <summary>Inside SVG or MathML, where HTML starts again.</summary>
    public static readonly FrozenSet<string> IntegrationPoints = Names("foreignobject desc title mi mo mn ms mtext annotation-xml");

    const string DefaultScopeNames = "applet caption html table td th marquee object template mi mo mn ms mtext annotation-xml foreignobject desc title";
    public static readonly FrozenSet<string> DefaultScope = Names(DefaultScopeNames);
    public static readonly FrozenSet<string> ListItemScope = Names(DefaultScopeNames + " ol ul");
    public static readonly FrozenSet<string> ButtonScope = Names(DefaultScopeNames + " button");
    public static readonly FrozenSet<string> TableScope = Names("html table template");

    public static FrozenSet<string> ScopeOf(string endTag) => endTag switch
    {
        "li" => ListItemScope,
        "p" => ButtonScope,
        "caption" or "table" or "tbody" or "td" or "tfoot" or "th" or "thead" or "tr" => TableScope,
        _ => DefaultScope,
    };

    public static readonly FrozenSet<string> ClosesParagraph = Names(
        "address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer header hgroup main menu nav ol p search " +
        "section summary ul h1 h2 h3 h4 h5 h6 pre listing form plaintext table hr xmp li dd dt");

    public static readonly FrozenSet<string> InHead = Names("base basefont bgsound link meta noframes noscript script style template title");
    public static readonly FrozenSet<string> ClosesCell = Names("td th tr tbody thead tfoot caption col colgroup");
    public static readonly FrozenSet<string> ClosesRow = Names("tr tbody thead tfoot caption col colgroup");
    public static readonly FrozenSet<string> ClosesSection = Names("tbody thead tfoot caption col colgroup");

    /// <summary>Their tags break the text, as a selection across them reads: a quote spanning two paragraphs has a line break where they meet.</summary>
    public static readonly FrozenSet<string> Breaks = Names(
        "address article aside blockquote body br caption center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 " +
        "header hgroup hr html legend li main menu nav ol optgroup option p pre search section summary table tbody td tfoot th thead tr ul");

    static FrozenSet<string> Names(string spaceSeparated) => spaceSeparated.Split(' ').ToFrozenSet(StringComparer.Ordinal);
}

/// <summary>An element's text as the page shows it, roughly, every char remembering the source it came from.</summary>
sealed class RenderedText
{
    const int LongestEntity = 32;
    static readonly SearchValues<char> HexDigits = SearchValues.Create("0123456789abcdefABCDEF");
    static readonly SearchValues<char> Alphanumerics = SearchValues.Create("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ");

    readonly StringBuilder text = new();
    readonly List<(int Start, int End)> sources = [];

    public static RenderedText Of(string source, int start, int end)
    {
        var slice = source[start..end];
        var tokens = new HtmlTokenizer(slice);
        var rendered = new RenderedText();
        while (tokens.Next(foreign: false) is { } token)
        {
            if (token.Kind == TokenKind.Text)
                rendered.AddText(slice, token.Start, token.End, start);
            else if (token.Kind is TokenKind.StartTag or TokenKind.EndTag && HtmlNames.Breaks.Contains(token.Name))
                rendered.Add(' ', start + token.Start, start + token.End);
            if (token.Kind == TokenKind.StartTag && HtmlNames.RawText.Contains(token.Name))
                tokens.SkipRawText(token.Name);
        }
        return rendered;
    }

    /// <summary>
    /// The quote's source range, whitespace collapsed on both sides; failing that, matched again with no whitespace and no case at all,
    /// as a CSS display or text-transform can make a selection read otherwise than the source.
    /// </summary>
    public (int Start, int End)? Find(string quote, string prefix, string suffix)
    {
        var shown = text.ToString();
        var needle = Collapsed(quote).Trim(' ');
        if (BestOccurrence(shown, needle, Collapsed(prefix), Collapsed(suffix)) is int at)
            return (sources[at].Start, sources[at + needle.Length - 1].End);
        var kept = Enumerable.Range(0, shown.Length).Where(i => shown[i] != ' ').ToArray();
        var bare = new string([.. kept.Select(i => char.ToLowerInvariant(shown[i]))]);
        var bareNeedle = Bare(quote);
        if (BestOccurrence(bare, bareNeedle, Bare(prefix), Bare(suffix)) is int bareAt)
            return (sources[kept[bareAt]].Start, sources[kept[bareAt + bareNeedle.Length - 1]].End);
        return null;
    }

    static int? BestOccurrence(string haystack, string needle, string prefix, string suffix)
    {
        if (needle.Length == 0)
            return null;
        int? best = null;
        var bestScore = -1;
        for (var at = haystack.IndexOf(needle, StringComparison.Ordinal); at >= 0; at = haystack.IndexOf(needle, at + 1, StringComparison.Ordinal))
        {
            var score = CommonSuffixLength(haystack.AsSpan(0, at).TrimEnd(' '), prefix.AsSpan().TrimEnd(' '))
                + haystack.AsSpan(at + needle.Length).TrimStart(' ').CommonPrefixLength(suffix.AsSpan().TrimStart(' '));
            if (score > bestScore)
                (best, bestScore) = (at, score);
        }
        return best;
    }

    static int CommonSuffixLength(ReadOnlySpan<char> a, ReadOnlySpan<char> b)
    {
        var n = 0;
        while (n < a.Length && n < b.Length && a[^(n + 1)] == b[^(n + 1)])
            n++;
        return n;
    }

    static string Collapsed(string value)
    {
        var collapsed = new StringBuilder(value.Length);
        foreach (var c in value)
            if (!char.IsWhiteSpace(c))
                collapsed.Append(c);
            else if (collapsed.Length == 0 || collapsed[^1] != ' ')
                collapsed.Append(' ');
        return collapsed.ToString();
    }

    static string Bare(string value) => new([.. value.Where(c => !char.IsWhiteSpace(c)).Select(char.ToLowerInvariant)]);

    void AddText(string slice, int from, int to, int offset)
    {
        for (var i = from; i < to;)
        {
            var entityLength = slice[i] == '&' ? EntityLength(slice, i, to) : 0;
            if (entityLength > 0)
            {
                foreach (var c in WebUtility.HtmlDecode(slice.Substring(i, entityLength)))
                    Add(c, offset + i, offset + i + entityLength);
                i += entityLength;
            }
            else
            {
                Add(slice[i], offset + i, offset + i + 1);
                i++;
            }
        }
    }

    /// <summary>The length of a named or numeric character reference at <paramref name="at"/> that decodes, its <c>;</c> included; 0 for a plain <c>&amp;</c>.</summary>
    static int EntityLength(string slice, int at, int to)
    {
        var semicolon = slice.IndexOf(';', at + 1, Math.Min(to - at - 1, LongestEntity));
        if (semicolon < 0)
            return 0;
        var body = slice.AsSpan(at + 1, semicolon - at - 1);
        var wellFormed = body switch
        {
            ['#', 'x' or 'X', .. var hex] => hex.Length > 0 && !hex.ContainsAnyExcept(HexDigits),
            ['#', .. var digits] => digits.Length > 0 && !digits.ContainsAnyExceptInRange('0', '9'),
            _ => body.Length > 0 && !body.ContainsAnyExcept(Alphanumerics),
        };
        var reference = slice[at..(semicolon + 1)];
        return wellFormed && WebUtility.HtmlDecode(reference) != reference ? reference.Length : 0;
    }

    void Add(char c, int start, int end)
    {
        if (char.IsWhiteSpace(c))
        {
            if (text.Length == 0 || text[^1] == ' ')
                return;
            c = ' ';
        }
        text.Append(c);
        sources.Add((start, end));
    }
}
