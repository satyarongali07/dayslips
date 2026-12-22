using System;
using System.Collections.Generic;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Threading;

namespace DayslipDesktop
{
    public class FloatingWidgetWindow : Window
    {
        private readonly DayslipController controller;
        public readonly WidgetConfig Config;

        private Border cardBorder;
        private Border headerStrip;
        private TextBlock headerLabel;
        private Grid contentHost;
        private Image receiptImage;
        private Button btnPin;
        private bool isSavingBounds;
        private string selectedDayIso;
        private readonly DispatcherTimer timerTick;

        public FloatingWidgetWindow(DayslipController controller, WidgetConfig config)
        {
            this.controller = controller;
            this.Config = config;
            this.selectedDayIso = DateTime.Now.ToString("yyyy-MM-dd");

            this.Title = "Dayslip Widget — " + config.layout;
            this.WindowStyle = WindowStyle.None;
            this.AllowsTransparency = true;
            this.Background = Brushes.Transparent;
            this.ResizeMode = ResizeMode.CanResizeWithGrip;
            this.ShowInTaskbar = false;
            this.ShowActivated = false; // never steal keyboard focus on startup/refresh
            this.Topmost = config.alwaysOnTop;
            this.Opacity = Math.Max(0.35, Math.Min(1.0, config.opacity));
            this.MinWidth = 180;
            this.MinHeight = 130;
            this.Width = config.width;
            this.Height = config.height;
            this.Left = config.left;
            this.Top = config.top;

            RecoverBounds();
            BuildChrome();
            BuildContextMenu();

            this.SourceInitialized += delegate
            {
                Win32Helper.ApplyToolWindowStyle(this);
                Win32Helper.SetClickThrough(this, Config.clickThrough);
            };
            this.LocationChanged += delegate { PersistBounds(); };
            this.SizeChanged += delegate { PersistBounds(); };
            this.Closing += delegate(object s, System.ComponentModel.CancelEventArgs e)
            {
                timerTick.Stop();
                if (!controller.IsExiting)
                {
                    e.Cancel = true;
                    Config.visible = false;
                    this.Hide();
                    controller.SaveWidgets();
                    controller.RefreshWidgetsTabIfVisible();
                }
            };

            timerTick = new DispatcherTimer();
            timerTick.Interval = TimeSpan.FromSeconds(1);
            timerTick.Tick += delegate
            {
                if (this.IsVisible && Config.layout == "Medium" && controller.ActiveTimer != null)
                {
                    Render(controller.CurrentSnapshot, controller.IsOnline);
                }
            };
            timerTick.Start();
        }

        public void RecoverBounds()
        {
            string resolved;
            RectBounds b = Win32Helper.ClampWindowToCurrentScreens(this.Left, this.Top, this.Width, this.Height, Config.monitorDevice, out resolved);
            isSavingBounds = true;
            this.Left = b.Left;
            this.Top = b.Top;
            this.Width = b.Width;
            this.Height = b.Height;
            Config.left = Math.Round(b.Left);
            Config.top = Math.Round(b.Top);
            Config.width = Math.Round(b.Width);
            Config.height = Math.Round(b.Height);
            Config.monitorDevice = resolved;
            isSavingBounds = false;
        }

        public void ApplyVisualOptions()
        {
            this.Topmost = Config.alwaysOnTop;
            this.Opacity = Math.Max(0.35, Math.Min(1.0, Config.opacity));
            if (btnPin != null) btnPin.Content = Config.alwaysOnTop ? "PIN" : "pin";
            Win32Helper.SetClickThrough(this, Config.clickThrough);
        }

        private void PersistBounds()
        {
            if (isSavingBounds || !this.IsVisible) return;
            isSavingBounds = true;
            try
            {
                Config.left = Math.Round(this.Left);
                Config.top = Math.Round(this.Top);
                Config.width = Math.Round(this.ActualWidth > 0 ? this.ActualWidth : this.Width);
                Config.height = Math.Round(this.ActualHeight > 0 ? this.ActualHeight : this.Height);
                Config.monitorDevice = Win32Helper.GetMonitorDeviceAt(Config.left, Config.top, Config.width, Config.height);
                controller.ScheduleWidgetSave();
            }
            finally
            {
                isSavingBounds = false;
            }
        }

        public void ResetPosition(int index)
        {
            Rect wa = SystemParameters.WorkArea;
            this.Left = Math.Max(wa.Left + 24, wa.Right - this.Width - 28 - (index * 24));
            this.Top = wa.Top + 36 + (index * 28);
            RecoverBounds();
            controller.SaveWidgets();
        }

        public void DisposeTimers()
        {
            timerTick.Stop();
        }

        private void BuildChrome()
        {
            Grid outer = new Grid();
            outer.Margin = new Thickness(8);

            cardBorder = new Border();
            cardBorder.BorderThickness = new Thickness(1);
            cardBorder.CornerRadius = new CornerRadius(3, 3, 14, 3);
            cardBorder.ClipToBounds = true;

            DropShadowEffect shadow = new DropShadowEffect();
            shadow.Color = Colors.Black;
            shadow.BlurRadius = 14;
            shadow.ShadowDepth = 3;
            shadow.Opacity = 0.18;
            cardBorder.Effect = shadow;

            DockPanel dock = new DockPanel();

            headerStrip = new Border();
            headerStrip.Height = 25;
            headerStrip.Cursor = Cursors.SizeAll;
            headerStrip.Padding = new Thickness(10, 0, 6, 0);
            DockPanel.SetDock(headerStrip, Dock.Top);

            DockPanel headerRow = new DockPanel();
            headerLabel = new TextBlock();
            headerLabel.FontSize = 10;
            headerLabel.FontWeight = FontWeights.Bold;
            headerLabel.VerticalAlignment = VerticalAlignment.Center;
            headerLabel.FontFamily = new FontFamily("Consolas");
            DockPanel.SetDock(headerLabel, Dock.Left);
            headerRow.Children.Add(headerLabel);

            StackPanel winBtns = new StackPanel();
            winBtns.Orientation = Orientation.Horizontal;
            winBtns.HorizontalAlignment = HorizontalAlignment.Right;
            winBtns.VerticalAlignment = VerticalAlignment.Center;

            btnPin = MakeTinyBtn(Config.alwaysOnTop ? "PIN" : "pin", "Toggle always on top");
            btnPin.Click += delegate
            {
                Config.alwaysOnTop = !Config.alwaysOnTop;
                ApplyVisualOptions();
                controller.SaveWidgets();
                controller.RefreshWidgetsTabIfVisible();
            };

            Button btnRefresh = MakeTinyBtn("R", "Refresh widget data");
            btnRefresh.Click += delegate { controller.TriggerSyncNow(); };

            Button btnSettings = MakeTinyBtn("*", "Configure widgets");
            btnSettings.Click += delegate { controller.ShowMainWindow(4); };

            Button btnHide = MakeTinyBtn("x", "Hide widget");
            btnHide.Click += delegate
            {
                Config.visible = false;
                this.Hide();
                controller.SaveWidgets();
                controller.RefreshWidgetsTabIfVisible();
            };

            winBtns.Children.Add(btnPin);
            winBtns.Children.Add(btnRefresh);
            winBtns.Children.Add(btnSettings);
            winBtns.Children.Add(btnHide);
            headerRow.Children.Add(winBtns);
            headerStrip.Child = headerRow;

            headerStrip.MouseLeftButtonDown += delegate(object s, MouseButtonEventArgs e)
            {
                if (e.ButtonState == MouseButtonState.Pressed && e.ClickCount == 1)
                {
                    try { this.DragMove(); } catch { }
                    RecoverBounds();
                    controller.SaveWidgets();
                }
            };

            dock.Children.Add(headerStrip);

            contentHost = new Grid();
            contentHost.Margin = new Thickness(12, 9, 12, 11);
            dock.Children.Add(contentHost);

            cardBorder.Child = dock;
            outer.Children.Add(cardBorder);
            this.Content = outer;
        }

        private Button MakeTinyBtn(string text, string tip)
        {
            Button b = new Button();
            b.Content = text;
            b.ToolTip = tip;
            b.FontSize = 9;
            b.FontWeight = FontWeights.Bold;
            b.Padding = new Thickness(4, 1, 4, 1);
            b.Margin = new Thickness(2, 0, 0, 0);
            b.Background = Brushes.Transparent;
            b.BorderThickness = new Thickness(0);
            b.Cursor = Cursors.Hand;
            return b;
        }

        private void BuildContextMenu()
        {
            ContextMenu cm = new ContextMenu();

            MenuItem miPin = new MenuItem { Header = "Always on Top", IsCheckable = true, IsChecked = Config.alwaysOnTop };
            miPin.Click += delegate
            {
                Config.alwaysOnTop = !Config.alwaysOnTop;
                miPin.IsChecked = Config.alwaysOnTop;
                ApplyVisualOptions();
                controller.SaveWidgets();
                controller.RefreshWidgetsTabIfVisible();
            };
            cm.Items.Add(miPin);

            MenuItem miClick = new MenuItem { Header = "Click-Through Mode (use Tray to restore)", IsCheckable = true, IsChecked = Config.clickThrough };
            miClick.Click += delegate
            {
                Config.clickThrough = !Config.clickThrough;
                miClick.IsChecked = Config.clickThrough;
                ApplyVisualOptions();
                controller.SaveWidgets();
                controller.RebuildTrayMenu();
                controller.RefreshWidgetsTabIfVisible();
            };
            cm.Items.Add(miClick);

            MenuItem miOpacity = new MenuItem { Header = "Opacity" };
            double[] levels = new double[] { 1.0, 0.9, 0.78, 0.65, 0.5 };
            foreach (double lv in levels)
            {
                double captured = lv;
                MenuItem opItem = new MenuItem { Header = ((int)(captured * 100)) + "%" };
                opItem.Click += delegate
                {
                    Config.opacity = captured;
                    ApplyVisualOptions();
                    controller.SaveWidgets();
                    controller.RefreshWidgetsTabIfVisible();
                };
                miOpacity.Items.Add(opItem);
            }
            cm.Items.Add(miOpacity);

            MenuItem miTheme = new MenuItem { Header = "Switch Theme" };
            foreach (ThemePalette p in ThemeCatalog.All)
            {
                ThemePalette captured = p;
                MenuItem sub = new MenuItem { Header = captured.displayName };
                sub.Click += delegate
                {
                    Config.theme = captured.displayName;
                    controller.SaveWidgets();
                    Render(controller.CurrentSnapshot, controller.IsOnline);
                    if (Config.layout == "Receipt") controller.FetchReceiptForWidget(this);
                    controller.RefreshWidgetsTabIfVisible();
                };
                miTheme.Items.Add(sub);
            }
            cm.Items.Add(miTheme);

            MenuItem miDup = new MenuItem { Header = "Duplicate Widget" };
            miDup.Click += delegate { controller.DuplicateWidget(Config.id); };
            cm.Items.Add(miDup);

            MenuItem miRefresh = new MenuItem { Header = "Refresh" };
            miRefresh.Click += delegate { controller.TriggerSyncNow(); };
            cm.Items.Add(miRefresh);

            MenuItem miCfg = new MenuItem { Header = "Widget Settings..." };
            miCfg.Click += delegate { controller.ShowMainWindow(4); };
            cm.Items.Add(miCfg);

            cm.Items.Add(new Separator());

            MenuItem miHide = new MenuItem { Header = "Hide Widget" };
            miHide.Click += delegate
            {
                Config.visible = false;
                this.Hide();
                controller.SaveWidgets();
                controller.RefreshWidgetsTabIfVisible();
            };
            cm.Items.Add(miHide);

            MenuItem miRemove = new MenuItem { Header = "Remove Widget" };
            miRemove.Click += delegate { controller.RemoveWidget(Config.id); };
            cm.Items.Add(miRemove);

            this.ContextMenu = cm;
        }

        public void Render(SyncSnapshot snap, bool isOnline)
        {
            ThemePalette tp = ThemeCatalog.GetByName(Config.theme);
            Brush bg = ThemeCatalog.ToBrush(tp.background);
            Brush header = ThemeCatalog.ToBrush(tp.headerStrip);
            Brush ink = ThemeCatalog.ToBrush(tp.ink);
            Brush muted = ThemeCatalog.ToBrush(tp.muted);
            Brush accent = ThemeCatalog.ToBrush(tp.accent);
            Brush border = ThemeCatalog.ToBrush(tp.border);

            cardBorder.Background = bg;
            cardBorder.BorderBrush = border;
            headerStrip.Background = header;
            headerLabel.Foreground = ink;
            string modeTag = controller.IsLocalOnly ? "LOCAL" : (isOnline ? "SYNC" : "OFFLINE");
            headerLabel.Text = "DAYSLIP · " + Config.layout.ToUpper() + " · " + modeTag;

            contentHost.Children.Clear();

            if (snap == null)
            {
                TextBlock empty = new TextBlock
                {
                    Text = "Loading your desk...\nSign in or use Local-First mode.",
                    Foreground = muted,
                    FontSize = 12,
                    TextWrapping = TextWrapping.Wrap,
                    HorizontalAlignment = HorizontalAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center,
                    TextAlignment = TextAlignment.Center
                };
                contentHost.Children.Add(empty);
                return;
            }

            if (Config.layout == "Small")
                RenderSmall(snap, ink, muted, accent, border);
            else if (Config.layout == "Large")
                RenderLarge(snap, ink, muted, accent, border);
            else if (Config.layout == "Receipt")
                RenderReceipt(snap, tp, ink, muted, accent, border);
            else
                RenderMedium(snap, ink, muted, accent, border);
        }

        // A. SMALL WIDGET — TODAY
        private void RenderSmall(SyncSnapshot snap, Brush ink, Brush muted, Brush accent, Brush border)
        {
            DockPanel dp = new DockPanel();

            TextBlock topDate = new TextBlock
            {
                Text = snap.todayIso + "  ·  Day " + snap.dayOfYear + "/" + snap.daysInYear,
                FontSize = 10,
                FontFamily = new FontFamily("Consolas"),
                Foreground = muted,
                HorizontalAlignment = HorizontalAlignment.Center
            };
            DockPanel.SetDock(topDate, Dock.Top);
            dp.Children.Add(topDate);

            // Bottom quick action chips
            WrapPanel actions = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 6, 0, 0) };
            DockPanel.SetDock(actions, Dock.Bottom);
            if (snap.grids.Count > 0)
            {
                GridModel first = snap.grids[0];
                Button qToggle = MakeChipBtn(first.todayEntry != null ? "Undo " + ShortName(first.name) : "+ " + ShortName(first.name), first.todayEntry != null ? border : accent, first.todayEntry != null ? ink : Brushes.White);
                qToggle.Click += delegate
                {
                    if (first.todayEntry != null)
                        controller.UndoCheckIn(first.id, snap.todayIso);
                    else if (first.legend.Count > 0)
                        controller.RecordCheckIn(first.id, snap.todayIso, first.legend[0].id, "", null);
                };
                actions.Children.Add(qToggle);
            }
            Button bJournal = MakeChipBtn("Journal", Brushes.Transparent, ink);
            bJournal.BorderBrush = border;
            bJournal.BorderThickness = new Thickness(1);
            bJournal.Click += delegate { controller.OpenWebJournal(); };
            actions.Children.Add(bJournal);
            dp.Children.Add(actions);

            StackPanel center = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            center.Children.Add(new TextBlock
            {
                Text = snap.completionPercent + "%",
                FontSize = 36,
                FontWeight = FontWeights.Bold,
                Foreground = ink,
                HorizontalAlignment = HorizontalAlignment.Center
            });
            center.Children.Add(new TextBlock
            {
                Text = snap.doneCount + " / " + snap.totalGrids + " habits  ·  " + snap.streak + "d streak",
                FontSize = 11,
                FontWeight = FontWeights.SemiBold,
                Foreground = muted,
                HorizontalAlignment = HorizontalAlignment.Center,
                Margin = new Thickness(0, 0, 0, 6)
            });
            center.Children.Add(new ProgressBar
            {
                Height = 6,
                Minimum = 0,
                Maximum = 100,
                Value = snap.completionPercent,
                Foreground = accent,
                BorderBrush = border,
                Margin = new Thickness(8, 0, 8, 2)
            });
            dp.Children.Add(center);
            contentHost.Children.Add(dp);
        }

        // B. MEDIUM WIDGET — HABIT TRACKER
        private void RenderMedium(SyncSnapshot snap, Brush ink, Brush muted, Brush accent, Brush border)
        {
            DockPanel dp = new DockPanel();

            StackPanel top = new StackPanel { Margin = new Thickness(0, 0, 0, 6) };
            DockPanel.SetDock(top, Dock.Top);

            DockPanel titleRow = new DockPanel();
            TextBlock pctTitle = new TextBlock
            {
                Text = snap.completionPercent + "% (" + snap.doneCount + "/" + snap.totalGrids + ")",
                FontSize = 16,
                FontWeight = FontWeights.Bold,
                Foreground = ink
            };
            DockPanel.SetDock(pctTitle, Dock.Left);
            titleRow.Children.Add(pctTitle);
            titleRow.Children.Add(new TextBlock
            {
                Text = snap.streak + "d streak",
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                Foreground = accent,
                HorizontalAlignment = HorizontalAlignment.Right,
                VerticalAlignment = VerticalAlignment.Center
            });
            top.Children.Add(titleRow);

            // Filter tabs
            WrapPanel filters = new WrapPanel { Margin = new Thickness(0, 4, 0, 2) };
            foreach (string mode in new string[] { "All", "Remaining", "Done" })
            {
                string fm = mode;
                bool active = Config.filterMode == fm;
                Button fb = MakeChipBtn(fm, active ? accent : Brushes.Transparent, active ? Brushes.White : muted);
                fb.BorderBrush = active ? accent : border;
                fb.BorderThickness = new Thickness(1);
                fb.Click += delegate
                {
                    Config.filterMode = fm;
                    controller.SaveWidgets();
                    Render(controller.CurrentSnapshot, controller.IsOnline);
                };
                filters.Children.Add(fb);
            }
            top.Children.Add(filters);
            dp.Children.Add(top);

            // Bottom quick add habit + note
            Border bottom = new Border { BorderBrush = border, BorderThickness = new Thickness(0, 1, 0, 0), Padding = new Thickness(0, 5, 0, 0), Margin = new Thickness(0, 5, 0, 0) };
            DockPanel.SetDock(bottom, Dock.Bottom);
            Grid bg = new Grid();
            bg.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            bg.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            bg.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            TextBox quickInput = new TextBox { FontSize = 11, Padding = new Thickness(5, 3, 5, 3), Background = new SolidColorBrush(Color.FromArgb(200, 255, 255, 255)), BorderBrush = border, ToolTip = "Quick note for first habit OR new habit name" };
            Grid.SetColumn(quickInput, 0);
            bg.Children.Add(quickInput);

            Button bNote = MakeChipBtn("Note", accent, Brushes.White);
            bNote.Margin = new Thickness(4, 0, 0, 0);
            bNote.Click += delegate
            {
                string txt = quickInput.Text.Trim();
                if (string.IsNullOrEmpty(txt) || snap.grids.Count == 0) return;
                GridModel first = snap.grids[0];
                string lid = first.todayEntry != null ? first.todayEntry.legendId : (first.legend.Count > 0 ? first.legend[0].id : "");
                if (!string.IsNullOrEmpty(lid))
                {
                    quickInput.Text = "";
                    controller.RecordCheckIn(first.id, snap.todayIso, lid, txt, first.todayEntry != null ? first.todayEntry.value : null);
                }
            };
            Grid.SetColumn(bNote, 1);
            bg.Children.Add(bNote);

            Button bAdd = MakeChipBtn("+ Habit", Brushes.Transparent, ink);
            bAdd.BorderBrush = border;
            bAdd.BorderThickness = new Thickness(1);
            bAdd.Margin = new Thickness(3, 0, 0, 0);
            bAdd.Click += delegate
            {
                string txt = quickInput.Text.Trim();
                if (string.IsNullOrEmpty(txt)) { controller.ShowMainWindow(1); return; }
                quickInput.Text = "";
                controller.CreateHabitQuick(txt);
            };
            Grid.SetColumn(bAdd, 2);
            bg.Children.Add(bAdd);
            bottom.Child = bg;
            dp.Children.Add(bottom);

            ScrollViewer sv = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto };
            StackPanel list = new StackPanel();
            foreach (GridModel g in snap.grids)
            {
                bool isDone = g.todayEntry != null;
                if (Config.filterMode == "Remaining" && isDone) continue;
                if (Config.filterMode == "Done" && !isDone) continue;

                GridModel cg = g;
                Border rowBorder = new Border { BorderBrush = border, BorderThickness = new Thickness(0, 0, 0, 1), Padding = new Thickness(0, 4, 0, 6), Margin = new Thickness(0, 0, 0, 4) };
                StackPanel row = new StackPanel();

                DockPanel topRow = new DockPanel();
                string labelText = g.name + (isDone && !string.IsNullOrEmpty(g.todayEntry.ValueText) ? " · " + g.todayEntry.ValueText + " " + g.unit : "");
                TextBlock gLbl = new TextBlock { Text = labelText, FontSize = 11, FontWeight = isDone ? FontWeights.Bold : FontWeights.SemiBold, Foreground = ink, Cursor = Cursors.Hand, ToolTip = "Open habit in Desk" };
                gLbl.MouseLeftButtonDown += delegate { controller.ShowMainWindow(1); };
                DockPanel.SetDock(gLbl, Dock.Left);
                topRow.Children.Add(gLbl);

                StackPanel rBtns = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
                bool timerActive = controller.ActiveTimer != null && controller.ActiveTimer.gridId == g.id;
                string timerLbl = "Timer";
                if (timerActive)
                {
                    TimeSpan el = DateTime.UtcNow - controller.ActiveTimer.startedUtc;
                    timerLbl = string.Format("{0:00}:{1:00}", (int)el.TotalMinutes, el.Seconds);
                }
                Button bTimer = MakeChipBtn(timerLbl, timerActive ? ThemeCatalog.ToBrush("#A64420") : Brushes.Transparent, timerActive ? Brushes.White : muted);
                bTimer.BorderBrush = border;
                bTimer.BorderThickness = new Thickness(1);
                bTimer.ToolTip = timerActive ? "Stop timer and log elapsed duration" : "Start habit timer";
                bTimer.Click += delegate { controller.ToggleHabitTimer(cg); };
                rBtns.Children.Add(bTimer);

                if (isDone)
                {
                    Button bUndo = MakeChipBtn("Undo", Brushes.Transparent, muted);
                    bUndo.BorderBrush = border;
                    bUndo.BorderThickness = new Thickness(1);
                    bUndo.Click += delegate { controller.UndoCheckIn(cg.id, snap.todayIso); };
                    rBtns.Children.Add(bUndo);
                }
                topRow.Children.Add(rBtns);
                row.Children.Add(topRow);

                WrapPanel swatchRow = new WrapPanel { Margin = new Thickness(0, 3, 0, 0) };
                foreach (LegendItemModel li in g.legend)
                {
                    LegendItemModel cli = li;
                    bool sel = isDone && g.todayEntry.legendId == li.id;
                    Button sw = new Button
                    {
                        Width = 22,
                        Height = 19,
                        Margin = new Thickness(0, 0, 4, 2),
                        Background = ThemeCatalog.ToBrush(li.color),
                        BorderBrush = sel ? ink : border,
                        BorderThickness = new Thickness(sel ? 2.5 : 1),
                        ToolTip = g.name + ": " + li.label,
                        Cursor = Cursors.Hand
                    };
                    sw.Click += delegate
                    {
                        controller.RecordCheckIn(cg.id, snap.todayIso, cli.id, cg.todayEntry != null ? cg.todayEntry.note : "", cg.todayEntry != null ? cg.todayEntry.value : null);
                    };
                    swatchRow.Children.Add(sw);
                }
                if (!string.IsNullOrEmpty(g.unit))
                {
                    TextBox valBox = new TextBox { Width = 44, Height = 19, FontSize = 10, Padding = new Thickness(3, 1, 3, 1), Margin = new Thickness(4, 0, 0, 2), Text = isDone ? g.todayEntry.ValueText : "", ToolTip = "Enter " + g.unit + " and press Enter" };
                    valBox.KeyDown += delegate(object s, KeyEventArgs ke)
                    {
                        if (ke.Key == Key.Enter)
                        {
                            double dv;
                            if (double.TryParse(valBox.Text.Trim(), out dv) && dv >= 0)
                            {
                                string lid = cg.todayEntry != null ? cg.todayEntry.legendId : (cg.legend.Count > 0 ? cg.legend[0].id : "");
                                if (!string.IsNullOrEmpty(lid)) controller.RecordCheckIn(cg.id, snap.todayIso, lid, cg.todayEntry != null ? cg.todayEntry.note : "", dv);
                            }
                        }
                    };
                    swatchRow.Children.Add(valBox);
                }
                row.Children.Add(swatchRow);
                rowBorder.Child = row;
                list.Children.Add(rowBorder);
            }
            sv.Content = list;
            dp.Children.Add(sv);
            contentHost.Children.Add(dp);
        }

        // C. LARGE WIDGET — FULL 365/366-DAY YEAR IN SQUARES
        private void RenderLarge(SyncSnapshot snap, Brush ink, Brush muted, Brush accent, Brush border)
        {
            DockPanel dp = new DockPanel();
            GridModel target = null;
            foreach (GridModel g in snap.grids)
            {
                if (!string.IsNullOrEmpty(Config.gridId) && g.id == Config.gridId) { target = g; break; }
            }
            if (target == null && snap.grids.Count > 0) target = snap.grids[0];

            // Top bar: Grid selector + Year navigator
            DockPanel top = new DockPanel { Margin = new Thickness(0, 0, 0, 6) };
            DockPanel.SetDock(top, Dock.Top);

            ComboBox cbGrid = new ComboBox { MinWidth = 120, FontSize = 11, Margin = new Thickness(0, 0, 6, 0) };
            int selIdx = 0;
            for (int i = 0; i < snap.grids.Count; i++)
            {
                cbGrid.Items.Add(snap.grids[i].name);
                if (target != null && snap.grids[i].id == target.id) selIdx = i;
            }
            if (cbGrid.Items.Count > 0) cbGrid.SelectedIndex = selIdx;
            cbGrid.SelectionChanged += delegate
            {
                if (cbGrid.SelectedIndex >= 0 && cbGrid.SelectedIndex < snap.grids.Count)
                {
                    Config.gridId = snap.grids[cbGrid.SelectedIndex].id;
                    controller.SaveWidgets();
                    Render(controller.CurrentSnapshot, controller.IsOnline);
                }
            };
            DockPanel.SetDock(cbGrid, Dock.Left);
            top.Children.Add(cbGrid);

            StackPanel yrNav = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Center };
            int yr = Config.selectedYear > 0 ? Config.selectedYear : DateTime.Now.Year;
            int totalDays = LocalDataEngine.DaysInYear(yr);
            Button bPrev = MakeChipBtn("<", Brushes.Transparent, ink);
            bPrev.Click += delegate
            {
                Config.selectedYear = yr - 1;
                controller.SaveWidgets();
                controller.SetSyncYear(Config.selectedYear);
            };
            TextBlock yrLbl = new TextBlock { Text = yr + " (" + totalDays + "d)", FontSize = 11, FontWeight = FontWeights.Bold, Foreground = ink, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(4, 0, 4, 0) };
            Button bNext = MakeChipBtn(">", Brushes.Transparent, ink);
            bNext.Click += delegate
            {
                Config.selectedYear = yr + 1;
                controller.SaveWidgets();
                controller.SetSyncYear(Config.selectedYear);
            };
            yrNav.Children.Add(bPrev);
            yrNav.Children.Add(yrLbl);
            yrNav.Children.Add(bNext);
            top.Children.Add(yrNav);
            dp.Children.Add(top);

            if (target == null)
            {
                dp.Children.Add(new TextBlock { Text = "No active tracking grids yet.", Foreground = muted, FontSize = 12 });
                contentHost.Children.Add(dp);
                return;
            }

            // Build lookup maps
            Dictionary<string, EntryModel> entryMap = new Dictionary<string, EntryModel>();
            foreach (EntryModel e in target.entries) entryMap[e.date] = e;
            Dictionary<string, string> colorMap = new Dictionary<string, string>();
            foreach (LegendItemModel li in target.legend) colorMap[li.id] = li.color;

            // Bottom Day Inspector
            EntryModel selEntry = entryMap.ContainsKey(selectedDayIso) ? entryMap[selectedDayIso] : null;
            Border inspector = new Border { BorderBrush = border, BorderThickness = new Thickness(0, 1, 0, 0), Padding = new Thickness(0, 6, 0, 0), Margin = new Thickness(0, 6, 0, 0) };
            DockPanel.SetDock(inspector, Dock.Bottom);
            StackPanel isp = new StackPanel();
            isp.Children.Add(new TextBlock
            {
                Text = selectedDayIso + (selEntry != null ? "  ·  " + (target.FindLegend(selEntry.legendId) != null ? target.FindLegend(selEntry.legendId).label : "Logged") : "  ·  Empty"),
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                Foreground = ink
            });
            WrapPanel iBtns = new WrapPanel { Margin = new Thickness(0, 3, 0, 0) };
            TextBox noteBox = new TextBox { Width = 140, FontSize = 10, Padding = new Thickness(4, 2, 4, 2), Margin = new Thickness(0, 0, 6, 2), Text = selEntry != null ? selEntry.note : "", ToolTip = "Day note" };
            iBtns.Children.Add(noteBox);
            foreach (LegendItemModel li in target.legend)
            {
                LegendItemModel cli = li;
                Button b = new Button { Width = 18, Height = 18, Margin = new Thickness(0, 0, 3, 2), Background = ThemeCatalog.ToBrush(li.color), BorderBrush = (selEntry != null && selEntry.legendId == li.id) ? ink : border, BorderThickness = new Thickness((selEntry != null && selEntry.legendId == li.id) ? 2 : 1), ToolTip = "Set " + li.label, Cursor = Cursors.Hand };
                b.Click += delegate { controller.RecordCheckIn(target.id, selectedDayIso, cli.id, noteBox.Text.Trim(), selEntry != null ? selEntry.value : null); };
                iBtns.Children.Add(b);
            }
            if (selEntry != null)
            {
                Button bClr = MakeChipBtn("Undo", Brushes.Transparent, muted);
                bClr.BorderBrush = border;
                bClr.BorderThickness = new Thickness(1);
                bClr.Click += delegate { controller.UndoCheckIn(target.id, selectedDayIso); };
                iBtns.Children.Add(bClr);
            }
            isp.Children.Add(iBtns);
            inspector.Child = isp;
            dp.Children.Add(inspector);

            // Annual 53x7 squares grid
            ScrollViewer sv = new ScrollViewer { HorizontalScrollBarVisibility = ScrollBarVisibility.Auto, VerticalScrollBarVisibility = ScrollBarVisibility.Auto };
            StackPanel gridHost = new StackPanel();
            int loggedCount = 0;
            Grid yearGrid = new Grid();
            for (int c = 0; c < 53; c++) yearGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            for (int r = 0; r < 7; r++) yearGrid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

            DateTime jan1 = new DateTime(yr, 1, 1);
            int startOffset = ((int)jan1.DayOfWeek + 6) % 7; // Mon=0..Sun=6
            string todayIso = snap.todayIso;
            for (int dIdx = 0; dIdx < totalDays; dIdx++)
            {
                DateTime dt = jan1.AddDays(dIdx);
                string dIso = dt.ToString("yyyy-MM-dd");
                int cellIndex = startOffset + dIdx;
                int col = cellIndex / 7;
                int row = cellIndex % 7;
                if (col >= 53) col = 52;

                string hex = null;
                if (entryMap.ContainsKey(dIso))
                {
                    loggedCount++;
                    string lid = entryMap[dIso].legendId;
                    if (colorMap.ContainsKey(lid)) hex = colorMap[lid];
                }
                bool isToday = dIso == todayIso;
                bool isSelected = dIso == selectedDayIso;
                Border sq = new Border
                {
                    Width = 9,
                    Height = 9,
                    Margin = new Thickness(1),
                    CornerRadius = new CornerRadius(target.shape == "round" ? 4.5 : 1.5),
                    Background = hex != null ? ThemeCatalog.ToBrush(hex) : new SolidColorBrush(Color.FromArgb(42, 110, 101, 94)),
                    BorderBrush = isSelected ? accent : (isToday ? ink : Brushes.Transparent),
                    BorderThickness = new Thickness(isSelected || isToday ? 1.5 : 0),
                    ToolTip = dIso + (hex != null ? " (logged)" : ""),
                    Cursor = Cursors.Hand
                };
                string capturedDate = dIso;
                sq.MouseLeftButtonDown += delegate
                {
                    selectedDayIso = capturedDate;
                    Render(controller.CurrentSnapshot, controller.IsOnline);
                };
                Grid.SetColumn(sq, col);
                Grid.SetRow(sq, row);
                yearGrid.Children.Add(sq);
            }
            gridHost.Children.Add(yearGrid);
            gridHost.Children.Add(new TextBlock
            {
                Text = loggedCount + " / " + totalDays + " days logged in " + yr + "  ·  " + snap.streak + "d current streak",
                FontSize = 10,
                Foreground = muted,
                Margin = new Thickness(0, 6, 0, 0)
            });
            sv.Content = gridHost;
            dp.Children.Add(sv);
            contentHost.Children.Add(dp);
        }

        // D. RECEIPT WIDGET
        private void RenderReceipt(SyncSnapshot snap, ThemePalette tp, Brush ink, Brush muted, Brush accent, Brush border)
        {
            DockPanel dp = new DockPanel();
            WrapPanel bar = new WrapPanel { Margin = new Thickness(0, 0, 0, 6) };
            DockPanel.SetDock(bar, Dock.Top);

            Button bYest = MakeChipBtn("Yesterday", Config.receiptDateMode == "yesterday" ? accent : Brushes.Transparent, Config.receiptDateMode == "yesterday" ? Brushes.White : ink);
            bYest.BorderBrush = border; bYest.BorderThickness = new Thickness(1);
            bYest.Click += delegate { Config.receiptDateMode = "yesterday"; controller.SaveWidgets(); controller.FetchReceiptForWidget(this); Render(snap, controller.IsOnline); };
            Button bToday = MakeChipBtn("Today", Config.receiptDateMode == "today" ? accent : Brushes.Transparent, Config.receiptDateMode == "today" ? Brushes.White : ink);
            bToday.BorderBrush = border; bToday.BorderThickness = new Thickness(1);
            bToday.Click += delegate { Config.receiptDateMode = "today"; controller.SaveWidgets(); controller.FetchReceiptForWidget(this); Render(snap, controller.IsOnline); };
            Button bFull = MakeChipBtn("Open", Brushes.Transparent, ink);
            bFull.BorderBrush = border; bFull.BorderThickness = new Thickness(1);
            bFull.Click += delegate { controller.ShowMainWindow(3); };
            Button bPrint = MakeChipBtn("Print 384px", accent, Brushes.White);
            bPrint.Click += delegate { controller.PrintReceipt(Config.receiptDateMode); };
            bar.Children.Add(bYest);
            bar.Children.Add(bToday);
            bar.Children.Add(bFull);
            bar.Children.Add(bPrint);
            dp.Children.Add(bar);

            string cacheKey = (Config.receiptDateMode ?? "yesterday") + "_" + tp.apiId;
            byte[] cached = StorageService.LoadReceiptCache(cacheKey);
            if (cached != null && cached.Length > 0)
            {
                if (receiptImage == null) receiptImage = new Image { Stretch = Stretch.Uniform };
                LoadImageBytes(cached);
                dp.Children.Add(receiptImage);
            }
            else
            {
                StackPanel textSlip = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
                textSlip.Children.Add(new TextBlock { Text = snap.slipTitleLine + " #" + snap.slipNumber, FontFamily = new FontFamily("Consolas"), FontWeight = FontWeights.Bold, FontSize = 12, Foreground = ink, HorizontalAlignment = HorizontalAlignment.Center });
                textSlip.Children.Add(new TextBlock { Text = snap.todayIso + " · " + snap.completionPercent + "% · " + snap.streak + "d streak", FontFamily = new FontFamily("Consolas"), FontSize = 11, Foreground = muted, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 2, 0, 8) });
                foreach (GridModel g in snap.grids)
                {
                    string mark = g.todayEntry != null ? "[X] " : "[ ] ";
                    string extra = (g.todayEntry != null && !string.IsNullOrEmpty(g.todayEntry.ValueText)) ? " (" + g.todayEntry.ValueText + " " + g.unit + ")" : "";
                    textSlip.Children.Add(new TextBlock { Text = mark + g.name + extra, FontFamily = new FontFamily("Consolas"), FontSize = 11, Foreground = ink });
                }
                if (!string.IsNullOrEmpty(snap.slipQuote))
                {
                    textSlip.Children.Add(new TextBlock { Text = "\n\"" + snap.slipQuote + "\"", FontFamily = new FontFamily("Consolas"), FontSize = 10, Foreground = muted, TextWrapping = TextWrapping.Wrap });
                }
                dp.Children.Add(textSlip);
            }
            contentHost.Children.Add(dp);
        }

        private void LoadImageBytes(byte[] pngBytes)
        {
            try
            {
                BitmapImage bmp = new BitmapImage();
                using (MemoryStream ms = new MemoryStream(pngBytes))
                {
                    bmp.BeginInit();
                    bmp.CacheOption = BitmapCacheOption.OnLoad;
                    bmp.StreamSource = ms;
                    bmp.EndInit();
                    bmp.Freeze();
                }
                if (receiptImage == null) receiptImage = new Image { Stretch = Stretch.Uniform };
                receiptImage.Source = bmp;
            }
            catch { }
        }

        public void SetReceiptBytes(byte[] pngBytes)
        {
            if (pngBytes == null || pngBytes.Length == 0) return;
            LoadImageBytes(pngBytes);
            if (Config.layout == "Receipt") Render(controller.CurrentSnapshot, controller.IsOnline);
        }

        private static string ShortName(string name)
        {
            if (string.IsNullOrEmpty(name)) return "Habit";
            return name.Length > 10 ? name.Substring(0, 10) : name;
        }

        private Button MakeChipBtn(string text, Brush bg, Brush fg)
        {
            return new Button
            {
                Content = text,
                FontSize = 10,
                FontWeight = FontWeights.SemiBold,
                Padding = new Thickness(6, 2, 6, 2),
                Margin = new Thickness(0, 0, 4, 2),
                Background = bg,
                Foreground = fg,
                BorderThickness = new Thickness(0),
                Cursor = Cursors.Hand
            };
        }
    }
}
