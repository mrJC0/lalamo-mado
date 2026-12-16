using System.Text.RegularExpressions;
using LalamoMado.Html;

namespace LalamoMado.Tests;

public sealed partial class HtmlStampingTests
{
    const string Bridge = "<script src=\"/html/bridge.js\"></script>";

    static HtmlElement Closed(string source, string startTag, string endTag)
    {
        var start = source.IndexOf(startTag, StringComparison.Ordinal);
        return new(TagName(startTag), start, start + startTag.Length, source.IndexOf(endTag, start, StringComparison.Ordinal) + endTag.Length, ExactEnd: true);
    }

    static HtmlElement Void(string source, string startTag)
    {
        var start = source.IndexOf(startTag, StringComparison.Ordinal);
        return new(TagName(startTag), start, start + startTag.Length, start + startTag.Length, ExactEnd: true);
    }

    static string TagName(string startTag) => startTag[1..].Split(' ', '>', '/')[0];

    /// <summary>Each element as its tag, the source it spans and whether an end tag of its own closed it.</summary>
    static string[] Spans(string source) =>
        [.. HtmlStamping.Elements(source).Select(element => $"{element.Tag} {source[element.Start..element.End]}{(element.ExactEnd ? "" : " …")}")];

    [Fact]
    public void Every_element_of_a_small_page_spans_its_start_tag_to_its_end_tag()
    {
        const string page = """
            <!doctype html>
            <html lang="en">
            <head>
              <meta charset="utf-8">
              <title>Plan</title>
            </head>
            <body>
              <main class="wrap">
                <h1>Plan</h1>
                <p>Hello <b>there</b>.</p>
              </main>
            </body>
            </html>
            """;

        Assert.Equal(
            [
                Closed(page, "<html lang=\"en\">", "</html>"),
                Closed(page, "<head>", "</head>"),
                Void(page, "<meta charset=\"utf-8\">"),
                Closed(page, "<title>", "</title>"),
                Closed(page, "<body>", "</body>"),
                Closed(page, "<main class=\"wrap\">", "</main>"),
                Closed(page, "<h1>", "</h1>"),
                Closed(page, "<p>", "</p>"),
                Closed(page, "<b>", "</b>"),
            ],
            HtmlStamping.Elements(page));
    }

    [Fact]
    public void Void_elements_end_with_their_start_tag_and_a_slash_closes_only_inside_svg()
    {
        const string source = """<div>a<br>b<img src=x/>c<input disabled/><svg viewBox="0 0 1 1"><circle r="1"/></svg><span/>d</div>""";

        Assert.Equal(
            [
                "div " + source,
                "br <br>",
                "img <img src=x/>",
                "input <input disabled/>",
                "svg <svg viewBox=\"0 0 1 1\"><circle r=\"1\"/></svg>",
                "circle <circle r=\"1\"/>",
                "span <span/>d …",
            ],
            Spans(source));
    }

    [Fact]
    public void Comments_declarations_and_a_closing_angle_inside_an_attribute_value_hide_no_tags()
    {
        const string divTag = """<div title="a > b" data-say='say "hi" > there' hidden>""";
        const string source = "<!doctype html><?xml-stylesheet href=\"a.css\"?>\n" +
            divTag + "<!-- <p>not a tag</p> --><span>x</span></div><!---->\n" +
            "<svg><![CDATA[ <rect/> ]]></svg>";

        var elements = HtmlStamping.Elements(source);

        Assert.Equal(["div", "span", "svg"], elements.Select(element => element.Tag));
        Assert.Equal(Closed(source, divTag, "</div>"), elements[0]);
        Assert.Equal(divTag, HtmlStamping.StartTagOf(source, elements[0].Start));
    }

    [Fact]
    public void Script_and_style_bodies_are_never_parsed_as_tags()
    {
        const string source = """
            <head><style>div > p::before { content: "<div>"; }</style></head>
            <body><script>if (a < b) document.write("<div><p>");</SCRIPT ><textarea><b>raw</b></textarea><div>real</div></body>
            """;

        Assert.Equal(["head", "style", "body", "script", "textarea", "div"], HtmlStamping.Elements(source).Select(element => element.Tag));
        Assert.Contains("script <script>if (a < b) document.write(\"<div><p>\");</SCRIPT >", Spans(source));
        Assert.Contains("textarea <textarea><b>raw</b></textarea>", Spans(source));
    }

    [Fact]
    public void An_unclosed_p_li_or_head_ends_where_the_next_block_starts()
    {
        const string source = "<head><title>T</title><body><ul><li>one<li>two</ul><p>first<p>second<div>block</div></body>";

        Assert.Equal(
            [
                "head <head><title>T</title> …",
                "title <title>T</title>",
                "body <body><ul><li>one<li>two</ul><p>first<p>second<div>block</div></body>",
                "ul <ul><li>one<li>two</ul>",
                "li <li>one …",
                "li <li>two …",
                "p <p>first …",
                "p <p>second …",
                "div <div>block</div>",
            ],
            Spans(source));
    }

    [Fact]
    public void Cells_rows_terms_and_options_close_their_open_siblings_but_never_across_a_nested_list()
    {
        const string source = "<table><tr><td>1<td>2<tr><td>3</table><dl><dt>a<dd>b</dl><select><option>x<option>y</select><ul><li>a<ul><li>b</ul></ul>";

        Assert.Equal(
            [
                "table <table><tr><td>1<td>2<tr><td>3</table>",
                "tr <tr><td>1<td>2 …",
                "td <td>1 …",
                "td <td>2 …",
                "tr <tr><td>3 …",
                "td <td>3 …",
                "dl <dl><dt>a<dd>b</dl>",
                "dt <dt>a …",
                "dd <dd>b …",
                "select <select><option>x<option>y</select>",
                "option <option>x …",
                "option <option>y …",
                "ul <ul><li>a<ul><li>b</ul></ul>",
                "li <li>a<ul><li>b</ul> …",
                "ul <ul><li>b</ul>",
                "li <li>b …",
            ],
            Spans(source));
    }

    [Fact]
    public void An_end_tag_closes_what_it_matches_an_unmatched_one_is_ignored_and_the_source_s_end_closes_the_rest()
    {
        const string source = "<div></span><span><section></span></section><p><b>bold <i>both</b> italic</i></p>x";

        Assert.Equal(
            [
                "div " + source + " …",
                "span <span><section></span></section><p><b>bold <i>both</b> italic</i></p>x …",
                "section <section></span></section>",
                "p <p><b>bold <i>both</b> italic</i></p>",
                "b <b>bold <i>both</b>",
                "i <i>both …",
            ],
            Spans(source));
    }

    [Fact]
    public void Stamping_adds_the_source_range_to_every_start_tag_and_changes_nothing_else()
    {
        const string source = "<!doctype html>\n<body>\n<p class=\"a\">Hi<br/><img src=x/><!-- <i> --></p>\n</body>\n";

        var stamped = HtmlStamping.Stamp(source, Bridge);

        Assert.Equal(source, Stamps().Replace(stamped, "").Replace(Bridge, ""));
        Assert.Equal(
            HtmlStamping.Elements(source).Select(element => $"{element.Start}-{element.End}"),
            Stamps().Matches(stamped).Select(stamp => $"{stamp.Groups["start"].Value}-{stamp.Groups["end"].Value}"));
        Assert.Matches("""<br data-src-start="\d+" data-src-end="\d+"/>""", stamped);
        Assert.Matches("""<img src=x/ data-src-start="\d+" data-src-end="\d+">""", stamped);
    }

    [Fact]
    public void The_injected_script_lands_before_the_last_body_end_tag_else_at_the_end()
    {
        const string page = "<body><script>var s = \"</body>\";</script>x</body>\n<!-- </body> -->\n";

        Assert.Contains("x" + Bridge + "</body>\n<!-- </body> -->", HtmlStamping.Stamp(page, Bridge));
        Assert.EndsWith("</p>" + Bridge, HtmlStamping.Stamp("<p>no body</p>", Bridge));
    }

    [Fact]
    public void A_quote_is_located_inside_its_element_across_inline_tags_and_an_entity()
    {
        const string source = """
            <body>
            <div class="card">
              <p>Ship it <b>on</b> Friday &amp;
                 not later.</p>
            </div>
            </body>
            """;
        var card = HtmlStamping.Elements(source)[1];

        var location = HtmlStamping.Locate(source, card.Start, card.End, "it on Friday & not later", "Ship ", ".");

        Assert.Equal(new HtmlLocation("3-4", source.IndexOf("it <b>", StringComparison.Ordinal), source.IndexOf("later", StringComparison.Ordinal) + "later".Length, Exact: true), location);
        Assert.Equal(source.IndexOf("&amp;", StringComparison.Ordinal) + "&amp;".Length, HtmlStamping.Locate(source, card.Start, card.End, "Friday &", "", "").SourceEnd);
    }

    [Fact]
    public void Named_and_numeric_entities_read_as_the_page_shows_them_and_a_bare_ampersand_as_itself()
    {
        const string source = "<p>it&apos;s&nbsp;&lt;done&gt; &#x2014; &#8220;ok&quot; &amp R&D</p>";

        var location = HtmlStamping.Locate(source, 0, source.Length, "it's <done> — “ok\" &amp R&D", "", "");

        Assert.True(location.Exact);
        Assert.Equal((3, source.IndexOf("</p>", StringComparison.Ordinal)), (location.SourceStart, location.SourceEnd));
    }

    [Fact]
    public void A_quote_found_twice_takes_the_occurrence_its_prefix_and_suffix_match()
    {
        const string source = "<p>Press save, then <em>save</em> again.</p>";

        var location = HtmlStamping.Locate(source, 0, source.Length, "save", "then ", " again");

        Assert.Equal(source.LastIndexOf("save", StringComparison.Ordinal), location.SourceStart);
    }

    [Fact]
    public void Scripts_styles_comments_and_tags_never_count_as_the_page_s_text()
    {
        const string source = "<div>alpha<!-- beta --><script>beta()</script><style>.beta{}</style> <span title=\"beta\">beta</span></div>";

        var location = HtmlStamping.Locate(source, 0, source.Length, "beta", "alpha ", "");

        Assert.Equal(source.IndexOf(">beta<", StringComparison.Ordinal) + 1, location.SourceStart);
    }

    [Fact]
    public void A_quote_across_two_blocks_matches_with_or_without_a_break_between_them()
    {
        const string source = "<div><p>one</p><p>Two</p></div>";
        var twoEnd = source.IndexOf("Two", StringComparison.Ordinal) + 3;

        Assert.Equal((source.IndexOf("one", StringComparison.Ordinal), twoEnd, true), Where(HtmlStamping.Locate(source, 0, source.Length, "one\n\nTwo", "", "")));
        Assert.Equal((source.IndexOf("one", StringComparison.Ordinal), twoEnd, true), Where(HtmlStamping.Locate(source, 0, source.Length, "ONETWO", "", "")));

        static (int, int, bool) Where(HtmlLocation location) => (location.SourceStart, location.SourceEnd, location.Exact);
    }

    [Fact]
    public void A_quote_not_found_falls_back_to_its_element_inexact_and_an_empty_one_is_the_element_itself()
    {
        const string source = "<main>\n<div>\n  <p>Text</p>\n</div>\n</main>\n";
        var div = HtmlStamping.Elements(source)[1];

        Assert.Equal(new HtmlLocation("2-4", div.Start, div.End, Exact: false), HtmlStamping.Locate(source, div.Start, div.End, "nowhere", "", ""));
        Assert.Equal(new HtmlLocation("2-4", div.Start, div.End, Exact: true), HtmlStamping.Locate(source, div.Start, div.End, "", "", ""));
    }

    [Fact]
    public void Lines_count_the_same_in_a_crlf_file()
    {
        const string lf = "<div>\n<p>one</p>\n<p>two</p>\n</div>\n";
        var crlf = lf.Replace("\n", "\r\n");
        var div = HtmlStamping.Elements(crlf)[0];

        Assert.Equal("3", HtmlStamping.Locate(crlf, div.Start, div.End, "two", "one", "").Lines);
        Assert.Equal("1-4", HtmlStamping.Locate(crlf, div.Start, div.End, "missing", "", "").Lines);
        Assert.Equal("3", HtmlStamping.Locate(lf, 0, lf.Length, "two", "one", "").Lines);
    }

    [Fact]
    public void The_start_tag_is_read_whole_and_none_is_found_where_no_tag_starts()
    {
        const string source = "<div title=\"a > b\" class=card>x</div>";

        Assert.Equal("<div title=\"a > b\" class=card>", HtmlStamping.StartTagOf(source, 0));
        Assert.Equal("", HtmlStamping.StartTagOf(source, source.IndexOf('x')));
        Assert.Equal("", HtmlStamping.StartTagOf(source, source.IndexOf("</div>", StringComparison.Ordinal)));
        Assert.Equal("", HtmlStamping.StartTagOf(source, -1));
    }

    [GeneratedRegex(""" data-src-start="(?<start>\d+)" data-src-end="(?<end>\d+)"(?=/?>)""")]
    private static partial Regex Stamps();
}
