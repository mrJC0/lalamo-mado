using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace LalamoMado.Server;

/// <summary>
/// The repo's emoji and colour as <c>/setup-repo-icon</c> keeps them, so review windows from several repos tell apart at a glance.
/// The emoji is the repo's, shared through git; the colour is the reviewer's, in their registry of repos.
/// </summary>
public static partial class RepoIdentity
{
    public const string RegistryFileName = "repo-registry.json";

    public static (string? Icon, string? Color) Of(string documentPath) =>
        GitRoot.Of(documentPath) is { } root ? (IconOf(root), ColorOf(root)) : (null, null);

    // The user-global harness keeps its icon outside rules/, where it would load into every project.
    static string? IconOf(string root)
    {
        var userGlobal = Path.GetFullPath(CommentLabels.ClaudeHome);
        string[] candidates = SamePath(root, userGlobal)
            ? [Path.Combine(userGlobal, "repo-icon.md")]
            : [Path.Combine(root, ".claude", "rules", "repo-icon.md"), Path.Combine(root, ".claude", "repo-icon.md")];
        foreach (var file in candidates)
        {
            try
            {
                if (FirstEmoji(File.ReadAllText(file)) is { } icon)
                    return icon;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
            }
        }
        return null;
    }

    static string? ColorOf(string root)
    {
        try
        {
            var registry = JsonNode.Parse(File.ReadAllText(Path.Combine(CommentLabels.ClaudeHome, RegistryFileName)))?["repos"]?.AsObject();
            var entry = registry?.FirstOrDefault(repo => SamePath(repo.Key, root)).Value;
            return entry?["color"]?.GetValue<string>() is { } color && HexColor().IsMatch(color) ? color.ToLowerInvariant() : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Text.Json.JsonException or InvalidOperationException or FormatException)
        {
            return null;
        }
    }

    /// <summary>The first emoji with what joins it: a variation selector, a skin tone, a zero-width joiner and the emoji after it.</summary>
    public static string? FirstEmoji(string text)
    {
        var runes = text.EnumerateRunes().ToList();
        var start = runes.FindIndex(IsPictographic);
        if (start < 0)
            return null;
        var emoji = new StringBuilder(runes[start].ToString());
        for (var at = start + 1; at < runes.Count; at++)
        {
            if (runes[at].Value is VariationSelector or >= 0x1F3FB and <= 0x1F3FF)
                emoji.Append(runes[at].ToString());
            else if (runes[at].Value == ZeroWidthJoiner && at + 1 < runes.Count && IsPictographic(runes[at + 1]))
                emoji.Append(runes[at].ToString()).Append(runes[++at].ToString());
            else
                break;
        }
        return emoji.ToString();
    }

    const int VariationSelector = 0xFE0F;
    const int ZeroWidthJoiner = 0x200D;

    // .NET's regex has no Extended_Pictographic: symbols in the emoji blocks stand in for it.
    static bool IsPictographic(Rune rune) =>
        Rune.GetUnicodeCategory(rune) == System.Globalization.UnicodeCategory.OtherSymbol
        && rune.Value is >= 0x1F000 or (>= 0x2190 and <= 0x2BFF) or 0x00A9 or 0x00AE;

    static bool SamePath(string a, string b) =>
        string.Equals(Path.GetFullPath(a).TrimEnd('\\', '/'), Path.GetFullPath(b).TrimEnd('\\', '/'),
            OperatingSystem.IsWindows() || OperatingSystem.IsMacOS() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal);

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex HexColor();
}
