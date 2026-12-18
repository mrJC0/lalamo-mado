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
    string Viewer => Path.Combine(folder, "tools", "viewer.exe");

    public OpenersTests()
    {
        Directory.CreateDirectory(Path.Combine(Repo, ".git"));
        foreach (var file in new[] { Plan, Path.Combine(Repo, "docs", "notes.md"), Path.Combine(Repo, "docs", "build.log"), Path.Combine(Repo, "docs", "setup.ps1"), Path.Combine(Repo, "docs", "My Report.pdf") })
            Write(file, "x");
        Write(Viewer, "x");
    }

    public void Dispose() => Directory.Delete(folder, recursive: true);

    static void Write(string path, string content)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, content);
    }

    void WriteViewerFor(string extension, string arguments) =>
        Write(UserConfig, System.Text.Json.JsonSerializer.Serialize(new { extensions = new Dictionary<string, object> { [extension] = new { program = Viewer, arguments } } }));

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

    [Theory]
    [InlineData("notes.md", OpenWays.Reveal)]
    [InlineData("build.log", OpenWays.Reveal)]
    [InlineData("../docs", OpenWays.Folder)]
    public void Shift_click_shows_a_file_in_its_folder_and_still_opens_a_folder(string link, string way) =>
        Assert.Equal(way, NewOpeners().Choose(Plan, link, [], reveal: true).Way);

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

        WriteViewerFor(".ps1", "\"{path}\"");
        Assert.Equal(OpenWays.Program, Choose("setup.ps1").Way);
    }

    [Fact]
    public void The_repo_config_wins_over_the_user_one_per_key()
    {
        Write(UserConfig, """{"folder": {"program": "user-files", "arguments": "{path}"}, "extensions": {"log": {"program": "user-log", "arguments": "{path}"}}}""");
        Write(RepoConfig, """{"extensions": {".log": {"program": "repo-log", "arguments": "{path}"}}}""");

        var config = NewOpeners().For(Plan, []);

        Assert.Equal(["user-files"], config.Folder!.Program);
        Assert.Equal(["repo-log"], config.Extensions![".log"].Program);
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

        Assert.Equal($"/select,\"{path}\"", Openers.CommandLine(new(["explorer.exe"], "/select,\"{path}\""), path));
        Assert.Equal($"\"{Path.Combine(Repo, "docs")}\"", Openers.CommandLine(new(["files"], "\"{folder}\""), path));
    }

    [Theory]
    [InlineData("viewer.exe", "a\"b.txt")]
    [InlineData("viewer.cmd", "a&b.txt")]
    [InlineData("viewer.bat", "100%.txt")]
    public void A_path_that_would_break_out_of_its_command_line_is_refused(string program, string name) =>
        Assert.Throws<OpenRefusal>(() => Openers.CommandLine(new([program], "\"{path}\""), Path.Combine(Repo, name)));

    [Fact]
    public void A_short_8_3_name_that_does_not_expand_is_refused() =>
        Assert.Contains("8.3", Assert.Throws<OpenRefusal>(() => Choose(@"C:\NOSUCH~9\notes.md")).Message);

    [Theory]
    [InlineData("RunPlan.cs:20:5", "RunPlan.cs", 20, 5)]
    [InlineData("src/RunPlan.cs:20", "src/RunPlan.cs", 20, null)]
    [InlineData(@"C:\repo\RunPlan.cs:7", @"C:\repo\RunPlan.cs", 7, null)]
    [InlineData(@"C:\repo\RunPlan.cs", @"C:\repo\RunPlan.cs", null, null)]
    [InlineData("RunPlan.cs#L42-L51", "RunPlan.cs", 42, null)]
    public void A_named_path_splits_from_its_line_and_column(string named, string path, int? line, int? column) =>
        Assert.Equal((path, line, column), Openers.SplitLine(named));

    [Fact]
    public void A_link_anchor_names_the_line_and_the_program_gets_it()
    {
        WriteViewerFor(".log", "-g \"{path}:{line}:{column}\"");
        var openers = NewOpeners();

        var choice = openers.Choose(Plan, "build.log#L20C5", []);
        openers.Launch(choice);

        Assert.Equal((20, 5), (choice.Line, choice.Column));
        Assert.Equal((Viewer, $"-g \"{Path.Combine(Repo, "docs", "build.log")}:20:5\""), Assert.Single(started));
    }

    [Fact]
    public void The_template_takes_the_session_folder_and_the_program_folder_and_line_1_when_unknown()
    {
        var path = Path.Combine(Repo, "docs", "build.log");

        var commandLine = Openers.CommandLine(new([Viewer], "\"{sessionFolder}\" -g \"{path}:{line}:{column}\" {programDir}"), path, sessionFolder: Repo);

        Assert.Equal($"\"{Repo}\" -g \"{path}:1:1\" {Path.GetDirectoryName(Viewer)}", commandLine);
    }

    [Fact]
    public void The_first_program_found_on_this_PC_wins_and_a_pattern_takes_the_newest()
    {
        var older = Path.Combine(folder, "tools", "Rider 2025.3", "bin", "rider64.exe");
        var newer = Path.Combine(folder, "tools", "Rider 2026.1", "bin", "rider64.exe");
        Write(older, "x");
        Write(newer, "x");
        File.SetLastWriteTimeUtc(older, DateTime.UtcNow.AddDays(-30));

        Assert.Equal(Viewer, ProgramLookup.First([Path.Combine(folder, "missing.exe"), Viewer]));
        Assert.Equal(newer, ProgramLookup.First([Path.Combine(folder, "tools", "Rider *", "bin", "rider64.exe")]));
        Assert.Null(ProgramLookup.First(["no-such-program-anywhere"]));
    }

    [Fact]
    public void A_program_not_on_this_PC_opens_the_usual_way_and_says_so()
    {
        Write(UserConfig, """{"extensions": {".log": {"program": ["no-such-viewer", "C:\\nowhere\\viewer.exe"], "arguments": "{path}"}}}""");
        var problems = new List<string>();

        var choice = NewOpeners().Choose(Plan, "build.log", problems);

        Assert.Equal(OpenWays.Default, choice.Way);
        Assert.Contains("no-such-viewer", Assert.Single(problems));
    }

    string Storage => Path.Combine(folder, "workspaceStorage");

    Openers WithVsCode(string[] vsCode) => new(UserConfig, (program, arguments) => started.Add((program, arguments)), openedWithDefault.Add, Repo, vsCode, Storage);

    // As VS Code writes it on Windows: file:///c%3A/Users/..., the drive in lower case and its colon escaped.
    void RecordWorkspace(string opened)
    {
        var uri = new Uri(LongPath.Of(opened)).AbsoluteUri;
        if (OperatingSystem.IsWindows())
            uri = $"file:///{char.ToLowerInvariant(uri[8])}%3A{uri[10..]}";
        Write(Path.Combine(Storage, Guid.NewGuid().ToString("N"), "workspace.json"), $$"""{"folder": "{{uri}}"}""");
    }

    [Fact]
    public void VS_Code_knows_a_folder_by_the_record_it_keeps_and_not_one_it_never_opened()
    {
        RecordWorkspace(Repo);

        Assert.True(VsCodeWorkspaces.Knows(Repo + Path.DirectorySeparatorChar, Storage));
        Assert.False(VsCodeWorkspaces.Knows(Path.Combine(Repo, "docs"), Storage));
        Assert.False(VsCodeWorkspaces.Knows(Repo, Path.Combine(folder, "no-storage")));
    }

    [Fact]
    public void The_bars_leading_folder_opens_in_VS_Code_when_it_opened_it_before_else_in_the_file_manager()
    {
        var problems = new List<string>();
        Assert.Equal(OpenWays.Folder, WithVsCode([Viewer]).ChooseWorkspace(Plan, Repo, problems).Way);

        RecordWorkspace(Repo);
        var choice = WithVsCode([Viewer]).ChooseWorkspace(Plan, Repo, problems);
        WithVsCode([Viewer]).Launch(choice);

        Assert.Equal(OpenWays.Workspace, choice.Way);
        Assert.Equal((Viewer, $"\"{Repo}\""), Assert.Single(started));
        Assert.Equal(OpenWays.Folder, WithVsCode([Path.Combine(folder, "no-code.exe")]).ChooseWorkspace(Plan, Repo, problems).Way);
    }

    [Fact]
    public void A_workspace_entry_wins_over_VS_Code()
    {
        RecordWorkspace(Repo);
        var editor = Path.Combine(folder, "tools", "editor.exe");
        Write(editor, "x");
        Write(UserConfig, System.Text.Json.JsonSerializer.Serialize(new { workspace = new { program = editor, arguments = "--open \"{path}\"" } }));

        var choice = WithVsCode([Viewer]).ChooseWorkspace(Plan, Repo, []);

        Assert.Equal((OpenWays.Workspace, editor), (choice.Way, choice.Opener!.Program[0]));
    }

    [Fact]
    public void The_bars_file_name_opens_in_its_extensions_program_else_VS_Code_in_the_sessions_window_else_its_app()
    {
        var withCode = WithVsCode([Viewer]).ChooseOwnFile(Plan, []);
        WithVsCode([Viewer]).Launch(withCode);
        Assert.Equal((OpenWays.Program, Viewer, $"\"{Repo}\" -g \"{Plan}\""), (withCode.Way, started[0].Program, started[0].Arguments));

        Assert.Equal(OpenWays.Default, WithVsCode([Path.Combine(folder, "no-code.exe")]).ChooseOwnFile(Plan, []).Way);

        WriteViewerFor(".md", "\"{path}\"");
        var configured = WithVsCode([Path.Combine(folder, "no-code.exe")]).ChooseOwnFile(Plan, []);
        Assert.Equal((OpenWays.Program, $"\"{Plan}\""), (configured.Way, Openers.CommandLine(configured.Opener!, Plan)));
    }
}
