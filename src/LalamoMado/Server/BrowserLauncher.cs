namespace LalamoMado.Server;

public sealed record BrowserLaunch(string Browser, bool NewWindow);

/// <param name="Port">null when Chrome wrote no port within the grace: it handed the launch to a window of the profile already running.</param>
public sealed record DebugLaunch(string Browser, int? Port);

/// <summary>
/// Reviews open in a dedicated Chromium profile, never in the user's everyday browser window.
/// One profile per Claude Code session = one browser process per session, so its docs always land as tabs
/// in its own window, even with parallel sessions over other repos. Before every launch the microphone is pre-allowed for the review page.
/// Without Chrome, Chromium or Edge it falls back to the system default browser.
/// </summary>
public static class BrowserLauncher
{
    public const string DefaultBrowser = "default";
    static readonly TimeSpan StaleProfileAge = TimeSpan.FromDays(14);

    static string ProfilesRoot =>
        Environment.GetEnvironmentVariable("EDIT_MD_PROFILE_ROOT") is { Length: > 0 } root
            ? root
            : Path.Combine(AppContext.BaseDirectory, "profiles");

    public static string ProfileDirectory =>
        Environment.GetEnvironmentVariable("EDIT_MD_PROFILE_DIR") is { Length: > 0 } custom
            ? custom
            : Path.Combine(ProfilesRoot, Environment.GetEnvironmentVariable("CLAUDE_CODE_SESSION_ID") is { Length: > 0 } session ? session : "default");

    /// <summary>Best effort: profiles of sessions untouched for two weeks go; a profile still in use is locked and stays.</summary>
    public static void PruneStaleProfiles()
    {
        if (!Directory.Exists(ProfilesRoot))
            return;
        foreach (var profile in new DirectoryInfo(ProfilesRoot).EnumerateDirectories())
        {
            if (DateTime.UtcNow - profile.LastWriteTimeUtc < StaleProfileAge || profile.FullName == Path.GetFullPath(ProfileDirectory))
                continue;
            try
            {
                profile.Delete(recursive: true);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
            }
        }
    }

    static readonly TimeSpan WindowStartupGrace = TimeSpan.FromSeconds(15);
    static DateTimeOffset windowLaunchedAt = DateTimeOffset.MinValue;

    /// <param name="newWindow">no tab of this session is connected; a window launched moments ago whose tab has not connected yet still counts as the session's window, so two quick opens share it.</param>
    public static BrowserLaunch Open(string url, bool newWindow)
    {
        if (FindChromium() is not (string name, string executable))
        {
            Detached.OpenWithSystemDefault(url);
            return new(DefaultBrowser, false);
        }
        newWindow &= DateTimeOffset.UtcNow - windowLaunchedAt > WindowStartupGrace;
        Start(executable, url, newWindow);
        return new(name, newWindow);
    }

    /// <summary>
    /// The session's window again, with a debugging port Chrome picks and writes into the profile, for `edit-md debug` (plan 23).
    /// Chrome hands a launch on a profile already running to that process and ignores the port, so the caller makes sure no window is open.
    /// </summary>
    /// <returns>null when no Chromium is found.</returns>
    public static async Task<DebugLaunch?> OpenForDebuggingAsync(string url, CancellationToken cancel)
    {
        if (FindChromium() is not (string name, string executable))
            return null;
        var portFile = Path.Combine(ProfileDirectory, "DevToolsActivePort");
        try
        {
            File.Delete(portFile);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }
        Start(executable, url, newWindow: true, "--remote-debugging-port=0");
        var deadline = DateTimeOffset.UtcNow + WindowStartupGrace;
        while (DateTimeOffset.UtcNow < deadline)
        {
            if (PortIn(portFile) is { } port)
                return new(name, port);
            await Task.Delay(200, cancel);
        }
        return new(name, null);
    }

    static void Start(string executable, string url, bool newWindow, params string[] more)
    {
        List<string> arguments = [$"--user-data-dir={ProfileDirectory}", "--no-first-run", "--no-default-browser-check", .. ExtraArguments(), .. more];
        if (newWindow)
        {
            windowLaunchedAt = DateTimeOffset.UtcNow;
            arguments.Add("--new-window");
        }
        arguments.Add(url);
        MicrophoneGrant.AllowIn(ProfileDirectory, url);
        Detached.Start(executable, arguments);
    }

    /// <summary>The first line of Chrome's DevToolsActivePort; null while the file is missing or half written.</summary>
    static int? PortIn(string portFile)
    {
        try
        {
            using var reader = new StreamReader(new FileStream(portFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete));
            return int.TryParse(reader.ReadLine(), out var port) && port > 0 ? port : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    static (string Name, string Executable)? FindChromium()
    {
        var chosen = Environment.GetEnvironmentVariable("EDIT_MD_BROWSER");
        if (string.Equals(chosen, DefaultBrowser, StringComparison.OrdinalIgnoreCase))
            return null;
        if (!string.IsNullOrWhiteSpace(chosen))
            return File.Exists(chosen) ? ("custom", chosen) : null;

        foreach (var (name, candidate) in Candidates())
        {
            if (Path.IsPathRooted(candidate) ? File.Exists(candidate) : OnPath(candidate) is not null)
                return (name, Path.IsPathRooted(candidate) ? candidate : OnPath(candidate)!);
        }
        return null;
    }

    static IEnumerable<(string Name, string Candidate)> Candidates()
    {
        if (OperatingSystem.IsWindows())
        {
            string[] roots = [Env("ProgramFiles"), Env("ProgramFiles(x86)"), Env("LocalAppData")];
            foreach (var root in roots.Where(r => r.Length > 0))
                yield return ("chrome", Path.Combine(root, "Google", "Chrome", "Application", "chrome.exe"));
            yield return ("chromium", Path.Combine(Env("LocalAppData"), "Chromium", "Application", "chrome.exe"));
            foreach (var root in roots.Where(r => r.Length > 0))
                yield return ("edge", Path.Combine(root, "Microsoft", "Edge", "Application", "msedge.exe"));
        }
        else if (OperatingSystem.IsMacOS())
        {
            foreach (var apps in new[] { "/Applications", Path.Combine(Env("HOME"), "Applications") })
            {
                yield return ("chrome", Path.Combine(apps, "Google Chrome.app", "Contents", "MacOS", "Google Chrome"));
                yield return ("chromium", Path.Combine(apps, "Chromium.app", "Contents", "MacOS", "Chromium"));
                yield return ("edge", Path.Combine(apps, "Microsoft Edge.app", "Contents", "MacOS", "Microsoft Edge"));
            }
        }
        else
        {
            yield return ("chrome", "google-chrome");
            yield return ("chrome", "google-chrome-stable");
            yield return ("chromium", "chromium");
            yield return ("chromium", "chromium-browser");
            yield return ("edge", "microsoft-edge");
        }
    }

    static IEnumerable<string> ExtraArguments() =>
        (Environment.GetEnvironmentVariable("EDIT_MD_BROWSER_ARGS") ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);

    static string? OnPath(string command) =>
        (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator)
            .Select(directory => Path.Combine(directory, command))
            .FirstOrDefault(File.Exists);

    static string Env(string name) => Environment.GetEnvironmentVariable(name) ?? "";
}
