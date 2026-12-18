using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using LalamoMado.Markdown;

namespace LalamoMado.Server;

public static class Wire
{
    /// <summary>Relaxed escaping keeps non-ASCII readable in the agent's output; nothing here is ever inlined into HTML.</summary>
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };
}

public static class EventKinds
{
    public const string Send = "send";
    public const string Submit = "submit";
    public const string Aborted = "aborted";
    public const string Resumed = "resumed";
    public const string Fix = "fix";
    public const string Opened = "opened";
    public const string Find = "find";
    public const string Sealed = "sealed";
    public const string SealChanged = "seal-changed";
}

/// <summary>The reviewer's terminal choice on Submit, and what it asks of the agent.</summary>
public static class Decisions
{
    public const string Approve = "approve";
    public const string ApplyReview = "apply-review";
    public const string ApplySilent = "apply-silent";

    public static readonly IReadOnlyDictionary<string, string> FollowUp = new Dictionary<string, string>
    {
        [Approve] = "change nothing; review over",
        [ApplyReview] = "apply, then `open \"{path}\"` for the next round, and re-arm `wait`",
        [ApplySilent] = "apply, report in chat; review over",
    };
}

/// <summary>What a review document is (plan 31): each format has its own page, labels and settings behind one server.</summary>
public static class DocumentFormats
{
    public const string Markdown = "markdown";
    public const string Html = "html";

    /// <summary>By the extension alone: <c>.html</c> and <c>.htm</c> are HTML, anything else Markdown, as every review was before.</summary>
    public static string Of(string path) =>
        System.IO.Path.GetExtension(path).ToLowerInvariant() is ".html" or ".htm" ? Html : Markdown;
}

public static class AnnotationScopes
{
    public const string Block = "block";
}

public static class InboxKinds
{
    public const string Reply = "reply";
    public const string Reload = "reload";
    public const string Delivered = "delivered";
    public const string Labels = "labels";
    public const string Marks = "marks";
    public const string Unmark = "unmark";
    public const string Fix = "fix";
    public const string Run = "run";
    public const string Buttons = "buttons";
    public const string Setting = "setting";
    public const string Launched = "launched";
    public const string Show = "show";
    /// <summary>A line the page shows the reviewer as it comes, such as a sealed block changed on disk.</summary>
    public const string Notice = "notice";
}

public static class ShowOutcomes
{
    public const string Shown = "shown";
    public const string Offered = "offered";
    public const string Missing = "missing";
}

/// <summary>One place for <c>edit-md show</c>: exactly one of them.</summary>
/// <param name="Mark">A set name, with <c>/n</c> for its n-th mark.</param>
public sealed record ShowRequest(int? Line = null, string? Quote = null, string? Heading = null, string? Mark = null, string? Thread = null);

/// <param name="Name">What the chip names when the page offers the jump instead of making it.</param>
/// <param name="SrcStart">A line or a quote, placed in the source by the server; a heading, a mark or a thread the page finds itself.</param>
public sealed record ShowTarget(long Id, string Name, int? SrcStart = null, int? SrcEnd = null, string? Heading = null, string? MarkSet = null, int? MarkNumber = null, string? Thread = null);

/// <param name="Outcome">One of <see cref="ShowOutcomes"/>; a missing place comes with an <paramref name="Error"/>.</param>
public sealed record ShowAnswer(long Id, string Outcome, string? Error = null);

public sealed class ShowRefusal(string message) : Exception(message);

/// <param name="Kind">The agent's change that was undone: changed, added or removed.</param>
/// <param name="Lines">Where the text put back now sits; for an addition taken out, the line where it stood.</param>
public sealed record UndoneChange(string Kind, string Lines, string? PutBack, string? TakenOut);

/// <param name="Index">The change's place in the page's list.</param>
/// <param name="Hash">The version the page shows; any other is refused.</param>
public sealed record UndoRequest(int Index, string Hash);

public sealed class UndoRefusal(string message) : Exception(message);

/// <param name="Scope"><c>span</c> or <c>block</c>, as an annotation's.</param>
public sealed record SourceOfRequest(ClientAnchor Anchor, string Scope);

/// <param name="Lines">1-based, as an annotation's.</param>
/// <param name="Widened">The Markdown covers more than was selected: the whole of markup the selection cut through, or whole lines across blocks.</param>
public sealed record SelectionSource(string Markdown, string Lines, bool Widened);

public sealed record ClientAnchor(string Quote, string Prefix, string Suffix, int StartHint, int? SrcStart, int? SrcEnd);

/// <param name="Labels">Every label the reviewer picked; <paramref name="Label"/> is the first.</param>
/// <param name="MarkId">The agent mark the annotation answers: drafted with Resolve, or made on a marked span.</param>
/// <param name="ReplyTo">A follow-up in a thread: the thread's first annotation. It carries no label and no anchor.</param>
/// <param name="SpokenRanges">Where in the text the dictation wrote, as [start, end) pairs; the rest was typed.</param>
/// <param name="Alternatives">The recognizer's other guesses at each phrase it settled on.</param>
/// <param name="Skills">The known skills its text names as <c>/name</c>, so the agent sees them without parsing.</param>
/// <param name="LocalTranscript">On a fix with ⚙ "Fix with Local's transcript too": what Whisper heard of the same speech, beside the text Chrome wrote.</param>
/// <param name="Html">From the HTML page only (plan 31); the Markdown page sends none.</param>
public sealed record ClientAnnotation(string Id, string? Label, string? Text, string Scope, ClientAnchor? Anchor, string[]? Labels = null,
    string? MarkId = null, string? MarkSet = null, string? ReplyTo = null, int[][]? SpokenRanges = null, PhraseGuesses[]? Alternatives = null, string[]? Skills = null,
    string? LocalTranscript = null, ClientHtml? Html = null);

/// <param name="Viewport">The frame's width in CSS pixels when the reviewer made the annotation.</param>
public sealed record ClientHtml(int? Viewport = null);

public sealed record PhraseGuesses(string Phrase, string[]? Others);

/// <param name="Button">A send button's id; its settings then decide who answers and how.</param>
/// <param name="Effort">One of <see cref="RunPlan.Efforts"/>; anything else, or none, leaves the model's own default.</param>
public sealed record AgentTicks(bool Repo = false, bool Brief = false, string? Model = null, bool Edit = false, string? Button = null, string? Effort = null);

/// <param name="FixId">For a <c>fix</c>: the open comment the agent's corrected text goes back to.</param>
/// <param name="Agent">Set when New agent is ticked or a send button was clicked.</param>
/// <param name="Sealing">For a <c>fix</c> on words about to be sealed: the flavour, <c>exact</c> or <c>fixed</c>, which says what may be fixed.</param>
public sealed record BrowserEvent(string Kind, string? Mode, string? Decision, ClientAnnotation[]? Annotations, string? FixId = null, AgentTicks? Agent = null, string? Sealing = null);

/// <param name="Html">What only an HTML page knows (plan 31); null for Markdown, so its events read as they always did.</param>
public sealed record AgentAnnotation(
    string Id,
    string? Label,
    string? Text,
    string Scope,
    string? Quote,
    string? Lines,
    int? SourceStart,
    int? SourceEnd,
    bool? Exact,
    int? QuoteLength = null,
    string[]? Labels = null,
    string? MarkId = null,
    string? MarkSet = null,
    bool? Dictated = null,
    string[]? Spoken = null,
    Dictionary<string, string[]>? Maybe = null,
    string? ReplyTo = null,
    string[]? Skills = null,
    string? LocalTranscript = null,
    HtmlTarget? Html = null);

/// <summary>An HTML annotation's own channel for the agent (plan 31): shared fields keep one meaning, and what only HTML knows stays here.</summary>
/// <param name="Element">The start tag of the element the anchor lies in, as written, to find a box by when the file changed since — a box with no text has an empty quote.
/// null for a comment on no element, or where no start tag begins at the place the page sent.</param>
/// <param name="Viewport">The frame's width in CSS pixels when the reviewer made the annotation.</param>
public sealed record HtmlTarget(string? Element, int? Viewport);

/// <param name="Round">Increments with each `open` after a submit; events of an older round are never delivered.</param>
/// <param name="Glossary">On a <c>fix</c>, and on an event with a dictated annotation: the reviewer's terms and known mishearings, when there are any.</param>
/// <param name="ExplainChanges">On Apply &amp; review with ⚙ <c>review.explainChanges</c>: the next round marks why each change was made.</param>
/// <param name="Undone">The agent's changes the reviewer took back with ↶ since its last event, on whichever event comes next.</param>
public sealed record AgentEvent(
    long Seq,
    string Kind,
    string DocId,
    int Round,
    string Path,
    DateTimeOffset At,
    string? Mode = null,
    string? Decision = null,
    bool? FileChanged = null,
    AgentAnnotation[]? Annotations = null,
    string? Reason = null,
    string? Hint = null,
    string? FixId = null,
    AgentTicks? Agent = null,
    SendButton? Button = null,
    EffectiveGlossary? Glossary = null,
    OpenedTarget? Opened = null,
    bool? ExplainChanges = null,
    UndoneChange[]? Undone = null,
    SealedNotice? Sealed = null,
    string? Sealing = null,
    SealChange[]? SealChanges = null);

/// <summary>What the reviewer opened from the page, told to the agent afterwards so it can follow the work.</summary>
/// <param name="Way">One of <see cref="OpenWays"/>.</param>
/// <param name="From"><c>top bar</c>, or <c>link</c> with its text in <paramref name="LinkText"/>.</param>
/// <param name="DocId">For an <c>.md</c>: the review it opened as.</param>
public sealed record OpenedTarget(string Path, string Way, string From, string? LinkText = null, string? DocId = null, string? Url = null);

/// <param name="Target">A link as the document writes it; null for the document's own path in the top bar.</param>
/// <param name="Reveal">Ctrl+click or Shift+click: the file shown selected in its folder instead of opened.</param>
/// <param name="Bar">The top bar's part clicked, one of <see cref="BarParts"/>; null for a link, or with no <paramref name="Target"/> the document shown in its folder.</param>
public sealed record OpenPathRequest(string? Target, string? LinkText = null, bool Reveal = false, string? Bar = null);

public static class BarParts
{
    public const string Name = "name";
    public const string Folder = "folder";
    public const string Root = "root";
}

/// <param name="AlreadyOpen">An <c>.md</c> already open in a tab: the page says so, as no server can bring a tab forward.</param>
/// <param name="Problems">Config files that could not be read; the shipped rules applied in their place.</param>
public sealed record OpenPathResult(string Way, string Path, string? DocId = null, string? Url = null, bool AlreadyOpen = false, string[]? Problems = null);

/// <param name="FixId">Answers a <c>fix</c>: the text goes back to that open comment as a suggestion, as typed, not rendered.</param>
public sealed record PushRequest(string? Text, string? AnnotationId, string? Quote, string? FixId = null);

/// <param name="To">The <c>find</c> it answers; the page shows the outcome.</param>
/// <param name="Paths">As the agent names them, each with an optional <c>:line[:column]</c>.</param>
/// <param name="Reveal">Shows each file selected in its folder instead of opening it.</param>
/// <param name="None">Why nothing opens: the candidates it could not choose between, or that it found none.</param>
public sealed record LaunchRequest(string? To, string[]? Paths, bool Reveal = false, string? None = null);

/// <param name="Way">One of <see cref="OpenWays"/>.</param>
/// <param name="DocId">For an <c>.md</c>: the review it opened as.</param>
public sealed record LaunchedFile(string Path, string Way, int? Line = null, string? DocId = null, bool AlreadyOpen = false);

public sealed record LaunchRefusal(string Named, string Error);

/// <param name="NotOpened">Named beyond the most that open at once.</param>
/// <param name="Problems">Config files that could not be read, or programs not on this PC; the usual way applied in their place.</param>
public sealed record LaunchResult(LaunchedFile[] Opened, LaunchRefusal[]? Refused = null, string[]? NotOpened = null, string[]? Problems = null, string? None = null);

/// <param name="Value">null removes the key.</param>
public sealed record PreferenceRequest(string Scope, string Key, System.Text.Json.Nodes.JsonNode? Value, string? DocId = null);

/// <summary>Sent by `wait` after it has printed the event: only then is the event delivered.</summary>
public sealed record AckRequest(long Seq);

/// <param name="Set">For <c>marks</c> the set it replaces or adds; for <c>unmark</c> the set dropped, null for all.</param>
/// <param name="RunState">For a <c>run</c>: waiting, answering, done, failed or cancelled.</param>
/// <param name="By">Who answered, when it was not the session.</param>
/// <param name="Suggestion">A proposed rewrite of the quote, offered as Use / Dismiss.</param>
/// <param name="Changed">The files a run says it changed.</param>
/// <param name="DocumentChanged">The reviewed document differs from what the page shows: the card offers to re-read it.</param>
/// <param name="CostUsd">Claude Code's estimate; kept, not shown on the card.</param>
/// <param name="Setting">A setting the agent changed: the page re-reads its preferences and shows it.</param>
public sealed record InboxMessage(long Seq, string Kind, DateTimeOffset At, string? Html = null, string? AnnotationId = null, string? Quote = null, string[]? AnnotationIds = null,
    string? Set = null, PlacedMark[]? Marks = null, string? Text = null, string? FixId = null,
    string? RunState = null, string? By = null, string? Error = null, bool? MayEdit = null,
    string? Suggestion = null, string[]? Changed = null, bool? DocumentChanged = null, string? Note = null, decimal? CostUsd = null,
    SettingChange? Setting = null, LaunchResult? Launched = null, ShowTarget? Show = null);

/// <param name="Quote">The exact rendered text, as <c>push --quote</c> takes it.</param>
/// <param name="Lines">Picks the occurrence when the quote appears more than once.</param>
/// <param name="Focus">The mark to start focused, while the reviewer has not picked one.</param>
/// <param name="Before">Text just before the quote, telling repeats within those lines apart.</param>
public sealed record MarkEntry(string Label, string Quote, string? Note = null, string? Lines = null, bool? Focus = null, string? Before = null);

/// <param name="Prefix">The rendered text just before the quote, so the page highlights this occurrence and not the first.</param>
public sealed record PlacedMark(string Id, string Label, string Quote, string? Note, string Lines, int SourceStart, int SourceEnd, bool? Focus = null, string? Prefix = null);

public sealed record MarkRequest(string Set, MarkEntry[] Marks);

/// <param name="Set">null drops every set.</param>
public sealed record UnmarkRequest(string? Set);

/// <param name="NotFound">Quotes that are not in the document as rendered: fix the quote and mark the set again.</param>
public sealed record MarksPlaced(string Set, int Placed, string[]? NotFound, PlacedMark[] Marks);

public sealed record OpenRequest(string Path, bool LaunchBrowser = false);

/// <param name="Browser">set when this open launched one: chrome / chromium / edge / custom / default.</param>
/// <param name="NewWindow">true for the session's first tab — no tab of this server was connected.</param>
/// <param name="Changes">how many changes the page marks since the reviewer last saw the doc; the diff itself never goes to the agent.</param>
/// <param name="Labels"><c>custom</c> when the reviewer's labels differ from the shipped ones: the agent reads them once with <c>edit-md labels</c>.</param>
public sealed record OpenResult(string DocId, string Url, string Path, bool Reopened, bool BrowserConnected, string? Browser = null, bool? NewWindow = null, int Changes = 0, string Labels = "default", bool Listening = false);

/// <param name="Changes">What changed since the page last loaded this doc; empty on a first open.</param>
/// <param name="Channel"><c>release</c> or <c>dev</c>: the page marks a dev build so it is never taken for the released one.</param>
/// <param name="RepoIcon">The repo's emoji, leading the tab title; <paramref name="RepoColor"/> the reviewer's colour for the repo, as <c>#rrggbb</c>.</param>
/// <param name="Html">The rendered Markdown; empty for an HTML page, whose frame loads its own stamped copy from <paramref name="FrameUrl"/>.</param>
/// <param name="Format">One of <see cref="DocumentFormats"/>.</param>
/// <param name="FrameUrl">An HTML page's stamped copy, on the frame's own origin (<c>http://localhost:{port}/html/{docId}/</c>); null for Markdown.</param>
public sealed record DocumentView(string DocId, string Path, string FileName, string Html, string Hash, string Instance, bool Submitted, BlockChange[] Changes, DateTimeOffset SavedAt, string Channel, string? Commit, PathInText[] Paths,
    string? RepoIcon = null, string? RepoColor = null, string Format = DocumentFormats.Markdown, string? FrameUrl = null, DocumentPlace? Place = null);

public sealed record DocumentStatus(string DocId, int Round, string Path, string Url, bool BrowserConnected, bool Submitted, int PendingEvents, bool Listening);

public sealed record ServerStatus(string Url, int Pid, string Instance, DateTimeOffset StartedAt, DocumentStatus[] Docs, string Channel, string? Commit);

/// <param name="Port">Chrome's debugging port on 127.0.0.1, open to any local process while that window lives.</param>
public sealed record DebugLaunched(string DocId, string Url, string Browser, int Port);

public sealed record LocatedAnnotation(string Id, string? Lines);

/// <param name="By"><c>reviewer</c> or <c>agent</c>.</param>
public sealed record ThreadTurn(string By, string Text, DateTimeOffset At);

public sealed record ThreadView(string Id, string? Quote, string? Lines, ThreadTurn[] Turns);

/// <param name="AgentListening">false when no `wait` covers this document: the agent is busy and picks the event up later.</param>
/// <param name="Delegated">A separate run answers: no event for the agent, and no <c>wait</c> needed.</param>
public sealed record EventAccepted(long Seq, LocatedAnnotation[] Located, bool AgentListening, bool? Delegated = null);

public sealed record BriefRequest(string AnnotationId, string Brief);

public sealed record SkillsRanRequest(string[] Names);

/// <summary>
/// 🔏 from the page, or <c>edit-md seal</c> from the chat (plan 29). One of three: new <paramref name="Text"/> placed after <paramref name="After"/>;
/// no text and a block range, sealed as it stands; an <paramref name="Id"/> and text, said anew.
/// </summary>
/// <param name="Hash">The version the page shows; any other is refused, as for ↶.</param>
/// <param name="After">A source offset in the block the words follow; <paramref name="AfterLine"/> names a line instead; neither puts them at the end.</param>
/// <param name="AsSaid">The take as the microphone heard it, when a fix changed it before sealing.</param>
/// <param name="ViaChat">Words the agent copied from the chat: new words only, never a block said anew.</param>
public sealed record SealRequest(string? Text = null, string? Flavour = null, string? Hash = null, int? After = null, int? AfterLine = null,
    int? BlockStart = null, int? BlockEnd = null, string? Id = null, int[][]? SpokenRanges = null, string? AsSaid = null, string? LocalTranscript = null, bool ViaChat = false);

/// <param name="Way">One of <see cref="SealWays"/>.</param>
public sealed record SealedNotice(string Id, string Lines, string Flavour, string Way);

/// <param name="Hash">The version the page shows; any other is refused, as for ↶.</param>
public sealed record UnsealRequest(string Id, string Hash);

/// <summary>↶ on a sealed block changed since it was sealed: its words put back from the ledger.</summary>
/// <param name="Hash">The version the page shows; any other is refused.</param>
public sealed record RestoreRequest(string Id, string Hash);

public static class SealChangeKinds
{
    public const string Changed = "changed";
    public const string Missing = "missing";
}

/// <param name="Change">One of <see cref="SealChangeKinds"/>.</param>
/// <param name="Lines">Where the block stands now; null when it went missing.</param>
/// <param name="Before">The words as sealed; null for a block the server never saw intact.</param>
/// <param name="After">The words now; null when the block went missing or lost its closing marker.</param>
/// <param name="Restored">⚙ <c>seal.onBroken</c> put the words back at once.</param>
/// <param name="Block">For a block gone missing: the whole of it as it stood, markers and hash included, so it can be put back exactly.</param>
public sealed record SealChange(string Id, string? Lines, string Change, string? Before, string? After, bool? Restored = null, string? Block = null);

/// <summary>A sealed block in the file as the page shows it: its words now, for ✏️, and every version the ledger kept, for the hover.</summary>
/// <param name="Words">null while the block has no closing marker.</param>
public sealed record SealView(string Id, string State, string? Flavour, string? Words, SealVersion[] Versions);
