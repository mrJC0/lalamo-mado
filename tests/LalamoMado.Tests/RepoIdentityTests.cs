using LalamoMado.Server;

namespace LalamoMado.Tests;

public class RepoIdentityTests
{
    [Theory]
    [InlineData("This repo's icon is 🖍️ — prefix its tab titles with 🖍️.", "🖍️")]
    [InlineData("Icon: 👩‍💻 for the dev repo", "👩‍💻")]
    [InlineData("👍🏽 thumbs", "👍🏽")]
    [InlineData("A ⚙ gear", "⚙")]
    public void The_first_emoji_comes_with_what_joins_it(string text, string expected) => Assert.Equal(expected, RepoIdentity.FirstEmoji(text));

    [Theory]
    [InlineData("No icon here — just words, and a dash.")]
    [InlineData("")]
    public void Text_without_an_emoji_has_none(string text) => Assert.Null(RepoIdentity.FirstEmoji(text));
}
