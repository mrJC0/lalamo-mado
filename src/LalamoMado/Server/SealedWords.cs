using System.Globalization;
using System.Text.RegularExpressions;
using LalamoMado.Markdown;
using Markdig.Syntax;

namespace LalamoMado.Server;

/// <param name="Lines">1-based, both markers included: <c>"16-18"</c>.</param>
/// <param name="State"><see cref="SealedBlocks.Ok"/>, <see cref="SealedBlocks.Broken"/>, <see cref="SealedBlocks.Unhashed"/> or <see cref="SealedBlocks.Unclosed"/>.</param>
public sealed record Seal(string Id, string? Flavour, string Lines, string State);

/// <param name="Source">The whole file as it is to be written.</param>
/// <param name="Words">The words as sealed, without the quote's <c>&gt; </c>.</param>
public sealed record SealWrite(string Source, string Id, string Flavour, string Words, string Hash, int Start, int End);

public sealed class SealRefusal(string message) : Exception(message);

public static class SealFlavours
{
    public const string Exact = "exact";
    public const string Fixed = "fixed";

    public static readonly string[] All = [Exact, Fixed];
}

/// <summary>
/// The reviewer's sealed words in a file (plan 29): found and checked for <c>verify</c>, and written by the server alone —
/// new words after a block, blocks sealed as they stand, a block's words said anew.
/// </summary>
public static partial class SealedWords
{
    public static IReadOnlyList<Seal> Find(string source) =>
        [.. MarkdownRendering.Parse(source).Descendants<SealedContainer>().Select(seal =>
            new Seal(seal.Id, seal.Flavour, $"{seal.Line + 1}-{(seal.ClosingLine ?? seal.Line) + 1}", seal.State))];

    public static bool IsIntact(Seal seal) => seal.State is SealedBlocks.Ok or SealedBlocks.Unhashed;

    /// <summary>Whose words, how they came, and when, as the opening marker says it.</summary>
    public static string Provenance(string how, DateOnly on) => $"the reviewer's own words, {how} {on.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}";

    /// <summary>New words as a block of their own after the top-level block holding <paramref name="after"/>; at the end of the file when null.</summary>
    /// <param name="idsTaken">Ids the ledger already holds, deleted blocks' among them, so a new block never takes over another's history.</param>
    public static SealWrite SealNew(string source, int? after, string words, string flavour, string provenance, IEnumerable<string>? idsTaken = null)
    {
        words = Trimmed(words);
        if (words.Length == 0)
            throw new SealRefusal("There are no words to seal.");
        var newline = NewlineOf(source);
        var at = after is { } offset && TopLevelBlockAround(source, offset) is { } block ? LineEndAt(source, block.Span.End) : source.TrimEnd().Length;
        var id = NextId(source, idsTaken);
        var sealedBlock = BlockText(id, flavour, provenance, words, newline);
        var rest = source[at..];
        var gap = rest.Length == 0 || rest.TrimStart(' ', '\t').StartsWith(newline + newline, StringComparison.Ordinal) || rest.Trim().Length == 0 ? "" : newline;
        var start = at + 2 * newline.Length;
        var written = source[..at] + newline + newline + sealedBlock + gap + rest;
        if (rest.Length == 0)
            written += newline;
        return new(written, id, flavour, words, SealedBlocks.HashOf(words), start, start + sealedBlock.Length);
    }

    /// <summary>
    /// The top-level blocks the range touches, sealed exactly as they stand: wrapped in markers, made a quote where they were not one.
    /// A block marked by hand without a hash gets its flavour and hash; one already sealed is left alone.
    /// </summary>
    public static SealWrite SealStanding(string source, int start, int end, string provenance, IEnumerable<string>? idsTaken = null)
    {
        var touched = TopLevelBlocksTouching(source, start, end);
        if (touched.Count == 0)
            throw new SealRefusal("No block there to seal.");
        if (touched is [SealedContainer seal])
            return seal.State switch
            {
                SealedBlocks.Unhashed => Rewritten(source, seal, WordsOf(source, seal), seal.Flavour ?? SealFlavours.Exact, seal.Provenance),
                SealedBlocks.Ok => throw new SealRefusal($"{seal.Id} is sealed already."),
                _ => throw new SealRefusal($"{seal.Id} changed since it was sealed: put it back with ↶, or say it anew with ✏️."),
            };
        if (touched.OfType<SealedContainer>().FirstOrDefault() is { } inside)
            throw new SealRefusal($"{inside.Id} is sealed already; seal the blocks around it one by one.");
        var newline = NewlineOf(source);
        var (from, to) = (LineStartAt(source, touched[0].Span.Start), LineEndAt(source, touched[^1].Span.End));
        var standing = source[from..to];
        var words = Trimmed(touched is [QuoteBlock] ? Unquoted(standing) : standing);
        var id = NextId(source, idsTaken);
        var sealedBlock = BlockText(id, SealFlavours.Exact, provenance, words, newline, quoted: touched is [QuoteBlock] ? standing : null);
        return new(source[..from] + sealedBlock + source[to..], id, SealFlavours.Exact, words, SealedBlocks.HashOf(words), from, from + sealedBlock.Length);
    }

    /// <summary>Each intact sealed block's words: sealed and matching its hash, or marked by hand without one.</summary>
    public static IReadOnlyDictionary<string, string> IntactWords(string source) =>
        MarkdownRendering.Parse(source).Descendants<SealedContainer>()
            .Where(seal => seal.ClosingLine is not null && seal.State is SealedBlocks.Ok or SealedBlocks.Unhashed)
            .GroupBy(seal => seal.Id)
            .ToDictionary(group => group.Key, group => WordsOf(source, group.First()));

    /// <summary>
    /// The sealed words <paramref name="after"/> changes or drops against what they should be, and any block it shows broken.
    /// The words compare as the hash does, so a re-wrap passes; a block moved with its words untouched changes nothing.
    /// </summary>
    public static IReadOnlyList<SealChange> Changes(IReadOnlyDictionary<string, string> shouldBe, string after)
    {
        var sealsNow = MarkdownRendering.Parse(after).Descendants<SealedContainer>().GroupBy(seal => seal.Id).ToDictionary(group => group.Key, group => group.First());
        var changes = new List<SealChange>();
        foreach (var (id, words) in shouldBe)
        {
            if (!sealsNow.TryGetValue(id, out var seal))
            {
                changes.Add(new(id, null, SealChangeKinds.Missing, words, null));
                continue;
            }
            var wordsNow = seal.ClosingLine is null ? null : WordsOf(after, seal);
            if (seal.State is SealedBlocks.Broken or SealedBlocks.Unclosed || wordsNow is null || SealedBlocks.Normalize(wordsNow) != SealedBlocks.Normalize(words))
                changes.Add(new(id, LinesOf(seal), SealChangeKinds.Changed, words, wordsNow));
        }
        foreach (var (id, seal) in sealsNow)
            if (!shouldBe.ContainsKey(id) && seal.State is SealedBlocks.Broken or SealedBlocks.Unclosed)
                changes.Add(new(id, LinesOf(seal), SealChangeKinds.Changed, null, seal.ClosingLine is null ? null : WordsOf(after, seal)));
        return changes;
    }

    /// <summary>What an edit from <paramref name="before"/> to <paramref name="after"/> does to the sealed words, as a separate run's edits are checked.</summary>
    public static IReadOnlyList<SealChange> ChangesBetween(string before, string after) => Changes(IntactWords(before), after);

    /// <summary>A block changed since it was sealed, its words put back as sealed; the marker keeps its provenance.</summary>
    public static SealWrite Restore(string source, string id, string words, string flavour)
    {
        var seal = MarkdownRendering.Parse(source).Descendants<SealedContainer>().FirstOrDefault(candidate => candidate.Id == id && candidate.ClosingLine is not null)
            ?? throw new SealRefusal($"No sealed block {id} with both its markers in the file.");
        return Rewritten(source, seal, words, flavour, seal.Provenance);
    }

    static string LinesOf(SealedContainer seal) => $"{seal.Line + 1}-{(seal.ClosingLine ?? seal.Line) + 1}";

    /// <summary>A sealed block taken out of the file by the reviewer, with the blank line that set it apart.</summary>
    public static SealWrite Unseal(string source, string id)
    {
        var seal = MarkdownRendering.Parse(source).Descendants<SealedContainer>().FirstOrDefault(candidate => candidate.Id == id && candidate.ClosingLine is not null)
            ?? throw new SealRefusal($"No sealed block {id} in the file.");
        var newline = NewlineOf(source);
        var words = WordsOf(source, seal);
        var (from, to) = (LineStartAt(source, seal.Span.Start), LineEndAt(source, seal.Span.End));
        var (before, after) = (source[..from], source[to..]);
        for (var lineBreaks = 0; lineBreaks < 2 && after.StartsWith(newline, StringComparison.Ordinal); lineBreaks++)
            after = after[newline.Length..];
        if (after.Length == 0)
            before = before.TrimEnd() + newline;
        return new(before + after, seal.Id, seal.Flavour ?? SealFlavours.Exact, words, SealedBlocks.HashOf(words), from, from);
    }

    /// <summary>The sealed block a range falls in, when it falls in exactly one, with its words.</summary>
    public static (Seal Seal, string Words)? SealedAt(string source, int start, int end)
    {
        return TopLevelBlocksTouching(source, start, end) is [SealedContainer { ClosingLine: { } closingLine } seal]
            ? (new Seal(seal.Id, seal.Flavour, $"{seal.Line + 1}-{closingLine + 1}", seal.State), WordsOf(source, seal))
            : null;
    }

    /// <summary>A sealed block's words said anew by the reviewer, and sealed again; its id stays.</summary>
    public static SealWrite Reseal(string source, string id, string words, string? flavour, string provenance)
    {
        var seal = MarkdownRendering.Parse(source).Descendants<SealedContainer>().FirstOrDefault(candidate => candidate.Id == id && candidate.ClosingLine is not null)
            ?? throw new SealRefusal($"No sealed block {id} in the file.");
        words = Trimmed(words);
        if (words.Length == 0)
            throw new SealRefusal("There are no words to seal; deleting a sealed block is done in the file.");
        return Rewritten(source, seal, words, flavour ?? seal.Flavour ?? SealFlavours.Exact, provenance);
    }

    static SealWrite Rewritten(string source, SealedContainer seal, string words, string flavour, string provenance)
    {
        var newline = NewlineOf(source);
        var (from, to) = (LineStartAt(source, seal.Span.Start), LineEndAt(source, seal.Span.End));
        var sealedBlock = BlockText(seal.Id, flavour, provenance, words, newline);
        return new(source[..from] + sealedBlock + source[to..], seal.Id, flavour, words, SealedBlocks.HashOf(words), from, from + sealedBlock.Length);
    }

    /// <summary>The words between a block's markers as the reviewer reads them: no quote prefixes, the lines as written.</summary>
    /// <summary>A sealed block as it stands in the file, its markers included; null when the file has no such block with both markers.</summary>
    public static string? BlockOf(string source, string id)
    {
        var seal = MarkdownRendering.Parse(source).Descendants<SealedContainer>().FirstOrDefault(candidate => candidate.Id == id && candidate.ClosingLine is not null);
        return seal is null ? null : source[LineStartAt(source, seal.Span.Start)..LineEndAt(source, seal.Span.End)];
    }

    /// <summary>A block written afresh from words the ledger kept, for one gone from the file before the server saw it.</summary>
    public static string BlockFrom(string id, string words, string flavour, DateOnly sealedOn) =>
        BlockText(id, flavour, Provenance("sealed", sealedOn), words, "\n");

    public static string WordsOf(string source, string id) =>
        MarkdownRendering.Parse(source).Descendants<SealedContainer>().FirstOrDefault(seal => seal.Id == id && seal.ClosingLine is not null) is { } seal
            ? WordsOf(source, seal)
            : throw new SealRefusal($"No sealed block {id} in the file.");

    static string WordsOf(string source, SealedContainer seal)
    {
        var closingLineStart = LineStartAt(source, seal.Span.End);
        return Trimmed(Unquoted(source[Math.Min(seal.WordsStart, closingLineStart)..closingLineStart]));
    }

    /// <param name="quoted">The block's lines as they already stand, kept byte for byte when they were a quote.</param>
    static string BlockText(string id, string flavour, string provenance, string words, string newline, string? quoted = null)
    {
        var body = quoted?.TrimEnd('\r', '\n') ?? string.Join(newline, words.Split('\n').Select(line => line.Length == 0 ? ">" : "> " + line));
        return $"<!-- 🔏 sealed {id} {flavour} · {provenance} · do not edit; comment beside it · sha256:{SealedBlocks.HashOf(words)} -->{newline}{body}{newline}<!-- /sealed {id} -->";
    }

    static string NextId(string source, IEnumerable<string>? idsTaken) =>
        $"s{AnyIdInUse().Matches(source).Select(used => used.Groups["n"].Value).Concat((idsTaken ?? []).Select(id => LedgerId().Match(id)).Where(match => match.Success).Select(match => match.Groups["n"].Value))
            .Select(number => int.Parse(number, CultureInfo.InvariantCulture)).DefaultIfEmpty(0).Max() + 1}";

    // An empty range, a stamp's or a caret's, still touches the block it sits in.
    static List<Block> TopLevelBlocksTouching(string source, int start, int end) =>
        [.. MarkdownRendering.Parse(source).Where(block => !block.Span.IsEmpty && block.Span.Start < Math.Max(end, start + 1) && block.Span.End >= start)];

    static Block? TopLevelBlockAround(string source, int offset)
    {
        var at = Math.Clamp(offset - 1, 0, Math.Max(0, source.Length - 1));
        var blocks = MarkdownRendering.Parse(source).Where(block => !block.Span.IsEmpty).ToList();
        return blocks.LastOrDefault(block => block.Span.Start <= at) ?? blocks.FirstOrDefault();
    }

    static string Trimmed(string words) => string.Join("\n", words.Replace("\r\n", "\n").Split('\n').Select(line => line.TrimEnd())).Trim('\n', ' ', '\t');

    static string Unquoted(string quoted) => QuotePrefix().Replace(quoted.Replace("\r\n", "\n"), "");

    static string NewlineOf(string source) => source.Contains("\r\n", StringComparison.Ordinal) ? "\r\n" : "\n";

    static int LineStartAt(string source, int offset) => offset <= 0 ? 0 : source.LastIndexOf('\n', Math.Min(offset, source.Length) - 1) + 1;

    static int LineEndAt(string source, int offset)
    {
        var newline = source.IndexOf('\n', Math.Min(offset, source.Length));
        var end = newline < 0 ? source.Length : newline;
        return end > 0 && source[end - 1] == '\r' ? end - 1 : end;
    }

    [GeneratedRegex(@"sealed\s+s(?<n>\d+)\b")]
    private static partial Regex AnyIdInUse();

    [GeneratedRegex(@"^s(?<n>\d+)$")]
    private static partial Regex LedgerId();

    [GeneratedRegex(@"^ {0,3}>[ ]?", RegexOptions.Multiline)]
    private static partial Regex QuotePrefix();
}
