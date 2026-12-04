using LalamoMado.Markdown;
using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class SelectionMarkdownTests : IDisposable
{
    const string Source = """
        # Plan

        The export runs **nightly** on the replica, see [the notes](notes.md).

        - Drop the FTP upload.
        - Keep the XML export.

        | Term | Count |
        |---|---:|
        | lorem | 12 |

        """;

    static string Of(string from, string to)
    {
        var start = Source.IndexOf(from, StringComparison.Ordinal);
        var end = Source.IndexOf(to, start, StringComparison.Ordinal) + to.Length;
        var (widenedStart, widenedEnd) = SelectionMarkdown.Widen(Source, start, end);
        return Source[widenedStart..widenedEnd];
    }

    [Fact]
    public void A_span_of_plain_words_is_exactly_those() => Assert.Equal("export runs", Of("export", "runs"));

    [Fact]
    public void Half_a_bold_word_brings_the_whole_bold() => Assert.Equal("export runs **nightly**", Of("export", "nigh"));

    [Fact]
    public void Part_of_a_link_brings_the_whole_link() => Assert.Equal("[the notes](notes.md)", Of("the no", "no"));

    [Fact]
    public void Across_list_items_the_whole_lines_come_with_their_markers() =>
        Assert.Equal("- Drop the FTP upload.\n- Keep the XML export.", Of("FTP", "Keep"));

    [Fact]
    public void Across_table_cells_the_whole_row_comes() => Assert.Equal("| lorem | 12 |", Of("lorem", "12"));

    readonly string folder = Directory.CreateTempSubdirectory("edit-md-selection-").FullName;

    public void Dispose() => Directory.Delete(folder, recursive: true);

    ReviewDocument Opened()
    {
        var plan = Path.Combine(folder, "plan.md");
        File.WriteAllText(plan, Source);
        var document = new ReviewDocument("d1", plan, new LastSeenVersions(Path.Combine(folder, "last-seen")));
        document.Load();
        return document;
    }

    [Fact]
    public void The_document_answers_a_selection_with_its_markdown_and_lines_and_whether_it_widened()
    {
        var document = Opened();
        var paragraph = Source.IndexOf("The export", StringComparison.Ordinal);
        var paragraphEnd = Source.IndexOf('\n', paragraph);

        var exact = document.SourceOf(new ClientAnchor("export runs", "The ", " nightly", 0, paragraph, paragraphEnd), "span");
        var cut = document.SourceOf(new ClientAnchor("export runs nigh", "The ", "tly", 0, paragraph, paragraphEnd), "span");

        Assert.Equal(new SelectionSource("export runs", "3", false), exact);
        Assert.Equal(new SelectionSource("export runs **nightly**", "3", true), cut);
    }

    [Fact]
    public void A_picked_block_is_its_whole_lines_and_not_called_widened()
    {
        var document = Opened();
        var item = Source.IndexOf("- Keep", StringComparison.Ordinal);
        var picked = document.SourceOf(new ClientAnchor("Keep the XML export.", "", "", 0, item, item + "- Keep the XML export.".Length), "block");
        Assert.Equal(new SelectionSource("- Keep the XML export.", "6", false), picked);
    }
}
