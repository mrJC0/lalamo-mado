namespace LalamoMado.Server;

/// <summary>
/// Claude Code's own folders (plan 34), as code.claude.com/docs/en/claude-directory and /env-vars give them:
/// the user's, <c>CLAUDE_CONFIG_DIR</c> else <c>~/.claude</c>; and the temp folder the sessions' scratchpads sit in,
/// <c>CLAUDE_CODE_TMPDIR</c> else the system's, plus <c>claude</c> on Windows or <c>claude-&lt;uid&gt;</c> elsewhere.
/// The layout beneath the temp folder is not documented, so anything in it counts.
/// </summary>
public static class ClaudeFolders
{
    public const string Config = "config";
    public const string Temp = "temp";

    static string DefaultTempBase =>
        Environment.GetEnvironmentVariable("CLAUDE_CODE_TMPDIR") is { Length: > 0 } configured ? configured
        : OperatingSystem.IsMacOS() ? "/private/tmp"
        : Path.GetTempPath();

    /// <param name="config">The user's Claude folder; null for this PC's.</param>
    /// <param name="tempBase">What Claude Code appends its temp folder to; null for this PC's.</param>
    public static (string Folder, string Kind)? Of(string path, string? config = null, string? tempBase = null)
    {
        var full = LongPath.Of(path);
        var home = LongPath.Of(config ?? CommentLabels.ClaudeHome);
        if (DocumentPlace.Within(home, full))
            return (home, Config);
        var temp = LongPath.Of(tempBase ?? DefaultTempBase);
        if (OperatingSystem.IsWindows())
            return Path.Combine(temp, "claude") is var claudeTemp && DocumentPlace.Within(claudeTemp, full) ? (claudeTemp, Temp) : null;
        if (!DocumentPlace.Within(temp, full))
            return null;
        var first = Path.GetRelativePath(temp, full).Split(Path.DirectorySeparatorChar)[0];
        return first.Length > "claude-".Length && first.StartsWith("claude-") && first["claude-".Length..].All(char.IsAsciiDigit) ? (Path.Combine(temp, first), Temp) : null;
    }
}
