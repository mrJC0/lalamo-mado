using LalamoMado.Markdown;

namespace LalamoMado.Tests;

public class BlockDiffUndoTests
{
    const string Before = """
        ---
        title: Plan
        ---
        # Plan

        The export runs once per night.

        - Drop the FTP upload.
        - Keep the XML export.
        - Mail the report.

        | Term | Count |
        |---|---:|
        | lorem | 12 |
        | dolor | 31 |
        | ipsum | 7 |

        ```csharp
        if (ready)
            Ship();
        ```

        Closing words.

        """;

    static string Edit(string from, string to) => Before.Replace(from, to);

    static string UndoOnly(string after)
    {
        Assert.Single(BlockDiff.Between(Before, after));
        return BlockDiff.Undo(Before, after, 0).Source;
    }

    [Theory]
    [InlineData("once per night.", "once per night, on the replica.")]
    [InlineData("# Plan", "# The plan")]
    [InlineData("- Keep the XML export.", "- Keep the XML export, signed.")]
    [InlineData("| dolor | 31 |", "| dolor | 32 |")]
    [InlineData("    Ship();", "    ShipNow();")]
    [InlineData("title: Plan", "title: The plan")]
    public void A_changed_block_comes_back_byte_for_byte(string from, string to) => Assert.Equal(Before, UndoOnly(Edit(from, to)));

    [Theory]
    [InlineData("The export runs once per night.\n", "The export runs once per night.\n\nA new paragraph.\n")]
    [InlineData("- Keep the XML export.\n", "- Keep the XML export.\n- Sign it.\n")]
    [InlineData("| dolor | 31 |\n", "| dolor | 31 |\n| sit | 5 |\n")]
    [InlineData("Closing words.\n", "Closing words.\n\nA last line.\n")]
    [InlineData("# Plan\n", "# Plan\n\nA first line.\n")]
    public void An_added_block_goes_again(string from, string to) => Assert.Equal(Before, UndoOnly(Edit(from, to)));

    [Theory]
    [InlineData("The export runs once per night.\n\n")]
    [InlineData("- Keep the XML export.\n")]
    [InlineData("| dolor | 31 |\n")]
    [InlineData("\nClosing words.\n")]
    public void A_removed_block_comes_back(string removed) => Assert.Equal(Before, UndoOnly(Edit(removed, "")));

    [Theory]
    [InlineData("- Keep the XML export.\n", "", "- Keep the XML export.", "", "9")]
    [InlineData("- Keep the XML export.\n", "- Keep the XML export.\n- Sign it.\n", "", "- Sign it.", "10")]
    [InlineData("| dolor | 31 |", "| dolor | 32 |", "| dolor | 31 |", "| dolor | 32 |", "15")]
    public void The_agent_hears_of_whole_lines_without_the_separators_around_them(string from, string to, string putBack, string takenOut, string restoredLine)
    {
        var undone = BlockDiff.Undo(Before, Edit(from, to), 0);
        Assert.Equal((putBack, takenOut), (undone.PutBack, undone.TakenOut));
        Assert.Equal(restoredLine, (undone.Source[..undone.RestoredStart].Count(c => c == '\n') + 1).ToString());
    }

    [Fact]
    public void Undoing_one_change_keeps_the_others()
    {
        var after = Edit("# Plan", "# The plan").Replace("Closing words.", "Last words, rewritten.");
        Assert.Equal(2, BlockDiff.Between(Before, after).Length);
        var undone = BlockDiff.Undo(Before, after, 1);
        Assert.Equal(Edit("# Plan", "# The plan"), undone.Source);
        Assert.Equal("Closing words.", undone.PutBack);
        Assert.Equal("Last words, rewritten.", undone.TakenOut);
        Assert.Equal("Closing words.", undone.Source[undone.RestoredStart..undone.RestoredEnd]);
    }
}
