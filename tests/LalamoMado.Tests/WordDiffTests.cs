using LalamoMado.Markdown;

namespace LalamoMado.Tests;

public class WordDiffTests
{
    static string Read(WordRun[]? runs) => string.Join(" | ", runs!.Select(run => $"{run.Op[0]}:{run.Text}"));

    [Fact]
    public void One_replaced_word_reads_as_removed_then_added() =>
        Assert.Equal("s:The export runs | r:nightly | a:hourly | s:on the replica.", Read(WordDiff.Between("The export runs nightly on the replica.", "The export runs hourly on the replica.")));

    [Fact]
    public void Inserted_and_dropped_words_stand_alone() =>
        Assert.Equal("s:Keep the | a:old | s:XML export | r:for now", Read(WordDiff.Between("Keep the XML export for now", "Keep the old XML export")));

    [Fact]
    public void A_reflow_is_all_the_same() =>
        Assert.Equal("s:runs once per night.", Read(WordDiff.Between("runs once\nper   night.", "runs once per night.")));

    [Fact]
    public void A_block_too_long_to_compare_has_no_word_runs()
    {
        var long1 = string.Join(" ", Enumerable.Range(0, 600).Select(i => $"a{i}"));
        var long2 = string.Join(" ", Enumerable.Range(0, 600).Select(i => $"b{i}"));
        Assert.Null(WordDiff.Between(long1, long2));
    }

    [Fact]
    public void A_changed_block_carries_its_words()
    {
        var change = Assert.Single(BlockDiff.Between("# Plan\n\nThe export runs nightly.\n", "# Plan\n\nThe export runs hourly.\n"));
        Assert.Equal("s:The export runs | r:nightly. | a:hourly.", Read(change.Words));
    }
}
