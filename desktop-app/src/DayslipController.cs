using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using WinForms = System.Windows.Forms;
using Drawing = System.Drawing;

namespace DayslipDesktop
{
    public class DayslipController
    {
        public readonly Application App;
        public SessionData Session;
        public AppSettings Settings;
        public List<WidgetConfig> WidgetConfigs;
        public LocalStoreData LocalStore;
        public SyncSnapshot CurrentSnapshot;
        public ActiveTimerState ActiveTimer;
        public bool IsOnline;
        public bool IsExiting;

        private readonly SyncService syncService;
        private readonly MainWindowView mainView;
        private readonly List<FloatingWidgetWindow> widgetWindows;
        private readonly DispatcherTimer syncTimer;
        private readonly DispatcherTimer saveDebounceTimer;
        private readonly DispatcherTimer notifyTimer;
        private WinForms.NotifyIcon trayIcon;
        private Window mainWindow;
        private int activeTabIndex;
        private int syncYear;
        private bool isSyncing;

        public bool HasSession { get { return Session != null && !string.IsNullOrEmpty(Session.token); } }
        public bool IsLocalOnly { get { return Settings.localOnlyMode && !HasSession; } }

        public DayslipController(Application app, bool startInBackground)
        {
            this.App = app;
            this.syncService = new SyncService();
            this.mainView = new MainWindowView(this);
            this.widgetWindows = new List<FloatingWidgetWindow>();
            this.syncYear = DateTime.Now.Year;

            this.Settings = StorageService.LoadSettings();
            this.Settings.startWithWindows = Win32Helper.IsStartupEnabled();
            this.Session = StorageService.LoadSession();
            this.LocalStore = StorageService.LoadLocalStore();

            bool recovered;
            this.WidgetConfigs = StorageService.LoadWidgets(out recovered);

            if (HasSession)
            {
                string cached = StorageService.LoadSyncCache();
                if (!string.IsNullOrEmpty(cached))
                {
                    try { this.CurrentSnapshot = SyncService.ParseSnapshot(cached); } catch { }
                }
            }
            if (this.CurrentSnapshot == null && (IsLocalOnly || !HasSession))
            {
                this.CurrentSnapshot = LocalDataEngine.BuildSnapshot(this.LocalStore, this.syncYear);
            }

            syncTimer = new DispatcherTimer();
            syncTimer.Interval = TimeSpan.FromSeconds(Math.Max(15, Settings.refreshSeconds));
            syncTimer.Tick += delegate { if (HasSession) TriggerSyncNow(); };

            saveDebounceTimer = new DispatcherTimer();
            saveDebounceTimer.Interval = TimeSpan.FromMilliseconds(400);
            saveDebounceTimer.Tick += delegate { saveDebounceTimer.Stop(); SaveWidgets(); };

            notifyTimer = new DispatcherTimer();
            notifyTimer.Interval = TimeSpan.FromMinutes(15);
            notifyTimer.Tick += delegate { EvaluateNotifications(); };
            notifyTimer.Start();

            SystemEvents.DisplaySettingsChanged += OnDisplaySettingsChanged;

            BuildTrayIcon();
            BuildMainWindow();
            RebuildWidgetWindows(startInBackground);

            if (recovered)
            {
                Notify("Dayslip recovered widget config", "A malformed widgets.json was quarantined and safely restored.");
            }

            if (HasSession)
            {
                syncTimer.Start();
                TriggerSyncNow();
            }

            if (!startInBackground)
            {
                mainWindow.Show();
            }
        }

        private void OnDisplaySettingsChanged(object sender, EventArgs e)
        {
            if (mainWindow == null) return;
            mainWindow.Dispatcher.BeginInvoke(new Action(delegate
            {
                foreach (FloatingWidgetWindow w in widgetWindows) w.RecoverBounds();
                SaveWidgets();
            }));
        }

        private Drawing.Icon LoadAppIcon()
        {
            try
            {
                string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
                string icoPath = Path.Combine(dir, "dayslip.ico");
                if (File.Exists(icoPath)) return new Drawing.Icon(icoPath);
            }
            catch { }
            return Drawing.SystemIcons.Application;
        }

        private void BuildTrayIcon()
        {
            trayIcon = new WinForms.NotifyIcon();
            trayIcon.Icon = LoadAppIcon();
            trayIcon.Text = "Dayslip — Your year in squares.";
            trayIcon.Visible = true;
            trayIcon.DoubleClick += delegate { ShowMainWindow(0); };
            RebuildTrayMenu();
        }

        public void RebuildTrayMenu()
        {
            if (trayIcon == null) return;
            WinForms.ContextMenuStrip menu = new WinForms.ContextMenuStrip();
            menu.Items.Add("Open Dayslip", null, delegate { ShowMainWindow(0); });
            menu.Items.Add("Show All Widgets", null, delegate { SetAllWidgetsVisible(true); });
            menu.Items.Add("Hide All Widgets", null, delegate { SetAllWidgetsVisible(false); });
            menu.Items.Add("Refresh Widgets", null, delegate { TriggerSyncNow(); });

            bool anyClickThrough = false;
            foreach (WidgetConfig c in WidgetConfigs) if (c.clickThrough) anyClickThrough = true;
            if (anyClickThrough)
            {
                menu.Items.Add("Disable Click-Through on All Widgets", null, delegate { DisableAllClickThrough(); });
            }

            menu.Items.Add(new WinForms.ToolStripSeparator());
            menu.Items.Add("Open Today's Journal", null, delegate { OpenWebJournal(); });
            menu.Items.Add("Add Quick Entry", null, delegate { OpenQuickEntryDialog(); });
            menu.Items.Add("Print Yesterday's Receipt", null, delegate { PrintReceipt("yesterday"); });
            menu.Items.Add("Widget Manager", null, delegate { ShowMainWindow(4); });
            menu.Items.Add("Settings", null, delegate { ShowMainWindow(5); });
            menu.Items.Add("Check for Updates", null, delegate { CheckForUpdatesWithDialog(); });
            menu.Items.Add(new WinForms.ToolStripSeparator());
            menu.Items.Add("Exit Dayslip", null, delegate { ExitApplication(); });
            trayIcon.ContextMenuStrip = menu;
        }

        private void BuildMainWindow()
        {
            mainWindow = new Window
            {
                Title = "Dayslip — Desktop Desk",
                Width = 860,
                Height = 640,
                MinWidth = 680,
                MinHeight = 520,
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Background = ThemeCatalog.ToBrush("#F5EFE6")
            };
            try
            {
                string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
                string icoPath = Path.Combine(dir, "dayslip.ico");
                if (File.Exists(icoPath)) mainWindow.Icon = BitmapFrame.Create(new Uri(icoPath));
            }
            catch { }

            mainWindow.StateChanged += delegate
            {
                if (mainWindow.WindowState == WindowState.Minimized && Settings.minimizeToTray)
                {
                    mainWindow.Hide();
                }
            };
            mainWindow.Closing += delegate(object s, System.ComponentModel.CancelEventArgs e)
            {
                if (!IsExiting && Settings.closeToTray)
                {
                    e.Cancel = true;
                    mainWindow.Hide();
                    Notify("Dayslip is running in the tray", "Your desktop widgets stay live and interactive.");
                }
                else if (!IsExiting)
                {
                    ExitApplication();
                }
            };
            RenderMainWindow();
        }

        public void RenderMainWindow()
        {
            if (mainWindow == null) return;
            if (!HasSession && !IsLocalOnly)
            {
                mainWindow.Content = mainView.BuildLoginView(
                    delegate
                    {
                        syncTimer.Start();
                        RenderMainWindow();
                        TriggerSyncNow();
                    },
                    delegate
                    {
                        Settings.localOnlyMode = true;
                        StorageService.SaveSettings(Settings);
                        CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                        RenderAllWidgets();
                        RenderMainWindow();
                    }
                );
                return;
            }
            mainWindow.Content = mainView.BuildShell(activeTabIndex, delegate(int idx)
            {
                activeTabIndex = idx;
                RenderMainWindow();
            });
        }

        public void ShowMainWindow() { ShowMainWindow(activeTabIndex); }

        public void ShowMainWindow(int tabIndex)
        {
            activeTabIndex = tabIndex;
            RenderMainWindow();
            if (!mainWindow.IsVisible) mainWindow.Show();
            if (mainWindow.WindowState == WindowState.Minimized) mainWindow.WindowState = WindowState.Normal;
            mainWindow.Activate();
        }

        public void ScheduleWidgetSave()
        {
            saveDebounceTimer.Stop();
            saveDebounceTimer.Start();
        }

        public void SaveWidgets()
        {
            StorageService.SaveWidgets(WidgetConfigs);
        }

        public void RefreshWidgetsTabIfVisible()
        {
            if (mainWindow != null && mainWindow.IsVisible && (HasSession || IsLocalOnly) && activeTabIndex == 4)
                RenderMainWindow();
        }

        public void RebuildWidgetWindows(bool respectStartupFlag)
        {
            foreach (FloatingWidgetWindow w in widgetWindows)
            {
                w.DisposeTimers();
                try { IsExiting = true; w.Close(); } catch { } finally { IsExiting = false; }
            }
            widgetWindows.Clear();

            foreach (WidgetConfig cfg in WidgetConfigs)
            {
                FloatingWidgetWindow w = new FloatingWidgetWindow(this, cfg);
                widgetWindows.Add(w);
                w.Render(CurrentSnapshot, IsOnline);
                bool shouldShow = respectStartupFlag ? (cfg.visible && cfg.showOnStartup) : cfg.visible;
                if (shouldShow && (HasSession || IsLocalOnly)) w.Show();
                if (HasSession && cfg.layout == "Receipt" && shouldShow) FetchReceiptForWidget(w);
            }
            RebuildTrayMenu();
        }

        public void RenderAllWidgets()
        {
            foreach (FloatingWidgetWindow w in widgetWindows) w.Render(CurrentSnapshot, IsOnline);
        }

        public void AddWidget(string layout, string theme)
        {
            WidgetConfig wc = new WidgetConfig();
            wc.layout = layout;
            wc.theme = theme;
            wc.opacity = Settings.defaultWidgetOpacity;
            wc.left = Math.Max(40, SystemParameters.WorkArea.Right - 340 - (WidgetConfigs.Count * 24));
            wc.top = 48 + (WidgetConfigs.Count * 24);
            if (layout == "Small") { wc.width = 230; wc.height = 190; }
            else if (layout == "Large") { wc.width = 620; wc.height = 240; }
            else if (layout == "Receipt") { wc.width = 275; wc.height = 420; }
            else { wc.width = 296; wc.height = 360; }

            WidgetConfigs.Add(wc);
            SaveWidgets();
            FloatingWidgetWindow win = new FloatingWidgetWindow(this, wc);
            widgetWindows.Add(win);
            win.Render(CurrentSnapshot, IsOnline);
            win.Show();
            if (HasSession && layout == "Receipt") FetchReceiptForWidget(win);
            RenderMainWindow();
        }

        public void DuplicateWidget(string id)
        {
            WidgetConfig src = FindWidgetConfig(id);
            if (src == null) return;
            WidgetConfig copy = src.CloneWithNewId();
            WidgetConfigs.Add(copy);
            SaveWidgets();
            FloatingWidgetWindow win = new FloatingWidgetWindow(this, copy);
            widgetWindows.Add(win);
            win.Render(CurrentSnapshot, IsOnline);
            win.Show();
            if (HasSession && copy.layout == "Receipt") FetchReceiptForWidget(win);
            RefreshWidgetsTabIfVisible();
        }

        public void RemoveWidget(string id)
        {
            FloatingWidgetWindow win = FindWidgetWindow(id);
            if (win != null)
            {
                win.DisposeTimers();
                widgetWindows.Remove(win);
                IsExiting = true;
                try { win.Close(); } catch { }
                IsExiting = false;
            }
            WidgetConfigs.RemoveAll(delegate(WidgetConfig c) { return c.id == id; });
            SaveWidgets();
            RebuildTrayMenu();
            RefreshWidgetsTabIfVisible();
        }

        public void ToggleWidgetVisible(string id)
        {
            WidgetConfig cfg = FindWidgetConfig(id);
            FloatingWidgetWindow win = FindWidgetWindow(id);
            if (cfg == null) return;
            cfg.visible = !cfg.visible;
            if (win != null) { if (cfg.visible) { win.Show(); win.Render(CurrentSnapshot, IsOnline); } else win.Hide(); }
            SaveWidgets();
            RefreshWidgetsTabIfVisible();
        }

        public void ToggleWidgetPin(string id)
        {
            WidgetConfig cfg = FindWidgetConfig(id);
            FloatingWidgetWindow win = FindWidgetWindow(id);
            if (cfg == null) return;
            cfg.alwaysOnTop = !cfg.alwaysOnTop;
            if (win != null) win.ApplyVisualOptions();
            SaveWidgets();
            RefreshWidgetsTabIfVisible();
        }

        public void ToggleWidgetClickThrough(string id)
        {
            WidgetConfig cfg = FindWidgetConfig(id);
            FloatingWidgetWindow win = FindWidgetWindow(id);
            if (cfg == null) return;
            cfg.clickThrough = !cfg.clickThrough;
            if (win != null) win.ApplyVisualOptions();
            SaveWidgets();
            RebuildTrayMenu();
            RefreshWidgetsTabIfVisible();
        }

        public void DisableAllClickThrough()
        {
            foreach (WidgetConfig cfg in WidgetConfigs) cfg.clickThrough = false;
            foreach (FloatingWidgetWindow win in widgetWindows) win.ApplyVisualOptions();
            SaveWidgets();
            RebuildTrayMenu();
            RefreshWidgetsTabIfVisible();
        }

        public void SetWidgetOpacity(string id, double opacity)
        {
            WidgetConfig cfg = FindWidgetConfig(id);
            FloatingWidgetWindow win = FindWidgetWindow(id);
            if (cfg == null) return;
            cfg.opacity = Math.Max(0.35, Math.Min(1.0, opacity));
            if (win != null) win.ApplyVisualOptions();
            ScheduleWidgetSave();
        }

        public void SetAllWidgetsVisible(bool visible)
        {
            foreach (WidgetConfig cfg in WidgetConfigs) cfg.visible = visible;
            foreach (FloatingWidgetWindow win in widgetWindows)
            {
                if (visible) { win.Show(); win.Render(CurrentSnapshot, IsOnline); }
                else win.Hide();
            }
            SaveWidgets();
            RefreshWidgetsTabIfVisible();
        }

        public void ResetAllWidgetPositions()
        {
            for (int i = 0; i < widgetWindows.Count; i++) widgetWindows[i].ResetPosition(i);
            RefreshWidgetsTabIfVisible();
        }

        public void RestoreDefaultWidgets()
        {
            WidgetConfigs = StorageService.CreateDefaultWidgets(Settings.defaultWidgetTheme);
            SaveWidgets();
            RebuildWidgetWindows(false);
            RefreshWidgetsTabIfVisible();
        }

        private WidgetConfig FindWidgetConfig(string id)
        {
            foreach (WidgetConfig c in WidgetConfigs) if (c.id == id) return c;
            return null;
        }

        private FloatingWidgetWindow FindWidgetWindow(string id)
        {
            foreach (FloatingWidgetWindow w in widgetWindows) if (w.Config.id == id) return w;
            return null;
        }

        public void SetSyncYear(int year)
        {
            this.syncYear = year;
            if (IsLocalOnly)
            {
                CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                RenderAllWidgets();
            }
            else if (HasSession)
            {
                TriggerSyncNow();
            }
        }

        public void LoginAsync(string serverUrl, string email, string password, Action<string> callback)
        {
            Task.Run(delegate
            {
                AuthResult res = syncService.Login(serverUrl, email, password);
                mainWindow.Dispatcher.BeginInvoke(new Action(delegate
                {
                    if (res.ok && res.session != null)
                    {
                        Session = res.session;
                        Settings.localOnlyMode = false;
                        StorageService.SaveSession(Session);
                        StorageService.SaveSettings(Settings);
                        callback("");
                    }
                    else
                    {
                        callback(res.error);
                    }
                }));
            });
        }

        public void TriggerSyncNow()
        {
            if (IsLocalOnly)
            {
                CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                RenderAllWidgets();
                if (mainWindow != null && mainWindow.IsVisible) RenderMainWindow();
                return;
            }
            if (!HasSession || isSyncing) return;
            isSyncing = true;
            SessionData sess = Session;
            int yr = syncYear;
            Task.Run(delegate
            {
                SyncResult res = syncService.SyncNow(sess, yr);
                mainWindow.Dispatcher.BeginInvoke(new Action(delegate
                {
                    isSyncing = false;
                    if (res.unauthorized)
                    {
                        IsOnline = false;
                        Notify("Dayslip session expired", "Sign in again. Your queued offline check-ins are safe.");
                        RenderMainWindow();
                        RenderAllWidgets();
                        return;
                    }
                    IsOnline = res.ok;
                    if (res.ok && res.snapshot != null)
                    {
                        CurrentSnapshot = res.snapshot;
                        EvaluateNotifications();
                        foreach (FloatingWidgetWindow w in widgetWindows)
                        {
                            if (w.Config.layout == "Receipt" && w.IsVisible) FetchReceiptForWidget(w);
                        }
                    }
                    RenderAllWidgets();
                    if (mainWindow != null && mainWindow.IsVisible) RenderMainWindow();
                }));
            });
        }

        public void RecordCheckIn(string gridId, string dateIso, string legendId, string note, double? value)
        {
            string baseUpdatedAt = null;
            if (CurrentSnapshot != null)
            {
                foreach (GridModel g in CurrentSnapshot.grids)
                {
                    if (g.id != gridId) continue;
                    EntryModel existing = g.FindEntry(dateIso);
                    if (existing != null) baseUpdatedAt = existing.updatedAt;
                    EntryModel em = new EntryModel { date = dateIso, legendId = legendId, note = note ?? "", value = value, updatedAt = DateTime.UtcNow.ToString("o") };
                    g.entries.RemoveAll(delegate(EntryModel x) { return x.date == dateIso; });
                    g.entries.Add(em);
                    if (dateIso == CurrentSnapshot.todayIso) g.todayEntry = em;
                    break;
                }
                RecomputeSnapshotSummary();
            }

            if (IsLocalOnly)
            {
                LocalDataEngine.SetEntry(LocalStore, gridId, dateIso, legendId, note, value);
                StorageService.SaveLocalStore(LocalStore);
                CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                EvaluateNotifications();
                RenderAllWidgets();
                if (mainWindow.IsVisible) RenderMainWindow();
                return;
            }

            EnqueueOperation(new QueuedOperation
            {
                action = "set",
                gridId = gridId,
                date = dateIso,
                legendId = legendId,
                note = note ?? "",
                value = value,
                baseUpdatedAt = baseUpdatedAt
            });
            RenderAllWidgets();
            if (mainWindow.IsVisible) RenderMainWindow();
            TriggerSyncNow();
        }

        public void UndoCheckIn(string gridId, string dateIso)
        {
            string baseUpdatedAt = null;
            if (CurrentSnapshot != null)
            {
                foreach (GridModel g in CurrentSnapshot.grids)
                {
                    if (g.id != gridId) continue;
                    EntryModel existing = g.FindEntry(dateIso);
                    if (existing != null) baseUpdatedAt = existing.updatedAt;
                    g.entries.RemoveAll(delegate(EntryModel x) { return x.date == dateIso; });
                    if (dateIso == CurrentSnapshot.todayIso) g.todayEntry = null;
                    break;
                }
                RecomputeSnapshotSummary();
            }

            if (IsLocalOnly)
            {
                LocalDataEngine.ClearEntry(LocalStore, gridId, dateIso);
                StorageService.SaveLocalStore(LocalStore);
                CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                RenderAllWidgets();
                if (mainWindow.IsVisible) RenderMainWindow();
                return;
            }

            EnqueueOperation(new QueuedOperation
            {
                action = "clear",
                gridId = gridId,
                date = dateIso,
                baseUpdatedAt = baseUpdatedAt
            });
            RenderAllWidgets();
            if (mainWindow.IsVisible) RenderMainWindow();
            TriggerSyncNow();
        }

        private void EnqueueOperation(QueuedOperation op)
        {
            List<QueuedOperation> q = StorageService.LoadQueue();
            q.Add(op);
            StorageService.SaveQueue(q);
        }

        public void ResolveConflictKeepLocal(SyncConflict conflict)
        {
            List<SyncConflict> list = StorageService.LoadConflicts();
            list.RemoveAll(delegate(SyncConflict x) { return x.gridId == conflict.gridId && x.date == conflict.date; });
            StorageService.SaveConflicts(list);

            EnqueueOperation(new QueuedOperation
            {
                action = conflict.action == "clear" ? "clear" : "set",
                gridId = conflict.gridId,
                date = conflict.date,
                legendId = conflict.localLegendId,
                note = conflict.localNote,
                value = conflict.localValue,
                force = true
            });
            TriggerSyncNow();
        }

        public void ResolveConflictUseServer(SyncConflict conflict)
        {
            List<SyncConflict> list = StorageService.LoadConflicts();
            list.RemoveAll(delegate(SyncConflict x) { return x.gridId == conflict.gridId && x.date == conflict.date; });
            StorageService.SaveConflicts(list);
            TriggerSyncNow();
        }

        public void ToggleHabitTimer(GridModel grid)
        {
            if (ActiveTimer != null && ActiveTimer.gridId == grid.id)
            {
                TimeSpan elapsed = DateTime.UtcNow - ActiveTimer.startedUtc;
                ActiveTimer = null;
                double val = grid.unit == "hrs"
                    ? Math.Round(Math.Max(0.05, elapsed.TotalHours), 2)
                    : Math.Round(Math.Max(1.0, elapsed.TotalMinutes), 1);
                string lid = grid.todayEntry != null ? grid.todayEntry.legendId : (grid.legend.Count > 0 ? grid.legend[0].id : "");
                if (!string.IsNullOrEmpty(lid))
                {
                    RecordCheckIn(grid.id, DateTime.Now.ToString("yyyy-MM-dd"), lid, grid.todayEntry != null ? grid.todayEntry.note : "Logged via timer", val);
                    Notify("Timer logged: " + grid.name, "Recorded " + val + " " + (string.IsNullOrEmpty(grid.unit) ? "mins" : grid.unit));
                }
            }
            else
            {
                ActiveTimer = new ActiveTimerState { gridId = grid.id, startedUtc = DateTime.UtcNow };
            }
            RenderAllWidgets();
        }

        public void CreateHabitQuick(string name)
        {
            CreateHabitFull(name, "completion", "", null, "square");
        }

        public void CreateHabitFull(string name, string mType, string unit, double? target, string shape)
        {
            if (IsLocalOnly)
            {
                LocalDataEngine.AddGrid(LocalStore, name, mType, unit, target, shape, null);
                StorageService.SaveLocalStore(LocalStore);
                CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                RenderAllWidgets();
                if (mainWindow.IsVisible) RenderMainWindow();
                return;
            }
            List<LegendItemModel> defaultLeg = new List<LegendItemModel>
            {
                new LegendItemModel { label = "Done", color = "#00C48C" },
                new LegendItemModel { label = "Light", color = "#FFC530" },
                new LegendItemModel { label = "Rest", color = "#A4B0BE" }
            };
            Task.Run(delegate
            {
                string err;
                bool ok = syncService.CreateRemoteGrid(Session, name, mType, unit, target, shape, defaultLeg, out err);
                mainWindow.Dispatcher.BeginInvoke(new Action(delegate
                {
                    if (ok) TriggerSyncNow();
                    else MessageBox.Show("Could not create tracker: " + err, "Dayslip");
                }));
            });
        }

        public void CreateChallenge(string name, string mode, double target, string unit, string gridId)
        {
            string start = DateTime.Now.ToString("yyyy-MM-dd");
            string end = DateTime.Now.AddDays(30).ToString("yyyy-MM-dd");
            if (IsLocalOnly)
            {
                LocalStore.challenges.Add(new ChallengeModel { id = "lch-" + Guid.NewGuid().ToString("N").Substring(0, 6), name = name, mode = mode, targetValue = target, unit = string.IsNullOrEmpty(unit) ? "days" : unit, startDate = start, endDate = end, gridId = gridId });
                StorageService.SaveLocalStore(LocalStore);
                CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                if (mainWindow.IsVisible) RenderMainWindow();
                return;
            }
            Task.Run(delegate
            {
                string err;
                bool ok = syncService.CreateRemoteChallenge(Session, name, mode, target, string.IsNullOrEmpty(unit) ? "days" : unit, start, end, gridId, out err);
                mainWindow.Dispatcher.BeginInvoke(new Action(delegate
                {
                    if (ok) TriggerSyncNow();
                    else MessageBox.Show("Could not create challenge: " + err, "Dayslip");
                }));
            });
        }

        public void FetchReceiptForWidget(FloatingWidgetWindow win)
        {
            if (!HasSession) return;
            ThemePalette tp = ThemeCatalog.GetByName(win.Config.theme);
            string dateMode = string.IsNullOrEmpty(win.Config.receiptDateMode) ? "yesterday" : win.Config.receiptDateMode;
            SessionData sess = Session;
            Task.Run(delegate
            {
                ReceiptFetchResult res = syncService.FetchReceiptPng(sess, dateMode, tp.apiId, false);
                if (res.pngBytes != null && res.pngBytes.Length > 0)
                {
                    win.Dispatcher.BeginInvoke(new Action(delegate { win.SetReceiptBytes(res.pngBytes); }));
                }
            });
        }

        public void PrintReceipt(string dateMode)
        {
            if (!HasSession)
            {
                MessageBox.Show("Connect to your Dayslip server to render 384px thermal receipts.", "Dayslip");
                return;
            }
            string inbox = string.IsNullOrWhiteSpace(Settings.thermalInboxDir) ? Path.Combine(StorageService.DataDir, "thermal-inbox") : Settings.thermalInboxDir;
            SessionData sess = Session;
            Task.Run(delegate
            {
                ReceiptFetchResult res = syncService.FetchReceiptPng(sess, dateMode, "thermal_bw", true);
                mainWindow.Dispatcher.BeginInvoke(new Action(delegate
                {
                    if (!res.ok || res.pngBytes == null)
                    {
                        MessageBox.Show("Could not render thermal receipt: " + res.error, "Dayslip");
                        return;
                    }
                    Directory.CreateDirectory(inbox);
                    string file = Path.Combine(inbox, "dayslip-" + dateMode + "-" + DateTime.Now.ToString("yyyyMMdd-HHmmss") + ".png");
                    File.WriteAllBytes(file, res.pngBytes);
                    Notify("Receipt queued for thermal print", "Saved 384px slip: " + Path.GetFileName(file));
                }));
            });
        }

        public void OpenQuickEntryDialog()
        {
            if (CurrentSnapshot == null || CurrentSnapshot.grids.Count == 0)
            {
                ShowMainWindow(1);
                return;
            }
            Window dlg = new Window { Title = "Dayslip — Quick Check-In", Width = 360, Height = 260, ResizeMode = ResizeMode.NoResize, WindowStartupLocation = WindowStartupLocation.CenterScreen, Background = ThemeCatalog.ToBrush("#FFF3B0") };
            StackPanel sp = new StackPanel { Margin = new Thickness(18) };
            ComboBox cbGrid = new ComboBox { Margin = new Thickness(0, 0, 0, 8) };
            foreach (GridModel g in CurrentSnapshot.grids) cbGrid.Items.Add(g.name);
            cbGrid.SelectedIndex = 0;
            sp.Children.Add(new TextBlock { Text = "Habit", FontSize = 11, FontWeight = FontWeights.Bold });
            sp.Children.Add(cbGrid);

            TextBox tbVal = new TextBox { Padding = new Thickness(6, 4, 6, 4), Margin = new Thickness(0, 2, 0, 8), ToolTip = "Optional numeric value" };
            sp.Children.Add(new TextBlock { Text = "Value (optional)", FontSize = 11, FontWeight = FontWeights.Bold });
            sp.Children.Add(tbVal);

            TextBox tbNote = new TextBox { Padding = new Thickness(6, 4, 6, 4), Margin = new Thickness(0, 2, 0, 12), ToolTip = "Quick note" };
            sp.Children.Add(new TextBlock { Text = "Note (optional)", FontSize = 11, FontWeight = FontWeights.Bold });
            sp.Children.Add(tbNote);

            Button bSave = new Button { Content = "Log Today", Padding = new Thickness(12, 7, 12, 7), Background = ThemeCatalog.ToBrush("#C85A32"), Foreground = Brushes.White, FontWeight = FontWeights.Bold, BorderThickness = new Thickness(0) };
            bSave.Click += delegate
            {
                GridModel g = CurrentSnapshot.grids[cbGrid.SelectedIndex];
                double? pv = null; double dv;
                if (double.TryParse(tbVal.Text.Trim(), out dv) && dv >= 0) pv = dv;
                if (g.legend.Count > 0) RecordCheckIn(g.id, CurrentSnapshot.todayIso, g.legend[0].id, tbNote.Text.Trim(), pv);
                dlg.Close();
            };
            sp.Children.Add(bSave);
            dlg.Content = sp;
            dlg.ShowDialog();
        }

        public void ImportBackupFromFile(string filePath)
        {
            try
            {
                List<WidgetConfig> w;
                LocalStoreData s;
                if (StorageService.ImportBackup(filePath, out w, out s))
                {
                    if (w != null) WidgetConfigs = w;
                    if (s != null) LocalStore = s;
                    if (IsLocalOnly) CurrentSnapshot = LocalDataEngine.BuildSnapshot(LocalStore, syncYear);
                    RebuildWidgetWindows(false);
                    RenderMainWindow();
                    MessageBox.Show("Backup imported successfully.", "Dayslip");
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Import failed: " + ex.Message, "Dayslip");
            }
        }

        public void CheckForUpdatesWithDialog()
        {
            string url = HasSession ? Session.serverUrl : "http://localhost:3000";
            Task.Run(delegate
            {
                string msg = syncService.CheckVersion(url);
                mainWindow.Dispatcher.BeginInvoke(new Action(delegate
                {
                    MessageBox.Show(msg, "Dayslip Updates", MessageBoxButton.OK, MessageBoxImage.Information);
                }));
            });
        }

        public void OpenWebJournal() { OpenWebUrl("/journals"); }

        public void OpenWebUrl(string path)
        {
            string baseUrl = HasSession ? Session.serverUrl : "http://localhost:3000";
            try { Process.Start(baseUrl + path); } catch { }
        }

        public void SignOut()
        {
            syncTimer.Stop();
            if (HasSession)
            {
                SessionData old = Session;
                Task.Run(delegate { syncService.Logout(old); });
            }
            StorageService.ClearSession();
            Session = null;
            Settings.localOnlyMode = false;
            StorageService.SaveSettings(Settings);
            IsOnline = false;
            RenderMainWindow();
            RenderAllWidgets();
        }

        private void RecomputeSnapshotSummary()
        {
            if (CurrentSnapshot == null) return;
            int done = 0;
            foreach (GridModel g in CurrentSnapshot.grids) if (g.todayEntry != null) done++;
            CurrentSnapshot.doneCount = done;
            CurrentSnapshot.totalGrids = CurrentSnapshot.grids.Count;
            CurrentSnapshot.completionPercent = CurrentSnapshot.totalGrids > 0 ? (int)Math.Round((done * 100.0) / CurrentSnapshot.totalGrids) : 0;
        }

        private void EvaluateNotifications()
        {
            if (CurrentSnapshot == null) return;
            bool changed = false;
            int[] milestones = new int[] { 3, 7, 14, 30, 60, 100, 365 };
            if (Settings.notifyMilestones)
            {
                foreach (int m in milestones)
                {
                    if (CurrentSnapshot.streak >= m && Settings.lastKnownStreakMilestone < m)
                    {
                        Settings.lastKnownStreakMilestone = m;
                        changed = true;
                        Notify("Streak Milestone: " + m + " days!", "Keep colouring one square a day.");
                    }
                }
            }
            if (Settings.notifyChallenges)
            {
                foreach (ChallengeModel ch in CurrentSnapshot.challenges)
                {
                    if (ch.completed && !Settings.notifiedChallengeIds.Contains(ch.id))
                    {
                        Settings.notifiedChallengeIds.Add(ch.id);
                        changed = true;
                        Notify("Challenge completed!", ch.name + " (+50 XP)");
                    }
                }
            }
            string today = DateTime.Now.ToString("yyyy-MM-dd");
            if (Settings.notifyReminders && DateTime.Now.Hour >= Settings.reminderHour && Settings.lastReminderDate != today && CurrentSnapshot.completionPercent < 100)
            {
                Settings.lastReminderDate = today;
                changed = true;
                Notify("Daily Dayslip Reminder", CurrentSnapshot.doneCount + " of " + CurrentSnapshot.totalGrids + " habits logged today.");
            }
            if (changed) StorageService.SaveSettings(Settings);
        }

        public void Notify(string title, string body)
        {
            try
            {
                if (trayIcon != null) trayIcon.ShowBalloonTip(2600, title, body, WinForms.ToolTipIcon.Info);
            }
            catch { }
        }

        public void GracefulShutdownForInstaller()
        {
            if (IsExiting) return;
            try { saveDebounceTimer.Stop(); } catch { }
            try { SaveWidgets(); } catch { }
            try { StorageService.SaveSettings(Settings); } catch { }
            try { if (LocalStore != null) StorageService.SaveLocalStore(LocalStore); } catch { }
            ExitApplication();
        }

        public void ExitApplication()
        {
            IsExiting = true;
            SystemEvents.DisplaySettingsChanged -= OnDisplaySettingsChanged;
            syncTimer.Stop();
            saveDebounceTimer.Stop();
            notifyTimer.Stop();
            SaveWidgets();
            foreach (FloatingWidgetWindow w in widgetWindows)
            {
                w.DisposeTimers();
                try { w.Close(); } catch { }
            }
            if (trayIcon != null)
            {
                trayIcon.Visible = false;
                trayIcon.Dispose();
                trayIcon = null;
            }
            syncService.Dispose();
            App.Shutdown();
        }
    }
}
