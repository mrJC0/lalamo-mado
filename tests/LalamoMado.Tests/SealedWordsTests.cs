using LalamoMado.Markdown;
using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class SealedWordsTests
{
    const string Plan = "# Plan\n\nThe export runs nightly.\n\nIt reads the replica.\n";
    static readonly string Dictated = SealedWords.Provenance("dictated", new DateOnly(2026, 12, 14));

    [Fact]
    public void New_words_land_after_the_block_they_were_said_on_and_check_ok()
    {
        var write = SealedWords.SealNew(Plan, Plan.IndexOf("nightly", StringComparison.Ordinal), "Keep it on the replica.\nAlways.", SealFlavours.Exact, Dictated);

        Assert.Equal("s1", write.Id);
        Assert.Equal(
            "# Plan\n\nThe export runs nightly.\n\n" +
            $"<!-- 🔏 sealed s1 exact · the reviewer's own words, dictated 2026-12-14 · do not edit; comment beside it · sha256:{SealedBlocks.HashOf("Keep it on the replica. Always.")} -->\n" +
            "> Keep it on the replica.\n> Always.\n<!-- /sealed s1 -->\n\nIt reads the replica.\n",
            write.Source);
        Assert.Equal(new Seal("s1", "exact", "5-8", SealedBlocks.Ok), SealedWords.Find(write.Source).Single());
        Assert.StartsWith("<!-- 🔏 sealed s1", write.Source[write.Start..write.End]);
    }

    [Fact]
    public void Without_a_place_the_words_go_to_the_end_and_the_file_keeps_its_line_endings()
    {
        var crlf = Plan.Replace("\n", "\r\n");

        var write = SealedWords.SealNew(crlf, null, "Last word.", SealFlavours.Fixed, Dictated);

        Assert.EndsWith("It reads the replica.\r\n\r\n<!-- 🔏 sealed s1 fixed", write.Source[..write.Source.IndexOf(" · the", StringComparison.Ordinal)]);
        Assert.EndsWith("> Last word.\r\n<!-- /sealed s1 -->\r\n", write.Source);
        Assert.Equal(SealedBlocks.Ok, SealedWords.Find(write.Source).Single().State);
    }

    [Fact]
    public void Ids_never_repeat_one_in_use_even_inside_a_code_fence()
    {
        var withExample = Plan + "\n```markdown\n<!-- 🔏 sealed s7 exact · example -->\n```\n";

        Assert.Equal("s8", SealedWords.SealNew(withExample, null, "More.", SealFlavours.Exact, Dictated).Id);
    }

    [Fact]
    public void A_block_sealed_as_it_stands_keeps_its_words_and_becomes_a_quote()
    {
        var at = Plan.IndexOf("It reads", StringComparison.Ordinal);

        var write = SealedWords.SealStanding(Plan, at, at + 5, Dictated);

        Assert.Contains("<!-- 🔏 sealed s1 exact", write.Source);
        Assert.Contains("> It reads the replica.\n<!-- /sealed s1 -->\n", write.Source);
        Assert.Equal("It reads the replica.", write.Words);
        Assert.Equal(SealedBlocks.Ok, SealedWords.Find(write.Source).Single().State);
    }

    [Fact]
    public void A_quote_sealed_as_it_stands_is_kept_byte_for_byte()
    {
        var source = "Intro.\n\n> Said once,\n>   wrapped oddly.\n\nAfter.\n";
        var at = source.IndexOf("Said", StringComparison.Ordinal);

        var write = SealedWords.SealStanding(source, at, at + 4, Dictated);

        Assert.Contains("\n> Said once,\n>   wrapped oddly.\n<!-- /sealed s1 -->", write.Source);
        Assert.Equal(SealedBlocks.Ok, SealedWords.Find(write.Source).Single().State);
    }

    [Fact]
    public void A_block_marked_by_hand_gets_its_flavour_and_hash_and_keeps_its_provenance()
    {
        var source = "<!-- 🔏 sealed s1 · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it -->\n> Raw, as said.\n<!-- /sealed s1 -->\n";

        var write = SealedWords.SealStanding(source, 70, 72, Dictated);

        Assert.StartsWith($"<!-- 🔏 sealed s1 exact · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it · sha256:{SealedBlocks.HashOf("Raw, as said.")} -->", write.Source);
        Assert.Equal(SealedBlocks.Ok, SealedWords.Find(write.Source).Single().State);
    }

    [Fact]
    public void Sealing_again_what_is_sealed_or_broken_is_refused()
    {
        var sealedOnce = SealedWords.SealNew(Plan, null, "Mine.", SealFlavours.Exact, Dictated).Source;
        var at = sealedOnce.IndexOf("> Mine.", StringComparison.Ordinal);

        Assert.Contains("sealed already", Assert.Throws<SealRefusal>(() => SealedWords.SealStanding(sealedOnce, at, at + 3, Dictated)).Message);
        Assert.Contains("changed since", Assert.Throws<SealRefusal>(() => SealedWords.SealStanding(sealedOnce.Replace("> Mine.", "> Yours."), at, at + 3, Dictated)).Message);
    }

    [Fact]
    public void Words_said_anew_are_sealed_again_under_the_same_id()
    {
        var first = SealedWords.SealNew(Plan, null, "Keep it short.", SealFlavours.Exact, Dictated);

        var again = SealedWords.Reseal(first.Source, "s1", "Keep it short and optional.", null, SealedWords.Provenance("rephrased", new DateOnly(2026, 12, 15)));

        Assert.Equal("Keep it short and optional.", SealedWords.WordsOf(again.Source, "s1"));
        Assert.Contains("· the reviewer's own words, rephrased 2026-12-15 ·", again.Source);
        Assert.Equal(new Seal("s1", "exact", "7-9", SealedBlocks.Ok), SealedWords.Find(again.Source).Single());
        Assert.Throws<SealRefusal>(() => SealedWords.Reseal(first.Source, "s9", "x", null, Dictated));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("The export runs nightly.")]
    public void A_deleted_block_leaves_the_file_as_it_was_before_it_was_sealed(string? after)
    {
        var sealedOnce = SealedWords.SealNew(Plan, after is null ? null : Plan.IndexOf(after, StringComparison.Ordinal), "Mine.", SealFlavours.Exact, Dictated);

        var deleted = SealedWords.Unseal(sealedOnce.Source, "s1");

        Assert.Equal(Plan, deleted.Source);
        Assert.Equal("Mine.", deleted.Words);
    }

    [Fact]
    public void Moving_or_rewrapping_a_sealed_block_changes_nothing()
    {
        var sealedOnce = SealedWords.SealNew(Plan, Plan.IndexOf("nightly", StringComparison.Ordinal), "Keep it on the replica, always.", SealFlavours.Exact, Dictated).Source;
        var block = sealedOnce[sealedOnce.IndexOf("<!--", StringComparison.Ordinal)..(sealedOnce.IndexOf("/sealed s1 -->", StringComparison.Ordinal) + "/sealed s1 -->".Length)];
        var moved = sealedOnce.Replace(block + "\n\n", "") + "\n" + block + "\n";
        var rewrapped = sealedOnce.Replace("> Keep it on the replica, always.", "> Keep it on the replica,\n> always.");

        Assert.Empty(SealedWords.ChangesBetween(sealedOnce, moved));
        Assert.Empty(SealedWords.ChangesBetween(sealedOnce, rewrapped));
    }

    [Fact]
    public void A_changed_or_missing_block_is_a_change_with_its_words_before_and_after()
    {
        var sealedOnce = SealedWords.SealNew(Plan, null, "Keep it short.", SealFlavours.Exact, Dictated).Source;

        Assert.Equal([new SealChange("s1", "7-9", SealChangeKinds.Changed, "Keep it short.", "Keep it long.")], SealedWords.ChangesBetween(sealedOnce, sealedOnce.Replace("short", "long")));
        Assert.Equal([new SealChange("s1", null, SealChangeKinds.Missing, "Keep it short.", null)], SealedWords.ChangesBetween(sealedOnce, Plan));
    }

    [Fact]
    public void A_recomputed_hash_still_differs_from_what_the_ledger_sealed()
    {
        var sealedOnce = SealedWords.SealNew(Plan, null, "Keep it short.", SealFlavours.Exact, Dictated);
        var recomputed = sealedOnce.Source.Replace("short", "long").Replace(sealedOnce.Hash, SealedBlocks.HashOf("Keep it long."));

        Assert.Equal(SealedBlocks.Ok, SealedWords.Find(recomputed).Single().State);
        Assert.Equal("Keep it long.", SealedWords.Changes(new Dictionary<string, string> { ["s1"] = "Keep it short." }, recomputed).Single().After);
    }

    [Fact]
    public void Words_put_back_from_the_ledger_check_ok_and_keep_the_markers_provenance()
    {
        var sealedOnce = SealedWords.SealNew(Plan, null, "Keep it short.", SealFlavours.Exact, Dictated);

        var restored = SealedWords.Restore(sealedOnce.Source.Replace("short", "long"), "s1", "Keep it short.", SealFlavours.Exact);

        Assert.Equal(sealedOnce.Source, restored.Source);
    }

    [Fact]
    public void A_block_as_it_stands_or_written_afresh_from_the_ledger_checks_ok_when_put_back()
    {
        var sealedOnce = SealedWords.SealNew(Plan, null, "Keep it short.", SealFlavours.Exact, Dictated);
        var block = SealedWords.BlockOf(sealedOnce.Source, "s1")!;

        Assert.StartsWith("<!-- 🔏 sealed s1 exact", block);
        Assert.EndsWith("> Keep it short.\n<!-- /sealed s1 -->", block);
        Assert.Equal(sealedOnce.Source, Plan + "\n" + block + "\n");
        var afresh = SealedWords.BlockFrom("s1", "Keep it short.", SealFlavours.Exact, new DateOnly(2026, 12, 14));
        Assert.Equal(SealedBlocks.Ok, SealedWords.Find(Plan + "\n" + afresh + "\n").Single().State);
        Assert.Null(SealedWords.BlockOf(Plan, "s1"));
    }

    [Fact]
    public void A_new_block_never_takes_an_id_the_ledger_holds()
    {
        Assert.Equal("s3", SealedWords.SealNew(Plan, null, "Again.", SealFlavours.Exact, Dictated, idsTaken: ["s1", "s2", "h1"]).Id);
    }

    [Fact]
    public void The_ledger_keeps_every_version_per_document_and_block()
    {
        var folder = Directory.CreateTempSubdirectory("edit-md-ledger-");
        try
        {
            var ledger = new SealLedger(folder.FullName);
            var at = DateTimeOffset.Parse("2026-12-14T16:00:00+01:00");
            ledger.Record("C:/docs/plan.md", "s1", new SealVersion("As said.", "aaaa", "exact", SealWays.Comment, at, SpokenRanges: [[0, 8]]));
            ledger.Record("C:/docs/plan.md", "s1", new SealVersion("Said anew.", "bbbb", "exact", SealWays.Rephrased, at.AddMinutes(5)));

            var versions = new SealLedger(folder.FullName).All("C:/docs/plan.md")["s1"];

            Assert.Equal(["As said.", "Said anew."], versions.Select(version => version.Words));
            Assert.Equal([0, 8], versions[0].SpokenRanges![0]);
            Assert.Empty(ledger.All("C:/docs/other.md"));
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}
