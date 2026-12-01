using System.Text.Json;
using System.Text.RegularExpressions;

namespace LalamoMado.Server;

/// <param name="Arguments">One command line, with <c>{path}</c> and <c>{folder}</c>; the program parses it, never a shell.
/// One template, not a list, as Explorer needs <c>/select,"path"</c> exactly so.</param>
public sealed record Opener(string Program, string Arguments);

/// <param name="Reveal">Shows a file selected in its folder: the document's own path, and a file that would run if opened.</param>
/// <param name="Extensions">A program per extension, as <c>.log</c>, in place of the system's default app.</param>
public sealed record OpenerConfig(Opener? Folder = null, Opener? Reveal = null, Dictionary<string, Opener>? Extensions = null);

public static class OpenWays
{
    public const string Review = "review";
    public const string Folder = "folder";
    public const string Reveal = "reveal";
    public const string Program = "program";
    public const string Default = "default";
}

/// <param name="Opener">The program, for every way but a review and the system default.</param>
public sealed record OpenChoice(string Way, string Path, Opener? Opener);

public sealed class OpenRefusal(string message) : Exception(message);

/// <summary>
/// What the page opens by itself, by a fixed rule with no AI in the path (plan 22): an <c>.md</c> as a review, a folder in the file manager,
/// anything else in the program the config names for its extension, else the system's default app — except what would run.
/// Configs layer like the labels — shipped, user, repo — the more specific winning per key; the files are re-read on every open.
/// </summary>
public sealed class Openers(string userPath, Action<string, string>? start = null, Action<string>? openWithSystemDefault = null)
{
    public const string FileName = "openers.json";

    public static string DefaultUserPath =>
        Environment.GetEnvironmentVariable("EDIT_MD_USER_OPENERS") is { Length: > 0 } custom ? custom : Path.Combine(BuildChannel.Current.UserFilesDirectory, FileName);

    // Opening these means running them, so the system's default never gets them.
    static readonly string[] Runnable = [".exe", ".com", ".bat", ".cmd", ".ps1", ".vbs", ".js", ".msi", ".lnk", ".scr"];
    // cmd.exe reads the command line of a .cmd or .bat program, where these are its syntax, not part of a path.
    static readonly char[] CmdSyntax = ['&', '|', '<', '>', '^', '%', '!'];
    static readonly Regex ShortName = new(@"[\\/][^\\/]{1,6}~\d+(\.[^\\/]{0,3})?([\\/]|$)");

    static OpenerConfig Shipped =>
        OperatingSystem.IsWindows() ? new(new("explorer.exe", "\"{path}\""), new("explorer.exe", "/select,\"{path}\""))
        : OperatingSystem.IsMacOS() ? new(new("open", "\"{path}\""), new("open", "-R \"{path}\""))
        : new(new("xdg-open", "\"{path}\""), new("xdg-open", "\"{folder}\""));

    public OpenerConfig For(string documentPath, List<string> problems)
    {
        var extensions = new Dictionary<string, Opener>(StringComparer.OrdinalIgnoreCase);
        var merged = Shipped with { Extensions = extensions };
        var repoFile = GitRoot.Of(documentPath) is { } root ? Path.Combine(root, ".claude", "edit-md", FileName) : null;
        foreach (var layer in new[] { Read(userPath, problems), repoFile is null ? null : Read(repoFile, problems) })
        {
            if (layer is null)
                continue;
            merged = merged with { Folder = layer.Folder ?? merged.Folder, Reveal = layer.Reveal ?? merged.Reveal };
            foreach (var (extension, opener) in layer.Extensions ?? [])
                extensions[extension.StartsWith('.') ? extension : $".{extension}"] = opener;
        }
        return merged;
    }

    /// <param name="target">A link as the document writes it, relative to its folder or absolute; null for the document itself, shown in its folder.</param>
    public OpenChoice Choose(string documentPath, string? target, List<string> problems)
    {
        var path = target is null ? documentPath : Resolve(documentPath, target);
        var config = For(documentPath, problems);
        if (Directory.Exists(path))
            return new(OpenWays.Folder, path, config.Folder);
        if (!File.Exists(path))
            throw new OpenRefusal($"Nothing on disk at {path}.");
        if (target is null)
            return new(OpenWays.Reveal, path, config.Reveal);
        var extension = Path.GetExtension(path).ToLowerInvariant();
        if (extension == ".md")
            return new(OpenWays.Review, path, null);
        if (config.Extensions!.TryGetValue(extension, out var opener))
            return new(OpenWays.Program, path, opener);
        return Runnable.Contains(extension) ? new(OpenWays.Reveal, path, config.Reveal) : new(OpenWays.Default, path, null);
    }

    public void Launch(OpenChoice choice)
    {
        if (choice.Way == OpenWays.Default)
        {
            (openWithSystemDefault ?? Detached.OpenWithSystemDefault)(choice.Path);
            return;
        }
        var opener = choice.Opener ?? throw new OpenRefusal($"No program is configured for {choice.Path}.");
        (start ?? Detached.Start)(opener.Program, CommandLine(opener, choice.Path));
    }

    public static string CommandLine(Opener opener, string path)
    {
        if (path.Contains('"'))
            throw new OpenRefusal($"A path with a double quote cannot go into a command line: {path}");
        if (Path.GetExtension(opener.Program).ToLowerInvariant() is ".cmd" or ".bat" && path.IndexOfAny(CmdSyntax) >= 0)
            throw new OpenRefusal($"{opener.Program} runs through cmd.exe, which would read {string.Join(" ", CmdSyntax)} in the path as its own: {path}");
        return opener.Arguments.Replace("{path}", path).Replace("{folder}", Path.GetDirectoryName(path) ?? path);
    }

    /// <summary>A link is URL-encoded and may carry an anchor; a short 8.3 name would make Explorer open the wrong folder.</summary>
    static string Resolve(string documentPath, string target)
    {
        var link = target.Split('#', '?')[0];
        var local = Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.IsFile ? uri.LocalPath : Uri.UnescapeDataString(link);
        var path = Path.TrimEndingDirectorySeparator(Path.GetFullPath(Path.IsPathRooted(local) ? local : Path.Combine(Path.GetDirectoryName(documentPath)!, local)));
        if (ShortName.IsMatch(path))
            throw new OpenRefusal($"A short 8.3 name in the path would open the wrong place: {path}");
        return path;
    }

    static OpenerConfig? Read(string path, List<string> problems)
    {
        if (!File.Exists(path))
            return null;
        try
        {
            return JsonSerializer.Deserialize<OpenerConfig>(File.ReadAllText(path), Wire.Json);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
            problems.Add($"{path}: {e.Message}");
            return null;
        }
    }
}
