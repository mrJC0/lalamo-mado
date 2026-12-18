using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace LalamoMado.Server;

/// <param name="Program">Candidates, the first found on this PC winning (<see cref="ProgramLookup"/>); one name alone may be written as a string.</param>
/// <param name="Arguments">One command line, with <c>{path}</c>, <c>{folder}</c>, <c>{line}</c>, <c>{column}</c>, <c>{sessionFolder}</c> and <c>{programDir}</c>;
/// the program parses it, never a shell. One template, not a list, as Explorer needs <c>/select,"path"</c> exactly so.</param>
public sealed record Opener([property: JsonConverter(typeof(OneOrMany))] string[] Program, string Arguments);

/// <param name="Reveal">Shows a file selected in its folder: the document's own path, and a file that would run if opened.</param>
/// <param name="Extensions">A program per extension, as <c>.log</c>, in place of the system's default app.</param>
/// <param name="Workspace">Opens the top bar's leading folder, the repo or the session's folder, in place of VS Code or the file manager.</param>
public sealed record OpenerConfig(Opener? Folder = null, Opener? Reveal = null, Dictionary<string, Opener>? Extensions = null, Opener? Workspace = null);

public static class OpenWays
{
    public const string Review = "review";
    public const string Folder = "folder";
    public const string Reveal = "reveal";
    public const string Program = "program";
    public const string Default = "default";
    public const string Workspace = "workspace";
}

/// <param name="Opener">The program, found on this PC, for every way but a review and the system default.</param>
/// <param name="Line">From a link's <c>#L20</c> or a path's <c>:20</c>; a program gets 1 when it is unknown.</param>
public sealed record OpenChoice(string Way, string Path, Opener? Opener, int? Line = null, int? Column = null);

public sealed class OpenRefusal(string message) : Exception(message);

/// <summary>
/// What the page opens by itself, by a fixed rule with no AI in the path (plan 22): an <c>.md</c> as a review, a folder in the file manager,
/// anything else in the program the config names for its extension, else the system's default app — except what would run.
/// Configs layer like the labels — shipped, user, repo — the more specific winning per key; the files are re-read on every open.
/// </summary>
/// <param name="sessionFolder">The folder <c>serve</c> started in, the session's VS Code workspace, for <c>{sessionFolder}</c>.</param>
/// <param name="vsCode">Where VS Code may be, the first found winning; <paramref name="vsCodeStorage"/> where it records the folders it opened.</param>
public sealed class Openers(string userPath, Action<string, string>? start = null, Action<string>? openWithSystemDefault = null, string? sessionFolder = null,
    string[]? vsCode = null, string? vsCodeStorage = null)
{
    public const string FileName = "openers.json";

    public static string DefaultUserPath =>
        Environment.GetEnvironmentVariable("EDIT_MD_USER_OPENERS") is { Length: > 0 } custom ? custom : Path.Combine(BuildChannel.Current.UserFilesDirectory, FileName);

    // Opening these means running them, so the system's default never gets them.
    static readonly string[] Runnable = [".exe", ".com", ".bat", ".cmd", ".ps1", ".vbs", ".js", ".msi", ".lnk", ".scr"];
    // cmd.exe reads the command line of a .cmd or .bat program, where these are its syntax, not part of a path.
    static readonly char[] CmdSyntax = ['&', '|', '<', '>', '^', '%', '!'];
    static readonly Regex ShortName = new(@"[\\/][^\\/]{1,6}~\d+(\.[^\\/]{0,3})?([\\/]|$)");
    static readonly Regex LineAnchor = new(@"^L(?<line>\d+)(?:C(?<column>\d+))?(?:-L\d+)?$");
    static readonly Regex LineSuffix = new(@"^(?<path>.+?)(?::(?<line>\d+)(?::(?<column>\d+))?|#L(?<line>\d+)(?:C(?<column>\d+))?(?:-L\d+)?)?$");

    static readonly string[] DefaultVsCode = ["code", @"%LOCALAPPDATA%\Programs\Microsoft VS Code\bin\code.cmd"];

    static OpenerConfig Shipped =>
        OperatingSystem.IsWindows() ? new(new(["explorer.exe"], "\"{path}\""), new(["explorer.exe"], "/select,\"{path}\""))
        : OperatingSystem.IsMacOS() ? new(new(["open"], "\"{path}\""), new(["open"], "-R \"{path}\""))
        : new(new(["xdg-open"], "\"{path}\""), new(["xdg-open"], "\"{folder}\""));

    public OpenerConfig For(string documentPath, List<string> problems)
    {
        var extensions = new Dictionary<string, Opener>(StringComparer.OrdinalIgnoreCase);
        var merged = Shipped with { Extensions = extensions };
        var repoFile = GitRoot.Of(documentPath) is { } root ? Path.Combine(root, ".claude", "edit-md", FileName) : null;
        foreach (var layer in new[] { Read(userPath, problems), repoFile is null ? null : Read(repoFile, problems) })
        {
            if (layer is null)
                continue;
            merged = merged with { Folder = layer.Folder ?? merged.Folder, Reveal = layer.Reveal ?? merged.Reveal, Workspace = layer.Workspace ?? merged.Workspace };
            foreach (var (extension, opener) in layer.Extensions ?? [])
                extensions[extension.StartsWith('.') ? extension : $".{extension}"] = opener;
        }
        return merged;
    }

    /// <param name="target">A link as the document writes it, relative to its folder or absolute; null for the document itself, shown in its folder.</param>
    /// <param name="reveal">Shows a file selected in its folder instead of opening it: Ctrl+click or Shift+click on a link.</param>
    public OpenChoice Choose(string documentPath, string? target, List<string> problems, bool reveal = false)
    {
        if (target is null)
            return Pick(documentPath, documentPath, null, null, reveal: true, problems);
        var (path, line, column) = Resolve(documentPath, target);
        return ChooseFile(documentPath, path, line, column, reveal, problems);
    }

    /// <summary>The top bar's file name (plan 34): the document in the program its extension names, else in VS Code in the session's window, else in the system's default app.</summary>
    public OpenChoice ChooseOwnFile(string documentPath, List<string> problems)
    {
        var config = For(documentPath, problems);
        if (config.Extensions!.TryGetValue(Path.GetExtension(documentPath), out var configured) && Found(configured, problems) is { } program)
            return new(OpenWays.Program, documentPath, program);
        if (ProgramLookup.First(vsCode ?? DefaultVsCode) is { } code)
            return new(OpenWays.Program, documentPath, new([code], "\"{sessionFolder}\" -g \"{path}\""));
        return new(OpenWays.Default, documentPath, null);
    }

    /// <summary>The top bar's leading folder (plan 34): the <c>workspace</c> entry's program, else VS Code for a folder it has opened before, which brings its window up, else the file manager.</summary>
    public OpenChoice ChooseWorkspace(string documentPath, string folder, List<string> problems)
    {
        var config = For(documentPath, problems);
        if (Found(config.Workspace, problems) is { } configured)
            return new(OpenWays.Workspace, folder, configured);
        if (VsCodeWorkspaces.Knows(folder, vsCodeStorage) && ProgramLookup.First(vsCode ?? DefaultVsCode) is { } code)
            return new(OpenWays.Workspace, folder, new([code], "\"{path}\""));
        return new(OpenWays.Folder, folder, Found(config.Folder, problems) ?? Shipped.Folder);
    }

    /// <param name="reveal">Shows a file selected in its folder instead of opening it.</param>
    public OpenChoice ChooseFile(string documentPath, string fullPath, int? line, int? column, bool reveal, List<string> problems)
    {
        if (ShortName.IsMatch(fullPath))
            throw new OpenRefusal($"A short 8.3 name in the path would open the wrong place: {fullPath}");
        return Pick(documentPath, fullPath, line, column, reveal, problems);
    }

    OpenChoice Pick(string documentPath, string path, int? line, int? column, bool reveal, List<string> problems)
    {
        var config = For(documentPath, problems);
        if (Directory.Exists(path))
            return new(OpenWays.Folder, path, Found(config.Folder, problems) ?? Shipped.Folder);
        if (!File.Exists(path))
            throw new OpenRefusal($"Nothing on disk at {path}.");
        var revealer = Found(config.Reveal, problems) ?? Shipped.Reveal;
        if (reveal)
            return new(OpenWays.Reveal, path, revealer);
        var extension = Path.GetExtension(path).ToLowerInvariant();
        if (extension == ".md")
            return new(OpenWays.Review, path, null);
        if (config.Extensions!.TryGetValue(extension, out var configured) && Found(configured, problems) is { } program)
            return new(OpenWays.Program, path, program, line, column);
        return Runnable.Contains(extension) ? new(OpenWays.Reveal, path, revealer) : new(OpenWays.Default, path, null);
    }

    /// <summary>A path as the agent names it, <c>RunPlan.cs:20:5</c> or <c>RunPlan.cs#L20</c>, split from its line and column.</summary>
    public static (string Path, int? Line, int? Column) SplitLine(string named)
    {
        var match = LineSuffix.Match(named.Trim());
        return (match.Groups["path"].Value, Number(match.Groups["line"]), Number(match.Groups["column"]));
    }

    static int? Number(Group group) => group.Success && int.TryParse(group.Value, out var number) && number > 0 ? number : null;

    /// <summary>Only the configured program, found on this PC; a config naming none that is installed falls back to the usual way, said in a problem.</summary>
    static Opener? Found(Opener? configured, List<string> problems)
    {
        if (configured is null)
            return null;
        if (ProgramLookup.First(configured.Program) is { } program)
            return configured with { Program = [program] };
        problems.Add($"None of {string.Join(", ", configured.Program)} is on this PC.");
        return null;
    }

    public void Launch(OpenChoice choice)
    {
        if (choice.Way == OpenWays.Default)
        {
            (openWithSystemDefault ?? Detached.OpenWithSystemDefault)(choice.Path);
            return;
        }
        var opener = choice.Opener ?? throw new OpenRefusal($"No program is configured for {choice.Path}.");
        (start ?? Detached.Start)(opener.Program[0], CommandLine(opener, choice.Path, choice.Line, choice.Column, sessionFolder));
    }

    public static string CommandLine(Opener opener, string path, int? line = null, int? column = null, string? sessionFolder = null)
    {
        var program = opener.Program[0];
        var folder = Path.GetDirectoryName(path) ?? path;
        var session = sessionFolder ?? folder;
        foreach (var value in opener.Arguments.Contains("{sessionFolder}") ? [path, session] : new[] { path })
        {
            if (value.Contains('"'))
                throw new OpenRefusal($"A path with a double quote cannot go into a command line: {value}");
            if (Path.GetExtension(program).ToLowerInvariant() is ".cmd" or ".bat" && value.IndexOfAny(CmdSyntax) >= 0)
                throw new OpenRefusal($"{program} runs through cmd.exe, which would read {string.Join(" ", CmdSyntax)} in the path as its own: {value}");
        }
        return opener.Arguments
            .Replace("{path}", path)
            .Replace("{folder}", folder)
            .Replace("{line}", (line ?? 1).ToString())
            .Replace("{column}", (column ?? 1).ToString())
            .Replace("{sessionFolder}", session)
            .Replace("{programDir}", Path.GetDirectoryName(program) ?? "");
    }

    /// <summary>A link is URL-encoded and may carry an anchor, <c>#L20</c> naming a line.</summary>
    static (string Path, int? Line, int? Column) Resolve(string documentPath, string target)
    {
        var anchorAt = target.IndexOf('#');
        var anchor = anchorAt < 0 ? null : LineAnchor.Match(target[(anchorAt + 1)..]);
        var link = target.Split('#', '?')[0];
        var local = Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.IsFile ? uri.LocalPath : Uri.UnescapeDataString(link);
        var path = Path.TrimEndingDirectorySeparator(Path.GetFullPath(Path.IsPathRooted(local) ? local : Path.Combine(Path.GetDirectoryName(documentPath)!, local)));
        return anchor is { Success: true } ? (path, Number(anchor.Groups["line"]), Number(anchor.Groups["column"])) : (path, null, null);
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

/// <summary>One program name may stand alone where a list of candidates is expected.</summary>
public sealed class OneOrMany : JsonConverter<string[]>
{
    public override string[] Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.String ? [reader.GetString()!] : JsonSerializer.Deserialize<string[]>(ref reader, options) ?? [];

    public override void Write(Utf8JsonWriter writer, string[] value, JsonSerializerOptions options) =>
        JsonSerializer.Serialize(writer, value, options);
}
