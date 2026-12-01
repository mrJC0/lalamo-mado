using System.Diagnostics;

namespace LalamoMado.Server;

/// <summary>
/// Starts a program the server does not wait for: the browser, or what the page opens.
/// It must not inherit the server's stdout: that handle is the agent's background-task output,
/// and an inherited copy would outlive the server. ShellExecute on Windows and redirected stdio elsewhere avoid it.
/// </summary>
public static class Detached
{
    public static void Start(string executable, IEnumerable<string> arguments)
    {
        if (OperatingSystem.IsWindows())
        {
            Start(executable, string.Join(' ', arguments.Select(QuoteForWindows)));
            return;
        }
        var start = Unattached(new ProcessStartInfo(executable));
        foreach (var argument in arguments)
            start.ArgumentList.Add(argument);
        Run(start);
    }

    /// <param name="arguments">One command line, as the program parses it; no shell ever reads it.</param>
    public static void Start(string executable, string arguments) =>
        Run(OperatingSystem.IsWindows()
            ? new ProcessStartInfo(executable, arguments) { UseShellExecute = true, WindowStyle = IsShim(executable) ? ProcessWindowStyle.Hidden : ProcessWindowStyle.Normal }
            : Unattached(new ProcessStartInfo(executable, arguments)));

    // A .cmd or .bat runs in a console window of its own, which would flash up while the shim starts the real program.
    static bool IsShim(string executable) => Path.GetExtension(executable).ToLowerInvariant() is ".cmd" or ".bat";

    /// <summary>What the system does with the file or URL on a double-click.</summary>
    public static void OpenWithSystemDefault(string target)
    {
        if (OperatingSystem.IsWindows())
            Process.Start(new ProcessStartInfo(target) { UseShellExecute = true })?.Dispose();
        else
            Start(OperatingSystem.IsMacOS() ? "open" : "xdg-open", [target]);
    }

    static ProcessStartInfo Unattached(ProcessStartInfo start)
    {
        start.UseShellExecute = false;
        start.RedirectStandardInput = start.RedirectStandardOutput = start.RedirectStandardError = true;
        return start;
    }

    static void Run(ProcessStartInfo start)
    {
        using var process = Process.Start(start);
        if (process is not null && !start.UseShellExecute)
        {
            process.StandardInput.Close();
            process.StandardOutput.Close();
            process.StandardError.Close();
        }
    }

    static string QuoteForWindows(string argument) =>
        argument.Any(char.IsWhiteSpace) ? $"\"{argument}\"" : argument;
}
