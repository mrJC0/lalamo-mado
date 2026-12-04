using System.Text.RegularExpressions;

namespace LalamoMado.Markdown;

public static class WordOps
{
    public const string Same = "same";
    public const string Added = "added";
    public const string Removed = "removed";
}

/// <param name="Op">One of <see cref="WordOps"/>.</param>
/// <param name="Text">Its words, one space apart.</param>
public sealed record WordRun(string Op, string Text);

/// <summary>
/// What changed inside an edited block, word by word: a longest common subsequence over its words.
/// Words compare as written, so a reflow changes nothing; a replaced word reads as removed, then added.
/// </summary>
public static partial class WordDiff
{
    const long MaxComparisons = 250_000;

    /// <returns>null when the block is too long to compare word by word: the card then shows the old and the new text.</returns>
    public static WordRun[]? Between(string before, string after)
    {
        var (old, now) = (Words(before), Words(after));
        if ((long)old.Length * now.Length > MaxComparisons)
            return null;
        var longest = new int[old.Length + 1, now.Length + 1];
        for (var i = old.Length - 1; i >= 0; i--)
            for (var j = now.Length - 1; j >= 0; j--)
                longest[i, j] = old[i] == now[j] ? longest[i + 1, j + 1] + 1 : Math.Max(longest[i + 1, j], longest[i, j + 1]);

        var runs = new List<WordRun>();
        var (oldAt, newAt) = (0, 0);
        while (oldAt < old.Length || newAt < now.Length)
        {
            if (oldAt < old.Length && newAt < now.Length && old[oldAt] == now[newAt])
            {
                Append(runs, WordOps.Same, old[oldAt++]);
                newAt++;
            }
            else if (newAt == now.Length || oldAt < old.Length && longest[oldAt + 1, newAt] >= longest[oldAt, newAt + 1])
                Append(runs, WordOps.Removed, old[oldAt++]);
            else
                Append(runs, WordOps.Added, now[newAt++]);
        }
        return [.. runs];
    }

    static void Append(List<WordRun> runs, string op, string word)
    {
        if (runs.Count > 0 && runs[^1].Op == op)
            runs[^1] = runs[^1] with { Text = $"{runs[^1].Text} {word}" };
        else
            runs.Add(new(op, word));
    }

    static string[] Words(string text) => Whitespace().Split(text.Trim()).Where(word => word.Length > 0).ToArray();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();
}
