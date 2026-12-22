using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using WinForms = System.Windows.Forms;
using Drawing = System.Drawing;

namespace DayslipDesktop
{
    public struct RectBounds
    {
        public double Left;
        public double Top;
        public double Width;
        public double Height;

        public RectBounds(double l, double t, double w, double h)
        {
            this.Left = l;
            this.Top = t;
            this.Width = w;
            this.Height = h;
        }
    }

    public static class Win32Helper
    {
        private const int GWL_EXSTYLE = -20;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int WS_EX_TRANSPARENT = 0x00000020;

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", SetLastError = true)]
        private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        public static void ApplyToolWindowStyle(Window window)
        {
            try
            {
                IntPtr hwnd = new WindowInteropHelper(window).Handle;
                if (hwnd == IntPtr.Zero) return;
                int ex = GetWindowLong(hwnd, GWL_EXSTYLE);
                SetWindowLong(hwnd, GWL_EXSTYLE, ex | WS_EX_TOOLWINDOW);
            }
            catch { }
        }

        public static void SetClickThrough(Window window, bool enabled)
        {
            try
            {
                IntPtr hwnd = new WindowInteropHelper(window).Handle;
                if (hwnd == IntPtr.Zero) return;
                int ex = GetWindowLong(hwnd, GWL_EXSTYLE);
                if (enabled)
                    ex = ex | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW;
                else
                    ex = (ex & ~WS_EX_TRANSPARENT) | WS_EX_TOOLWINDOW;
                SetWindowLong(hwnd, GWL_EXSTYLE, ex);
            }
            catch { }
        }

        public static string GetMonitorDeviceAt(double left, double top, double width, double height)
        {
            try
            {
                Drawing.Point center = new Drawing.Point((int)(left + width / 2.0), (int)(top + height / 2.0));
                WinForms.Screen scr = WinForms.Screen.FromPoint(center);
                return scr != null ? scr.DeviceName : "";
            }
            catch
            {
                return "";
            }
        }

        /// <summary>
        /// Pure bounds-recovery helper tested directly by DayslipTests.
        /// Ensures a widget rectangle is visible inside one of the available screens,
        /// recovering smoothly if a secondary monitor was disconnected.
        /// </summary>
        public static RectBounds ClampToAvailableScreens(
            double left,
            double top,
            double width,
            double height,
            string preferredMonitor,
            RectBounds[] screens,
            out string resolvedMonitor,
            string[] screenNames)
        {
            double w = Math.Max(180.0, width);
            double h = Math.Max(130.0, height);
            resolvedMonitor = preferredMonitor ?? "";

            if (screens == null || screens.Length == 0)
            {
                return new RectBounds(40, 40, w, h);
            }

            // Check if widget intersects any existing monitor meaningfully (at least 48x32 px)
            double cx = left + w / 2.0;
            double cy = top + h / 2.0;
            for (int i = 0; i < screens.Length; i++)
            {
                RectBounds sc = screens[i];
                bool intersectsX = (left + w) > (sc.Left + 48) && left < (sc.Left + sc.Width - 48);
                bool intersectsY = (top + h) > (sc.Top + 32) && top < (sc.Top + sc.Height - 32);
                if (intersectsX && intersectsY)
                {
                    // Clamp cleanly within this screen if partially off-edge
                    double cl = Math.Max(sc.Left + 4, Math.Min(left, sc.Left + Math.Max(4, sc.Width - w - 4)));
                    double ct = Math.Max(sc.Top + 4, Math.Min(top, sc.Top + Math.Max(4, sc.Height - h - 4)));
                    if (screenNames != null && i < screenNames.Length) resolvedMonitor = screenNames[i];
                    return new RectBounds(cl, ct, Math.Min(w, Math.Max(180, sc.Width - 16)), Math.Min(h, Math.Max(130, sc.Height - 16)));
                }
            }

            // Monitor removed or completely off-screen -> recover onto primary (index 0)
            RectBounds primary = screens[0];
            if (screenNames != null && screenNames.Length > 0) resolvedMonitor = screenNames[0];
            double rw = Math.Min(w, Math.Max(180, primary.Width - 24));
            double rh = Math.Min(h, Math.Max(130, primary.Height - 24));
            double rl = Math.Max(primary.Left + 16, primary.Left + primary.Width - rw - 28);
            double rt = primary.Top + 36;
            if (cx < primary.Left || cy < primary.Top)
            {
                rl = primary.Left + 24;
                rt = primary.Top + 36;
            }
            return new RectBounds(rl, rt, rw, rh);
        }

        public static RectBounds ClampWindowToCurrentScreens(double left, double top, double width, double height, string preferredMonitor, out string resolvedMonitor)
        {
            WinForms.Screen[] all = WinForms.Screen.AllScreens;
            RectBounds[] rects = new RectBounds[all.Length];
            string[] names = new string[all.Length];
            for (int i = 0; i < all.Length; i++)
            {
                Drawing.Rectangle wa = all[i].WorkingArea;
                rects[i] = new RectBounds(wa.Left, wa.Top, wa.Width, wa.Height);
                names[i] = all[i].DeviceName;
            }
            // Move primary screen to index 0 for predictable fallback
            for (int i = 1; i < all.Length; i++)
            {
                if (all[i].Primary)
                {
                    RectBounds tr = rects[0]; rects[0] = rects[i]; rects[i] = tr;
                    string tn = names[0]; names[0] = names[i]; names[i] = tn;
                    break;
                }
            }
            return ClampToAvailableScreens(left, top, width, height, preferredMonitor, rects, out resolvedMonitor, names);
        }

        private static string StartupLinkPath
        {
            get
            {
                return Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.Startup),
                    "Dayslip.lnk"
                );
            }
        }

        public static bool IsStartupEnabled()
        {
            return File.Exists(StartupLinkPath);
        }

        public static void SetStartupEnabled(bool enabled)
        {
            try
            {
                string linkPath = StartupLinkPath;
                if (!enabled)
                {
                    if (File.Exists(linkPath)) File.Delete(linkPath);
                    return;
                }
                string exePath = Assembly.GetExecutingAssembly().Location;
                string workDir = Path.GetDirectoryName(exePath);
                string icoPath = Path.Combine(workDir, "dayslip.ico");
                if (!File.Exists(icoPath)) icoPath = exePath;

                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType == null) return;
                object shell = Activator.CreateInstance(shellType);
                object link = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { linkPath });
                Type lt = link.GetType();
                lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { exePath });
                lt.InvokeMember("Arguments", BindingFlags.SetProperty, null, link, new object[] { "--background" });
                lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { workDir });
                lt.InvokeMember("IconLocation", BindingFlags.SetProperty, null, link, new object[] { icoPath });
                lt.InvokeMember("Description", BindingFlags.SetProperty, null, link, new object[] { "Dayslip Desktop Widgets" });
                lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
            }
            catch { }
        }
    }
}
