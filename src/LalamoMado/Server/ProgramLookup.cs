namespace LalamoMado.Server;

/// <summary>
/// Finds a program on this PC (plan 15): a name on <c>PATH</c>, an absolute path, or a pattern with <c>*</c> in any folder,
/// as <c>%ProgramFiles%\JetBrains\JetBrains Rider *\bin\rider64.exe</c>, the newest match first.
/// Environment variables and a leading <c>~</c> expand.
/// </summary>
public static class ProgramLookup
{
    static readonly char[] Wildcards = ['*', '?'];
    static readonly char[] Separators = ['/', '\\'];

    public static string? First(IEnumerable<string> candidates) => candidates.Select(Find).FirstOrDefault(found => found is not null);

    static string? Find(string candidate)
    {
        var expanded = Environment.ExpandEnvironmentVariables(candidate.Trim());
        if (expanded.StartsWith("~/") || expanded.StartsWith("~\\"))
            expanded = Path.Join(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), expanded[2..]);
        try
        {
            if (expanded.IndexOfAny(Wildcards) >= 0)
                return Matches(expanded).OrderByDescending(File.GetLastWriteTimeUtc).FirstOrDefault();
            if (Path.IsPathRooted(expanded))
                return File.Exists(expanded) ? Path.GetFullPath(expanded) : null;
            return expanded.IndexOfAny(Separators) < 0 ? OnPath(expanded) : null;
        }
        catch (Exception e) when (e is ArgumentException or IOException or UnauthorizedAccessException or NotSupportedException)
        {
            return null;
        }
    }

    static string? OnPath(string name)
    {
        string[] extensions = OperatingSystem.IsWindows() && !Path.HasExtension(name)
            ? (Environment.GetEnvironmentVariable("PATHEXT") ?? ".COM;.EXE;.BAT;.CMD").Split(';', StringSplitOptions.RemoveEmptyEntries)
            : [""];
        foreach (var folder in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries))
        {
            foreach (var extension in extensions)
            {
                var path = Path.Join(folder.Trim('"'), name + extension);
                if (File.Exists(path))
                    return Path.GetFullPath(path);
            }
        }
        return null;
    }

    static IEnumerable<string> Matches(string pattern)
    {
        var root = Path.GetPathRoot(pattern);
        if (string.IsNullOrEmpty(root))
            return [];
        var segments = pattern[root.Length..].Split(Separators, StringSplitOptions.RemoveEmptyEntries);
        IEnumerable<string> reached = [root];
        for (var index = 0; index < segments.Length; index++)
        {
            var (segment, last) = (segments[index], index == segments.Length - 1);
            reached = reached.SelectMany(folder => segment.IndexOfAny(Wildcards) < 0 ? [Path.Join(folder, segment)] : Within(folder, segment, last)).ToList();
        }
        return reached.Where(File.Exists);
    }

    static IEnumerable<string> Within(string folder, string pattern, bool files)
    {
        if (!Directory.Exists(folder))
            return [];
        try
        {
            return files ? Directory.GetFiles(folder, pattern) : Directory.GetDirectories(folder, pattern);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return [];
        }
    }
}
