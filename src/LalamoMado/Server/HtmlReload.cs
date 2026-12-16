using System.Collections.Concurrent;
using System.Collections.Frozen;

namespace LalamoMado.Server;

/// <summary>
/// Reload on save (plan 31): each open HTML document's folder is watched, so a save of the page, or of a stylesheet, script, image or font
/// beside it, re-reads the page and has the review page reload its frame. Markdown documents are never watched here.
/// </summary>
public sealed class HtmlReload : IDisposable
{
    static readonly TimeSpan SettleDelay = TimeSpan.FromMilliseconds(300);

    static readonly FrozenSet<string> PageFileExtensions = (
        ".css .js .mjs .json .svg .png .jpg .jpeg .gif .webp .avif .ico .bmp .woff .woff2 .ttf .otf .eot .mp4 .webm"
    ).Split(' ').ToFrozenSet(StringComparer.OrdinalIgnoreCase);

    // A build's or a tool's own files churn on their own, and no page loads from them.
    static readonly FrozenSet<string> SkippedFolders = new[] { "node_modules", "bin", "obj" }.ToFrozenSet(StringComparer.OrdinalIgnoreCase);

    readonly DocumentRegistry registry;
    // Lazy, as two opens of a new document can race: GetOrAdd may run its factory twice, and a watcher made in vain would never be disposed.
    readonly ConcurrentDictionary<string, Lazy<Watch>> watches = new();

    sealed class Watch(FileSystemWatcher watcher, Timer settle) : IDisposable
    {
        public FileSystemWatcher Watcher { get; } = watcher;
        public Timer Settle { get; } = settle;

        public void Dispose()
        {
            Watcher.Dispose();
            Settle.Dispose();
        }
    }

    public HtmlReload(DocumentRegistry registry)
    {
        this.registry = registry;
        registry.Opened += OnOpened;
    }

    void OnOpened(ReviewDocument document)
    {
        if (document.Format == DocumentFormats.Html)
            _ = watches.GetOrAdd(document.DocId, _ => new Lazy<Watch>(() => StartWatching(document))).Value;
    }

    Watch StartWatching(ReviewDocument document)
    {
        var folder = Path.GetDirectoryName(document.Path)!;
        var watcher = new FileSystemWatcher(folder)
        {
            IncludeSubdirectories = true,
            NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName | NotifyFilters.CreationTime,
        };
        Watch? watch = null;
        var settle = new Timer(_ => ReloadSafely(document, watch!));
        watch = new Watch(watcher, settle);
        void ReloadOnceSettled() => settle.Change(SettleDelay, Timeout.InfiniteTimeSpan);
        void OnChange(object? sender, FileSystemEventArgs e)
        {
            if (LoadsInThePage(document, folder, e.FullPath))
                ReloadOnceSettled();
        }
        watcher.Changed += OnChange;
        watcher.Created += OnChange;
        watcher.Deleted += OnChange;
        // An editor's safe save writes a temporary file and renames it over the page.
        watcher.Renamed += (sender, e) =>
        {
            if (LoadsInThePage(document, folder, e.FullPath) || LoadsInThePage(document, folder, e.OldFullPath))
                ReloadOnceSettled();
        };
        // Events lost to a full buffer: one of them may have been the page's.
        watcher.Error += (sender, e) => ReloadOnceSettled();
        watcher.EnableRaisingEvents = true;
        return watch;
    }

    /// <summary>The page itself, or a file of a kind a page loads, outside hidden folders and those a build or a package manager owns; other pages beside it are variants of their own.</summary>
    static bool LoadsInThePage(ReviewDocument document, string folder, string path)
    {
        if (string.Equals(path, document.Path, StringComparison.OrdinalIgnoreCase))
            return true;
        if (!PageFileExtensions.Contains(Path.GetExtension(path)))
            return false;
        var folders = Path.GetRelativePath(folder, path).Split(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)[..^1];
        return !folders.Any(name => name.StartsWith('.') || SkippedFolders.Contains(name));
    }

    // A timer's callback that throws ends the whole server: whatever goes wrong in a reload is reported, never thrown.
    void ReloadSafely(ReviewDocument document, Watch watch)
    {
        try
        {
            Reload(document, watch);
        }
        catch (Exception e)
        {
            Console.Error.WriteLine($"edit-md: reloading {document.Path} after a save failed: {e}");
        }
    }

    void Reload(ReviewDocument document, Watch watch)
    {
        try
        {
            lock (document.WriteGate)
            {
                // Gone, or mid-rename: the save that brings it back raises an event of its own.
                if (!File.Exists(document.Path))
                    return;
                document.Load();
            }
            document.Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Reload, DateTimeOffset.Now));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // An editor still holding the file: look again once it lets go.
            watch.Settle.Change(SettleDelay, Timeout.InfiniteTimeSpan);
        }
    }

    public void Dispose()
    {
        registry.Opened -= OnOpened;
        foreach (var watch in watches.Values.Where(watch => watch.IsValueCreated))
            watch.Value.Dispose();
    }
}
