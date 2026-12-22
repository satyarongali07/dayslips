using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using Microsoft.Win32;

[assembly: AssemblyTitle("Dayslip Setup")]
[assembly: AssemblyDescription("Safe Installer & Upgrader for Dayslip Windows Desktop Application")]
[assembly: AssemblyCompany("Dayslip")]
[assembly: AssemblyProduct("Dayslip")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace DayslipSetup
{
    public class Program
    {
        private const string AppName = "Dayslip";
        private const string AppVersion = "1.0.0";
        private const long MinRequiredBytes = 20L * 1024L * 1024L;
        private const int GracefulWaitMs = 6000;
        private const int ForceWaitMs = 4000;
        private const int UnlockWaitMs = 4000;
        private const int PollMs = 150;

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint processAccess, bool bInheritHandle, int processId);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool QueryFullProcessImageName(IntPtr hProcess, int dwFlags, StringBuilder lpExeName, ref int lpdwSize);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr hObject);

        private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

        private static string InstanceSuffix
        {
            get
            {
                string s = Environment.GetEnvironmentVariable("DAYSLIP_INSTANCE_SUFFIX");
                if (string.IsNullOrWhiteSpace(s)) return "";
                return "_" + s.Trim();
            }
        }

        private static string AppMutexName { get { return @"Local\DayslipDesktopApp" + InstanceSuffix; } }
        private static string ShutdownEventName { get { return @"Local\DayslipDesktopShutdown" + InstanceSuffix; } }
        private static string SetupMutexName { get { return @"Local\DayslipSetupInstance" + InstanceSuffix; } }
        private static string UninstallRegKey { get { return @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Dayslip" + InstanceSuffix; } }

        [STAThread]
        public static int Main(string[] args)
        {
            bool silent = false;
            bool uninstall = false;
            bool noShortcuts = false;
            bool noLaunch = false;
            bool enableStartup = false;
            bool purgeData = false;
            bool noCloseRunning = false;
            bool allowForceClose = false;
            bool keepSetupMutexForTest = false;
            string customDir = null;

            foreach (string raw in args)
            {
                string a = raw ?? "";
                if (a.Equals("/S", StringComparison.OrdinalIgnoreCase) || a.Equals("--silent", StringComparison.OrdinalIgnoreCase))
                    silent = true;
                else if (a.Equals("/uninstall", StringComparison.OrdinalIgnoreCase) || a.Equals("--uninstall", StringComparison.OrdinalIgnoreCase))
                    uninstall = true;
                else if (a.Equals("/NoShortcuts", StringComparison.OrdinalIgnoreCase))
                    noShortcuts = true;
                else if (a.Equals("/NoLaunch", StringComparison.OrdinalIgnoreCase))
                    noLaunch = true;
                else if (a.Equals("/Startup", StringComparison.OrdinalIgnoreCase))
                    enableStartup = true;
                else if (a.Equals("/PurgeData", StringComparison.OrdinalIgnoreCase))
                    purgeData = true;
                else if (a.Equals("/NoCloseRunning", StringComparison.OrdinalIgnoreCase))
                    noCloseRunning = true;
                else if (a.Equals("/ForceClose", StringComparison.OrdinalIgnoreCase))
                    allowForceClose = true;
                else if (a.Equals("/HoldSetupTest", StringComparison.OrdinalIgnoreCase))
                    keepSetupMutexForTest = true;
                else if (a.StartsWith("/Dir=", StringComparison.OrdinalIgnoreCase))
                    customDir = a.Substring(5).Trim('"');
            }

            // Single-instance setup mutex prevents two installers racing each other
            // AND signals Windows Startup Dayslip.exe not to race with an active upgrade.
            bool setupCreated;
            Mutex setupMutex = new Mutex(true, SetupMutexName, out setupCreated);
            bool setupMutexReleased = false;
            try
            {
                if (!setupCreated)
                {
                    if (silent)
                    {
                        Console.Error.WriteLine("Dayslip Setup is already running.");
                    }
                    else
                    {
                        MessageBox.Show(
                            "Dayslip Setup is already running. Please finish or close the existing installer window.",
                            "Dayslip Setup",
                            MessageBoxButton.OK,
                            MessageBoxImage.Information
                        );
                    }
                    return 2;
                }

                if (keepSetupMutexForTest)
                {
                    Thread.Sleep(4000);
                    return 0;
                }

                string existingVersion;
                string existingDir;
                ReadExistingInstall(out existingVersion, out existingDir);

                string defaultDir = !string.IsNullOrWhiteSpace(existingDir)
                    ? existingDir
                    : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Dayslip");
                string installDir = string.IsNullOrWhiteSpace(customDir) ? defaultDir : customDir;

                if (uninstall)
                {
                    if (silent)
                    {
                        try
                        {
                            bool ok = EnsureDayslipStopped(installDir, true, true, noCloseRunning, allowForceClose, null);
                            if (!ok) return 3;
                            PerformUninstall(installDir, purgeData, noShortcuts);
                            return 0;
                        }
                        catch (Exception ex)
                        {
                            Console.Error.WriteLine("Uninstall failed: " + ex.Message);
                            return 1;
                        }
                    }

                    Application uApp = new Application();
                    bool confirmed;
                    bool deleteData;
                    if (!ShowUninstallDialog(installDir, out confirmed, out deleteData) || !confirmed)
                    {
                        return 0;
                    }
                    try
                    {
                        bool stopped = EnsureDayslipStopped(installDir, true, false, noCloseRunning, false, null);
                        if (!stopped) return 0;
                        PerformUninstall(installDir, deleteData, noShortcuts);
                        MessageBox.Show("Dayslip has been uninstalled." + (deleteData ? "" : "\n\nYour local data and widget configurations were preserved."), "Dayslip Setup", MessageBoxButton.OK, MessageBoxImage.Information);
                        return 0;
                    }
                    catch (Exception ex)
                    {
                        MessageBox.Show("Uninstallation failed:\n" + ex.Message, "Dayslip Setup", MessageBoxButton.OK, MessageBoxImage.Error);
                        return 1;
                    }
                }

                if (silent)
                {
                    try
                    {
                        bool stopped = EnsureDayslipStopped(installDir, false, true, noCloseRunning, allowForceClose, null);
                        if (!stopped)
                        {
                            Console.Error.WriteLine("Installation cancelled because Dayslip is currently running.");
                            return 3;
                        }
                        PerformInstallTransactional(installDir, !noShortcuts, !noShortcuts, enableStartup, null);
                        // Release setup mutex BEFORE launching Dayslip.exe so it passes the setup guard!
                        if (!setupMutexReleased)
                        {
                            setupMutex.ReleaseMutex();
                            setupMutexReleased = true;
                        }
                        if (!noLaunch)
                        {
                            string exe = Path.Combine(installDir, "Dayslip.exe");
                            if (File.Exists(exe)) Process.Start(exe);
                        }
                        return 0;
                    }
                    catch (Exception ex)
                    {
                        Console.Error.WriteLine("Installation failed: " + ex.Message);
                        return 1;
                    }
                }

                Application app = new Application();
                Window win = BuildWizardWindow(installDir, existingVersion, noShortcuts, noCloseRunning, delegate
                {
                    if (setupCreated && !setupMutexReleased)
                    {
                        try { setupMutex.ReleaseMutex(); } catch { }
                        setupMutexReleased = true;
                    }
                });
                app.Run(win);
                return 0;
            }
            finally
            {
                if (setupCreated && !setupMutexReleased)
                {
                    try { setupMutex.ReleaseMutex(); } catch { }
                }
                try { setupMutex.Dispose(); } catch { }
            }
        }

        private static void ReadExistingInstall(out string version, out string installLocation)
        {
            version = "";
            installLocation = "";
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(UninstallRegKey))
                {
                    if (key != null)
                    {
                        version = Convert.ToString(key.GetValue("DisplayVersion") ?? "");
                        installLocation = Convert.ToString(key.GetValue("InstallLocation") ?? "");
                    }
                }
            }
            catch { }
        }

        private static string GetProcessImagePath(Process p)
        {
            try
            {
                IntPtr h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, p.Id);
                if (h != IntPtr.Zero)
                {
                    try
                    {
                        int cap = 1024;
                        StringBuilder sb = new StringBuilder(cap);
                        if (QueryFullProcessImageName(h, 0, sb, ref cap))
                        {
                            return sb.ToString();
                        }
                    }
                    finally
                    {
                        CloseHandle(h);
                    }
                }
            }
            catch { }
            try
            {
                return p.MainModule != null ? p.MainModule.FileName : "";
            }
            catch
            {
                return "";
            }
        }

        private static List<Process> FindRunningDayslipProcesses(string installDir)
        {
            List<Process> matches = new List<Process>();
            int mySession;
            int myPid;
            using (Process self = Process.GetCurrentProcess())
            {
                mySession = self.SessionId;
                myPid = self.Id;
            }

            string targetExe = "";
            try { targetExe = Path.GetFullPath(Path.Combine(installDir, "Dayslip.exe")); } catch { }
            bool filterByPath = !string.IsNullOrEmpty(InstanceSuffix) && !string.IsNullOrEmpty(targetExe);

            foreach (Process p in Process.GetProcessesByName("Dayslip"))
            {
                try
                {
                    if (p.Id == myPid || p.HasExited)
                    {
                        p.Dispose();
                        continue;
                    }
                    if (p.SessionId != mySession)
                    {
                        p.Dispose();
                        continue;
                    }
                    if (filterByPath)
                    {
                        string img = GetProcessImagePath(p);
                        if (string.IsNullOrEmpty(img) || !string.Equals(Path.GetFullPath(img), targetExe, StringComparison.OrdinalIgnoreCase))
                        {
                            p.Dispose();
                            continue;
                        }
                    }
                    matches.Add(p);
                }
                catch
                {
                    try { p.Dispose(); } catch { }
                }
            }
            return matches;
        }

        private static void DisposeProcessList(List<Process> procs)
        {
            if (procs == null) return;
            foreach (Process p in procs)
            {
                try { p.Dispose(); } catch { }
            }
        }

        private static bool IsAppMutexHeld()
        {
            try
            {
                using (Mutex m = Mutex.OpenExisting(AppMutexName))
                {
                    return m != null;
                }
            }
            catch (WaitHandleCannotBeOpenedException)
            {
                return false;
            }
            catch (UnauthorizedAccessException)
            {
                return true;
            }
            catch
            {
                return false;
            }
        }

        private static bool IsFileUnlocked(string path)
        {
            if (!File.Exists(path)) return true;
            try
            {
                using (FileStream fs = new FileStream(path, FileMode.Open, FileAccess.ReadWrite, FileShare.None))
                {
                    return fs != null;
                }
            }
            catch (IOException)
            {
                return false;
            }
            catch (UnauthorizedAccessException)
            {
                return false;
            }
        }

        private static void SignalGracefulShutdown(List<Process> procs)
        {
            // 1. Primary IPC channel: Local\DayslipDesktopShutdown named event
            try
            {
                using (EventWaitHandle ev = EventWaitHandle.OpenExisting(ShutdownEventName))
                {
                    ev.Set();
                }
            }
            catch { }

            // 2. Fallback for older Dayslip builds without the shutdown event
            foreach (Process p in procs)
            {
                try
                {
                    if (!p.HasExited) p.CloseMainWindow();
                }
                catch { }
            }
        }

        private static bool WaitForProcessesAndMutex(string installDir, int timeoutMs)
        {
            Stopwatch sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                List<Process> running = FindRunningDayslipProcesses(installDir);
                int count = running.Count;
                DisposeProcessList(running);
                if (count == 0 && !IsAppMutexHeld())
                {
                    return true;
                }
                Thread.Sleep(PollMs);
            }
            List<Process> finalCheck = FindRunningDayslipProcesses(installDir);
            int remaining = finalCheck.Count;
            DisposeProcessList(finalCheck);
            return remaining == 0 && !IsAppMutexHeld();
        }

        private static bool WaitForFileUnlock(string exePath, int timeoutMs)
        {
            Stopwatch sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                if (IsFileUnlocked(exePath)) return true;
                Thread.Sleep(PollMs);
            }
            return IsFileUnlocked(exePath);
        }

        private static bool EnsureDayslipStopped(string installDir, bool isUninstall, bool silent, bool noCloseRunning, bool allowSilentForceClose, Action<string> reportStatus)
        {
            string exeDest = Path.Combine(installDir, "Dayslip.exe");
            List<Process> running = FindRunningDayslipProcesses(installDir);
            bool mutexHeld = IsAppMutexHeld();
            bool fileLocked = !IsFileUnlocked(exeDest);

            if (running.Count == 0 && !mutexHeld && !fileLocked)
            {
                DisposeProcessList(running);
                return true;
            }

            if (noCloseRunning)
            {
                DisposeProcessList(running);
                return false;
            }

            if (!silent)
            {
                string verb = isUninstall ? "uninstallation" : "installation";
                string cancelLabel = isUninstall ? "Cancel" : "Cancel Installation";
                bool proceed = ShowPromptDialog(
                    "Dayslip is currently running",
                    "Dayslip is currently running. Close it to continue " + verb + ".\n\nYour widget positions, settings, and pending check-ins will be saved safely before closing.",
                    "Close Dayslip & Continue",
                    cancelLabel
                );
                if (!proceed)
                {
                    DisposeProcessList(running);
                    return false;
                }
            }

            if (reportStatus != null) reportStatus("Requesting graceful shutdown of Dayslip...");
            SignalGracefulShutdown(running);
            DisposeProcessList(running);

            bool exited = WaitForProcessesAndMutex(installDir, GracefulWaitMs);
            if (!exited)
            {
                List<Process> stuck = FindRunningDayslipProcesses(installDir);
                if (stuck.Count > 0)
                {
                    bool force = false;
                    if (silent)
                    {
                        force = allowSilentForceClose;
                    }
                    else
                    {
                        force = ShowPromptDialog(
                            "Dayslip did not close in time",
                            "Dayslip did not finish closing automatically within " + (GracefulWaitMs / 1000) + " seconds.\n\nYou can force-close it to continue, or cancel to keep it running.",
                            "Force Close & Continue",
                            isUninstall ? "Cancel" : "Cancel Installation"
                        );
                    }

                    if (!force)
                    {
                        DisposeProcessList(stuck);
                        return false;
                    }

                    if (reportStatus != null) reportStatus("Closing remaining Dayslip process...");
                    foreach (Process p in stuck)
                    {
                        try
                        {
                            if (!p.HasExited)
                            {
                                p.Kill();
                                p.WaitForExit(ForceWaitMs);
                            }
                        }
                        catch { }
                    }
                    DisposeProcessList(stuck);
                }

                if (!WaitForProcessesAndMutex(installDir, ForceWaitMs))
                {
                    throw new IOException("Dayslip is still running and could not be closed. Please exit Dayslip from the system tray and try again.");
                }
            }

            if (reportStatus != null) reportStatus("Verifying Dayslip.exe is no longer locked...");
            if (!WaitForFileUnlock(exeDest, UnlockWaitMs))
            {
                throw new IOException("The file '" + exeDest + "' is still locked by another process (for example antivirus scanning or another app). Please try again in a moment.");
            }
            return true;
        }

        private static bool ShowPromptDialog(string heading, string bodyText, string primaryText, string cancelText)
        {
            Brush deskBg = (Brush)new BrushConverter().ConvertFromString("#F5EFE6");
            Brush cardBg = (Brush)new BrushConverter().ConvertFromString("#FFF3B0");
            Brush stripBg = (Brush)new BrushConverter().ConvertFromString("#F6E284");
            Brush ink = (Brush)new BrushConverter().ConvertFromString("#231F20");
            Brush muted = (Brush)new BrushConverter().ConvertFromString("#6E655E");
            Brush accent = (Brush)new BrushConverter().ConvertFromString("#C85A32");
            Brush outline = (Brush)new BrushConverter().ConvertFromString("#C9BFAE");

            bool result = false;
            Window dlg = new Window
            {
                Title = "Dayslip Setup",
                Width = 440,
                SizeToContent = SizeToContent.Height,
                ResizeMode = ResizeMode.NoResize,
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Background = deskBg,
                Topmost = true
            };

            Border card = new Border
            {
                Margin = new Thickness(18),
                Background = cardBg,
                BorderBrush = stripBg,
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(3, 3, 12, 3)
            };
            StackPanel sp = new StackPanel();
            sp.Children.Add(new Border { Height = 14, Background = stripBg });
            StackPanel body = new StackPanel { Margin = new Thickness(20, 16, 20, 18) };
            body.Children.Add(new TextBlock { Text = heading, FontSize = 16, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 8), TextWrapping = TextWrapping.Wrap });
            body.Children.Add(new TextBlock { Text = bodyText, FontSize = 12, Foreground = muted, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 18) });

            StackPanel row = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            Button bCancel = new Button { Content = cancelText, Padding = new Thickness(14, 7, 14, 7), Margin = new Thickness(0, 0, 8, 0), Background = Brushes.White, Foreground = ink, BorderBrush = outline, Cursor = System.Windows.Input.Cursors.Hand };
            bCancel.Click += delegate { result = false; dlg.Close(); };
            Button bOk = new Button { Content = primaryText, Padding = new Thickness(16, 7, 16, 7), Background = accent, Foreground = Brushes.White, BorderBrush = accent, FontWeight = FontWeights.SemiBold, Cursor = System.Windows.Input.Cursors.Hand };
            bOk.Click += delegate { result = true; dlg.Close(); };
            row.Children.Add(bCancel);
            row.Children.Add(bOk);
            body.Children.Add(row);
            sp.Children.Add(body);
            card.Child = sp;
            dlg.Content = card;
            dlg.ShowDialog();
            return result;
        }

        private static bool ShowUninstallDialog(string installDir, out bool confirmed, out bool deleteData)
        {
            Brush deskBg = (Brush)new BrushConverter().ConvertFromString("#F5EFE6");
            Brush cardBg = (Brush)new BrushConverter().ConvertFromString("#FFFDF8");
            Brush ink = (Brush)new BrushConverter().ConvertFromString("#231F20");
            Brush muted = (Brush)new BrushConverter().ConvertFromString("#6E655E");
            Brush accent = (Brush)new BrushConverter().ConvertFromString("#A64420");
            Brush outline = (Brush)new BrushConverter().ConvertFromString("#C9BFAE");

            bool res = false;
            bool del = false;
            Window dlg = new Window
            {
                Title = "Uninstall Dayslip",
                Width = 460,
                SizeToContent = SizeToContent.Height,
                ResizeMode = ResizeMode.NoResize,
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Background = deskBg
            };

            Border card = new Border { Margin = new Thickness(20), Background = cardBg, BorderBrush = outline, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(20) };
            StackPanel sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = "Uninstall Dayslip v" + AppVersion, FontSize = 18, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 6) });
            sp.Children.Add(new TextBlock { Text = "Remove Dayslip from:\n" + installDir + "\n\nYour journals, grids, receipts, widget positions, and offline sync queue in %LOCALAPPDATA%\\Dayslip are preserved by default.", FontSize = 12, Foreground = muted, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 14) });

            CheckBox cbPurge = new CheckBox
            {
                Content = "Also delete my local Dayslip data, widget settings, and saved sessions (cannot be undone)",
                IsChecked = false,
                Foreground = ink,
                FontSize = 11,
                Margin = new Thickness(0, 0, 0, 16)
            };
            sp.Children.Add(cbPurge);

            StackPanel row = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            Button bCancel = new Button { Content = "Cancel", Padding = new Thickness(14, 7, 14, 7), Margin = new Thickness(0, 0, 8, 0), Background = Brushes.White, Foreground = ink, BorderBrush = outline, Cursor = System.Windows.Input.Cursors.Hand };
            bCancel.Click += delegate { res = false; dlg.Close(); };
            Button bUn = new Button { Content = "Uninstall Dayslip", Padding = new Thickness(16, 7, 16, 7), Background = accent, Foreground = Brushes.White, BorderBrush = accent, FontWeight = FontWeights.SemiBold, Cursor = System.Windows.Input.Cursors.Hand };
            bUn.Click += delegate { res = true; del = cbPurge.IsChecked == true; dlg.Close(); };
            row.Children.Add(bCancel);
            row.Children.Add(bUn);
            sp.Children.Add(row);
            card.Child = sp;
            dlg.Content = card;
            dlg.ShowDialog();
            confirmed = res;
            deleteData = del;
            return res;
        }

        private static Window BuildWizardWindow(string defaultDir, string existingVersion, bool noShortcuts, bool noCloseRunning, Action releaseSetupMutex)
        {
            Brush deskBg = (Brush)new BrushConverter().ConvertFromString("#F5EFE6");
            Brush cardBg = (Brush)new BrushConverter().ConvertFromString("#FFF3B0");
            Brush stripBg = (Brush)new BrushConverter().ConvertFromString("#F6E284");
            Brush ink = (Brush)new BrushConverter().ConvertFromString("#231F20");
            Brush muted = (Brush)new BrushConverter().ConvertFromString("#6E655E");
            Brush accent = (Brush)new BrushConverter().ConvertFromString("#C85A32");
            Brush outline = (Brush)new BrushConverter().ConvertFromString("#C9BFAE");

            bool isUpgrade = !string.IsNullOrWhiteSpace(existingVersion);
            bool hasStartupShortcut = File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Dayslip.lnk"));

            Window w = new Window();
            w.Title = "Dayslip Setup — v" + AppVersion;
            w.Width = 510;
            w.SizeToContent = SizeToContent.Height;
            w.ResizeMode = ResizeMode.NoResize;
            w.WindowStartupLocation = WindowStartupLocation.CenterScreen;
            w.Background = deskBg;

            StackPanel root = new StackPanel { Margin = new Thickness(24) };
            Border card = new Border { Background = cardBg, BorderBrush = stripBg, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(3, 3, 14, 3) };
            StackPanel cardStack = new StackPanel();
            cardStack.Children.Add(new Border { Height = 18, Background = stripBg });

            StackPanel body = new StackPanel { Margin = new Thickness(22, 18, 22, 20) };
            body.Children.Add(new TextBlock { Text = "DAYSLIP FOR WINDOWS", FontFamily = new FontFamily("Segoe UI"), FontWeight = FontWeights.Bold, FontSize = 22, Foreground = ink });
            body.Children.Add(new TextBlock { Text = "Your year in squares. Your progress in print.  (v" + AppVersion + ")", FontSize = 12, Foreground = muted, Margin = new Thickness(0, 2, 0, 12) });

            if (isUpgrade)
            {
                Border badge = new Border { Background = (Brush)new BrushConverter().ConvertFromString("#D8F3DC"), BorderBrush = (Brush)new BrushConverter().ConvertFromString("#A9D9B2"), BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(6), Padding = new Thickness(10, 6, 10, 6), Margin = new Thickness(0, 0, 0, 12) };
                string msg = string.Equals(existingVersion, AppVersion, StringComparison.OrdinalIgnoreCase)
                    ? "Existing v" + existingVersion + " detected — reinstalling safely. Your widgets and data will be preserved."
                    : "Existing v" + existingVersion + " detected — upgrading to v" + AppVersion + ". Your widgets and data will be preserved.";
                badge.Child = new TextBlock { Text = msg, FontSize = 11, FontWeight = FontWeights.SemiBold, Foreground = (Brush)new BrushConverter().ConvertFromString("#1B2E1E"), TextWrapping = TextWrapping.Wrap };
                body.Children.Add(badge);
            }

            body.Children.Add(new TextBlock { Text = "Install folder", FontWeight = FontWeights.SemiBold, FontSize = 12, Foreground = ink });
            TextBox pathBox = new TextBox { Text = defaultDir, Margin = new Thickness(0, 4, 0, 14), Padding = new Thickness(8, 6, 8, 6), Background = Brushes.White, BorderBrush = outline };
            body.Children.Add(pathBox);

            CheckBox cbStartMenu = new CheckBox { Content = "Create Start Menu shortcut", IsChecked = !noShortcuts, Foreground = ink, Margin = new Thickness(0, 0, 0, 6) };
            CheckBox cbDesktop = new CheckBox { Content = "Create Desktop shortcut", IsChecked = !noShortcuts, Foreground = ink, Margin = new Thickness(0, 0, 0, 6) };
            CheckBox cbStartup = new CheckBox { Content = "Start Dayslip when I sign in to Windows (background)", IsChecked = hasStartupShortcut, Foreground = ink, Margin = new Thickness(0, 0, 0, 6) };
            CheckBox cbLaunch = new CheckBox { Content = "Launch Dayslip after installation", IsChecked = true, Foreground = ink, Margin = new Thickness(0, 0, 0, 14) };
            body.Children.Add(cbStartMenu);
            body.Children.Add(cbDesktop);
            body.Children.Add(cbStartup);
            body.Children.Add(cbLaunch);

            TextBlock status = new TextBlock { Text = "Ready to install. No developer tools or Python required.", FontSize = 12, Foreground = muted, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 10) };
            body.Children.Add(status);

            ProgressBar bar = new ProgressBar { Height = 8, Minimum = 0, Maximum = 100, Value = 0, Margin = new Thickness(0, 0, 0, 16) };
            body.Children.Add(bar);

            StackPanel btnRow = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            Button btnCancel = new Button { Content = "Cancel", Padding = new Thickness(16, 8, 16, 8), Margin = new Thickness(0, 0, 8, 0), Background = Brushes.White, Foreground = ink, BorderBrush = outline, Cursor = System.Windows.Input.Cursors.Hand };
            btnCancel.Click += delegate { w.Close(); };

            Button btnInstall = new Button { Content = isUpgrade ? "Update Dayslip" : "Install Dayslip", Padding = new Thickness(20, 8, 20, 8), Background = accent, Foreground = Brushes.White, BorderBrush = accent, FontWeight = FontWeights.SemiBold, Cursor = System.Windows.Input.Cursors.Hand };
            btnInstall.Click += delegate
            {
                try
                {
                    btnInstall.IsEnabled = false;
                    btnCancel.IsEnabled = false;
                    string dir = pathBox.Text.Trim();
                    bar.Value = 15;
                    bool stopped = EnsureDayslipStopped(dir, false, false, noCloseRunning, false, delegate(string msg) { status.Text = msg; });
                    if (!stopped)
                    {
                        status.Text = "Installation cancelled. Existing Dayslip process was left running.";
                        bar.Value = 0;
                        btnInstall.IsEnabled = true;
                        btnCancel.IsEnabled = true;
                        return;
                    }

                    bar.Value = 50;
                    PerformInstallTransactional(dir, cbStartMenu.IsChecked == true, cbDesktop.IsChecked == true, cbStartup.IsChecked == true, delegate(string msg) { status.Text = msg; });
                    bar.Value = 100;
                    status.Text = "Installed successfully to " + dir;

                    if (releaseSetupMutex != null) releaseSetupMutex();

                    if (cbLaunch.IsChecked == true)
                    {
                        string exe = Path.Combine(dir, "Dayslip.exe");
                        if (File.Exists(exe)) Process.Start(exe);
                    }
                    MessageBox.Show("Dayslip v" + AppVersion + " is installed and ready!", "Dayslip Setup", MessageBoxButton.OK, MessageBoxImage.Information);
                    w.Close();
                }
                catch (Exception ex)
                {
                    btnInstall.IsEnabled = true;
                    btnCancel.IsEnabled = true;
                    bar.Value = 0;
                    status.Text = "Error: " + ex.Message;
                    MessageBox.Show("Installation failed:\n" + ex.Message, "Dayslip Setup", MessageBoxButton.OK, MessageBoxImage.Error);
                }
            };

            btnRow.Children.Add(btnCancel);
            btnRow.Children.Add(btnInstall);
            body.Children.Add(btnRow);
            cardStack.Children.Add(body);
            card.Child = cardStack;
            root.Children.Add(card);
            w.Content = root;
            return w;
        }

        private static void CheckDiskSpace(string installDir)
        {
            string full = Path.GetFullPath(installDir);
            string root = Path.GetPathRoot(full);
            if (string.IsNullOrEmpty(root)) return;
            DriveInfo di = new DriveInfo(root);
            if (di.IsReady && di.AvailableFreeSpace < MinRequiredBytes)
            {
                throw new IOException("Insufficient disk space on " + root + ". At least 20 MB free is required.");
            }
        }

        private static void ExtractResource(string resourceName, string destPath)
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream s = asm.GetManifestResourceStream(resourceName))
            {
                if (s == null) throw new InvalidOperationException("Missing embedded resource: " + resourceName);
                using (FileStream fs = File.Create(destPath))
                {
                    s.CopyTo(fs);
                }
            }
        }

        private static void CreateShortcut(string shortcutPath, string targetPath, string workingDir, string iconPath, string arguments)
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) return;
            object shell = Activator.CreateInstance(shellType);
            object link = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { shortcutPath });
            Type linkType = link.GetType();
            linkType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { targetPath });
            linkType.InvokeMember("Arguments", BindingFlags.SetProperty, null, link, new object[] { arguments ?? "" });
            linkType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { workingDir });
            linkType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, link, new object[] { iconPath });
            linkType.InvokeMember("Description", BindingFlags.SetProperty, null, link, new object[] { "Dayslip — Your year in squares. Your progress in print." });
            linkType.InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
        }

        private static void StageAndCommitFile(string stagedPath, string finalPath, string backupPath)
        {
            if (File.Exists(finalPath))
            {
                if (File.Exists(backupPath)) File.Delete(backupPath);
                File.Move(finalPath, backupPath);
            }
            File.Move(stagedPath, finalPath);
        }

        private static void PerformInstallTransactional(string installDir, bool startMenu, bool desktop, bool startup, Action<string> reportStatus)
        {
            if (string.IsNullOrWhiteSpace(installDir)) throw new ArgumentException("Install folder cannot be empty.");
            CheckDiskSpace(installDir);
            Directory.CreateDirectory(installDir);

            string exeDest = Path.Combine(installDir, "Dayslip.exe");
            string icoDest = Path.Combine(installDir, "dayslip.ico");
            string uninstDest = Path.Combine(installDir, "Uninstall-Dayslip.exe");

            string exeNew = exeDest + ".new";
            string icoNew = icoDest + ".new";
            string uninstNew = uninstDest + ".new";

            string exeBak = exeDest + ".rollback";
            string icoBak = icoDest + ".rollback";
            string uninstBak = uninstDest + ".rollback";

            // Clean any leftover staging files from an interrupted previous attempt
            foreach (string f in new string[] { exeNew, icoNew, uninstNew })
            {
                try { if (File.Exists(f)) File.Delete(f); } catch { }
            }

            if (reportStatus != null) reportStatus("Extracting application files...");
            ExtractResource("Dayslip.exe", exeNew);
            ExtractResource("dayslip.ico", icoNew);
            string selfPath = Path.GetFullPath(Assembly.GetExecutingAssembly().Location);
            File.Copy(selfPath, uninstNew, true);

            bool movedExe = false;
            bool movedIco = false;
            bool movedUninst = false;
            try
            {
                if (reportStatus != null) reportStatus("Replacing application binaries safely...");
                StageAndCommitFile(exeNew, exeDest, exeBak);
                movedExe = true;
                StageAndCommitFile(icoNew, icoDest, icoBak);
                movedIco = true;
                if (!string.Equals(selfPath, Path.GetFullPath(uninstDest), StringComparison.OrdinalIgnoreCase))
                {
                    StageAndCommitFile(uninstNew, uninstDest, uninstBak);
                    movedUninst = true;
                }
                else
                {
                    try { if (File.Exists(uninstNew)) File.Delete(uninstNew); } catch { }
                }
            }
            catch
            {
                // Roll back cleanly so an interrupted upgrade never leaves a broken install
                if (movedExe) { try { if (File.Exists(exeDest)) File.Delete(exeDest); if (File.Exists(exeBak)) File.Move(exeBak, exeDest); } catch { } }
                if (movedIco) { try { if (File.Exists(icoDest)) File.Delete(icoDest); if (File.Exists(icoBak)) File.Move(icoBak, icoDest); } catch { } }
                if (movedUninst) { try { if (File.Exists(uninstDest)) File.Delete(uninstDest); if (File.Exists(uninstBak)) File.Move(uninstBak, uninstDest); } catch { } }
                foreach (string f in new string[] { exeNew, icoNew, uninstNew })
                {
                    try { if (File.Exists(f)) File.Delete(f); } catch { }
                }
                throw;
            }

            // Commit succeeded -> remove rollback backups
            foreach (string f in new string[] { exeBak, icoBak, uninstBak })
            {
                try { if (File.Exists(f)) File.Delete(f); } catch { }
            }

            if (reportStatus != null) reportStatus("Updating shortcuts and uninstall registration...");
            if (startMenu)
            {
                string smDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Dayslip");
                Directory.CreateDirectory(smDir);
                CreateShortcut(Path.Combine(smDir, "Dayslip.lnk"), exeDest, installDir, icoDest, "");
                CreateShortcut(Path.Combine(smDir, "Uninstall Dayslip.lnk"), uninstDest, installDir, icoDest, "/uninstall /Dir=\"" + installDir + "\"");
            }
            if (desktop)
            {
                string dDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                CreateShortcut(Path.Combine(dDir, "Dayslip.lnk"), exeDest, installDir, icoDest, "");
            }
            if (startup)
            {
                string stDir = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
                CreateShortcut(Path.Combine(stDir, "Dayslip.lnk"), exeDest, installDir, icoDest, "--background");
            }

            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(UninstallRegKey))
            {
                if (key != null)
                {
                    key.SetValue("DisplayName", string.IsNullOrEmpty(InstanceSuffix) ? AppName : AppName + InstanceSuffix);
                    key.SetValue("DisplayVersion", AppVersion);
                    key.SetValue("Publisher", "Dayslip");
                    key.SetValue("InstallLocation", installDir);
                    key.SetValue("DisplayIcon", icoDest);
                    key.SetValue("UninstallString", "\"" + uninstDest + "\" /uninstall /Dir=\"" + installDir + "\"");
                    key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                }
            }
        }

        private static void PerformUninstall(string installDir, bool purgeData, bool skipShortcuts)
        {
            if (!skipShortcuts)
            {
                string[] shortcuts = new string[]
                {
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Dayslip.lnk"),
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Dayslip.lnk"),
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Dayslip", "Dayslip.lnk"),
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Dayslip", "Uninstall Dayslip.lnk")
                };
                foreach (string s in shortcuts)
                {
                    try { if (File.Exists(s)) File.Delete(s); } catch { }
                }
                try
                {
                    string smDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Dayslip");
                    if (Directory.Exists(smDir)) Directory.Delete(smDir, true);
                }
                catch { }
            }

            try { Registry.CurrentUser.DeleteSubKeyTree(UninstallRegKey, false); } catch { }

            if (purgeData)
            {
                try
                {
                    string envData = Environment.GetEnvironmentVariable("DAYSLIP_DATA_DIR");
                    string dataDir = !string.IsNullOrWhiteSpace(envData)
                        ? envData
                        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Dayslip");
                    if (Directory.Exists(dataDir)) Directory.Delete(dataDir, true);
                }
                catch { }
            }

            try
            {
                string[] files = new string[]
                {
                    Path.Combine(installDir, "Dayslip.exe"),
                    Path.Combine(installDir, "dayslip.ico"),
                    Path.Combine(installDir, "Dayslip.exe.new"),
                    Path.Combine(installDir, "Dayslip.exe.rollback"),
                    Path.Combine(installDir, "dayslip.ico.new"),
                    Path.Combine(installDir, "dayslip.ico.rollback"),
                    Path.Combine(installDir, "Uninstall-Dayslip.exe.new"),
                    Path.Combine(installDir, "Uninstall-Dayslip.exe.rollback")
                };
                foreach (string f in files)
                {
                    try { if (File.Exists(f)) File.Delete(f); } catch { }
                }

                string selfPath = Path.GetFullPath(Assembly.GetExecutingAssembly().Location);
                string dirFull = Path.GetFullPath(installDir);
                if (selfPath.StartsWith(dirFull, StringComparison.OrdinalIgnoreCase))
                {
                    ProcessStartInfo psi = new ProcessStartInfo("cmd.exe", "/c timeout /t 1 /nobreak >nul & del /f /q \"" + selfPath + "\" & rmdir /q \"" + dirFull + "\"");
                    psi.WindowStyle = ProcessWindowStyle.Hidden;
                    psi.CreateNoWindow = true;
                    Process.Start(psi);
                }
                else if (Directory.Exists(installDir))
                {
                    Directory.Delete(installDir, true);
                }
            }
            catch { }
        }
    }
}
