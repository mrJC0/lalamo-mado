using LalamoMado.Markdown;
using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class SealedBlocksTests
{
    const string Words = "> The tour stays optional and short: nobody reads manuals.";

    static string Sealed(string words, string? hash, string flavour = " fixed", string id = "s3") =>
        $"Before.\n\n<!-- 🔏 sealed {id}{flavour} · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it{(hash is null ? "" : $" · sha256:{hash}")} -->\n{words}\n<!-- /sealed {id} -->\n\nAfter.\n";

    [Fact]
    public void A_formatter_rewrapping_the_quote_keeps_the_hash()
    {
        var rewrapped = "> The tour stays optional\n>   and short:\n> nobody reads manuals.  ";

        Assert.Equal(SealedBlocks.HashOf(Words), SealedBlocks.HashOf(rewrapped));
    }

    [Theory]
    [InlineData("> The tour stays optional and short; nobody reads manuals.")]
    [InlineData("> The tour stays optional and short: nobody reads the manuals.")]
    [InlineData("> the tour stays optional and short: nobody reads manuals.")]
    public void A_changed_comma_word_or_letter_changes_the_hash(string changed)
    {
        Assert.NotEqual(SealedBlocks.HashOf(Words), SealedBlocks.HashOf(changed));
    }

    [Fact]
    public void Composed_and_decomposed_letters_hash_alike()
    {
        Assert.Equal(SealedBlocks.HashOf("> Příliš žluťoučký"), SealedBlocks.HashOf("> Příliš žluťoučký".Normalize(System.Text.NormalizationForm.FormD)));
    }

    [Fact]
    public void Words_matching_their_hash_are_ok_and_changed_ones_broken()
    {
        var hash = SealedBlocks.HashOf(Words);

        Assert.Equal(new Seal("s3", "fixed", "3-5", SealedBlocks.Ok), SealedWords.Find(Sealed(Words, hash)).Single());
        Assert.Equal(SealedBlocks.Broken, SealedWords.Find(Sealed(Words.Replace("short", "brief"), hash)).Single().State);
    }

    [Fact]
    public void A_block_marked_by_hand_without_a_hash_is_unhashed_and_counts_as_intact()
    {
        var seal = SealedWords.Find(Sealed(Words, null, flavour: "")).Single();

        Assert.Equal(new Seal("s3", null, "3-5", SealedBlocks.Unhashed), seal);
        Assert.True(SealedWords.IsIntact(seal));
    }

    [Fact]
    public void A_missing_closing_marker_is_reported_and_the_rest_still_renders()
    {
        var source = Sealed(Words, SealedBlocks.HashOf(Words)).Replace("<!-- /sealed s3 -->\n", "");

        var seal = SealedWords.Find(source).Single();
        var html = MarkdownRendering.ToAnnotatableHtml(source);

        Assert.Equal(SealedBlocks.Unclosed, seal.State);
        Assert.False(SealedWords.IsIntact(seal));
        Assert.Contains("the closing marker is missing", html);
        Assert.DoesNotContain("class=\"sealed\"", html);
        Assert.Contains("After.</p>", html);
    }

    [Fact]
    public void A_marker_inside_a_code_fence_is_an_example_not_a_seal()
    {
        var source = "```markdown\n" + Sealed(Words, "0000000000000000") + "```\n";

        Assert.Empty(SealedWords.Find(source));
    }

    [Fact]
    public void The_page_gets_one_block_with_a_caption_and_never_the_markers()
    {
        var html = MarkdownRendering.ToAnnotatableHtml(Sealed(Words, SealedBlocks.HashOf(Words), flavour: " exact"));

        Assert.Contains("<div class=\"sealed\" data-state=\"ok\"", html);
        Assert.Contains("data-caption=\"🔏 Word for word · dictated 9 Dec\"", html);
        Assert.DoesNotContain("&lt;!--", html);
        Assert.DoesNotContain("/sealed", html);
        Assert.Matches("<blockquote data-src-start=\"\\d+\"", html);
    }

    [Fact]
    public void The_closing_marker_is_not_swallowed_by_the_quote_as_a_lazy_continuation()
    {
        var html = MarkdownRendering.ToAnnotatableHtml(Sealed(Words, SealedBlocks.HashOf(Words)));

        var quote = html[html.IndexOf("<blockquote", StringComparison.Ordinal)..html.IndexOf("</blockquote>", StringComparison.Ordinal)];
        Assert.EndsWith("nobody reads manuals.</p>\n", quote);
    }

    [Fact]
    public void A_broken_block_says_so_in_its_caption()
    {
        var html = MarkdownRendering.ToAnnotatableHtml(Sealed(Words, "0123456789abcdef"));

        Assert.Contains("data-state=\"broken\"", html);
        Assert.Contains("Changed since you sealed it", html);
    }
}
