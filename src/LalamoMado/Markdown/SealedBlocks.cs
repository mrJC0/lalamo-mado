using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Markdig;
using Markdig.Parsers;
using Markdig.Renderers;
using Markdig.Renderers.Html;
using Markdig.Syntax;

namespace LalamoMado.Markdown;

/// <summary>
/// The reviewer's own words between two comment markers on lines of their own (plan 29):
/// <c>&lt;!-- 🔏 sealed s1 exact · who and when · do not edit; comment beside it · sha256:… --&gt;</c>, the words as a blockquote, <c>&lt;!-- /sealed s1 --&gt;</c>.
/// The hash covers the words, not the layout: a formatter re-wrapping the lines breaks nothing, while a changed word or comma does.
/// </summary>
public static partial class SealedBlocks
{
    public const string Ok = "ok";
    public const string Broken = "broken";
    public const string Unhashed = "unhashed";
    public const string Unclosed = "unclosed";
    const int WrittenHashLength = 16;

    /// <summary>Unicode NFC, the quote's <c>&gt; </c> dropped, every run of whitespace one space.</summary>
    public static string Normalize(string quoted) =>
        Whitespace().Replace(QuotePrefix().Replace(quoted, "").Normalize(NormalizationForm.FormC), " ").Trim();

    /// <summary>The hash an opening marker carries for these words.</summary>
    public static string HashOf(string quoted) => FullHashOf(quoted)[..WrittenHashLength];

    static string FullHashOf(string quoted) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(Normalize(quoted))));

    internal static string StateOf(string? writtenHash, string quoted) =>
        writtenHash is null ? Unhashed
        : FullHashOf(quoted).StartsWith(writtenHash, StringComparison.Ordinal) ? Ok
        : Broken;

    [GeneratedRegex(@"^ {0,3}<!--\s*🔏\s*sealed\s+(?<id>[\w-]+)(?:\s+(?<flavour>exact|fixed))?(?<rest>(?:\s*·.*?)?)\s*-->\s*$")]
    internal static partial Regex OpeningMarker();

    [GeneratedRegex(@"^ {0,3}<!--\s*/sealed\s+(?<id>[\w-]+)\s*-->\s*$")]
    internal static partial Regex ClosingMarker();

    [GeneratedRegex(@"sha256:(?<hash>[0-9a-f]{16,64})\b")]
    internal static partial Regex WrittenHash();

    [GeneratedRegex(@"^ {0,3}>[ ]?", RegexOptions.Multiline)]
    private static partial Regex QuotePrefix();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();

    [GeneratedRegex(@"\b(?<how>dictated|typed|sealed|rephrased)(?<chat> from the chat)?\b\D*?(?<date>\d{4}-\d{2}-\d{2})")]
    internal static partial Regex WhenSaid();
}

/// <summary>A sealed block as parsed: its words are its children, the markers are gone.</summary>
public sealed class SealedContainer(BlockParser parser) : ContainerBlock(parser)
{
    public required string Id { get; init; }
    /// <summary><c>exact</c> (Word for word), <c>fixed</c> (In my words), or null on a block marked by hand without one.</summary>
    public string? Flavour { get; init; }
    /// <summary>Whose words and when, as the opening marker says it.</summary>
    public string Provenance { get; init; } = "";
    public string? WrittenHash { get; init; }
    /// <summary>Where the words start in the source: just past the opening marker's line.</summary>
    public int WordsStart { get; init; }
    /// <summary>0-based, as <see cref="Block.Line"/>; null while no closing marker was found.</summary>
    public int? ClosingLine { get; private set; }
    public string State { get; private set; } = SealedBlocks.Unclosed;

    internal void CloseAt(int line, string words)
    {
        ClosingLine = line;
        State = SealedBlocks.StateOf(WrittenHash, words);
    }
}

sealed class SealedBlockParser : BlockParser
{
    public SealedBlockParser() => OpeningCharacters = ['<'];

    public override BlockState TryOpen(BlockProcessor processor)
    {
        if (processor.IsCodeIndent)
            return BlockState.None;
        var marker = SealedBlocks.OpeningMarker().Match(processor.Line.ToString());
        if (!marker.Success)
            return BlockState.None;
        var markerParts = marker.Groups["rest"].Value.Split('·', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        processor.NewBlocks.Push(new SealedContainer(this)
        {
            Id = marker.Groups["id"].Value,
            Flavour = marker.Groups["flavour"].Success ? marker.Groups["flavour"].Value : null,
            Provenance = markerParts.FirstOrDefault(part => !part.StartsWith("do not edit", StringComparison.OrdinalIgnoreCase) && !part.StartsWith("sha256:", StringComparison.Ordinal)) ?? "",
            WrittenHash = SealedBlocks.WrittenHash().Match(marker.Groups["rest"].Value) is { Success: true } hash ? hash.Groups["hash"].Value : null,
            WordsStart = processor.Line.End + 1,
            Column = processor.Column,
            Line = processor.LineIndex,
            Span = new SourceSpan(processor.Start, processor.Line.End),
        });
        return BlockState.ContinueDiscard;
    }

    // The closing marker is matched here, before the quote inside sees the line: it would otherwise take it as a lazy continuation of its paragraph.
    public override BlockState TryContinue(BlockProcessor processor, Block block)
    {
        var seal = (SealedContainer)block;
        var marker = SealedBlocks.ClosingMarker().Match(processor.Line.ToString());
        if (!marker.Success || marker.Groups["id"].Value != seal.Id)
            return BlockState.Continue;
        var source = processor.Line.Text;
        seal.CloseAt(processor.LineIndex, source[Math.Min(seal.WordsStart, processor.Line.Start)..processor.Line.Start]);
        seal.UpdateSpanEnd(processor.Line.End);
        return BlockState.BreakDiscard;
    }
}

/// <summary>The markers never show: one block with a caption above the words, its id and hash only on hover.</summary>
sealed class SealedBlockRenderer : HtmlObjectRenderer<SealedContainer>
{
    static readonly Dictionary<string, (string Name, string Meaning)> Flavours = new()
    {
        ["exact"] = ("Word for word", "Word for word: only misheard words were fixed, each with your OK."),
        ["fixed"] = ("In my words", "In my words: what dictation broke was mended, each fix with your OK."),
    };

    protected override void Write(HtmlRenderer renderer, SealedContainer seal)
    {
        renderer.EnsureLine();
        if (seal.State == SealedBlocks.Unclosed)
        {
            WriteCaption(renderer, $"🔏 Sealed words {seal.Id} · the closing marker is missing",
                $"No <!-- /sealed {seal.Id} --> follows, so these words cannot be told from the rest of the document. Add it on a line of its own after the words.", "unclosed");
            renderer.WriteChildren(seal);
            return;
        }
        renderer.Write("<div class=\"sealed\" data-state=\"").Write(seal.State).Write("\" data-seal=\"").WriteEscape(seal.Id).Write('"').WriteAttributes(seal).WriteLine(">");
        var (caption, hover) = Describe(seal);
        WriteCaption(renderer, caption, hover, null);
        renderer.WriteChildren(seal);
        renderer.WriteLine("</div>");
    }

    static (string Caption, string Hover) Describe(SealedContainer seal)
    {
        var flavour = seal.Flavour is { } key && Flavours.TryGetValue(key, out var known) ? known : (Name: "Sealed", Meaning: "");
        var hoverLines = new List<string>();
        string caption;
        switch (seal.State)
        {
            case SealedBlocks.Broken:
                caption = $"🔏 Changed since you sealed it · {flavour.Name}";
                hoverLines.Add("These words no longer match the hash they were sealed with: they were changed since.");
                break;
            case SealedBlocks.Unhashed:
                caption = "🔏 Marked by hand · nothing checks it yet";
                hoverLines.Add("Marked as the reviewer's own words by hand, before sealing was built: with no hash, nothing checks them yet.");
                break;
            default:
                caption = WhenSaid(seal.Provenance) is { } when ? $"🔏 {flavour.Name} · {when}" : $"🔏 {flavour.Name}";
                hoverLines.Add("The reviewer's own words, sealed: the agent quotes them and comments beside them, and never edits them.");
                break;
        }
        if (flavour.Meaning.Length > 0)
            hoverLines.Add(flavour.Meaning);
        if (seal.Provenance.Length > 0)
            hoverLines.Add($"Sealed {seal.Id}: {seal.Provenance}.");
        if (seal.WrittenHash is { } hash)
            hoverLines.Add($"sha256:{hash}");
        return (caption, string.Join("\n", hoverLines));
    }

    static string? WhenSaid(string provenance)
    {
        var said = SealedBlocks.WhenSaid().Match(provenance);
        if (!said.Success || !DateOnly.TryParseExact(said.Groups["date"].Value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            return null;
        var how = said.Groups["chat"].Success ? "sealed from the chat" : said.Groups["how"].Value;
        return $"{how} {date.ToString("d MMM", CultureInfo.InvariantCulture)}";
    }

    // The caption is drawn from data-caption by CSS: text nodes in the document would be indexed and quoted as if they stood in the file.
    static void WriteCaption(HtmlRenderer renderer, string caption, string hover, string? variant)
    {
        renderer.Write("<div class=\"sealed-caption").Write(variant is null ? "" : " " + variant).Write("\" data-caption=\"").WriteEscape(caption)
            .Write("\" title=\"").WriteEscape(hover).WriteLine("\"></div>");
    }
}

public sealed class SealedBlocksExtension : IMarkdownExtension
{
    public void Setup(MarkdownPipelineBuilder pipeline)
    {
        if (!pipeline.BlockParsers.Contains<SealedBlockParser>())
            pipeline.BlockParsers.Insert(0, new SealedBlockParser());
    }

    public void Setup(MarkdownPipeline pipeline, IMarkdownRenderer renderer)
    {
        if (renderer is HtmlRenderer html && !html.ObjectRenderers.Contains<SealedBlockRenderer>())
            html.ObjectRenderers.Insert(0, new SealedBlockRenderer());
    }
}
