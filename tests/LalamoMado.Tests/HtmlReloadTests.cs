using LalamoMado.Server;

namespace LalamoMado.Tests;

public sealed class HtmlReloadTests : IDisposable
{
    readonly string folder = Directory.CreateTempSubdirectory("edit-md-reload-").FullName;
    readonly string state = Directory.CreateTempSubdirectory("edit-md-reload-state-").FullName;

    public void Dispose()
    {
        Directory.Delete(folder, recursive: true);
        Directory.Delete(state, recursive: true);
    }

    [Fact]
    public async Task Saving_a_stylesheet_beside_an_html_page_or_the_page_itself_reloads_it()
    {
        var page = Path.Combine(folder, "page.html");
        File.WriteAllText(page, "<link rel=stylesheet href=site.css><p>One</p>");
        var registry = new DocumentRegistry(new LastSeenVersions(Path.Combine(state, "last-seen")));
        using var reload = new HtmlReload(registry);
        var (document, _) = registry.Open(page);

        File.WriteAllText(Path.Combine(folder, "site.css"), "p { color: red; }");
        Assert.True(await Reloaded(document, () => true));

        File.WriteAllText(page, "<link rel=stylesheet href=site.css><p>Two</p>");
        Assert.True(await Reloaded(document, () => document.Source.Contains("Two")));
    }

    /// <summary>A save may raise several events, each settling into a reload of its own: wait for one that finds the page as saved.</summary>
    static async Task<bool> Reloaded(ReviewDocument document, Func<bool> asSaved)
    {
        var deadline = DateTime.UtcNow + TimeSpan.FromSeconds(10);
        long seen = 0;
        while (DateTime.UtcNow < deadline)
        {
            var messages = await document.Inbox.ReadAfterAsync(seen, TimeSpan.FromSeconds(1), CancellationToken.None);
            if (messages.Count == 0)
                continue;
            seen = messages[^1].Seq;
            if (messages.Any(message => message.Kind == InboxKinds.Reload) && asSaved())
                return true;
        }
        return false;
    }
}
