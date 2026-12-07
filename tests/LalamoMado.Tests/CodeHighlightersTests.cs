using LalamoMado.Server;
using Microsoft.Extensions.FileProviders;

namespace LalamoMado.Tests;

public sealed class CodeHighlightersTests
{
    [Fact]
    public void Shiki_comes_first_the_rest_by_id_and_off_last_each_named_as_its_file_declares()
    {
        var choices = CodeHighlighters.Choices([
            ("prism", """export const name = "Prism";"""),
            ("highlightjs", "// highlight.js\nexport const name = \"highlight.js — its own grammars\";\nexport const languages = [];"),
            ("shiki", """export const name = "Shiki — VS Code's grammars";"""),
        ]);

        Assert.Equal(["shiki", "highlightjs", "prism", "off"], choices.Select(choice => choice.Value));
        Assert.Equal(["Shiki — VS Code's grammars", "highlight.js — its own grammars", "Prism", "Off — plain code"], choices.Select(choice => choice.Name));
    }

    [Fact]
    public void A_file_without_a_name_goes_by_its_id_and_one_that_cannot_be_a_page_path_or_is_off_is_left_out()
    {
        var choices = CodeHighlighters.Choices([("mine", "export function paint() {}"), ("my theme", ""), ("off", """export const name = "Mine";""")]);

        Assert.Equal([new SettingChoice("mine", "mine"), new SettingChoice("off", "Off — plain code")], choices);
    }

    [Fact]
    public void A_file_in_the_overlay_replaces_the_installed_one_of_the_same_name_and_adds_its_own()
    {
        var root = Directory.CreateTempSubdirectory("edit-md-highlighters-");
        try
        {
            var installed = Directory.CreateDirectory(Path.Combine(root.FullName, "client", CodeHighlighters.Folder)).Parent!.FullName;
            var overlay = Directory.CreateDirectory(Path.Combine(root.FullName, "overlay", CodeHighlighters.Folder)).Parent!.FullName;
            File.WriteAllText(Path.Combine(installed, CodeHighlighters.Folder, "shiki.js"), """export const name = "Shiki";""");
            File.WriteAllText(Path.Combine(overlay, CodeHighlighters.Folder, "shiki.js"), """export const name = "Shiki, my colours";""");
            File.WriteAllText(Path.Combine(overlay, CodeHighlighters.Folder, "prism.js"), """export const name = "Prism";""");
            File.WriteAllText(Path.Combine(overlay, CodeHighlighters.Folder, "notes.txt"), "not a highlighter");
            using var overlayFiles = new PhysicalFileProvider(overlay);
            using var installedFiles = new PhysicalFileProvider(installed);

            var choices = CodeHighlighters.Found(new CompositeFileProvider(overlayFiles, installedFiles));

            Assert.Equal([new SettingChoice("shiki", "Shiki, my colours"), new SettingChoice("prism", "Prism"), new SettingChoice("off", "Off — plain code")], choices);
        }
        finally
        {
            root.Delete(recursive: true);
        }
    }
}
