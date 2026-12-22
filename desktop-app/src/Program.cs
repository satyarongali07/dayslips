using System;
using System.Diagnostics;
using System.Threading;
using System.Windows;

namespace DayslipDesktop
{
    public class Program
    {
        private static string Suffix()
        {
            string s = Environment.GetEnvironmentVariable("DAYSLIP_INSTANCE_SUFFIX");
            if (string.IsNullOrWhiteSpace(s)) return "";
            return "_" + s.Trim();
        }

        public static string AppMutexName { get { return @"Local\DayslipDesktopApp" + Suffix(); } }
        public static string WakeEventName { get { return @"Local\DayslipDesktopWake" + Suffix(); } }
        public static string ShutdownEventName { get { return @"Local\DayslipDesktopShutdown" + Suffix(); } }
        public static string SetupMutexName { get { return @"Local\DayslipSetupInstance" + Suffix(); } }

        private static bool IsSetupRunning()
        {
            try
            {
                using (Mutex m = Mutex.OpenExisting(SetupMutexName))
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

        [STAThread]
        public static int Main(string[] args)
        {
            bool background = false;
            bool smokeTest = false;
            foreach (string raw in args)
            {
                string a = raw ?? "";
                if (a.Equals("--background", StringComparison.OrdinalIgnoreCase) || a.Equals("/background", StringComparison.OrdinalIgnoreCase))
                    background = true;
                else if (a.Equals("--smoke-test", StringComparison.OrdinalIgnoreCase))
                    smokeTest = true;
            }

            if (smokeTest)
            {
                return RunSmokeTest();
            }

            // Guard against Windows Startup racing with an active install/upgrade
            if (IsSetupRunning())
            {
                return 0;
            }

            bool createdNew;
            Mutex mutex = new Mutex(true, AppMutexName, out createdNew);
            try
            {
                if (!createdNew)
                {
                    try
                    {
                        using (EventWaitHandle ev = EventWaitHandle.OpenExisting(WakeEventName))
                        {
                            ev.Set();
                        }
                    }
                    catch { }
                    return 0;
                }

                EventWaitHandle wakeEvent = new EventWaitHandle(false, EventResetMode.AutoReset, WakeEventName);
                EventWaitHandle shutdownEvent = new EventWaitHandle(false, EventResetMode.ManualReset, ShutdownEventName);
                try
                {
                    Application app = new Application();
                    app.ShutdownMode = ShutdownMode.OnExplicitShutdown;
                    DayslipController controller = new DayslipController(app, background);

                    Thread ipcThread = new Thread(delegate()
                    {
                        WaitHandle[] handles = new WaitHandle[] { wakeEvent, shutdownEvent };
                        while (!controller.IsExiting)
                        {
                            int idx = WaitHandle.WaitAny(handles, 500);
                            if (controller.IsExiting) break;
                            if (idx == 0)
                            {
                                app.Dispatcher.BeginInvoke(new Action(delegate { controller.ShowMainWindow(0); }));
                            }
                            else if (idx == 1)
                            {
                                app.Dispatcher.BeginInvoke(new Action(delegate { controller.GracefulShutdownForInstaller(); }));
                                break;
                            }
                        }
                    });
                    ipcThread.IsBackground = true;
                    ipcThread.Start();

                    app.Run();
                    try { ipcThread.Join(1500); } catch { }
                }
                finally
                {
                    try { wakeEvent.Dispose(); } catch { }
                    try { shutdownEvent.Dispose(); } catch { }
                }
                return 0;
            }
            finally
            {
                if (createdNew)
                {
                    try { mutex.ReleaseMutex(); } catch { }
                }
                try { mutex.Dispose(); } catch { }
            }
        }

        private static int RunSmokeTest()
        {
            Stopwatch sw = Stopwatch.StartNew();
            Application app = new Application();
            app.ShutdownMode = ShutdownMode.OnExplicitShutdown;
            AppSettings s = StorageService.LoadSettings();
            s.localOnlyMode = true;
            StorageService.SaveSettings(s);

            DayslipController controller = new DayslipController(app, true);
            controller.AddWidget("Small", "Sticky Yellow");
            controller.AddWidget("Large", "Library Card");
            controller.AddWidget("Receipt", "Thermal 384px B&W");
            controller.SaveWidgets();

            sw.Stop();
            Process proc = Process.GetCurrentProcess();
            double memMb = Math.Round(proc.WorkingSet64 / (1024.0 * 1024.0), 1);
            Console.WriteLine("SMOKE_OK startupMs=" + sw.ElapsedMilliseconds + " workingSetMb=" + memMb + " widgets=" + controller.WidgetConfigs.Count);
            controller.GracefulShutdownForInstaller();
            return 0;
        }
    }
}
