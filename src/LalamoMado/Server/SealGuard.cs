using System.Collections.Concurrent;

namespace LalamoMado.Server;

/// <summary>
/// The watch on sealed words (plan 29, step 3): each open document's file, whoever writes it — an Edit, a shell, another editor.
/// The baseline is the ledger's last version of each block, else the words the page last showed, so a recomputed hash is caught too.
/// It warns the agent with <c>seal-changed</c>; it is a warning, not an accusation: if the agent did not touch the block, the reviewer did.
/// </summary>
public sealed class SealGuard : IDisposable
{
    const string OnBrokenKey = "seal.onBroken";
    static readonly TimeSpan SettleDelay = TimeSpan.FromMilliseconds(300);

    readonly DocumentRegistry registry;
    readonly SealLedger ledger;
    readonly Preferences preferences;
    // Lazy, as two opens of a new document can race: GetOrAdd may run its factory twice, and a watcher made in vain would never be disposed.
    readonly ConcurrentDictionary<string, Lazy<Watch>> watches = new();

    sealed class Watch(FileSystemWatcher watcher, Timer settle) : IDisposable
    {
        public FileSystemWatcher Watcher { get; } = watcher;
        public Timer Settle { get; } = settle;
        // One warning per block and wording: a file saved twice in the same state is not a second change.
        public ConcurrentDictionary<string, byte> Warned { get; } = new();

        public void Dispose()
        {
            Watcher.Dispose();
            Settle.Dispose();
        }
    }

    public SealGuard(DocumentRegistry registry, SealLedger ledger, Preferences preferences)
    {
        this.registry = registry;
        this.ledger = ledger;
        this.preferences = preferences;
        registry.Opened += OnOpened;
    }

    /// <summary>A file no review had open was not watched: every open checks it against the ledger and warns then.</summary>
    void OnOpened(ReviewDocument document)
    {
        if (document.Format == DocumentFormats.Html)
            return;
        var watch =watches.GetOrAdd(document.DocId, _ => new Lazy<Watch>(() => StartWatching(document))).Value;
        // Off the request: `open` answers at once, and the warning, if any, comes on `wait`.
        _ = Task.Run(() => CheckSafely(document, watch, opening: true));
    }

    Watch StartWatching(ReviewDocument document)
    {
        var watcher = new FileSystemWatcher(System.IO.Path.GetDirectoryName(document.Path)!, System.IO.Path.GetFileName(document.Path))
        {
            NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName | NotifyFilters.CreationTime,
        };
        Watch? watch = null;
        var settle = new Timer(_ => CheckSafely(document, watch!, opening: false));
        watch = new Watch(watcher, settle);
        void CheckOnceSettled(object? sender, FileSystemEventArgs e) => settle.Change(SettleDelay, Timeout.InfiniteTimeSpan);
        watcher.Changed += CheckOnceSettled;
        watcher.Created += CheckOnceSettled;
        watcher.Renamed += (sender, e) => CheckOnceSettled(sender, e);
        watcher.Deleted += CheckOnceSettled;
        watcher.EnableRaisingEvents = true;
        return watch;
    }

    // A timer's callback that throws ends the whole server: whatever goes wrong in a look at the file is reported, never thrown.
    void CheckSafely(ReviewDocument document, Watch watch, bool opening)
    {
        try
        {
            Check(document, watch, opening);
        }
        catch (Exception e)
        {
            Console.Error.WriteLine($"edit-md: the watch on sealed words in {document.Path} failed: {e}");
        }
    }

    void Check(ReviewDocument document, Watch watch, bool opening)
    {
        try
        {
            lock (document.WriteGate)
            {
                if (!File.Exists(document.Path))
                    return;
                var text = File.ReadAllText(document.Path);
                // The server's own writes (🔏, ✏️, 🗑, ↶) load what they wrote before the watch looks.
                if (!opening && text == document.Source)
                    return;
                var changes = SealedWords.Changes(Baseline(document), text)
                    .Where(change => watch.Warned.TryAdd($"{change.Id}\n{change.After ?? "(missing)"}", 0))
                    .Select(change => change.Change == SealChangeKinds.Missing ? change with { Block = MissingBlock(document, change.Id) } : change)
                    .ToArray();
                if (changes.Length == 0)
                {
                    if (!opening)
                        ShowSealsBack(document, watch, text);
                    return;
                }
                var restoring = preferences.View(document.Path).Effective(OnBrokenKey).Value?.GetValue<string>() == "restore";
                changes = [.. changes.Select(change => restoring && change.Change == SealChangeKinds.Changed && LastWords(document, change.Id) is { } sealedWords
                    ? Restore(document, change, sealedWords)
                    : change)];
                if (text != document.Source && !changes.Any(change => change.Restored == true))
                    document.Load();
                Tell(document, changes);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // An editor still holding the file: look again once it lets go.
            watch.Settle.Change(SettleDelay, Timeout.InfiniteTimeSpan);
        }
    }

    /// <summary>What the words should be: the ledger's last version of each block, and, for blocks it never saw, what the page showed intact.</summary>
    IReadOnlyDictionary<string, string> Baseline(ReviewDocument document)
    {
        var baseline = new Dictionary<string, string>(SealedWords.IntactWords(document.Source));
        foreach (var (id, versions) in ledger.All(document.Path))
            if (versions[^1] is { Way: not SealWays.Deleted } last)
                baseline[id] = last.Words;
            else
                baseline.Remove(id);
        return baseline;
    }

    /// <summary>
    /// Nothing differs from what was sealed, yet the page shows a block missing or changed: it was put back, by the agent as the warning asks, or by hand.
    /// The page re-renders, and the block warns again should it change again.
    /// </summary>
    void ShowSealsBack(ReviewDocument document, Watch watch, string text)
    {
        var shownIntact = SealedWords.IntactWords(document.Source);
        var known = Baseline(document);
        var back = SealedWords.IntactWords(text).Keys.Where(id => known.ContainsKey(id) && !shownIntact.ContainsKey(id)).ToArray();
        if (back.Length == 0)
            return;
        foreach (var warned in watch.Warned.Keys.Where(key => back.Any(id => key.StartsWith(id + "\n", StringComparison.Ordinal))))
            watch.Warned.TryRemove(warned, out _);
        document.Load();
        document.Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Reload, DateTimeOffset.Now));
        document.Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Notice, DateTimeOffset.Now, Text: $"🔏 {string.Join(", ", back)} back as sealed."));
    }

    /// <summary>As the page last showed it, else written afresh from the ledger, as a file changed while no review had it open was never shown.</summary>
    string? MissingBlock(ReviewDocument document, string id) =>
        SealedWords.BlockOf(document.Source, id)
        ?? (ledger.All(document.Path).GetValueOrDefault(id) is [.., { Way: not SealWays.Deleted } last]
            ? SealedWords.BlockFrom(id, last.Words, last.Flavour, DateOnly.FromDateTime(last.At.LocalDateTime))
            : null);

    (string Words, string Flavour)? LastWords(ReviewDocument document, string id) =>
        ledger.All(document.Path).GetValueOrDefault(id) is [.., { Way: not SealWays.Deleted } last] ? (last.Words, last.Flavour) : null;

    SealChange Restore(ReviewDocument document, SealChange change, (string Words, string Flavour) sealedWords)
    {
        try
        {
            document.RestoreFromDisk(change.Id, sealedWords.Words, sealedWords.Flavour);
            return change with { Restored = true };
        }
        catch (SealRefusal)
        {
            return change;
        }
    }

    void Tell(ReviewDocument document, SealChange[] changes)
    {
        var ids = string.Join(", ", changes.Select(change => change.Id));
        document.Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Reload, DateTimeOffset.Now));
        document.Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Notice, DateTimeOffset.Now, Text: string.Join(" ", changes.Select(change => change switch
        {
            { Restored: true } => $"🔏 {change.Id} was changed on disk and has been put back as you sealed it.",
            { Change: SealChangeKinds.Missing } => $"🔏 {change.Id} went missing from the file; the ledger keeps its words.",
            _ => $"🔏 {change.Id} changed since you sealed it: ↶ on the block puts it back.",
        }))));
        registry.Raise(document, EventKinds.SealChanged, e => e with
        {
            SealChanges = changes,
            Hint = changes.All(change => change.Restored == true)
                ? $"sealed words {ids} were changed on disk and the server put them back as sealed: if you changed them, comment beside them instead; no reply; then re-arm `wait`"
                : $"sealed words {ids} changed or went missing on disk: if you did it, put the words back exactly as `before`, or a missing block back where it stood exactly as `block`, and comment beside them instead; if you did not, the reviewer did, and that is fine; no reply; then re-arm `wait`",
        });
    }

    public void Dispose()
    {
        registry.Opened -= OnOpened;
        foreach (var watch in watches.Values.Where(watch => watch.IsValueCreated))
            watch.Value.Dispose();
    }
}
