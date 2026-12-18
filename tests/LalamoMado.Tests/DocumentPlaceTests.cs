using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class DocumentPlaceTests : IDisposable
{
    readonly string folder = LongPath.Of(Directory.CreateTempSubdirectory("edit-md-place-").FullName);

    string SessionRepo => Path.Combine(folder, "lalamo-mado");
    string OtherRepo => Path.Combine(folder, "other-repo");
    string Loose => Path.Combine(folder, "scratch");

    public DocumentPlaceTests()
    {
        foreach (var repo in new[] { SessionRepo, OtherRepo })
            Directory.CreateDirectory(Path.Combine(repo, ".git"));
        Directory.CreateDirectory(Loose);
    }

    public void Dispose() => Directory.Delete(folder, recursive: true);

    string ClaudeHome => Path.Combine(folder, "home", ".claude");
    string TempBase => Path.Combine(folder, "tmp");
    string ClaudeTemp => Path.Combine(TempBase, OperatingSystem.IsWindows() ? "claude" : "claude-1000");

    DocumentPlace PlaceOf(string path, string serveFolder) => DocumentPlace.Of(path, serveFolder, ClaudeHome, TempBase);

    [Fact]
    public void A_file_in_the_users_Claude_folder_is_Claudes_not_outside_even_when_that_folder_is_a_git_repo()
    {
        Directory.CreateDirectory(Path.Combine(ClaudeHome, ".git"));

        var place = PlaceOf(Path.Combine(ClaudeHome, "plans", "graduate-me.md"), SessionRepo);

        Assert.Equal((ClaudeHome, false, false, ClaudeFolders.Config), (place.Root, place.RootIsRepo, place.OutsideSession, place.ClaudeFolder));
        Assert.Equal(["plans"], place.Folders!);
    }

    [Fact]
    public void A_scratchpad_file_is_in_Claudes_temp_folder()
    {
        var place = PlaceOf(Path.Combine(ClaudeTemp, "s--GitHub-mrJC0-lalamo-mado", "9249a6c4", "scratchpad", "showcase.md"), SessionRepo);

        Assert.Equal((ClaudeTemp, ClaudeFolders.Temp, false), (place.Root, place.ClaudeFolder, place.OutsideSession));
    }

    [Fact]
    public void A_session_working_in_the_Claude_folder_sees_its_files_as_its_own()
    {
        Directory.CreateDirectory(Path.Combine(ClaudeHome, ".git"));

        var place = PlaceOf(Path.Combine(ClaudeHome, "rules", "tone.md"), ClaudeHome);

        Assert.Equal((ClaudeHome, true, (string?)null), (place.Root, place.RootIsRepo, place.ClaudeFolder));
    }

    [Fact]
    public void Claudes_icon_comes_from_the_newest_installed_extension_and_none_without_one()
    {
        var older = Path.Combine(folder, "ext", "anthropic.claude-code-2.1.300", "resources", "claude-logo.svg");
        var newer = Path.Combine(folder, "ext", "anthropic.claude-code-2.1.309", "resources", "claude-logo.svg");
        foreach (var icon in new[] { older, newer })
        {
            Directory.CreateDirectory(Path.GetDirectoryName(icon)!);
            File.WriteAllText(icon, "<svg/>");
        }
        File.SetLastWriteTimeUtc(older, DateTime.UtcNow.AddDays(-30));

        Assert.Equal(newer, ClaudeIcon.Find([Path.Combine(folder, "ext", "anthropic.claude-code-*", "resources", "claude-logo.svg")]));
        Assert.Null(ClaudeIcon.Find([Path.Combine(folder, "none", "anthropic.claude-code-*", "resources", "claude-logo.svg")]));
    }

    [Fact]
    public void A_folder_beside_Claudes_temp_folder_is_not_Claudes() =>
        Assert.Null(PlaceOf(Path.Combine(TempBase, "claude-notes", "x.md"), SessionRepo).ClaudeFolder);

    [Fact]
    public void A_file_in_the_sessions_repo_is_led_by_it_with_the_folders_between()
    {
        var place = PlaceOf(Path.Combine(SessionRepo, ".claude", "project-plans", "34_bar.md"), Path.Combine(SessionRepo, "src"));

        Assert.Equal(new DocumentPlace(SessionRepo, true, SessionRepo, false, null), place with { Folders = null });
        Assert.Equal([".claude", "project-plans"], place.Folders!);
    }

    [Fact]
    public void A_file_at_the_repos_top_has_no_folders_between() =>
        Assert.Empty(PlaceOf(Path.Combine(SessionRepo, "README.md"), SessionRepo).Folders!);

    [Fact]
    public void A_file_in_another_repo_is_led_by_that_repo_and_is_outside_the_session() =>
        Assert.Equal((OtherRepo, true, true), Summary(PlaceOf(Path.Combine(OtherRepo, "notes.md"), SessionRepo)));

    [Fact]
    public void A_file_in_no_repo_outside_the_session_is_led_by_the_sessions_folder_and_has_no_folders_between()
    {
        var place = PlaceOf(Path.Combine(Loose, "notes.md"), SessionRepo);

        Assert.Equal((SessionRepo, false, true), Summary(place));
        Assert.Null(place.Folders);
    }

    [Fact]
    public void A_file_in_no_repo_inside_a_session_folder_that_is_no_repo_is_not_outside() =>
        Assert.Equal((Loose, false, false), Summary(PlaceOf(Path.Combine(Loose, "deep", "notes.md"), Loose)));

    [Fact]
    public void A_folder_whose_name_starts_like_the_sessions_is_still_outside_it() =>
        Assert.True(PlaceOf(Path.Combine(folder, "lalamo-mado-old", "notes.md"), SessionRepo).OutsideSession);

    static (string? Root, bool RootIsRepo, bool Outside) Summary(DocumentPlace place) => (place.Root, place.RootIsRepo, place.OutsideSession);
}
