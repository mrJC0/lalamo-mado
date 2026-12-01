using System.Diagnostics;
using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class PathsInTextTests : IDisposable
{
    readonly string repo = LongPath.Of(Directory.CreateTempSubdirectory("edit-md-paths-").FullName);

    string Plan => Path.Combine(repo, "docs", "plan.md");
    string Notes => Path.Combine(repo, "docs", "notes.md");
    string Deep => Path.Combine(repo, "src", "App", "Server", "Deep.cs");

    public PathsInTextTests()
    {
        foreach (var file in new[] { Plan, Notes, Deep, Path.Combine(repo, "README.md"), Path.Combine(repo, "src", "a", "Shared.cs"), Path.Combine(repo, "src", "b", "Shared.cs") })
        {
            Directory.CreateDirectory(Path.GetDirectoryName(file)!);
            File.WriteAllText(file, "x");
        }
        Git("init", "-q");
        Git("add", "-A");
    }

    public void Dispose()
    {
        foreach (var file in Directory.EnumerateFiles(repo, "*", SearchOption.AllDirectories))
            File.SetAttributes(file, FileAttributes.Normal);
        Directory.Delete(repo, recursive: true);
    }

    void Git(params string[] arguments)
    {
        var start = new ProcessStartInfo("git") { WorkingDirectory = repo, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true };
        foreach (var argument in arguments)
            start.ArgumentList.Add(argument);
        using var git = Process.Start(start)!;
        git.WaitForExit();
    }

    Dictionary<string, string> Found(string source) =>
        PathsInText.Find(source, Plan, serveFolder: null).ToDictionary(found => found.Text, found => found.Path);

    [Fact]
    public void A_path_resolves_against_the_document_folder_then_the_git_root()
    {
        var found = Found("See notes.md, docs/notes.md and README.md.");

        Assert.Equal(Notes, found["notes.md"]);
        Assert.Equal(Notes, found["docs/notes.md"]);
        Assert.Equal(Path.Combine(repo, "README.md"), found["README.md"]);
    }

    [Fact]
    public void A_line_suffix_stays_in_the_token_and_out_of_the_path() =>
        Assert.Equal(Notes, Found("notes.md:12 and notes.md#L3-L5")["notes.md:12"]);

    [Fact]
    public void The_link_carries_the_line_as_an_anchor()
    {
        var hrefs = PathsInText.Find("notes.md:12:4, notes.md:30-35, notes.md#L3-L5 and notes.md", Plan, serveFolder: null).ToDictionary(found => found.Text, found => found.Href);
        var file = new Uri(Notes).AbsoluteUri;

        Assert.Equal([$"{file}#L12C4", $"{file}#L30", $"{file}#L3", file], [hrefs["notes.md:12:4"], hrefs["notes.md:30-35"], hrefs["notes.md#L3-L5"], hrefs["notes.md"]]);
    }

    [Fact]
    public void A_path_the_agent_names_resolves_by_the_same_rule() =>
        Assert.Equal(Notes, PathsInText.Resolve("notes.md", Plan, serveFolder: null));

    [Fact]
    public void A_name_or_tail_one_tracked_file_ends_with_counts_and_a_shared_one_does_not()
    {
        var found = Found("`Server/Deep.cs`, `Deep.cs:20` and `Shared.cs`");

        Assert.Equal(Deep, found["Server/Deep.cs"]);
        Assert.Equal(Deep, found["Deep.cs:20"]);
        Assert.DoesNotContain("Shared.cs", found.Keys);
    }

    [Fact]
    public void An_absolute_path_and_a_folder_count()
    {
        var found = Found($"Open {Notes} or the folder src/App/ or {Path.Combine(repo, "src")}.");

        Assert.Equal(Notes, found[Notes]);
        Assert.Equal(Path.Combine(repo, "src", "App"), found["src/App/"]);
        Assert.Equal(Path.Combine(repo, "src"), found[Path.Combine(repo, "src")]);
    }

    [Fact]
    public void Words_versions_urls_and_missing_files_are_not_paths() =>
        Assert.Empty(Found("e.g. edit-md 1.145.2 at https://example.com/docs/notes.md, docs, src or gone.md and ./Deep.cs"));
}
