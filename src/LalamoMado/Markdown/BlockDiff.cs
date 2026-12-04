using System.Text.RegularExpressions;
using Markdig.Extensions.Tables;
using Markdig.Syntax;

namespace LalamoMado.Markdown;

public static class ChangeKinds
{
    public const string Added = "added";
    public const string Changed = "changed";
    public const string Removed = "removed";
}

/// <param name="SrcStart">Offset into the new source; a removal is a point (<c>SrcStart == SrcEnd</c>) before the block that now follows it.</param>
/// <param name="Before">The old markdown of a changed block, or of the removed blocks.</param>
/// <param name="Words">A changed block word by word, when it is short enough to compare so.</param>
public sealed record BlockChange(string Kind, int SrcStart, int SrcEnd, string? Before = null, WordRun[]? Words = null);

/// <param name="RestoredStart">Where the whole lines of the blocks put back now start in the file; they run to <paramref name="RestoredEnd"/>, empty for an addition taken out.</param>
/// <param name="PutBack">Those lines, trimmed; the separators around them are left out.</param>
/// <param name="TakenOut">The whole lines of the new blocks that gave way, trimmed; empty for a removal put back.</param>
public sealed record UndoneSplice(string Source, int RestoredStart, int RestoredEnd, string PutBack, string TakenOut);

/// <summary>
/// Which blocks changed between two versions of a document: the page marks where, the left pane shows what each said before.
/// The unit is a leaf block — paragraph, heading, code block, thematic break — or a table row; lists and quotes are not units, their leaves are.
/// </summary>
public static partial class BlockDiff
{
    const double SameBlockSimilarity = 0.5;
    const double SameKindSimilarity = 0.25;
    const long MaxComparisons = 4_000_000;

    readonly record struct Unit(int Start, int End, string Text, string Key, string Kind);

    /// <summary>A change with the units it covers in each version, by index: none on one side for an addition or a removal, which then sits before the unit at that index.</summary>
    readonly record struct Diffed(BlockChange Change, int OldFrom, int OldTo, int NewFrom, int NewTo);

    public static BlockChange[] Between(string before, string after) =>
        [.. Diff(Units(before), Units(after), after.Length).Select(diffed => diffed.Change)];

    /// <summary>
    /// Puts one change back as it was, with no AI in the path: the stretch between its neighbouring blocks in the new version
    /// gives way to the same stretch of the old one, separators and list markers included, so a change on its own comes back byte for byte.
    /// </summary>
    public static UndoneSplice Undo(string before, string after, int changeIndex)
    {
        var (old, now) = (Units(before), Units(after));
        var undone = Diff(old, now, after.Length)[changeIndex];
        var newStart = undone.NewFrom > 0 ? now[undone.NewFrom - 1].End : 0;
        var newEnd = undone.NewTo < now.Count ? now[undone.NewTo].Start : after.Length;
        var oldStart = undone.OldFrom > 0 ? old[undone.OldFrom - 1].End : 0;
        var oldEnd = undone.OldTo < old.Count ? old[undone.OldTo].Start : before.Length;
        var stretch = before[oldStart..oldEnd];
        var source = after[..newStart] + stretch + after[newEnd..];
        var (restoredStart, restoredEnd) = undone.OldTo > undone.OldFrom
            ? LineSpan(source, newStart + old[undone.OldFrom].Start - oldStart, newStart + old[undone.OldTo - 1].End - oldStart)
            : (newStart + stretch.Length - stretch.TrimStart().Length, newStart + stretch.Length - stretch.TrimStart().Length);
        var (takenStart, takenEnd) = undone.NewTo > undone.NewFrom ? LineSpan(after, now[undone.NewFrom].Start, now[undone.NewTo - 1].End) : (0, 0);
        return new(source, restoredStart, restoredEnd, source[restoredStart..restoredEnd].Trim(), after[takenStart..takenEnd].Trim());
    }

    static List<Diffed> Diff(List<Unit> old, List<Unit> now, int afterLength)
    {
        var changes = new List<Diffed>();
        var (oldAt, newAt) = (0, 0);
        foreach (var (oldSurvivor, newSurvivor) in Survivors(old, now).Append((old.Count, now.Count)))
        {
            AddHunkChanges(old[oldAt..oldSurvivor], now[newAt..newSurvivor], oldAt, newAt, newSurvivor < now.Count ? now[newSurvivor].Start : afterLength, changes);
            (oldAt, newAt) = (oldSurvivor + 1, newSurvivor + 1);
        }
        return changes;
    }

    // Inside a hunk the old and new blocks first pair up in order by shared words: a pair is one edited block.
    static void AddHunkChanges(List<Unit> old, List<Unit> now, int oldBase, int newBase, int nextSurvivorStart, List<Diffed> changes)
    {
        var (oldAt, newAt) = (0, 0);
        foreach (var (oldEdit, newEdit) in WordSimilarPairs(old, now).Append((old.Count, now.Count)))
        {
            var gapEnd = newEdit < now.Count ? now[newEdit].Start : nextSurvivorStart;
            AddGapChanges(old[oldAt..oldEdit], now[newAt..newEdit], oldBase + oldAt, newBase + newAt, gapEnd, changes);
            if (newEdit < now.Count)
                changes.Add(Edited(old[oldEdit], now[newEdit], oldBase + oldEdit, newBase + newEdit));
            (oldAt, newAt) = (oldEdit + 1, newEdit + 1);
        }
    }

    static Diffed Edited(Unit old, Unit now, int oldIndex, int newIndex) =>
        new(new(ChangeKinds.Changed, now.Start, now.End, old.Text, WordDiff.Between(old.Text, now.Text)), oldIndex, oldIndex + 1, newIndex, newIndex + 1);

    static List<(int Old, int New)> WordSimilarPairs(List<Unit> old, List<Unit> now)
    {
        var pairs = new List<(int, int)>();
        var oldAt = 0;
        for (var newAt = 0; newAt < now.Count; newAt++)
        {
            var match = old.FindIndex(oldAt, candidate => IsEditOf(candidate, now[newAt]));
            if (match < 0)
                continue;
            pairs.Add((match, newAt));
            oldAt = match + 1;
        }
        return pairs;
    }

    // What the word pass left unpaired may still be a block rewritten in place — a translation shares no words.
    // Same-kind blocks are aligned in order to pair as many as possible, then to maximize total similarity; ties pair early.
    static void AddGapChanges(List<Unit> old, List<Unit> now, int oldBase, int newBase, int gapEnd, List<Diffed> changes)
    {
        var best = new (int Pairs, double Similarity)[old.Count + 1, now.Count + 1];
        for (var i = old.Count - 1; i >= 0; i--)
            for (var j = now.Count - 1; j >= 0; j--)
                best[i, j] = Max(ScoreIfPaired(old, now, i, j, best), Max(best[i + 1, j], best[i, j + 1]));

        var removed = new List<Unit>();
        var removedFrom = oldBase;
        var (oldAt, newAt) = (0, 0);
        while (newAt < now.Count)
        {
            if (oldAt < old.Count && best[oldAt, newAt] == ScoreIfPaired(old, now, oldAt, newAt, best))
            {
                FlushRemoved(removed, removedFrom, now[newAt].Start, newBase + newAt, changes);
                changes.Add(Edited(old[oldAt], now[newAt], oldBase + oldAt, newBase + newAt));
                (oldAt, newAt) = (oldAt + 1, newAt + 1);
            }
            else if (oldAt < old.Count && best[oldAt, newAt] == best[oldAt + 1, newAt])
            {
                if (removed.Count == 0)
                    removedFrom = oldBase + oldAt;
                removed.Add(old[oldAt++]);
            }
            else
            {
                FlushRemoved(removed, removedFrom, now[newAt].Start, newBase + newAt, changes);
                changes.Add(new(new(ChangeKinds.Added, now[newAt].Start, now[newAt].End), oldBase + oldAt, oldBase + oldAt, newBase + newAt, newBase + newAt + 1));
                newAt++;
            }
        }
        if (removed.Count == 0)
            removedFrom = oldBase + oldAt;
        removed.AddRange(old[oldAt..]);
        FlushRemoved(removed, removedFrom, gapEnd, newBase + now.Count, changes);
    }

    static (int Pairs, double Similarity) ScoreIfPaired(List<Unit> old, List<Unit> now, int i, int j, (int Pairs, double Similarity)[,] best) =>
        old[i].Kind == now[j].Kind
            ? (best[i + 1, j + 1].Pairs + 1, best[i + 1, j + 1].Similarity + Similarity(old[i].Key, now[j].Key))
            : (-1, 0);

    static (int Pairs, double Similarity) Max((int Pairs, double Similarity) a, (int Pairs, double Similarity) b) =>
        a.Pairs != b.Pairs ? (a.Pairs > b.Pairs ? a : b) : (a.Similarity >= b.Similarity ? a : b);

    // Blocks of one kind (a heading of the same level, a table row) still pair when a short rewrite kept only a few words.
    static bool IsEditOf(Unit old, Unit now)
    {
        var similarity = Similarity(old.Key, now.Key);
        return similarity >= SameBlockSimilarity || old.Kind == now.Kind && similarity >= SameKindSimilarity;
    }

    /// <param name="nextNewIndex">The new unit the removal sits before; past the last one at the end.</param>
    static void FlushRemoved(List<Unit> removed, int oldFrom, int at, int nextNewIndex, List<Diffed> changes)
    {
        if (removed.Count == 0)
            return;
        changes.Add(new(new(ChangeKinds.Removed, at, at, string.Join("\n\n", removed.Select(unit => unit.Text))), oldFrom, oldFrom + removed.Count, nextNewIndex, nextNewIndex));
        removed.Clear();
    }

    /// <returns>index pairs of the blocks that stayed the same, in order (a longest common subsequence).</returns>
    static List<(int Old, int New)> Survivors(List<Unit> old, List<Unit> now)
    {
        var prefix = 0;
        while (prefix < old.Count && prefix < now.Count && old[prefix].Key == now[prefix].Key)
            prefix++;
        var suffix = 0;
        while (suffix < old.Count - prefix && suffix < now.Count - prefix && old[^(suffix + 1)].Key == now[^(suffix + 1)].Key)
            suffix++;

        var matches = Enumerable.Range(0, prefix).Select(i => (i, i)).ToList();
        var (oldCount, newCount) = (old.Count - prefix - suffix, now.Count - prefix - suffix);
        if ((long)oldCount * newCount <= MaxComparisons)
            matches.AddRange(CommonSubsequence(old.GetRange(prefix, oldCount), now.GetRange(prefix, newCount)).Select(pair => (pair.Old + prefix, pair.New + prefix)));
        matches.AddRange(Enumerable.Range(0, suffix).Select(i => (old.Count - suffix + i, now.Count - suffix + i)));
        return matches;
    }

    static IEnumerable<(int Old, int New)> CommonSubsequence(List<Unit> old, List<Unit> now)
    {
        var longest = new int[old.Count + 1, now.Count + 1];
        for (var i = old.Count - 1; i >= 0; i--)
            for (var j = now.Count - 1; j >= 0; j--)
                longest[i, j] = old[i].Key == now[j].Key ? longest[i + 1, j + 1] + 1 : Math.Max(longest[i + 1, j], longest[i, j + 1]);

        var (oldAt, newAt) = (0, 0);
        while (oldAt < old.Count && newAt < now.Count)
        {
            if (old[oldAt].Key == now[newAt].Key)
                yield return (oldAt++, newAt++);
            else if (longest[oldAt + 1, newAt] >= longest[oldAt, newAt + 1])
                oldAt++;
            else
                newAt++;
        }
    }

    static List<Unit> Units(string source)
    {
        var units = new List<Unit>();
        foreach (var block in MarkdownRendering.Parse(source).Descendants<Block>())
        {
            var isUnit = block is TableRow || block is LeafBlock and not LinkReferenceDefinition && !InTable(block);
            if (!isUnit || block.Span.IsEmpty)
                continue;
            var (start, end) = (block.Span.Start, block.Span.End + 1);
            var text = block is TableRow ? WholeLines(source, start, end) : source[start..end];
            units.Add(new(start, end, text.Trim(), KeyOf(block, text), KindOf(block)));
        }
        return units;
    }

    // A row's span leaves out its outer pipes, but the old text should read as the row did.
    static string WholeLines(string source, int start, int end)
    {
        var (lineStart, lineEnd) = LineSpan(source, start, end);
        return source[lineStart..lineEnd];
    }

    static (int Start, int End) LineSpan(string source, int start, int end)
    {
        var lineEnd = source.IndexOf('\n', end);
        return (start == 0 ? 0 : source.LastIndexOf('\n', start - 1) + 1, lineEnd < 0 ? source.Length : lineEnd);
    }

    static bool InTable(Block block)
    {
        for (var parent = block.Parent; parent is not null; parent = parent.Parent)
            if (parent is Table)
                return true;
        return false;
    }

    // A list item's paragraph is not the same kind as a top-level one, so positional pairing never swaps them.
    static string KindOf(Block block) =>
        block is HeadingBlock heading ? $"h{heading.Level}" : $"{block.GetType().Name} in {block.Parent?.GetType().Name}";

    // Code keeps its whitespace; prose compares as words, so a reflow is not a change.
    static string KeyOf(Block block, string text) =>
        block is CodeBlock
            ? TrailingSpaces().Replace(text.Replace("\r\n", "\n"), "")
            : Whitespace().Replace(QuoteMarkers().Replace(text, ""), " ").Trim();

    static double Similarity(string a, string b)
    {
        var (wordsA, wordsB) = (Words(a), Words(b));
        if (wordsA.Count == 0 || wordsB.Count == 0)
            return 0;
        return (double)wordsA.Intersect(wordsB).Count() / wordsA.Union(wordsB).Count();
    }

    static HashSet<string> Words(string text) =>
        Word().Matches(text).Select(match => match.Value.ToLowerInvariant()).ToHashSet();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();

    [GeneratedRegex(@"(?m)^[ \t]*(?:>[ \t]?)+")]
    private static partial Regex QuoteMarkers();

    [GeneratedRegex(@"(?m)[ \t]+$")]
    private static partial Regex TrailingSpaces();

    [GeneratedRegex(@"\w+")]
    private static partial Regex Word();
}
