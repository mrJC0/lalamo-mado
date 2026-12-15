using System.Collections.Concurrent;

namespace LalamoMado.Server;

public sealed class DocumentRegistry(LastSeenVersions lastSeen)
{
    readonly ConcurrentDictionary<string, ReviewDocument> byId = new();
    readonly Lock openGate = new();
    int nextId;

    public AgentEventQueue AgentEvents { get; } = new();

    /// <summary>After every open, a first one or not, outside the registry's lock: the watch on sealed words checks the file then.</summary>
    public event Action<ReviewDocument>? Opened;

    public IEnumerable<ReviewDocument> All => byId.Values.OrderBy(d => d.DocId.Length).ThenBy(d => d.DocId);

    public ReviewDocument? Find(string docId) => byId.GetValueOrDefault(docId);

    public ReviewDocument? FindByPath(string path)
    {
        var fullPath = System.IO.Path.GetFullPath(path);
        return byId.Values.FirstOrDefault(d => string.Equals(d.Path, fullPath, PathComparison));
    }

    public (ReviewDocument Document, bool Reopened) Open(string path)
    {
        var opened = OpenUnderGate(path);
        Opened?.Invoke(opened.Document);
        return opened;
    }

    (ReviewDocument Document, bool Reopened) OpenUnderGate(string path)
    {
        var fullPath = System.IO.Path.GetFullPath(path);
        lock (openGate)
        {
            var existing = FindByPath(fullPath);
            if (existing is not null)
            {
                existing.Load();
                if (existing.Submitted)
                {
                    existing.StartNewRound();
                    AgentEvents.Supersede(e => e.DocId == existing.DocId && e.Round < existing.Round);
                }
                return (existing, true);
            }
            var document = new ReviewDocument($"d{++nextId}", fullPath, lastSeen);
            document.Load();
            byId[document.DocId] = document;
            return (document, false);
        }
    }

    /// <summary>Whatever the event, it carries the changes the reviewer undid since the agent's last one.</summary>
    public AgentEvent Raise(ReviewDocument document, string kind, Func<AgentEvent, AgentEvent>? details = null) =>
        AgentEvents.Enqueue(seq =>
        {
            var basic = new AgentEvent(seq, kind, document.DocId, document.Round, document.Path, DateTimeOffset.Now);
            var raised = details is null ? basic : details(basic);
            return document.TakeUndone() is { } undone
                ? raised with { Undone = undone, Hint = $"the reviewer undid {undone.Length} of your changes (`undone`): leave them undone unless asked; {raised.Hint}" }
                : raised;
        });

    static StringComparison PathComparison =>
        OperatingSystem.IsWindows() || OperatingSystem.IsMacOS() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
}
