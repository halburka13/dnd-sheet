// Evermore Wallpaper: shows the wallpaper page behind the desktop icons, with a tray icon to control it.
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        using var one = new Mutex(true, "EvermoreWallpaper", out bool first);
        // Starting it again opens the settings of the running copy; "--exit" closes the running copy
        using var openSettings = new EventWaitHandle(false, EventResetMode.AutoReset, "EvermoreWallpaperSettings");
        using var exit = new EventWaitHandle(false, EventResetMode.AutoReset, "EvermoreWallpaperExit");
        bool closing = args.Contains("--exit");
        if (!first) { (closing ? exit : openSettings).Set(); return; }
        if (closing) return;
        ApplicationConfiguration.Initialize();
        Application.Run(new Tray("https://halburka13.github.io/dnd-sheet/wallpaper/", openSettings, exit));
    }
}

sealed class Tray : ApplicationContext
{
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", RunName = "EvermoreWallpaper";
    readonly string url;
    readonly EventWaitHandle settingsAsked, exitAsked;
    readonly NotifyIcon icon;
    readonly List<WallpaperWindow> windows = [];
    readonly System.Windows.Forms.Timer watch = new() { Interval = 1000 }, rebuild = new() { Interval = 1500 };
    readonly ToolStripMenuItem pause = new("Pause") { CheckOnClick = true }, startup = new("Start with Windows");
    CoreWebView2Environment? env;
    SettingsWindow? settings;

    public Tray(string url, EventWaitHandle settingsAsked, EventWaitHandle exitAsked)
    {
        this.url = url; this.settingsAsked = settingsAsked; this.exitAsked = exitAsked;
        startup.Click += (_, _) => ToggleStartup();
        var menu = new ContextMenuStrip();
        menu.Items.AddRange([
            new ToolStripMenuItem("Settings (city and sign-in)...", null, (_, _) => OpenSettings()), pause, startup,
            new ToolStripSeparator(), new ToolStripMenuItem("Exit", null, (_, _) => Quit())]);
        menu.Opening += (_, _) => startup.Checked = StartsWithWindows();
        icon = new NotifyIcon { Text = "Evermore Wallpaper", Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), ContextMenuStrip = menu, Visible = true };
        icon.DoubleClick += (_, _) => OpenSettings();

        watch.Tick += (_, _) => Check();
        rebuild.Tick += (_, _) => { rebuild.Stop(); Build(); };
        SystemEvents.DisplaySettingsChanged += (_, _) => { rebuild.Stop(); rebuild.Start(); };
        Start();
    }

    async void Start()
    {
        try
        {
            // The engine can wrongly decide that a window inside the desktop is hidden, so that check is off; Check() pauses instead
            var options = new CoreWebView2EnvironmentOptions("--disable-features=CalculateNativeWinOcclusion");
            env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(AppContext.BaseDirectory, "data"), options);
            Build();
            watch.Start();
        }
        catch (Exception e) { MessageBox.Show("The wallpaper could not start.\n\n" + e.Message, "Evermore Wallpaper"); Quit(); }
    }

    // One wallpaper per screen
    void Build()
    {
        Clear();
        if (env == null || !Desktop.Find(out _, out _)) { rebuild.Start(); return; } // Explorer is not ready yet
        foreach (var s in Screen.AllScreens) windows.Add(new WallpaperWindow(env, url, s.Bounds));
    }

    void Clear() { foreach (var w in windows) w.Dispose(); windows.Clear(); }

    // Runs every second: stop drawing under a full window, and come back after Explorer restarts
    void Check()
    {
        if (exitAsked.WaitOne(0)) { Quit(); return; }
        if (settingsAsked.WaitOne(0)) OpenSettings();
        if (rebuild.Enabled) return;
        if (windows.Count == 0 || windows.Any(w => !w.Alive)) { Build(); return; }
        var covered = Desktop.CoveredArea();
        foreach (var w in windows) w.SetPaused(pause.Checked || covered.Contains(w.Area));
    }

    void OpenSettings()
    {
        if (env == null) return;
        if (settings != null) { settings.Activate(); return; }
        settings = new SettingsWindow(env, url) { Icon = icon.Icon };
        settings.FormClosed += (_, _) => { settings = null; foreach (var w in windows) w.Reload(); }; // pick up the new city or sign-in
        settings.Show();
    }

    static bool StartsWithWindows() { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue(RunName) as string == $"\"{Application.ExecutablePath}\""; }
    static void ToggleStartup()
    {
        bool on = StartsWithWindows();
        using var k = Registry.CurrentUser.CreateSubKey(RunKey);
        if (on) k.DeleteValue(RunName, false); else k.SetValue(RunName, $"\"{Application.ExecutablePath}\"");
    }

    void Quit() { watch.Stop(); rebuild.Stop(); icon.Visible = false; Clear(); Desktop.Refresh(); ExitThread(); }
}

// The page, sitting between the normal wallpaper and the desktop icons
sealed class WallpaperWindow : Form
{
    readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(20, 26, 51) };
    readonly System.Windows.Forms.Timer retry = new() { Interval = 30000 };
    readonly IntPtr handle;
    bool? paused;
    public Rectangle Area { get; }
    public bool Alive => Native.IsWindow(handle);

    public WallpaperWindow(CoreWebView2Environment env, string url, Rectangle area)
    {
        Area = area; Text = "Evermore Wallpaper"; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false;
        StartPosition = FormStartPosition.Manual; Bounds = area; BackColor = web.DefaultBackgroundColor; AutoScaleMode = AutoScaleMode.None;
        Controls.Add(web);
        handle = Handle;
        Desktop.Attach(handle, area);
        Visible = true; // the page only draws once the app framework also knows the window is shown
        Desktop.Attach(handle, area); // showing it can move it, so put it back under the icons
        Open(env, url);
    }

    async void Open(CoreWebView2Environment env, string url)
    {
        try
        {
            await web.EnsureCoreWebView2Async(env);
            Web.LockDown(web.CoreWebView2, url);
            retry.Tick += (_, _) => { retry.Stop(); web.CoreWebView2.Navigate(url); };
            web.CoreWebView2.NavigationCompleted += (_, e) => { var p = paused; paused = null; if (p != null) SetPaused(p.Value); if (!e.IsSuccess) retry.Start(); }; // no internet yet
            web.CoreWebView2.ProcessFailed += (_, _) => retry.Start();
            web.CoreWebView2.Navigate(url);
        }
        catch (Exception e) when (e is ObjectDisposedException or InvalidOperationException or COMException) { } // closed while starting
    }

    public void SetPaused(bool on)
    {
        if (paused == on || web.CoreWebView2 == null) return;
        paused = on; _ = web.CoreWebView2.ExecuteScriptAsync("window.wpPause=" + (on ? "true" : "false"));
        web.CoreWebView2.MemoryUsageTargetLevel = on ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal; // hand memory back while covered
    }
    public void Reload() => web.CoreWebView2?.Reload();
    protected override bool ShowWithoutActivation => true;
    protected override void Dispose(bool all) { if (all) { retry.Dispose(); web.Dispose(); } base.Dispose(all); }
}

// A normal window with the same page, because the desktop itself can't take typing. It shares the saved city and sign-in.
sealed class SettingsWindow : Form
{
    public SettingsWindow(CoreWebView2Environment env, string url)
    {
        Text = "Evermore Wallpaper settings (close when done)"; StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(LogicalToDeviceUnits(1100), LogicalToDeviceUnits(740));
        var web = new WebView2 { Dock = DockStyle.Fill }; Controls.Add(web);
        Shown += async (_, _) =>
        {
            await web.EnsureCoreWebView2Async(env);
            Web.LockDown(web.CoreWebView2, url);
            web.CoreWebView2.NavigationCompleted += (_, _) => web.CoreWebView2.ExecuteScriptAsync("document.getElementById('panel').hidden=false;document.getElementById('city').focus()");
            web.CoreWebView2.Navigate(url);
        };
    }
}

static class Web
{
    public static void LockDown(CoreWebView2 w, string url)
    {
        w.Settings.AreDefaultContextMenusEnabled = w.Settings.AreDevToolsEnabled = w.Settings.IsStatusBarEnabled = w.Settings.IsZoomControlEnabled = false;
        w.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith(url, StringComparison.OrdinalIgnoreCase); // only ever the wallpaper page
        w.NewWindowRequested += (_, e) => e.Handled = true;
    }
}

static class Desktop
{
    // Windows 11 keeps the icons (SHELLDLL_DefView) in a see-through window inside Progman, above the wallpaper
    public static bool Find(out IntPtr progman, out IntPtr icons)
    {
        progman = Native.FindWindow("Progman", null); icons = IntPtr.Zero;
        if (progman == IntPtr.Zero) return false;
        Native.SendMessageTimeout(progman, 0x052C, 0xD, 1, 0, 1000, out _); // ask for separate icon and wallpaper layers
        icons = Native.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        return icons != IntPtr.Zero;
    }

    public static void Attach(IntPtr w, Rectangle area)
    {
        if (!Find(out var progman, out var icons)) return;
        const int STYLE = -16, EX = -20; const long POPUP = 0x80000000, CHILD = 0x40000000, LAYERED = 0x80000, NOACTIVATE = 0x08000000;
        Native.SetWindowLongPtr(w, STYLE, (nint)(((long)Native.GetWindowLongPtr(w, STYLE) & ~POPUP) | CHILD));
        Native.SetWindowLongPtr(w, EX, (nint)((long)Native.GetWindowLongPtr(w, EX) | LAYERED | NOACTIVATE));
        Native.SetLayeredWindowAttributes(w, 0, 255, 2);
        Native.SetParent(w, progman);
        var p = new Native.POINT { X = area.X, Y = area.Y }; Native.ScreenToClient(progman, ref p);
        Native.SetWindowPos(w, icons, p.X, p.Y, area.Width, area.Height, 0x0010 | 0x0040); // just under the icons, shown, without taking focus
    }

    // The part of the screen fully hidden by the window in use, if there is one
    public static Rectangle CoveredArea()
    {
        var f = Native.GetForegroundWindow(); if (f == IntPtr.Zero) return Rectangle.Empty;
        var n = new StringBuilder(64); Native.GetClassName(f, n, 64);
        if (n.ToString() is "Progman" or "WorkerW" or "Shell_TrayWnd" || !Native.GetWindowRect(f, out var r)) return Rectangle.Empty;
        var box = Rectangle.FromLTRB(r.L, r.T, r.R, r.B); var s = Screen.FromHandle(f);
        return Native.IsZoomed(f) || box.Contains(s.Bounds) ? s.Bounds : Rectangle.Empty;
    }

    public static void Refresh() // redraw the normal wallpaper after closing
    {
        var path = new StringBuilder(520);
        if (Native.SystemParametersInfo(0x0073, 520, path, 0)) Native.SystemParametersInfo(0x0014, 0, path, 0);
    }
}

static class Native
{
    public struct POINT { public int X, Y; }
    public struct RECT { public int L, T, R, B; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string? t);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string? t);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SystemParametersInfo(uint a, uint b, StringBuilder c, uint d);
    [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, nint w, nint l, uint f, uint t, out nint r);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr c, IntPtr p);
    [DllImport("user32.dll")] public static extern nint GetWindowLongPtr(IntPtr h, int i);
    [DllImport("user32.dll")] public static extern nint SetWindowLongPtr(IntPtr h, int i, nint v);
    [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr h, uint k, byte a, uint f);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
    [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h, ref POINT p);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
