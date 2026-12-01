using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class OpenersTests : IDisposable
{
    readonly string folder = Directory.CreateTempSubdirectory("edit-md-openers-").FullName;
    readonly List<(string Program, string Arguments)> started = [];
    readonly List<string> openedWithDefault = [];

    string UserConfig => Path.Combine(folder, "home", Openers.FileName);
    string Repo => Path.Combine(folder, "repo");
    string RepoConfig => Path.Combine(Repo, ".claude", "edit-md", Openers.FileName);
    string Plan => Path.Combine(Repo, "docs", "plan.md");

    public OpenersTests()
    {
        Directory.CreateDirectory(Path.Combine(Repo, ".git"));
        foreach (var file in new[] { Plan, Path.Combine(Repo, "docs", "notes.md"), Path.Combine(Repo, "docs", "build.log"), Path.Combine(Repo, "docs", "setup.ps1"), Path.Combine(Repo, "docs", "My Report.pdf") })
            Write(file, "x");
    }

    public void Dispose() => Directory.Delete(folder, recursive: true);

    static void Write(string path, string content)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, content);
    }

    Openers NewOpeners() => new(UserConfig, (program, arguments) => started.Add((program, arguments)), openedWithDefault.Add);

    OpenChoice Choose(string? target) => NewOpeners().Choose(Plan, target, []);

    [Theory]
    [InlineData("notes.md", OpenWays.Review)]
    [InlineData("build.log", OpenWays.Default)]
    [InlineData("setup.ps1", OpenWays.Reveal)]
    [InlineData("../docs", OpenWays.Folder)]
    [InlineData("My%20Report.pdf", OpenWays.Default)]
    public void A_link_opens_by_its_kind(string link, string way) =>
        Assert.Equal(way, Choose(link).Way);

    [Fact]
    public void The_top_bar_shows_the_document_in_its_folder()
    {
        var choice = Choose(null);

        Assert.Equal((OpenWays.Reveal, Plan), (choice.Way, choice.Path));
    }

    [Fact]
    public void A_link_resolves_against_the_document_folder_and_drops_its_anchor()
    {
        Assert.Equal(Path.Combine(Repo, "docs", "notes.md"), Choose("./notes.md#goal").Path);
        Assert.Equal(Path.Combine(Repo, "docs", "notes.md"), Choose(new Uri(Path.Combine(Repo, "docs", "notes.md")).AbsoluteUri).Path);
    }

    [Fact]
    public void Nothing_on_disk_is_refused() =>
        Assert.Contains("Nothing on disk", Assert.Throws<OpenRefusal>(() => Choose("missing.md")).Message);

    [Fact]
    public void A_runnable_file_never_reaches_the_system_default_but_an_explicit_entry_runs_it()
    {
        var openers = NewOpeners();
        openers.Launch(openers.Choose(Plan, "setup.ps1", []));
        Assert.Empty(openedWithDefault);
        Assert.Single(started);

        Write(UserConfig, """{"extensions": {".ps1": {"program": "code", "arguments": "\"{path}\""}}}""");
        Assert.Equal(OpenWays.Program, Choose("setup.ps1").Way);
    }

    [Fact]
    public void The_repo_config_wins_over_the_user_one_per_key()
    {
        Write(UserConfig, """{"folder": {"program": "user-files", "arguments": "{path}"}, "extensions": {"log": {"program": "user-log", "arguments": "{path}"}}}""");
        Write(RepoConfig, """{"extensions": {".log": {"program": "repo-log", "arguments": "{path}"}}}""");

        var config = NewOpeners().For(Plan, []);

        Assert.Equal("user-files", config.Folder!.Program);
        Assert.Equal("repo-log", config.Extensions![".log"].Program);
    }

    [Fact]
    public void A_broken_config_is_reported_and_the_shipped_rules_apply()
    {
        Write(UserConfig, "{ not json");
        var problems = new List<string>();

        var choice = NewOpeners().Choose(Plan, "build.log", problems);

        Assert.Equal(OpenWays.Default, choice.Way);
        Assert.Contains(UserConfig, Assert.Single(problems));
    }

    [Fact]
    public void The_path_fills_the_arguments_template_as_written()
    {
        var path = Path.Combine(Repo, "docs", "My Report.pdf");

        Assert.Equal($"/select,\"{path}\"", Openers.CommandLine(new("explorer.exe", "/select,\"{path}\""), path));
        Assert.Equal($"\"{Path.Combine(Repo, "docs")}\"", Openers.CommandLine(new("files", "\"{folder}\""), path));
    }

    [Theory]
    [InlineData("viewer.exe", "a\"b.txt")]
    [InlineData("viewer.cmd", "a&b.txt")]
    [InlineData("viewer.bat", "100%.txt")]
    public void A_path_that_would_break_out_of_its_command_line_is_refused(string program, string name) =>
        Assert.Throws<OpenRefusal>(() => Openers.CommandLine(new(program, "\"{path}\""), Path.Combine(Repo, name)));

    [Fact]
    public void A_short_8_3_name_that_does_not_expand_is_refused() =>
        Assert.Contains("8.3", Assert.Throws<OpenRefusal>(() => Choose(@"C:\NOSUCH~9\notes.md")).Message);
}
