namespace LalamoMado.Server;

/// <summary>Where the top bar says a document lives (plan 34): its repo, else the folder <c>serve</c> started in; and whether that is outside the session's repo.</summary>
/// <param name="Root">The document's repo, else the session's folder; null when neither is known. Claude Code's own folder for a file in one.</param>
/// <param name="Session">The session's repo, else its folder: what <paramref name="OutsideSession"/> is measured against.</param>
/// <param name="Folders">The folders from <paramref name="Root"/> down to the document's own, by name; empty when it sits in the root, null when it is not under it.</param>
/// <param name="ClaudeFolder">A <see cref="ClaudeFolders"/> kind for a file outside the session's repo but in Claude Code's own folders: expected there, so not outside.</param>
public sealed record DocumentPlace(string? Root, bool RootIsRepo, string? Session, bool OutsideSession, string[]? Folders, string? ClaudeFolder = null)
{
    /// <param name="claudeConfig">The user's Claude folder; <paramref name="claudeTempBase"/> what Claude Code appends its temp folder to; null for this PC's.</param>
    public static DocumentPlace Of(string documentPath, string? serveFolder, string? claudeConfig = null, string? claudeTempBase = null)
    {
        var document = LongPath.Of(documentPath);
        var session = serveFolder is null ? null : LongPath.Of(GitRoot.Of(serveFolder) ?? serveFolder);
        var outside = session is not null && !Within(session, document);
        // Before the repo: the user's Claude folder is often a git repo of its own, yet no surprise.
        if (outside && ClaudeFolders.Of(document, claudeConfig, claudeTempBase) is { } claude)
            return new(claude.Folder, false, session, false, FoldersBetween(claude.Folder, document), claude.Kind);
        var repo = GitRoot.Of(document);
        var root = repo ?? (serveFolder is null ? null : LongPath.Of(serveFolder));
        return new(root, repo is not null, session, outside, root is null ? null : FoldersBetween(root, document));
    }

    static string[]? FoldersBetween(string root, string document)
    {
        if (!Within(root, document))
            return null;
        var relative = Path.GetRelativePath(root, Path.GetDirectoryName(document)!);
        return relative == "." ? [] : relative.Split(Path.DirectorySeparatorChar);
    }

    internal static bool Within(string folder, string path) =>
        path.StartsWith(Path.TrimEndingDirectorySeparator(folder) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
}
