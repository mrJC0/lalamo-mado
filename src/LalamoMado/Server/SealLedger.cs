using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace LalamoMado.Server;

public static class SealWays
{
    /// <summary>Words of a comment, sealed with <c>Seal</c> or <c>Seal as said</c>.</summary>
    public const string Comment = "comment";
    /// <summary>A block already in the file, sealed as it stood.</summary>
    public const string Standing = "standing";
    /// <summary>Words the agent copied from the chat, through <c>edit-md seal</c>.</summary>
    public const string Chat = "chat";
    /// <summary>The reviewer said them anew with ✏️.</summary>
    public const string Rephrased = "rephrased";
    /// <summary>The reviewer deleted the block with 🗑: its last words are kept here, gone from the file.</summary>
    public const string Deleted = "deleted";
    /// <summary>Words changed on disk put back from here, by ↶ or by ⚙ <c>seal.onBroken</c>; never a version of its own.</summary>
    public const string Restored = "restored";
}

/// <param name="Words">As sealed, without the quote's <c>&gt; </c>.</param>
/// <param name="Way">One of <see cref="SealWays"/>.</param>
/// <param name="AsSaid">The take as the microphone heard it, when fixes changed it before sealing.</param>
/// <param name="SpokenRanges">Where in <paramref name="AsSaid"/> (or in the words, when nothing was fixed) the dictation wrote; the rest was typed.</param>
/// <param name="LocalTranscript">Whisper's transcript of the same take, when ⚙ kept it.</param>
public sealed record SealVersion(string Words, string Hash, string Flavour, string Way, DateTimeOffset At,
    string? AsSaid = null, int[][]? SpokenRanges = null, string? LocalTranscript = null);

/// <summary>
/// Every version of every sealed block, per document, kept on this PC beside the last-seen versions (plan 29):
/// the hash in the file says that the words changed, this says what they were, so ↶ can put them back with no AI and no git.
/// Kept for good; parallel sessions' servers share the folder, and the last write wins.
/// </summary>
public sealed class SealLedger(string directory)
{
    readonly Lock gate = new();

    public static string NextTo(string preferencesPath) =>
        Path.Combine(Path.GetDirectoryName(Path.GetFullPath(preferencesPath))!, "sealed");

    sealed record LedgerFile(string Path, Dictionary<string, List<SealVersion>> Seals);

    public IReadOnlyDictionary<string, SealVersion[]> All(string documentPath)
    {
        lock (gate)
            return Read(documentPath).Seals.ToDictionary(seal => seal.Key, seal => seal.Value.ToArray());
    }

    public void Record(string documentPath, string id, SealVersion version)
    {
        lock (gate)
        {
            var ledger = Read(documentPath);
            if (!ledger.Seals.TryGetValue(id, out var versions))
                ledger.Seals[id] = versions = [];
            versions.Add(version);
            Directory.CreateDirectory(directory);
            var file = FileOf(documentPath);
            var temporary = $"{file}.{Guid.NewGuid():N}.tmp";
            File.WriteAllText(temporary, JsonSerializer.Serialize(ledger, Wire.Json));
            File.Move(temporary, file, overwrite: true);
        }
    }

    LedgerFile Read(string documentPath)
    {
        var file = FileOf(documentPath);
        try
        {
            if (File.Exists(file) && JsonSerializer.Deserialize<LedgerFile>(File.ReadAllText(file), Wire.Json) is { } read)
                return read with { Seals = new(read.Seals) };
        }
        catch (JsonException)
        {
            // Kept aside, not overwritten: it is the only record of what the words were.
            File.Move(file, $"{file}.unreadable-{DateTime.UtcNow:yyyyMMddHHmmss}", overwrite: true);
        }
        return new(DocumentKey.Of(documentPath), []);
    }

    string FileOf(string documentPath) =>
        Path.Combine(directory, Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(DocumentKey.Of(documentPath))))[..16] + ".json");
}
