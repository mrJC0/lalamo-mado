using System.Text.RegularExpressions;
using Microsoft.Extensions.FileProviders;

namespace LalamoMado.Server;

/// <summary>
/// The highlighters ⚙ offers for fenced code (plan 26): one file each in the client's <c>highlighters/</c>, the installed ones and the reviewer's overlay,
/// as Local's models are the ones installed. A file names itself with <c>export const name = "…";</c>; Off is always there.
/// </summary>
public static partial class CodeHighlighters
{
    public const string Folder = "highlighters";
    public const string Default = "shiki";
    public const string Off = "off";

    /// <param name="clientFiles">The overlay before the installed client, so a file of the same name in the overlay replaces the installed one.</param>
    public static SettingChoice[] Found(IFileProvider clientFiles) =>
        Choices(clientFiles.GetDirectoryContents(Folder)
            .Where(file => !file.IsDirectory && file.Name.EndsWith(".js", StringComparison.OrdinalIgnoreCase))
            .Select(file => (Path.GetFileNameWithoutExtension(file.Name), SourceOf(file))));

    /// <summary>The default first, the rest by id, Off last; a file whose name cannot be a page path is left out.</summary>
    public static SettingChoice[] Choices(IEnumerable<(string Id, string Source)> files) =>
    [
        .. files.Where(file => PathSafeId().IsMatch(file.Id) && file.Id != Off)
            .Select(file => new SettingChoice(file.Id, NameDeclaration().Match(file.Source) is { Success: true } declared ? declared.Groups[1].Value : file.Id))
            .OrderBy(choice => choice.Value != Default).ThenBy(choice => choice.Value, StringComparer.Ordinal),
        new(Off, "Off — plain code"),
    ];

    static string SourceOf(IFileInfo file)
    {
        try
        {
            using var reader = new StreamReader(file.CreateReadStream());
            return reader.ReadToEnd();
        }
        catch (IOException)
        {
            return "";
        }
    }

    [GeneratedRegex("^[A-Za-z0-9_-]+$")]
    private static partial Regex PathSafeId();

    [GeneratedRegex("""^export const name = "([^"\r\n]+)";""", RegexOptions.Multiline)]
    private static partial Regex NameDeclaration();
}
