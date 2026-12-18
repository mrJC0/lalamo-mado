using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using LalamoMado.Markdown;

namespace LalamoMado.Server;

public sealed partial class ReviewDocument(string docId, string path, LastSeenVersions lastSeen)
{
    const int MaxQuote = 160;

    readonly IDocumentFormat format = IDocumentFormat.For(path);

    public string DocId { get; } = docId;
    public string Path { get; } = path;
    /// <summary>One of <see cref="DocumentFormats"/>, by the file's extension.</summary>
    public string Format => format.Name;
    public int Round { get; private set; } = 1;
    public string Html { get; private set; } = "";
    public string Hash { get; private set; } = "";
    /// <summary>When the file shown was last written, so a tab left open can tell an older version from the latest.</summary>
    public DateTimeOffset SavedAt { get; private set; }
    public BlockChange[] Changes { get; private set; } = [];

    // Marks, shown places, 📋, sealed words and ↶ are Markdown's alone for now: an HTML document is refused before it gets here (plan 31).
    SourceMap SourceMap => format is MarkdownFormat markdown ? markdown.Map : throw new InvalidOperationException($"{Path} is not Markdown.");

    public bool Submitted { get; set; }
    public bool AbortRaised { get; set; }
    public LabelList? SessionLabels { get; set; }
    public ReplayFeed<InboxMessage> Inbox { get; private set; } = new();
    public TabPresence Presence { get; private set; } = new();
    public ReviewThreads Threads { get; private set; } = new();
    public DocumentRuns Runs { get; private set; } = new();
    public ButtonList? SessionButtons { get; set; }

    public bool BrowserConnected => Presence.Connected;

    /// <summary>After a submit the next open is a fresh review: a new page must not replay the previous round's replies.</summary>
    public void StartNewRound()
    {
        Round++;
        Inbox = new();
        Presence = new();
        Threads = new();
        Runs = new();
        Submitted = false;
        AbortRaised = false;
        lock (marksGate)
            foreach (var marks in markSets)
                Announce(marks);
    }

    string source = "";
    public string Source => source;
    string? lastSeenSource;
    // The version the marked changes are against, kept while ↶ undoes them one by one.
    string? diffBase;

    public void Load() => Load(againstSameBase: false);

    void Load(bool againstSameBase)
    {
        source = File.ReadAllText(Path);
        SavedAt = File.GetLastWriteTimeUtc(Path);
        Html = format.Read(source);
        Hash = HashOf(source);
        lastSeenSource ??= lastSeen.Read(Path);
        diffBase = againstSameBase ? diffBase : lastSeenSource;
        Changes = diffBase is null ? [] : format.ChangesSince(diffBase);
        lock (marksGate)
            foreach (var marks in markSets)
            {
                Place(marks);
                Announce(marks);
            }
    }

    // The agent's marks outlive a round: only the agent drops them, never the page guessing a decision is settled.
    readonly Lock marksGate = new();
    readonly List<MarkSet> markSets = [];
    int lastMarkId;

    sealed class MarkSet(string name, (string Id, MarkEntry Entry)[] entries)
    {
        public string Name { get; } = name;
        public (string Id, MarkEntry Entry)[] Entries { get; } = entries;
        public PlacedMark[] Placed { get; set; } = [];
    }

    /// <summary>A new set name adds a set; a name in use replaces just that set.</summary>
    public MarksPlaced Mark(string set, MarkEntry[] entries)
    {
        lock (marksGate)
        {
            var marks = new MarkSet(set, [.. entries.Select(entry => ($"m{++lastMarkId}", entry))]);
            var notFound = Place(marks);
            var replaced = markSets.FindIndex(existing => existing.Name == set);
            if (replaced >= 0)
                markSets[replaced] = marks;
            else
                markSets.Add(marks);
            Announce(marks);
            return new(set, marks.Placed.Length, notFound.Length > 0 ? notFound : null, marks.Placed);
        }
    }

    /// <param name="set">null drops every set.</param>
    public bool Unmark(string? set)
    {
        lock (marksGate)
        {
            if (markSets.RemoveAll(marks => set is null || marks.Name == set) == 0)
                return false;
            Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Unmark, DateTimeOffset.Now, Set: set));
            return true;
        }
    }

    string[] Place(MarkSet marks)
    {
        var placed = new List<PlacedMark>();
        var notFound = new List<string>();
        foreach (var (id, entry) in marks.Entries)
        {
            var (start, end) = entry.Lines is { } lines ? SourceMap.SpanOfLines(lines) : (0, source.Length);
            var location = string.IsNullOrWhiteSpace(entry.Quote) ? null : SourceMap.Locate(new TextQuote(entry.Quote, entry.Before ?? "", "", start, end));
            if (location is { Exact: true })
                placed.Add(new(id, entry.Label, entry.Quote, entry.Note, location.Lines, location.SourceStart, location.SourceEnd, entry.Focus,
                    SourceMap.PlainBefore(location.SourceStart)));
            else
                notFound.Add(entry.Quote);
        }
        marks.Placed = [.. placed];
        return [.. notFound];
    }

    void Announce(MarkSet marks) =>
        Inbox.Append(seq => new InboxMessage(seq, InboxKinds.Marks, DateTimeOffset.Now, Set: marks.Name, Marks: marks.Placed));

    /// <summary>The page loads the current version, so that is what the next <see cref="Load"/> diffs against — in any round, and in a later session.</summary>
    /// <param name="frameOrigin">Where an HTML page's frame loads from, <c>http://localhost:{port}</c>.</param>
    public DocumentView ServeView(string instance, string? serveFolder, string? frameOrigin = null)
    {
        if (lastSeenSource != source)
        {
            lastSeenSource = source;
            lastSeen.Write(Path, source);
        }
        var (repoIcon, repoColor) = RepoIdentity.Of(Path);
        var frameUrl = Format == DocumentFormats.Html && frameOrigin is not null ? $"{frameOrigin}/html/{DocId}/" : null;
        return new DocumentView(DocId, Path, System.IO.Path.GetFileName(Path), Html, Hash, instance, Submitted, Changes, SavedAt, BuildChannel.Current.Name, BuildChannel.Commit,
            PathsInText.Find(source, Path, serveFolder), repoIcon, repoColor, Format, frameUrl, DocumentPlace.Of(Path, serveFolder));
    }

    /// <summary>A line or a quote is placed in the source here; a heading, a mark or a thread the page finds itself.</summary>
    public ShowTarget ShowTargetFor(ShowRequest request)
    {
        if (new object?[] { request.Line, request.Quote, request.Heading, request.Mark, request.Thread }.Count(target => target is not null) != 1)
            throw new ShowRefusal("Name one place: --line, --quote, --heading, --mark or --thread.");
        if (request.Line is { } line)
        {
            var lineCount = SourceMap.LineOf(source.Length);
            if (line < 1 || line > lineCount)
                throw new ShowRefusal($"{System.IO.Path.GetFileName(Path)} has lines 1–{lineCount}.");
            var (start, end) = SourceMap.SpanOfLines(line.ToString());
            return new(0, $"line {line}", start, end);
        }
        if (request.Quote is { } quote)
        {
            var location = SourceMap.Locate(new TextQuote(quote, "", "", 0, source.Length));
            if (!location.Exact)
                throw new ShowRefusal($"Not in the document as rendered: {quote}");
            return new(0, $"“{(quote.Length > 40 ? quote[..40].TrimEnd() + "…" : quote)}”", location.SourceStart, location.SourceEnd);
        }
        if (request.Mark is { } mark)
        {
            var slash = mark.LastIndexOf('/');
            var (set, number) = slash > 0 && int.TryParse(mark[(slash + 1)..], out var n) ? (mark[..slash], n) : (mark, 1);
            return new(0, $"{set}, mark {number}", MarkSet: set, MarkNumber: number);
        }
        return request.Heading is { } heading ? new(0, heading, Heading: heading) : new(0, $"the thread {request.Thread}", Thread: request.Thread);
    }

    /// <summary>📋 on a selection: its Markdown as <see cref="SelectionMarkdown"/> widens it; a picked block, or a quote not found, as whole lines.</summary>
    public SelectionSource SourceOf(ClientAnchor anchor, string scope)
    {
        var (blockStart, blockEnd) = (anchor.SrcStart ?? 0, anchor.SrcEnd ?? source.Length);
        var picked = scope == AnnotationScopes.Block;
        var location = picked ? SourceMap.LocateBlock(blockStart, blockEnd) : SourceMap.Locate(new TextQuote(anchor.Quote, anchor.Prefix, anchor.Suffix, blockStart, blockEnd));
        var (start, end) = location.Exact && !picked
            ? SelectionMarkdown.Widen(source, location.SourceStart, location.SourceEnd)
            : SourceLines.Around(source, location.SourceStart, location.SourceEnd);
        var (first, last) = (SourceMap.LineOf(start), SourceMap.LineOf(end > start ? end - 1 : start));
        return new(source[start..end].Trim(), first == last ? $"{first}" : $"{first}-{last}", !picked && (start, end) != (location.SourceStart, location.SourceEnd));
    }

    readonly ConcurrentDictionary<long, TaskCompletionSource<ShowAnswer>> awaitedShows = new();
    long lastShowId;

    public (long Id, Task<ShowAnswer> Answer) AwaitShow()
    {
        var id = Interlocked.Increment(ref lastShowId);
        var answer = new TaskCompletionSource<ShowAnswer>(TaskCreationOptions.RunContinuationsAsynchronously);
        awaitedShows[id] = answer;
        return (id, answer.Task);
    }

    public void AnswerShow(ShowAnswer answer)
    {
        if (awaitedShows.TryRemove(answer.Id, out var awaited))
            awaited.TrySetResult(answer);
    }

    public void ForgetShow(long id) => awaitedShows.TryRemove(id, out _);

    /// <summary>Held while the server writes the file and loads what it wrote, so the watch on sealed words never takes the server's own write for someone else's.</summary>
    public Lock WriteGate { get; } = new();

    /// <summary>🔏: the server writes the sealed block, so no AI stands between the reviewer's words and the file (plan 29).</summary>
    public SealedNotice Seal(SealRequest request, SealLedger ledger)
    {
        RefuseSealsOnHtml();
        lock (WriteGate)
            return SealUnderGate(request, ledger);
    }

    void RefuseSealsOnHtml()
    {
        if (Format == DocumentFormats.Html)
            throw new SealRefusal("Sealed words are not for HTML pages yet.");
    }

    SealedNotice SealUnderGate(SealRequest request, SealLedger ledger)
    {
        if (request.ViaChat)
            Load(againstSameBase: true);
        else if (request.Hash != Hash || FileChangedOnDisk())
            throw new SealRefusal("The file changed since the page showed it — ↻ first.");
        // A block sealed by hand with its hash, before the ledger existed: a stamp records it as it stands, and the file is left alone.
        if (request is { Id: null, ViaChat: false, BlockStart: { } blockStart } && string.IsNullOrWhiteSpace(request.Text)
            && SealedWords.SealedAt(source, blockStart, request.BlockEnd ?? blockStart) is ({ State: SealedBlocks.Ok } handSealed, var handWords)
            && !ledger.All(Path).ContainsKey(handSealed.Id))
        {
            var handFlavour = handSealed.Flavour ?? SealFlavours.Exact;
            ledger.Record(Path, handSealed.Id, new SealVersion(handWords, SealedBlocks.HashOf(handWords), handFlavour, SealWays.Standing, DateTimeOffset.Now));
            return new(handSealed.Id, handSealed.Lines, handFlavour, SealWays.Standing);
        }
        var today = DateOnly.FromDateTime(DateTime.Now);
        var flavour = SealFlavours.All.Contains(request.Flavour) ? request.Flavour! : SealFlavours.Exact;
        var (write, way) = request switch
        {
            { Id: { } id, ViaChat: false } => (SealedWords.Reseal(source, id, request.Text ?? "", request.Flavour, SealedWords.Provenance("rephrased", today)), SealWays.Rephrased),
            { Id: not null } => throw new SealRefusal("Only the reviewer says sealed words anew, with ✏️ in the page."),
            { Text: { } text } when !string.IsNullOrWhiteSpace(text) => (SealedWords.SealNew(source, request.After ?? AfterLineOffset(request.AfterLine), text, flavour,
                SealedWords.Provenance(request.ViaChat ? "sealed from the chat" : request.SpokenRanges is { Length: > 0 } ? "dictated" : "typed", today), ledger.All(Path).Keys), request.ViaChat ? SealWays.Chat : SealWays.Comment),
            { ViaChat: true } => throw new SealRefusal("Give the words to seal on stdin."),
            { BlockStart: { } start } => (SealedWords.SealStanding(source, start, request.BlockEnd ?? start, SealedWords.Provenance("sealed", today), ledger.All(Path).Keys), SealWays.Standing),
            _ => throw new SealRefusal("Name the words or the block to seal."),
        };
        File.WriteAllText(Path, write.Source, new UTF8Encoding(StartsWithByteOrderMark(Path)));
        Load(againstSameBase: true);
        ledger.Record(Path, write.Id, new SealVersion(write.Words, write.Hash, write.Flavour, way, DateTimeOffset.Now, request.AsSaid, request.SpokenRanges, request.LocalTranscript));
        var (first, last) = (SourceMap.LineOf(write.Start), SourceMap.LineOf(Math.Max(write.Start, write.End - 1)));
        return new(write.Id, first == last ? $"{first}" : $"{first}-{last}", write.Flavour, way);
    }

    /// <summary>🗑: the reviewer's own sealed words taken out of the file by the server; the ledger keeps their last version.</summary>
    public SealedNotice Unseal(UnsealRequest request, SealLedger ledger)
    {
        RefuseSealsOnHtml();
        lock (WriteGate)
            return UnsealUnderGate(request, ledger);
    }

    /// <summary>↶ on a block changed since it was sealed: its words put back from the ledger, with no AI in the path.</summary>
    public SealedNotice Restore(RestoreRequest request, SealLedger ledger)
    {
        RefuseSealsOnHtml();
        lock (WriteGate)
        {
            if (request.Hash != Hash || FileChangedOnDisk())
                throw new SealRefusal("The file changed since the page showed it — ↻ first.");
            if (ledger.All(Path).GetValueOrDefault(request.Id) is not [.., { Way: not SealWays.Deleted } last])
                throw new SealRefusal($"No sealed version of {request.Id} is kept on this PC, so there is nothing to put back.");
            var write = RestoreFromDisk(request.Id, last.Words, last.Flavour);
            var (first, end) = (SourceMap.LineOf(write.Start), SourceMap.LineOf(Math.Max(write.Start, write.End - 1)));
            return new(write.Id, first == end ? $"{first}" : $"{first}-{end}", write.Flavour, SealWays.Restored);
        }
    }

    /// <summary>The block's words put back in the file as it is on disk; the caller holds <see cref="WriteGate"/>.</summary>
    public SealWrite RestoreFromDisk(string id, string words, string flavour)
    {
        var write = SealedWords.Restore(File.ReadAllText(Path), id, words, flavour);
        File.WriteAllText(Path, write.Source, new UTF8Encoding(StartsWithByteOrderMark(Path)));
        Load(againstSameBase: true);
        return write;
    }

    SealedNotice UnsealUnderGate(UnsealRequest request, SealLedger ledger)
    {
        if (request.Hash != Hash || FileChangedOnDisk())
            throw new SealRefusal("The file changed since the page showed it — ↻ first.");
        var write = SealedWords.Unseal(source, request.Id);
        var line = SourceMap.LineOf(write.Start);
        File.WriteAllText(Path, write.Source, new UTF8Encoding(StartsWithByteOrderMark(Path)));
        Load(againstSameBase: true);
        ledger.Record(Path, write.Id, new SealVersion(write.Words, write.Hash, write.Flavour, SealWays.Deleted, DateTimeOffset.Now));
        return new(write.Id, $"{line}", write.Flavour, SealWays.Deleted);
    }

    int? AfterLineOffset(int? line)
    {
        if (line is not { } number)
            return null;
        var lineCount = SourceMap.LineOf(source.Length);
        if (number < 1 || number > lineCount)
            throw new SealRefusal($"{System.IO.Path.GetFileName(Path)} has lines 1–{lineCount}.");
        return SourceMap.SpanOfLines($"{number}").End;
    }

    readonly Lock undoneGate = new();
    readonly List<UndoneChange> undone = [];

    /// <summary>The reviewer's ↶: one change put back as it was, with no AI in the path; the agent hears of it with its next event.</summary>
    public UndoneChange UndoChange(int index, string shownHash)
    {
        lock (WriteGate)
            return UndoChangeUnderGate(index, shownHash);
    }

    UndoneChange UndoChangeUnderGate(int index, string shownHash)
    {
        if (shownHash != Hash || FileChangedOnDisk())
            throw new UndoRefusal("The file changed since the page showed it — ↻ first.");
        if (diffBase is null || index < 0 || index >= Changes.Length)
            throw new UndoRefusal("There is no such change to undo.");
        var kind = Changes[index].Kind;
        var splice = BlockDiff.Undo(diffBase, source, index);
        File.WriteAllText(Path, splice.Source, new UTF8Encoding(StartsWithByteOrderMark(Path)));
        Load(againstSameBase: true);
        var (first, last) = (SourceMap.LineOf(splice.RestoredStart), SourceMap.LineOf(Math.Max(splice.RestoredStart, splice.RestoredEnd - 1)));
        var change = new UndoneChange(kind, first == last ? $"{first}" : $"{first}-{last}", splice.PutBack.Length > 0 ? splice.PutBack : null, splice.TakenOut.Length > 0 ? splice.TakenOut : null);
        lock (undoneGate)
            undone.Add(change);
        return change;
    }

    /// <summary>The undone changes the agent has not heard of yet, once.</summary>
    public UndoneChange[]? TakeUndone()
    {
        lock (undoneGate)
        {
            if (undone.Count == 0)
                return null;
            UndoneChange[] taken = [.. undone];
            undone.Clear();
            return taken;
        }
    }

    static bool StartsWithByteOrderMark(string path)
    {
        using var file = File.OpenRead(path);
        Span<byte> head = stackalloc byte[3];
        return file.Read(head) == 3 && head.SequenceEqual(Encoding.UTF8.Preamble);
    }

    public bool FileChangedOnDisk()
    {
        try
        {
            return HashOf(File.ReadAllText(Path)) != Hash;
        }
        catch (IOException)
        {
            return true;
        }
    }

    /// <summary>
    /// Long quotes travel as head … tail: <c>lines</c> already says where the span is.
    /// A selection across table cells or blocks renders with runs of blank lines; each such run reaches the agent as one line break.
    /// </summary>
    public AgentAnnotation Locate(ClientAnnotation annotation)
    {
        var spoken = SpokenWords.Read(annotation.Text, annotation.SpokenRanges, annotation.Alternatives);
        if (annotation.ReplyTo is { } replyTo)
            return new(annotation.Id, null, annotation.Text, annotation.Scope, null, null, null, null, null,
                Dictated: spoken.Dictated, Spoken: spoken.Parts, Maybe: spoken.Maybe, ReplyTo: Threads.RootOf(replyTo), Skills: annotation.Skills);

        var anchor = annotation.Anchor;
        var label = annotation.Labels?.FirstOrDefault() ?? annotation.Label;
        var several = annotation.Labels is { Length: > 1 } labels ? labels : null;
        var (quote, fullLength) = Abbreviated(anchor?.Quote is { } selected ? LineBreakRuns().Replace(selected, "\n") : null);
        if (anchor is not { SrcStart: int blockStart, SrcEnd: int blockEnd })
            return new(annotation.Id, label, annotation.Text, annotation.Scope, quote, null, null, null, null, fullLength, several, annotation.MarkId, annotation.MarkSet, spoken.Dictated, spoken.Parts, spoken.Maybe, Skills: annotation.Skills, LocalTranscript: annotation.LocalTranscript,
                Html: format.TargetOf(null, annotation.Html));

        var location = format.Locate(anchor, blockStart, blockEnd, picked: annotation.Scope == AnnotationScopes.Block);
        return new(annotation.Id, label, annotation.Text, annotation.Scope, quote,
            location.Lines, location.SourceStart, location.SourceEnd, location.Exact, fullLength, several, annotation.MarkId, annotation.MarkSet, spoken.Dictated, spoken.Parts, spoken.Maybe, Skills: annotation.Skills, LocalTranscript: annotation.LocalTranscript,
            Html: format.TargetOf(blockStart, annotation.Html));
    }

    static (string? Quote, int? FullLength) Abbreviated(string? quote) =>
        quote is { Length: > MaxQuote } ? ($"{quote[..90].TrimEnd()} … {quote[^50..].TrimStart()}", quote.Length) : (quote, null);

    static string HashOf(string source) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(source)))[..16];

    [GeneratedRegex(@"\s*\n\s*")]
    private static partial Regex LineBreakRuns();
}
