using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Channels;
using LalamoMado.Server;

namespace LalamoMado.Cli;

/// <summary>
/// `edit-md debug` (plan 23): one review tab watched over Chrome's DevTools protocol until it closes, one JSON line per finding,
/// printed and copied into the server's state folder. The debugger pauses on every exception and resumes at once,
/// so an error the page catches and swallows shows too.
/// </summary>
public sealed class TabWatcher : IDisposable
{
    const string Binding = "editMdDebug";
    const int RepeatsShownInFull = 3;
    const int RepeatShownEvery = 50;
    const int StackFramesShown = 3;
    static readonly TimeSpan TabSearch = TimeSpan.FromSeconds(15);

    const string PageProbe = """
        (() => {
          if (window.__editMdDebugProbe) return;
          window.__editMdDebugProbe = true;
          const report = (finding) => window.editMdDebug?.(JSON.stringify(finding));
          const visible = () => document.visibilityState === "visible";
          const watchDot = () => {
            const dot = document.getElementById("link");
            if (!dot) return;
            let last = "";
            const tell = () => {
              const now = `${dot.className}|${dot.title}`;
              if (now === last) return;
              last = now;
              report({ kind: "dot", state: dot.className.replace(/^link\s*/, "") || "connecting", title: dot.title, visible: visible() });
            };
            new MutationObserver(tell).observe(dot, { attributes: true, attributeFilter: ["class", "title"] });
            tell();
          };
          if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchDot, { once: true });
          else watchDot();
          document.addEventListener("visibilitychange", () => report({ kind: "visibility", visible: visible() }));
          document.addEventListener("freeze", () => report({ kind: "frozen" }));
          document.addEventListener("resume", () => report({ kind: "resumed" }));
        })();
        """;

    readonly DebugLaunched launched;
    readonly string origin;
    readonly string logPath;
    readonly StreamWriter? log;
    readonly ClientWebSocket socket = new();
    readonly Lock gate = new();
    readonly Dictionary<int, TaskCompletionSource<JsonObject>> awaitedReplies = [];
    readonly Channel<JsonObject> events = Channel.CreateUnbounded<JsonObject>();
    readonly Dictionary<string, (string Url, double Started)> requestsInFlight = [];
    readonly Dictionary<string, string> scriptUrls = [];
    readonly Dictionary<string, int> timesSeen = [];
    int lastCallId;

    TabWatcher(DebugLaunched launched)
    {
        this.launched = launched;
        origin = new Uri(launched.Url).GetLeftPart(UriPartial.Authority);
        logPath = Path.Combine(ServerStateFile.DebugLogDirectory, $"{launched.DocId}-{DateTime.Now:yyyyMMdd-HHmmss}.jsonl");
        try
        {
            Directory.CreateDirectory(ServerStateFile.DebugLogDirectory);
            log = new StreamWriter(logPath, append: true) { AutoFlush = true };
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }
    }

    public static async Task<int> RunAsync(DebugLaunched launched)
    {
        using var watcher = new TabWatcher(launched);
        try
        {
            return await watcher.WatchAsync();
        }
        catch (Exception e) when (e is WebSocketException or CdpRefusal or OperationCanceledException or TimeoutException)
        {
            watcher.Write(new JsonObject { ["error"] = $"Lost the tab's debugging connection: {e.Message}" });
            return 1;
        }
    }

    async Task<int> WatchAsync()
    {
        if (await FindTabAsync() is not { } tabSocket)
        {
            Write(new JsonObject { ["error"] = $"Chrome listens on port {launched.Port}, but no tab shows {launched.Url} within {TabSearch.TotalSeconds:0} s." });
            return 1;
        }
        await socket.ConnectAsync(new Uri(tabSocket), CancellationToken.None);
        _ = ReceiveAsync();

        // Pausing on exceptions comes last: a pause while a call here waits for its reply would hold that reply up.
        await Call("Runtime.enable");
        await Call("Page.enable");
        await Call("Network.enable");
        await Call("Inspector.enable");
        await Call("Runtime.addBinding", new { name = Binding });
        await Call("Page.addScriptToEvaluateOnNewDocument", new { source = PageProbe });
        await Call("Runtime.evaluate", new { expression = PageProbe });
        await Call("Debugger.enable");
        await Call("Debugger.setPauseOnExceptions", new { state = "all" });

        Write(new JsonObject
        {
            ["kind"] = "attached",
            ["docId"] = launched.DocId,
            ["url"] = launched.Url,
            ["browser"] = launched.Browser,
            ["port"] = launched.Port,
            ["log"] = log is null ? null : logPath,
            ["hint"] = "watching until the tab closes, one line per finding; the debugging port stays open to local processes while the window lives",
        });

        string? closedBecause = null;
        await foreach (var message in events.Reader.ReadAllAsync())
        {
            closedBecause = await HandleAsync(message);
            if (closedBecause is not null)
                break;
        }
        Write(new JsonObject { ["kind"] = "closed", ["reason"] = closedBecause ?? "the tab's connection ended", ["log"] = log is null ? null : logPath });
        return 0;
    }

    async Task<string?> FindTabAsync()
    {
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
        var deadline = DateTimeOffset.UtcNow + TabSearch;
        while (DateTimeOffset.UtcNow < deadline)
        {
            try
            {
                var targets = await http.GetFromJsonAsync<JsonArray>($"http://127.0.0.1:{launched.Port}/json/list");
                var tab = targets?.OfType<JsonObject>().FirstOrDefault(target =>
                    (string?)target["type"] == "page" && ((string?)target["url"])?.StartsWith(launched.Url, StringComparison.Ordinal) == true);
                if ((string?)tab?["webSocketDebuggerUrl"] is { } tabSocket)
                    return tabSocket;
            }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException)
            {
            }
            await Task.Delay(200);
        }
        return null;
    }

    /// <returns>why the watch ends, or null while it goes on.</returns>
    async Task<string?> HandleAsync(JsonObject message)
    {
        var parameters = message["params"] as JsonObject ?? [];
        switch ((string?)message["method"])
        {
            case "Debugger.paused":
                await Tell("Debugger.resume");
                if ((string?)parameters["reason"] is "exception" or "promiseRejection")
                    Report(ExceptionFinding(parameters));
                break;
            case "Debugger.scriptParsed":
                scriptUrls[(string)parameters["scriptId"]!] = (string?)parameters["url"] ?? "";
                break;
            case "Runtime.bindingCalled" when (string?)parameters["name"] == Binding:
                if (JsonNode.Parse((string)parameters["payload"]!) is JsonObject told)
                    Report(told);
                break;
            case "Runtime.consoleAPICalled" when (string?)parameters["type"] is "error" or "assert":
                var said = (parameters["args"] as JsonArray ?? []).Select(argument => ((string?)argument?["description"] ?? argument?["value"]?.ToString())?.Split('\n')[0]);
                Report(new JsonObject { ["kind"] = "console-error", ["text"] = string.Join(" ", said.OfType<string>()) });
                break;
            case "Network.requestWillBeSent":
                requestsInFlight[(string)parameters["requestId"]!] = ((string)parameters["request"]!["url"]!, (double)parameters["timestamp"]!);
                break;
            case "Network.responseReceived" when (int)parameters["response"]!["status"]! >= 400:
                Report(RequestFinding("http", parameters, ("status", (int)parameters["response"]!["status"]!)));
                break;
            case "Network.loadingFailed":
                Report(RequestFinding("request-failed", parameters, ("error", (string?)parameters["errorText"]), ("canceled", parameters["canceled"]?.GetValue<bool>() == true ? true : null)));
                requestsInFlight.Remove((string)parameters["requestId"]!);
                break;
            case "Network.loadingFinished":
                requestsInFlight.Remove((string)parameters["requestId"]!);
                break;
            case "Page.frameNavigated" when parameters["frame"] is JsonObject frame && frame["parentId"] is null:
                Report(new JsonObject { ["kind"] = "navigated", ["url"] = WithoutOrigin((string?)frame["url"]) });
                break;
            case "Inspector.targetCrashed":
                Report(new JsonObject { ["kind"] = "crashed" });
                break;
            case "Inspector.detached":
                return (string?)parameters["reason"] ?? "detached";
        }
        return null;
    }

    JsonObject ExceptionFinding(JsonObject paused)
    {
        var thrown = paused["data"] as JsonObject ?? [];
        var message = ((string?)thrown["description"])?.Split('\n')[0] ?? thrown["value"]?.ToString() ?? (string?)thrown["className"] ?? "(no message)";
        var frames = (paused["callFrames"] as JsonArray ?? []).OfType<JsonObject>().Take(StackFramesShown).Select(frame =>
        {
            var scriptId = (string?)frame["location"]?["scriptId"] ?? "";
            var url = scriptUrls.GetValueOrDefault(scriptId) is { Length: > 0 } parsed ? parsed : (string?)frame["url"];
            var function = (string?)frame["functionName"] is { Length: > 0 } named ? named : "(anonymous)";
            return JsonValue.Create($"{function} ({WithoutOrigin(url) ?? "(eval)"}:{(int?)frame["location"]?["lineNumber"] + 1})");
        });
        return new JsonObject
        {
            ["kind"] = (string?)paused["reason"] == "promiseRejection" ? "rejection" : "exception",
            ["message"] = message,
            ["caught"] = thrown["uncaught"]?.GetValue<bool>() is { } uncaught ? !uncaught : null,
            ["stack"] = new JsonArray(frames.ToArray<JsonNode?>()),
        };
    }

    JsonObject RequestFinding(string kind, JsonObject ended, params (string Name, JsonNode? Value)[] details)
    {
        var finding = new JsonObject { ["kind"] = kind };
        if (requestsInFlight.GetValueOrDefault((string)ended["requestId"]!) is { Url: not null } request)
        {
            finding["url"] = WithoutOrigin(request.Url);
            finding["ms"] = (int)Math.Round(((double)ended["timestamp"]! - request.Started) * 1000);
        }
        foreach (var (name, value) in details.Where(detail => detail.Value is not null))
            finding[name] = value;
        return finding;
    }

    void Report(JsonObject finding)
    {
        var key = RepeatKey(finding);
        var count = timesSeen[key] = timesSeen.GetValueOrDefault(key) + 1;
        if (count > RepeatsShownInFull && count % RepeatShownEvery != 0)
            return;
        if (count > 1)
            finding["repeat"] = count;
        Write(finding);
    }

    /// <summary>What makes two findings the same: everything but the timing and a URL's query, which a long poll changes every time.</summary>
    static string RepeatKey(JsonObject finding)
    {
        var key = (JsonObject)finding.DeepClone();
        key.Remove("ms");
        if ((string?)key["url"] is { } url)
            key["url"] = url.Split('?')[0];
        return key.ToJsonString();
    }

    string? WithoutOrigin(string? url) =>
        url is null || url.Length == 0 ? null : url.StartsWith(origin + "/", StringComparison.Ordinal) ? url[origin.Length..] : url;

    void Write(JsonObject finding)
    {
        var line = new JsonObject { ["at"] = DateTime.Now.ToString("HH:mm:ss.fff") };
        foreach (var (name, value) in finding)
            line[name] = value?.DeepClone();
        var text = line.ToJsonString(Wire.Json);
        Console.WriteLine(text);
        lock (gate)
        {
            try
            {
                log?.WriteLine(text);
            }
            catch (IOException)
            {
            }
        }
    }

    async Task<JsonObject> Call(string method, object? parameters = null)
    {
        var reply = new TaskCompletionSource<JsonObject>(TaskCreationOptions.RunContinuationsAsynchronously);
        int id;
        lock (gate)
        {
            id = ++lastCallId;
            awaitedReplies[id] = reply;
        }
        await Send(id, method, parameters);
        var answer = await reply.Task.WaitAsync(TimeSpan.FromSeconds(10));
        return answer["error"] is JsonObject error ? throw new CdpRefusal($"{method}: {(string?)error["message"]}") : answer;
    }

    /// <summary>A call whose reply nobody waits for.</summary>
    Task Tell(string method)
    {
        int id;
        lock (gate)
            id = ++lastCallId;
        return Send(id, method, null);
    }

    Task Send(int id, string method, object? parameters) =>
        socket.SendAsync(JsonSerializer.SerializeToUtf8Bytes(new { id, method, @params = parameters ?? new { } }), WebSocketMessageType.Text, true, CancellationToken.None);

    async Task ReceiveAsync()
    {
        var buffer = new byte[64 * 1024];
        try
        {
            while (socket.State == WebSocketState.Open)
            {
                using var message = new MemoryStream();
                ValueWebSocketReceiveResult received;
                do
                {
                    received = await socket.ReceiveAsync(buffer.AsMemory(), CancellationToken.None);
                    if (received.MessageType == WebSocketMessageType.Close)
                        return;
                    message.Write(buffer, 0, received.Count);
                }
                while (!received.EndOfMessage);
                if (JsonNode.Parse(message.GetBuffer().AsSpan(0, (int)message.Length)) is not JsonObject parsed)
                    continue;
                if (parsed["id"]?.GetValue<int>() is { } id)
                {
                    TaskCompletionSource<JsonObject>? waiting;
                    lock (gate)
                        awaitedReplies.Remove(id, out waiting);
                    waiting?.TrySetResult(parsed);
                }
                else
                {
                    events.Writer.TryWrite(parsed);
                }
            }
        }
        catch (Exception e) when (e is WebSocketException or ObjectDisposedException or OperationCanceledException)
        {
        }
        finally
        {
            events.Writer.TryComplete();
            lock (gate)
            {
                foreach (var waiting in awaitedReplies.Values)
                    waiting.TrySetCanceled();
            }
        }
    }

    public void Dispose()
    {
        socket.Dispose();
        log?.Dispose();
    }

    sealed class CdpRefusal(string message) : Exception(message);
}
