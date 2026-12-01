using System.Diagnostics;
using System.Text.RegularExpressions;

namespace LalamoMado.Server;

/// <param name="Text">The token as the document writes it, a line suffix included, for the page to find in its text.</param>
/// <param name="Href">A file: URL of <paramref name="Path"/>, what the page sends back to open it.</param>
public sealed record PathInText(string Text, string Path, string Href);

/// <summary>
/// Paths the document writes as plain text, not as links, that name something on disk (plan 22, asked in review 2026-12-01).
/// A simple regex finds the candidates; only one that resolves to an existing file or folder becomes a link.
/// A token resolves against the document's folder, its git root and the folder <c>serve</c> started in;
/// a bare name or tail none of them holds counts when exactly one tracked file ends with it.
/// </summary>
public static class PathsInText
{
    static readonly Regex Url = new(@"[a-z][a-z0-9+.-]*://\S+", RegexOptions.IgnoreCase);
    static readonly Regex Candidate = new(
        @"(?<![\w/\\.:~@+-])(?<path>(?:[A-Za-z]:[\\/]|~[\\/]|[\\/]|(?:\.\.?[\\/])+)?(?:\.?[\w@+~-]+(?:\.[\w@+~-]+)*[\\/])*\.?[\w@+~-]+(?:\.[\w@+~-]+)*[\\/]?)(?::(?<line>\d+)(?::(?<column>\d+)|-\d+)?|#L(?<line>\d+)(?:-L\d+)?)?(?![\w/\\-])");
    static readonly Regex Extension = new(@"\.[A-Za-z][A-Za-z0-9]*$");

    public static PathInText[] Find(string source, string documentPath, string? serveFolder)
    {
        var (bases, repo, tracked) = Places(documentPath, serveFolder);
        var tried = new HashSet<string>();
        var found = new List<PathInText>();
        foreach (Match match in Candidate.Matches(Url.Replace(source, " ")))
        {
            var path = match.Groups["path"].Value;
            if (!tried.Add(match.Value) || !(path.IndexOfAny(['/', '\\']) >= 0 || Extension.IsMatch(path)))
                continue;
            if (Locate(path, bases, repo, tracked) is { } full)
                found.Add(new(match.Value, full, new Uri(full).AbsoluteUri + LineAnchor(match)));
        }
        return [.. found];
    }

    /// <summary>A path the agent names, by the same rule as one written in the text; null when nothing on disk answers to it.</summary>
    public static string? Resolve(string path, string documentPath, string? serveFolder)
    {
        var (bases, repo, tracked) = Places(documentPath, serveFolder);
        return Locate(path, bases, repo, tracked);
    }

    static (string[] Bases, string? Repo, Lazy<string[]> Tracked) Places(string documentPath, string? serveFolder)
    {
        var repo = GitRoot.Of(documentPath) ?? (serveFolder is null ? null : GitRoot.Of(serveFolder));
        string?[] folders = [Path.GetDirectoryName(documentPath), GitRoot.Of(documentPath), serveFolder, serveFolder is null ? null : GitRoot.Of(serveFolder)];
        return (folders.OfType<string>().Distinct(StringComparer.OrdinalIgnoreCase).ToArray(), repo, new(() => repo is null ? [] : TrackedFiles(repo)));
    }

    // GitHub's form, which Openers reads back: a click opens the file at its line where the program takes one.
    static string LineAnchor(Match match) =>
        !match.Groups["line"].Success ? "" : $"#L{match.Groups["line"].Value}{(match.Groups["column"].Success ? $"C{match.Groups["column"].Value}" : "")}";

    static string? Locate(string path, string[] bases, string? repo, Lazy<string[]> tracked)
    {
        var home = path.StartsWith("~/") || path.StartsWith("~\\") ? Path.Join(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), path[2..]) : null;
        var rooted = home is not null || Path.IsPathRooted(path);
        foreach (var candidate in rooted ? [home ?? path] : bases.Select(folder => Path.Combine(folder, path)))
        {
            if (Existing(candidate) is { } full)
                return full;
        }
        if (rooted || path.StartsWith("./") || path.StartsWith(".\\") || path.StartsWith(".."))
            return null;
        var tail = "/" + path.Replace('\\', '/').TrimEnd('/');
        var owners = tracked.Value.Where(file => ("/" + file).EndsWith(tail, StringComparison.OrdinalIgnoreCase)).Take(2).ToArray();
        return owners.Length == 1 ? Existing(Path.Combine(repo!, owners[0])) : null;
    }

    static string? Existing(string candidate)
    {
        try
        {
            var full = Path.TrimEndingDirectorySeparator(Path.GetFullPath(candidate));
            return File.Exists(full) || Directory.Exists(full) ? full : null;
        }
        catch (Exception e) when (e is ArgumentException or NotSupportedException or PathTooLongException)
        {
            return null;
        }
    }

    static string[] TrackedFiles(string repo)
    {
        try
        {
            var start = new ProcessStartInfo("git") { WorkingDirectory = repo, RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true };
            foreach (var argument in new[] { "ls-files", "-z" })
                start.ArgumentList.Add(argument);
            using var git = Process.Start(start);
            if (git is null)
                return [];
            _ = git.StandardError.ReadToEndAsync();
            var listing = git.StandardOutput.ReadToEnd();
            return git.WaitForExit(5000) && git.ExitCode == 0 ? listing.Split('\0', StringSplitOptions.RemoveEmptyEntries) : [];
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException)
        {
            return [];
        }
    }
}
