using System.Globalization;
using System.Text.Json.Nodes;

namespace LalamoMado.Server;

public static class SettingTypes
{
    public const string Toggle = "toggle";
    public const string Choice = "choice";
    public const string Number = "number";
    public const string Hotkey = "hotkey";
}

/// <summary>What a hotkey may be bound to.</summary>
public static class KeyForms
{
    /// <summary>A key with Ctrl or Alt: <c>Ctrl+Shift+Enter</c>, <c>Alt+F2</c>.</summary>
    public const string Combo = "combo";
    /// <summary>A combo, or modifiers pressed and released alone: <c>Ctrl+Shift tapped</c>.</summary>
    public const string ComboOrTap = "combo-or-tap";
    /// <summary>A label's: Alt and a digit from 1 to 9, which while stamping the digit alone also picks.</summary>
    public const string AltDigit = "alt-digit";
}

public sealed record SettingChoice(string Value, string Name);

/// <param name="Name">The line in ⚙.</param>
/// <param name="Description">For the reviewer, on hover, and for the agent, which reads it to find the setting asked for.</param>
/// <param name="Scopes">Where a value may be kept; the first is where ⚙ and <c>--set</c> without <c>--scope</c> keep it.</param>
/// <param name="Requires"><c>dictation</c>: the browser can dictate; <c>local</c>: Whisper is installed. The page shows the setting only then.</param>
/// <param name="KeyForm">For a hotkey, one of <see cref="KeyForms"/>; an empty value leaves the action without a key.</param>
/// <param name="Value">In a listing: the value in effect.</param>
/// <param name="From">In a listing: the scope the value comes from, or <c>default</c>.</param>
public sealed record Setting(string Key, string Section, string Name, string Description, string Type, JsonNode Default, string[] Scopes,
    SettingChoice[]? Choices = null, double? Min = null, double? Max = null, double? Step = null, string? Requires = null, string? KeyForm = null,
    JsonNode? Value = null, string? From = null);

/// <param name="Value">The value as typed after <c>=</c>; null removes it from the scope.</param>
/// <param name="Where">A folder in the repository whose level applies when no document is named: where the agent runs.</param>
public sealed record SettingRequest(string Key, string? Value, string? Scope = null, string? DocId = null, string? Where = null);

/// <summary>What changed, for every open page: it re-reads its preferences and shows the change.</summary>
public sealed record SettingChange(string Key, string Scope, JsonNode? Value);

public sealed class SettingRefusal(string message) : Exception(message);

/// <summary>
/// Every setting the reviewer or the agent may change (plan 17): ⚙ is built from this list, and <c>edit-md settings</c> lists and changes it.
/// Values live in <see cref="Preferences"/>; a key here is a key there.
/// </summary>
public static class SettingsRegistry
{
    static readonly string[] AnyScope = [PreferenceScopes.Pc, PreferenceScopes.Repo, PreferenceScopes.Session, PreferenceScopes.Document];
    // Local dictation depends on this PC's GPU and models, so a repo or a document cannot ask for it.
    static readonly string[] ThisMachine = [PreferenceScopes.Pc, PreferenceScopes.Session];

    public static Setting[] For(DictationStatus local, CommentLabel[] labels, SettingChoice[] highlighters) =>
    [
        new("scroll.adaptive", "Comments", "Scroll a selection above the comment popup",
            "When the comment popup would cover the text you selected, the page scrolls the text above it.",
            SettingTypes.Toggle, true, AnyScope),
        new("labels.descriptionDelaySeconds", "Comments", "Seconds until a label's hover adds its description",
            "Hovering a label chip names it at once; its description and keys follow after this many seconds. 0 shows them at once.",
            SettingTypes.Number, 1, AnyScope, Min: 0, Max: 10, Step: 0.5),
        new("threads.highlightOpensCard", "Threads", "Clicking a chat's highlight opens the small card, not the large panel",
            "Off: a chat's highlight in the document opens the large thread panel, as the right pane does. On: it opens the small card at the click.",
            SettingTypes.Toggle, false, AnyScope),
        new("chats.openingCountsAsReturn", "Threads", "Opening a chat counts as coming back to it",
            "Off: only a send into a chat gives a chat hidden under +N ▾ in the top bar its chip back. On: opening it, from the right pane, the panel or +N ▾, does too.",
            SettingTypes.Toggle, false, AnyScope),
        new("chats.agentThreads", "Threads", "Chats the agent starts get a chip in the top bar",
            "The agent's own threads, and its replies to drafts you sent as a group, get a chip marked 🤖 from its first reply. Off: only the chats you started.",
            SettingTypes.Toggle, true, AnyScope),
        new("chats.hoverPreview", "Threads", "Hovering a chat's chip shows its whole label and the last messages",
            "On: hovering a chip in the top bar, or a chat under +N ▾, shows a card at once with the chip's whole label, your last follow-up and the agent's last reply. Off: the browser's own hover, after its delay, with the label and when you last sent.",
            SettingTypes.Toggle, true, AnyScope),
        new("chats.replyGrows", "Threads", "A chat's reply box grows with what you write",
            "On: the reply box in the chat panel grows with its text, dictated or typed, up to half the panel, then scrolls. Off: it keeps the height you drag the bar above it to, two rows unless you do. Either way that bar sets its least height, and a double-click on it gives the two rows back.",
            SettingTypes.Toggle, true, AnyScope),
        new("annotations.order", "Panes", "Order of the cards in the right pane",
            "The right pane lists your annotations in document order, newest first, last edited first, or by when you last came back to their chat; its own picker changes it too.",
            SettingTypes.Choice, "document", AnyScope,
            [new("document", "Document order"), new("created", "Newest first"), new("edited", "Last edited"), new("active", "Last active")]),
        new("annotations.compact", "Panes", "Compact cards, one line each",
            "One line per card in the right pane: its label, id, state and the start of your comment; replies and buttons hide. Its Compact tick changes it too.",
            SettingTypes.Toggle, false, AnyScope),
        new("annotations.repliesOnly", "Panes", "Only the cards the agent answered",
            "The right pane lists only the annotations the agent replied to. Its Replies tick changes it too.",
            SettingTypes.Toggle, false, AnyScope),
        new("bar.repo", "Panes", "Start the top bar's file name with its repo",
            "The repo's folder leads the file's name, as lalamo-mado › plan.md; outside a git repo, the folder this session started in. A click on it opens it in VS Code when VS Code has opened it before, else in the file manager. A file outside the session's repo shows a red arrow and its folder in red, either way.",
            SettingTypes.Toggle, true, AnyScope),
        new("bar.parent", "Panes", "Show the file's own folder in the top bar",
            "The folder the file sits in, before its name, with … for any folders between it and the repo's. A click on it shows the file in its folder.",
            SettingTypes.Toggle, false, AnyScope),
        new("bar.fullPath", "Panes", "Show the document's full path in the top bar",
            "Off: the top bar names the file, led by its repo and its own folder as set above, with its full path on hover. On: all its folders show before it in small type, cut from the start when the chat chips need the room, in place of the other two. Either way a click on the name opens the file in its program, and 📂 shows it in its folder.",
            SettingTypes.Toggle, false, AnyScope),
        new("links.paths", "Panes", "Paths written in the text open with a click",
            "A path the document writes as plain text, as client/app.js or C:\\notes\\todo.txt, becomes a link when it names an existing file or folder, and opens as a written link does. Off: only written links open.",
            SettingTypes.Toggle, true, AnyScope),
        new("outline.shown", "Panes", "Show the outline",
            "The left pane with the headings, the marks and the seeks; ☰ in the bar shows or hides it too. A narrow window starts with it hidden.",
            SettingTypes.Toggle, true, AnyScope),
        new("look.sideSpace", "Look", "Space beside the text, in % of its column",
            "The empty space left and right of the document's text, as a share of the column between the panes; never less than the room the change bars and the mark ticks need.",
            SettingTypes.Number, 8, AnyScope, Min: 0, Max: 30, Step: 1),
        new("look.theme", "Look", "Theme",
            "Light or dark colours for the page and its diagrams: the system's choice, or always light, or always dark.",
            SettingTypes.Choice, "system", AnyScope, [new("system", "Follow the system"), new("light", "Light"), new("dark", "Dark")]),
        new("look.codeHighlighter", "Look", "What colours fenced code",
            "A fence that names its language, as ```json does, is coloured by this highlighter, in the document and in the agent's replies. Shiki: the grammars VS Code itself uses. Off: plain code. A highlighter file dropped into the overlay folder's highlighters/ is listed here too.",
            SettingTypes.Choice, CodeHighlighters.Default, AnyScope, highlighters),
        new("look.codeTheme", "Look", "Colours of code blocks",
            "Dark: code blocks in VS Code's Dark+, as its editor shows code by default, whatever the page's theme. Follow the page: Light+ on a light page, Dark+ on a dark one. Light: always Light+.",
            SettingTypes.Choice, "dark", AnyScope, [new("dark", "Dark, as VS Code's editor"), new("page", "Follow the page's theme"), new("light", "Light")]),
        new("look.repoColor", "Look", "How the repo's colour shows",
            "The colour /setup-repo-icon keeps for this repo in your repo registry, so windows of several repos tell apart at a glance: a chip behind the file name, a stripe along the top bar, a tint of the side panes, or not at all. A repo without a colour looks the same either way.",
            SettingTypes.Choice, "chip", AnyScope,
            [new("chip", "A chip behind the file name"), new("stripe", "A stripe along the top bar"), new("tint", "A tint of the side panes"), new("off", "Off")]),
        new("look.docWidth", "Look", "Longest line, in characters; 0 fills the column",
            "0: the text takes the whole column between the panes, and dragging a pane's edge sets the line length. A number caps a line at that many characters and centres the text, as 110 did before.",
            SettingTypes.Number, 0, AnyScope, Min: 0, Max: 300, Step: 10),
        new("agent.show", "Agent", "When the agent shows you a place",
            "The agent can scroll the page to a place it wants you to see, with edit-md show. Jump: it goes there at once, unless you are typing, dictating, in the comment popup or scrolling — then a chip in the bar offers the jump. Chip: always the chip.",
            SettingTypes.Choice, "jump", AnyScope, [new("jump", "Jump, unless you're busy"), new("offer", "Always offer a chip")]),
        new("copy.ctrlC", "Comments", "What Ctrl+C copies from a selection",
            "Text: the selected text as the page shows it, as always. As 📋: rich text and the selection's Markdown from the file, as the 📋 button beside the file name copies a selection.",
            SettingTypes.Choice, "text", AnyScope, [new("text", "The text as shown"), new("rich", "As 📋: rich text and Markdown")]),
        new("seal.onBroken", "Comments", "When sealed words change on disk",
            "Sealed words are yours: the server watches each open file and tells the agent when anyone else changed them. Offer ↶: the block turns red beside the words as sealed, and ↶ puts them back. Put back at once: the server restores them itself, which can fight an agent in the middle of an edit.",
            SettingTypes.Choice, "offer", AnyScope, [new("offer", "Offer ↶"), new("restore", "Put them back at once")]),
        new("review.explainChanges", "Agent", "After Apply & review, mark why each change was made",
            "The next round opens with a mark set, applied: one mark per note the agent acted on, in that note's label and colour, saying what it did. The change bars say where; these say why. Off saves the agent the tokens.",
            SettingTypes.Toggle, true, AnyScope),
        new("changes.detail", "Changes", "What a changed block's card shows",
            "Words: the new text with the inserted words tinted and the removed ones struck through. Before and after: the new text, and the old one under it.",
            SettingTypes.Choice, "words", AnyScope, [new("words", "Words, inserted and struck"), new("both", "Before and after")]),
        new("changes.undo", "Changes", "↶ on a change puts its block back",
            "A change card in the left pane gets ↶: the block goes back to what it said before the agent's edit, written into the file with no AI in the path. The agent hears of it with your next send or submit.",
            SettingTypes.Toggle, false, AnyScope),
        new("dictation.always", "Dictation", "Dictate as soon as a comment opens",
            "The microphone listens whenever a comment or a reply box opens; 🎤 and Ctrl+D still stop it.",
            SettingTypes.Toggle, false, AnyScope, Requires: "dictation"),
        new("dictation.pauseInBackground", "Dictation", "Listen only in the window you are in",
            "On: when this window or tab loses focus — another review window, another tab, the chat — dictation pauses, the words already heard still landing, and picks up again in the same box when you come back. A box that opens while you are elsewhere waits for you too. Off: dictation keeps listening in the background until you stop it.",
            SettingTypes.Toggle, true, AnyScope, Requires: "dictation"),
        new("dictation.offerCorrections", "Dictation", "Offer to remember dictated words you correct",
            "When you type over dictated words, or accept a ✨ Fix, a row under the box offers to keep the pair in the glossary, for this repo or for you.",
            SettingTypes.Toggle, true, AnyScope, Requires: "dictation"),
        new("dictation.language", "Dictation", "Dictation language",
            "The language dictation listens for; CZ/EN beside 🎤 switches it too.",
            SettingTypes.Choice, "cs-CZ", AnyScope, [new("cs-CZ", "Czech"), new("en-US", "English")], Requires: "dictation"),
        new("dictation.engine", "Dictation", "Engine",
            "Chrome: its speech service, over the internet. Local: Whisper on this PC. The Chrome / Local badge beside CZ/EN switches it too.",
            SettingTypes.Choice, "chrome", ThisMachine, [new("chrome", "Chrome — its speech service"), new("local", "Local — Whisper on this PC")], Requires: "local"),
        new("dictation.model", "Dictation", "Local's model",
            "The Whisper model Local transcribes with; Turbo is faster, Large v3 slower and no more accurate in real use.",
            SettingTypes.Choice, "turbo", ThisMachine, [.. local.Models.Where(model => model.Present).Select(model => new SettingChoice(model.Id, model.Name))], Requires: "local"),
        new("dictation.fixWithLocal", "Dictation", "Fix with Local's transcript too: while Chrome dictates, keep the sound for ✨",
            "✨ Fix, the agent's correction of misheard words, then also reads Local's transcript of the same speech beside Chrome's. Nothing is transcribed until you press ✨.",
            SettingTypes.Toggle, false, ThisMachine, Requires: "local"),
        .. Hotkeys(labels),
    ];

    /// <summary>Every action with a key, by a stable id that survives a heavily tailored page; a label's default comes from its list's digit.</summary>
    static IEnumerable<Setting> Hotkeys(CommentLabel[] labels) =>
    [
        Hotkey("comment.add", "Add the comment; in the thread panel, send the follow-up", "Ctrl+Enter"),
        Hotkey("comment.sendNow", "Send the comment to the agent now", "Ctrl+Shift+Enter"),
        Hotkey("comment.general", "Open a comment on the whole document, as + General does", "Alt+G"),
        Hotkey("dictation.toggle", "Start or stop dictating", "Ctrl+D"),
        Hotkey("skills.open", "Open the skill picker in a comment", "Ctrl+Space"),
        Hotkey("stamp.palette", "Open the label palette; twice, stamp with the last label again", "Ctrl+Shift tapped", KeyForms.ComboOrTap),
        Hotkey("chats.overview", "Open the chat overview: every chat on one screen, with a search", ""),
        .. labels.Where(label => label.Hidden != true && label.Point != true).Select(label =>
            Hotkey($"label.{label.Id}", $"Label {label.Icon} {label.Name}: pick it in a comment, or stamp with it", label.Hotkey is { } digit ? $"Alt+{digit}" : "", KeyForms.AltDigit)),
    ];

    static Setting Hotkey(string action, string name, string defaultKey, string form = KeyForms.Combo) =>
        new($"hotkeys.{action}", "Hotkeys", name,
            $"{name}. When two actions want one key, the value kept for the more specific level wins and the other action loses the key.",
            SettingTypes.Hotkey, defaultKey, AnyScope, KeyForm: form);

    public static Setting[] Listed(Setting[] settings, PreferenceView values) =>
        [.. settings.Select(setting => values.Effective(setting.Key) is ({ } value, { } scope)
            ? setting with { Value = value, From = scope }
            : setting with { Value = setting.Default, From = "default" })];

    /// <summary>Reads a value as typed on the command line; anything the setting does not allow is refused with what it allows.</summary>
    public static JsonNode Parse(Setting setting, string typed)
    {
        var text = typed.Trim();
        switch (setting.Type)
        {
            case SettingTypes.Toggle:
                return text.ToLowerInvariant() switch
                {
                    "true" or "on" or "yes" => true,
                    "false" or "off" or "no" => false,
                    _ => throw new SettingRefusal($"{setting.Key} is on or off: true or false."),
                };
            case SettingTypes.Number:
                if (double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var number) && number >= (setting.Min ?? double.MinValue) && number <= (setting.Max ?? double.MaxValue))
                    return number;
                throw new SettingRefusal($"{setting.Key} is a number from {setting.Min} to {setting.Max}.");
            case SettingTypes.Hotkey:
                return KeyNames.Normalized(text, setting.KeyForm ?? KeyForms.Combo)
                    ?? throw new SettingRefusal($"{setting.Key} takes {KeyNames.Allowed(setting.KeyForm ?? KeyForms.Combo)}, or none to leave it without a key.");
            default:
                return setting.Choices?.FirstOrDefault(choice => string.Equals(choice.Value, text, StringComparison.OrdinalIgnoreCase))?.Value
                    ?? throw new SettingRefusal($"{setting.Key} is one of: {string.Join(", ", setting.Choices?.Select(choice => choice.Value) ?? [])}.");
        }
    }

    public static Setting Find(Setting[] settings, string key) =>
        settings.FirstOrDefault(setting => setting.Key == key)
        ?? throw new SettingRefusal($"No setting {key}. Known: {string.Join(", ", settings.Select(setting => setting.Key))}.");

    public static string ScopeFor(Setting setting, string? asked)
    {
        var scope = asked ?? setting.Scopes[0];
        return setting.Scopes.Contains(scope) ? scope : throw new SettingRefusal($"{setting.Key} may be kept for: {string.Join(", ", setting.Scopes)}.");
    }
}

/// <summary>Keys as the page names them: modifiers in the order Ctrl, Alt, Shift, then the key — <c>Ctrl+Shift+Enter</c>, <c>Alt+5</c>, <c>Ctrl+Shift tapped</c>.</summary>
public static class KeyNames
{
    static readonly string[] ModifierOrder = ["Ctrl", "Alt", "Shift"];
    static readonly string[] NamedKeys = ["Enter", "Space", .. Enumerable.Range(1, 12).Select(number => $"F{number}")];
    const string Tapped = " tapped";

    /// <returns>The key in its one spelling, "" for none, or null when the form does not allow it.</returns>
    public static string? Normalized(string typed, string form)
    {
        var text = typed.Trim();
        if (text.Length == 0 || text.Equals("none", StringComparison.OrdinalIgnoreCase))
            return "";
        var tapped = text.EndsWith(Tapped, StringComparison.OrdinalIgnoreCase);
        var parts = (tapped ? text[..^Tapped.Length] : text).Split('+', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0)
            return null;
        var modifiers = new HashSet<string>();
        foreach (var part in tapped ? parts : parts[..^1])
            if (Modifier(part) is { } modifier)
                modifiers.Add(modifier);
            else
                return null;
        var ordered = string.Join("+", ModifierOrder.Where(modifiers.Contains));
        if (tapped)
            // One modifier tapped alone is taken: Alt ends the stamp, and Ctrl or Shift start every other shortcut.
            return form == KeyForms.ComboOrTap && modifiers.Count >= 2 && parts.Length == modifiers.Count ? $"{ordered}{Tapped}" : null;
        if (KeyOf(parts[^1]) is not { } key)
            return null;
        if (form == KeyForms.AltDigit)
            return ordered == "Alt" && key is [>= '1' and <= '9'] ? $"Alt+{key}" : null;
        return modifiers.Contains("Ctrl") || modifiers.Contains("Alt") ? $"{ordered}+{key}" : null;
    }

    public static string Allowed(string form) => form switch
    {
        KeyForms.AltDigit => "Alt with a digit from 1 to 9, as Alt+5",
        KeyForms.ComboOrTap => "a key with Ctrl or Alt, as Ctrl+K, or two modifiers tapped alone, as Ctrl+Shift tapped",
        _ => "a key with Ctrl or Alt, as Ctrl+M or Ctrl+Shift+Enter",
    };

    static string? Modifier(string part) => part.ToLowerInvariant() switch
    {
        "ctrl" or "control" or "cmd" or "meta" => "Ctrl",
        "alt" or "option" => "Alt",
        "shift" => "Shift",
        _ => null,
    };

    static string? KeyOf(string part) =>
        part.Length == 1 && char.IsAsciiLetterOrDigit(part[0]) ? part.ToUpperInvariant()
        : NamedKeys.FirstOrDefault(named => named.Equals(part, StringComparison.OrdinalIgnoreCase));
}
