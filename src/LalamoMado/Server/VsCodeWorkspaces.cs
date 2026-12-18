using System.Text.Json;

namespace LalamoMado.Server;

/// <summary>
/// The folders VS Code has opened as workspaces: it keeps a <c>workspace.json</c> per folder under <c>Code/User/workspaceStorage</c>,
/// naming it as a <c>file:</c> URI, <c>{"folder": "file:///s%3A/GitHub/mrJC0/lalamo-mado"}</c>.
/// </summary>
public static class VsCodeWorkspaces
{
    public static string DefaultStorage =>
        OperatingSystem.IsWindows() ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Code", "User", "workspaceStorage")
        : OperatingSystem.IsMacOS() ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Library", "Application Support", "Code", "User", "workspaceStorage")
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".config", "Code", "User", "workspaceStorage");

    public static bool Knows(string folder, string? storage = null)
    {
        var records = storage ?? DefaultStorage;
        if (!Directory.Exists(records))
            return false;
        var wanted = Path.TrimEndingDirectorySeparator(LongPath.Of(folder));
        foreach (var record in Directory.EnumerateDirectories(records).Select(entry => Path.Combine(entry, "workspace.json")).Where(File.Exists))
        {
            if (FolderOf(record) is { } opened && string.Equals(Path.TrimEndingDirectorySeparator(LongPath.Of(opened)), wanted, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }

    static string? FolderOf(string record)
    {
        try
        {
            using var json = JsonDocument.Parse(File.ReadAllText(record));
            if (!json.RootElement.TryGetProperty("folder", out var folder) || !Uri.TryCreate(folder.GetString(), UriKind.Absolute, out var uri) || !uri.IsFile)
                return null;
            // The escaped colon leaves .NET with /s:/GitHub/..., not a Windows path.
            var local = uri.LocalPath;
            return OperatingSystem.IsWindows() && local.Length > 2 && local[0] == '/' && local[2] == ':' ? local[1..].Replace('/', '\\') : local;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
            return null;
        }
    }
}
