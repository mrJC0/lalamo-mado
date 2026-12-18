namespace LalamoMado.Server;

/// <summary>
/// Claude's icon for a file in Claude Code's own folders (plan 34), taken at run time from the Claude Code extension installed for VS Code, the newest first.
/// The logo is Anthropic's trademark, so this public repo carries no copy; without the extension the page draws its own hourglass.
/// </summary>
public static class ClaudeIcon
{
    static readonly string[] ExtensionLogos =
    [
        "~/.vscode/extensions/anthropic.claude-code-*/resources/claude-logo.svg",
        "~/.vscode-insiders/extensions/anthropic.claude-code-*/resources/claude-logo.svg",
    ];

    public static string? Find(IEnumerable<string>? candidates = null) => ProgramLookup.First(candidates ?? ExtensionLogos);
}
