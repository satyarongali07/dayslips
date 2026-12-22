using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using WinForms = System.Windows.Forms;

namespace DayslipDesktop
{
    public class MainWindowView
    {
        private readonly DayslipController controller;

        public MainWindowView(DayslipController controller)
        {
            this.controller = controller;
        }

        public UIElement BuildLoginView(Action onSignedIn, Action onUseLocalFirst)
        {
            Brush ink = ThemeCatalog.ToBrush("#231F20");
            Brush muted = ThemeCatalog.ToBrush("#6E655E");
            Brush accent = ThemeCatalog.ToBrush("#C85A32");
            Brush outline = ThemeCatalog.ToBrush("#D6C9B6");

            Grid outer = new Grid { Margin = new Thickness(40) };
            Border card = new Border
            {
                Background = ThemeCatalog.ToBrush("#FFF3B0"),
                BorderBrush = ThemeCatalog.ToBrush("#E8D36B"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(3, 3, 14, 3),
                VerticalAlignment = VerticalAlignment.Center,
                MaxWidth = 480
            };

            StackPanel sp = new StackPanel();
            sp.Children.Add(new Border { Height = 20, Background = ThemeCatalog.ToBrush("#F6E284") });
            StackPanel body = new StackPanel { Margin = new Thickness(26, 20, 26, 24) };

            body.Children.Add(new TextBlock { Text = "DAYSLIP DESK", FontWeight = FontWeights.Bold, FontSize = 26, Foreground = ink });
            body.Children.Add(new TextBlock
            {
                Text = "Your year in squares. Your progress in print.\nSign in to sync across devices, or start immediately in Local-First mode.",
                FontSize = 12,
                Foreground = muted,
                TextWrapping = TextWrapping.Wrap,
                Margin = new Thickness(0, 4, 0, 16)
            });

            body.Children.Add(Label("Server URL", ink));
            TextBox tbUrl = Input("http://localhost:3000", outline);
            body.Children.Add(tbUrl);

            body.Children.Add(Label("Email", ink));
            TextBox tbEmail = Input("", outline);
            body.Children.Add(tbEmail);

            body.Children.Add(Label("Password", ink));
            PasswordBox tbPass = new PasswordBox { Padding = new Thickness(9, 7, 9, 7), Margin = new Thickness(0, 3, 0, 12), Background = Brushes.White, BorderBrush = outline };
            body.Children.Add(tbPass);

            TextBlock errLbl = new TextBlock { Foreground = ThemeCatalog.ToBrush("#A64420"), FontSize = 12, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 10) };
            body.Children.Add(errLbl);

            Button btnLogin = PrimaryBtn("Sign in & Sync Desk");
            btnLogin.Click += delegate
            {
                string url = tbUrl.Text.Trim().TrimEnd('/');
                string email = tbEmail.Text.Trim();
                string pass = tbPass.Password;
                if (string.IsNullOrEmpty(url) || string.IsNullOrEmpty(email) || string.IsNullOrEmpty(pass))
                {
                    errLbl.Text = "Please enter server URL, email, and password.";
                    return;
                }
                btnLogin.IsEnabled = false;
                errLbl.Text = "Signing in...";
                controller.LoginAsync(url, email, pass, delegate(string err)
                {
                    if (string.IsNullOrEmpty(err)) onSignedIn();
                    else
                    {
                        errLbl.Text = err;
                        btnLogin.IsEnabled = true;
                    }
                });
            };
            body.Children.Add(btnLogin);

            Button btnLocal = SecondaryBtn("Continue Offline (Local-First Mode)");
            btnLocal.Margin = new Thickness(0, 10, 0, 0);
            btnLocal.Click += delegate { onUseLocalFirst(); };
            body.Children.Add(btnLocal);

            body.Children.Add(new TextBlock
            {
                Text = "Tokens are encrypted with Windows DPAPI. Passwords are never saved locally.",
                FontSize = 10,
                Foreground = muted,
                HorizontalAlignment = HorizontalAlignment.Center,
                Margin = new Thickness(0, 12, 0, 0)
            });

            sp.Children.Add(body);
            card.Child = sp;
            outer.Children.Add(card);
            return outer;
        }

        public UIElement BuildShell(int activeTab, Action<int> onSelectTab)
        {
            Brush ink = ThemeCatalog.ToBrush("#231F20");
            Brush muted = ThemeCatalog.ToBrush("#6E655E");
            Brush accent = ThemeCatalog.ToBrush("#C85A32");
            Brush border = ThemeCatalog.ToBrush("#DFD5C5");

            DockPanel root = new DockPanel();

            // Left navigation rail (warm stationery sidebar)
            Border navRail = new Border
            {
                Width = 178,
                Background = ThemeCatalog.ToBrush("#EFE7DA"),
                BorderBrush = border,
                BorderThickness = new Thickness(0, 0, 1, 0),
                Padding = new Thickness(12, 16, 12, 16)
            };
            DockPanel.SetDock(navRail, Dock.Left);
            DockPanel navDock = new DockPanel();

            StackPanel brand = new StackPanel { Margin = new Thickness(6, 0, 6, 16) };
            brand.Children.Add(new TextBlock { Text = "DAYSLIP", FontWeight = FontWeights.Bold, FontSize = 20, Foreground = ink });
            brand.Children.Add(new TextBlock { Text = controller.IsLocalOnly ? "Local-First Desk" : "Desktop Desk", FontSize = 11, Foreground = muted });
            DockPanel.SetDock(brand, Dock.Top);
            navDock.Children.Add(brand);

            StackPanel statusBox = new StackPanel { Margin = new Thickness(4, 12, 4, 0) };
            DockPanel.SetDock(statusBox, Dock.Bottom);
            int qCount = StorageService.LoadQueue().Count;
            int cCount = StorageService.LoadConflicts().Count;
            string statusText = controller.IsLocalOnly ? "Local-First" : (controller.IsOnline ? "Online" : "Offline");
            if (qCount > 0) statusText += " (" + qCount + " pending)";
            if (cCount > 0) statusText += " · " + cCount + " conflict";
            statusBox.Children.Add(new TextBlock
            {
                Text = statusText,
                FontSize = 10,
                FontWeight = FontWeights.Bold,
                Foreground = cCount > 0 ? ThemeCatalog.ToBrush("#A64420") : (controller.IsOnline || controller.IsLocalOnly ? ThemeCatalog.ToBrush("#2A6E3F") : accent),
                TextWrapping = TextWrapping.Wrap,
                Margin = new Thickness(0, 0, 0, 6)
            });
            Button bSync = SecondaryBtn("Sync Now");
            bSync.Click += delegate { controller.TriggerSyncNow(); };
            statusBox.Children.Add(bSync);
            navDock.Children.Add(statusBox);

            StackPanel navItems = new StackPanel();
            string[] names = new string[] { "Home", "Trackers", "Challenges", "Receipts", "Widgets", "Settings" };
            for (int i = 0; i < names.Length; i++)
            {
                int idx = i;
                bool active = idx == activeTab;
                Button nb = new Button
                {
                    Content = names[i],
                    HorizontalContentAlignment = HorizontalAlignment.Left,
                    Padding = new Thickness(12, 9, 12, 9),
                    Margin = new Thickness(0, 0, 0, 4),
                    FontWeight = active ? FontWeights.Bold : FontWeights.SemiBold,
                    FontSize = 13,
                    Background = active ? accent : Brushes.Transparent,
                    Foreground = active ? Brushes.White : ink,
                    BorderThickness = new Thickness(0),
                    Cursor = Cursors.Hand
                };
                nb.Click += delegate { onSelectTab(idx); };
                navItems.Children.Add(nb);
            }
            navDock.Children.Add(navItems);
            navRail.Child = navDock;
            root.Children.Add(navRail);

            // Right content area
            ScrollViewer sv = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Padding = new Thickness(20, 16, 20, 20) };
            StackPanel content = new StackPanel();

            // Show conflict banner whenever unresolved sync conflicts exist
            List<SyncConflict> conflicts = StorageService.LoadConflicts();
            if (conflicts.Count > 0)
            {
                content.Children.Add(BuildConflictBanner(conflicts, ink, muted, border));
            }

            if (activeTab == 1) BuildTrackersTab(content, ink, muted, accent, border);
            else if (activeTab == 2) BuildChallengesTab(content, ink, muted, accent, border);
            else if (activeTab == 3) BuildReceiptsTab(content, ink, muted, accent, border);
            else if (activeTab == 4) BuildWidgetsTab(content, ink, muted, accent, border);
            else if (activeTab == 5) BuildSettingsTab(content, ink, muted, accent, border);
            else BuildHomeTab(content, ink, muted, accent, border);

            sv.Content = content;
            root.Children.Add(sv);
            return root;
        }

        private UIElement BuildConflictBanner(List<SyncConflict> conflicts, Brush ink, Brush muted, Brush border)
        {
            Border b = new Border { Background = ThemeCatalog.ToBrush("#FADCE4"), BorderBrush = ThemeCatalog.ToBrush("#E6B0BE"), BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(12), Margin = new Thickness(0, 0, 0, 12) };
            StackPanel sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = "Sync Conflicts Need Review (" + conflicts.Count + ")", FontWeight = FontWeights.Bold, FontSize = 12, Foreground = ink });
            foreach (SyncConflict c in conflicts)
            {
                SyncConflict cc = c;
                DockPanel row = new DockPanel { Margin = new Thickness(0, 6, 0, 0) };
                row.Children.Add(new TextBlock
                {
                    Text = cc.date + " · Local: \"" + cc.localNote + "\" vs Server: \"" + cc.serverNote + "\"",
                    FontSize = 11,
                    Foreground = ink,
                    TextWrapping = TextWrapping.Wrap
                });
                StackPanel btns = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
                Button bLocal = SecondaryBtn("Keep Local");
                bLocal.Margin = new Thickness(4, 0, 4, 0);
                bLocal.Click += delegate { controller.ResolveConflictKeepLocal(cc); };
                Button bServer = SecondaryBtn("Use Server");
                bServer.Click += delegate { controller.ResolveConflictUseServer(cc); };
                btns.Children.Add(bLocal);
                btns.Children.Add(bServer);
                DockPanel.SetDock(btns, Dock.Right);
                row.Children.Add(btns);
                sp.Children.Add(row);
            }
            b.Child = sp;
            return b;
        }

        // 1. HOME
        private void BuildHomeTab(StackPanel host, Brush ink, Brush muted, Brush accent, Brush border)
        {
            SyncSnapshot snap = controller.CurrentSnapshot;
            if (snap == null)
            {
                host.Children.Add(Card("Loading Desk", "Syncing your habits and squares...", ink, muted, border));
                return;
            }

            host.Children.Add(new TextBlock { Text = "Good day, " + (string.IsNullOrEmpty(snap.userName) ? "friend" : snap.userName), FontSize = 22, FontWeight = FontWeights.Bold, Foreground = ink });
            host.Children.Add(new TextBlock { Text = snap.todayIso + " · Day " + snap.dayOfYear + " of " + snap.daysInYear + " · " + snap.slipTitle, FontSize = 12, Foreground = muted, Margin = new Thickness(0, 2, 0, 14) });

            Border sumCard = new Border { Background = ThemeCatalog.ToBrush("#FFF3B0"), BorderBrush = ThemeCatalog.ToBrush("#E8D36B"), BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(12), Padding = new Thickness(16), Margin = new Thickness(0, 0, 0, 14) };
            StackPanel sumSp = new StackPanel();
            Grid sg = new Grid();
            for (int i = 0; i < 4; i++) sg.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            sg.Children.Add(StatCell(0, snap.completionPercent + "%", "TODAY (" + snap.doneCount + "/" + snap.totalGrids + ")", ink, muted));
            sg.Children.Add(StatCell(1, snap.streak + "d", "STREAK", accent, muted));
            sg.Children.Add(StatCell(2, snap.weeklyConsistency + "%", "WEEKLY", ink, muted));
            int yrPct = (int)Math.Round((snap.dayOfYear * 100.0) / Math.Max(1, snap.daysInYear));
            sg.Children.Add(StatCell(3, yrPct + "%", "YEAR PASSED", ink, muted));
            sumSp.Children.Add(sg);
            sumSp.Children.Add(new ProgressBar { Height = 6, Minimum = 0, Maximum = Math.Max(1, snap.xpForNextLevel), Value = snap.xpInLevel, Foreground = accent, Margin = new Thickness(0, 12, 0, 4) });
            sumSp.Children.Add(new TextBlock { Text = "Level " + snap.level + " · " + snap.totalXp + " XP (" + snap.xpInLevel + "/" + snap.xpForNextLevel + " to next)", FontSize = 10, Foreground = muted });
            sumCard.Child = sumSp;
            host.Children.Add(sumCard);

            WrapPanel quick = new WrapPanel { Margin = new Thickness(0, 0, 0, 14) };
            Button bEntry = PrimaryBtn("+ Quick Check-In"); bEntry.Margin = new Thickness(0, 0, 8, 6); bEntry.Click += delegate { controller.OpenQuickEntryDialog(); };
            Button bAddW = SecondaryBtn("Add Desktop Widget"); bAddW.Margin = new Thickness(0, 0, 8, 6); bAddW.Click += delegate { controller.ShowMainWindow(4); };
            Button bPrint = SecondaryBtn("Print Yesterday's Receipt"); bPrint.Margin = new Thickness(0, 0, 8, 6); bPrint.Click += delegate { controller.PrintReceipt("yesterday"); };
            Button bWeb = SecondaryBtn("Open Web Journal"); bWeb.Margin = new Thickness(0, 0, 8, 6); bWeb.Click += delegate { controller.OpenWebJournal(); };
            quick.Children.Add(bEntry); quick.Children.Add(bAddW); quick.Children.Add(bPrint); quick.Children.Add(bWeb);
            host.Children.Add(quick);

            host.Children.Add(SectionLabel("TODAY'S HABITS", muted));
            foreach (GridModel g in snap.grids)
            {
                host.Children.Add(BuildHabitCard(g, snap.todayIso, ink, muted, border));
            }

            if (snap.recentActivity.Count > 0)
            {
                host.Children.Add(SectionLabel("RECENT ACTIVITY", muted));
                Border actCard = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(12) };
                StackPanel asp = new StackPanel();
                int count = Math.Min(6, snap.recentActivity.Count);
                for (int i = 0; i < count; i++)
                {
                    ActivityItemModel a = snap.recentActivity[i];
                    StackPanel row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 2, 0, 2) };
                    row.Children.Add(new Border { Width = 10, Height = 10, CornerRadius = new CornerRadius(2), Background = ThemeCatalog.ToBrush(a.color), Margin = new Thickness(0, 0, 8, 0), VerticalAlignment = VerticalAlignment.Center });
                    row.Children.Add(new TextBlock { Text = a.date + " · " + a.gridName + " — " + a.label + (a.value.HasValue ? " (" + a.value.Value + " " + a.unit + ")" : ""), FontSize = 11, Foreground = ink });
                    asp.Children.Add(row);
                }
                actCard.Child = asp;
                host.Children.Add(actCard);
            }
        }

        // 2. TRACKERS
        private void BuildTrackersTab(StackPanel host, Brush ink, Brush muted, Brush accent, Brush border)
        {
            host.Children.Add(new TextBlock { Text = "Trackers & Annual Grids", FontSize = 20, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 10) });

            Border createCard = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(14), Margin = new Thickness(0, 0, 0, 14) };
            StackPanel csp = new StackPanel();
            csp.Children.Add(new TextBlock { Text = "Create New Habit Tracker", FontWeight = FontWeights.Bold, FontSize = 13, Foreground = ink, Margin = new Thickness(0, 0, 0, 8) });
            Grid fg = new Grid();
            fg.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(2, GridUnitType.Star) });
            fg.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            fg.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            TextBox tbName = new TextBox { Padding = new Thickness(6, 5, 6, 5), Margin = new Thickness(0, 0, 6, 0), ToolTip = "Habit name (e.g., Reading, Workout)" };
            TextBox tbUnit = new TextBox { Padding = new Thickness(6, 5, 6, 5), Margin = new Thickness(0, 0, 6, 0), ToolTip = "Optional unit (hrs, pages, mins)" };
            ComboBox cbShape = new ComboBox { Margin = new Thickness(0, 0, 0, 0) };
            cbShape.Items.Add("square"); cbShape.Items.Add("round"); cbShape.SelectedIndex = 0;
            Grid.SetColumn(tbName, 0); Grid.SetColumn(tbUnit, 1); Grid.SetColumn(cbShape, 2);
            fg.Children.Add(tbName); fg.Children.Add(tbUnit); fg.Children.Add(cbShape);
            csp.Children.Add(fg);

            Button bCreate = PrimaryBtn("+ Create Tracker");
            bCreate.HorizontalAlignment = HorizontalAlignment.Left;
            bCreate.Margin = new Thickness(0, 8, 0, 0);
            bCreate.Click += delegate
            {
                string nm = tbName.Text.Trim();
                if (string.IsNullOrEmpty(nm)) return;
                string unit = tbUnit.Text.Trim();
                string shape = Convert.ToString(cbShape.SelectedItem);
                controller.CreateHabitFull(nm, string.IsNullOrEmpty(unit) ? "completion" : "custom", unit, null, shape);
            };
            csp.Children.Add(bCreate);
            createCard.Child = csp;
            host.Children.Add(createCard);

            if (controller.CurrentSnapshot != null)
            {
                foreach (GridModel g in controller.CurrentSnapshot.grids)
                {
                    host.Children.Add(BuildHabitCard(g, controller.CurrentSnapshot.todayIso, ink, muted, border));
                }
            }
        }

        // 3. CHALLENGES
        private void BuildChallengesTab(StackPanel host, Brush ink, Brush muted, Brush accent, Brush border)
        {
            host.Children.Add(new TextBlock { Text = "Personal Challenges", FontSize = 20, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 10) });

            Border createCard = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(14), Margin = new Thickness(0, 0, 0, 14) };
            StackPanel csp = new StackPanel();
            csp.Children.Add(new TextBlock { Text = "Start a Challenge (+50 XP when completed)", FontWeight = FontWeights.Bold, FontSize = 13, Foreground = ink, Margin = new Thickness(0, 0, 0, 8) });
            WrapPanel wp = new WrapPanel();
            TextBox tbName = new TextBox { Width = 175, Padding = new Thickness(6, 5, 6, 5), Margin = new Thickness(0, 0, 6, 6), ToolTip = "Challenge name" };
            ComboBox cbMode = new ComboBox { Width = 90, Margin = new Thickness(0, 0, 6, 6) };
            cbMode.Items.Add("days"); cbMode.Items.Add("streak"); cbMode.Items.Add("sum"); cbMode.SelectedIndex = 0;
            TextBox tbTarget = new TextBox { Width = 62, Text = "30", Padding = new Thickness(6, 5, 6, 5), Margin = new Thickness(0, 0, 6, 6), ToolTip = "Target value" };
            TextBox tbUnit = new TextBox { Width = 68, Text = "days", Padding = new Thickness(6, 5, 6, 5), Margin = new Thickness(0, 0, 6, 6), ToolTip = "Unit" };
            wp.Children.Add(tbName); wp.Children.Add(cbMode); wp.Children.Add(tbTarget); wp.Children.Add(tbUnit);
            csp.Children.Add(wp);
            Button bAddCh = PrimaryBtn("+ Create Challenge");
            bAddCh.HorizontalAlignment = HorizontalAlignment.Left;
            bAddCh.Click += delegate
            {
                string nm = tbName.Text.Trim();
                double tgt;
                if (string.IsNullOrEmpty(nm) || !double.TryParse(tbTarget.Text.Trim(), out tgt) || tgt <= 0) return;
                controller.CreateChallenge(nm, Convert.ToString(cbMode.SelectedItem), tgt, tbUnit.Text.Trim(), "");
            };
            csp.Children.Add(bAddCh);
            createCard.Child = csp;
            host.Children.Add(createCard);

            if (controller.CurrentSnapshot != null)
            {
                foreach (ChallengeModel ch in controller.CurrentSnapshot.challenges)
                {
                    Border cc = new Border { Background = ThemeCatalog.ToBrush(ch.completed ? "#D8F3DC" : "#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(12), Margin = new Thickness(0, 0, 0, 8) };
                    StackPanel sp = new StackPanel();
                    DockPanel top = new DockPanel();
                    top.Children.Add(new TextBlock { Text = ch.name, FontWeight = FontWeights.Bold, FontSize = 13, Foreground = ink });
                    top.Children.Add(new TextBlock { Text = ch.completed ? "COMPLETED (+50 XP)" : ch.percent + "% · " + ch.daysRemaining + "d left", FontSize = 11, FontWeight = FontWeights.Bold, Foreground = ch.completed ? ThemeCatalog.ToBrush("#2A6E3F") : accent, HorizontalAlignment = HorizontalAlignment.Right });
                    sp.Children.Add(top);
                    sp.Children.Add(new ProgressBar { Height = 7, Minimum = 0, Maximum = 100, Value = Math.Min(100, ch.percent), Foreground = ch.completed ? ThemeCatalog.ToBrush("#2A6E3F") : accent, Margin = new Thickness(0, 6, 0, 4) });
                    sp.Children.Add(new TextBlock { Text = ch.currentValue + " / " + ch.targetValue + " " + ch.unit, FontSize = 11, Foreground = muted });
                    cc.Child = sp;
                    host.Children.Add(cc);
                }
            }
        }

        // 4. RECEIPTS
        private void BuildReceiptsTab(StackPanel host, Brush ink, Brush muted, Brush accent, Brush border)
        {
            SyncSnapshot snap = controller.CurrentSnapshot;
            host.Children.Add(new TextBlock { Text = "Receipts & Thermal Printing", FontSize = 20, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 10) });

            WrapPanel actions = new WrapPanel { Margin = new Thickness(0, 0, 0, 12) };
            Button bYest = PrimaryBtn("Print Yesterday (384px)"); bYest.Margin = new Thickness(0, 0, 8, 6); bYest.Click += delegate { controller.PrintReceipt("yesterday"); };
            Button bToday = SecondaryBtn("Print Today (384px)"); bToday.Margin = new Thickness(0, 0, 8, 6); bToday.Click += delegate { controller.PrintReceipt("today"); };
            Button bAddRecW = SecondaryBtn("+ Pin Receipt Widget"); bAddRecW.Margin = new Thickness(0, 0, 8, 6); bAddRecW.Click += delegate { controller.AddWidget("Receipt", controller.Settings.defaultWidgetTheme); };
            Button bOpenWeb = SecondaryBtn("Open Receipt Studio"); bOpenWeb.Margin = new Thickness(0, 0, 8, 6); bOpenWeb.Click += delegate { controller.OpenWebUrl("/journals/receipts"); };
            actions.Children.Add(bYest); actions.Children.Add(bToday); actions.Children.Add(bAddRecW); actions.Children.Add(bOpenWeb);
            host.Children.Add(actions);

            if (snap != null)
            {
                Border slip = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(6), Padding = new Thickness(20), MaxWidth = 400, HorizontalAlignment = HorizontalAlignment.Left };
                StackPanel sp = new StackPanel();
                sp.Children.Add(new TextBlock { Text = snap.slipTitleLine + "  No." + snap.slipNumber, FontFamily = new FontFamily("Consolas"), FontWeight = FontWeights.Bold, FontSize = 14, Foreground = ink, HorizontalAlignment = HorizontalAlignment.Center });
                sp.Children.Add(new TextBlock { Text = snap.todayIso + " · Day " + snap.dayOfYear + "/" + snap.daysInYear, FontFamily = new FontFamily("Consolas"), FontSize = 11, Foreground = muted, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 2, 0, 10) });
                sp.Children.Add(new Border { Height = 1, Background = border, Margin = new Thickness(0, 0, 0, 8) });
                foreach (GridModel g in snap.grids)
                {
                    string mark = g.todayEntry != null ? "[X] " : "[ ] ";
                    string val = (g.todayEntry != null && !string.IsNullOrEmpty(g.todayEntry.ValueText)) ? "  " + g.todayEntry.ValueText + " " + g.unit : "";
                    sp.Children.Add(new TextBlock { Text = mark + g.name + val, FontFamily = new FontFamily("Consolas"), FontSize = 12, Foreground = ink, Margin = new Thickness(0, 1, 0, 1) });
                }
                sp.Children.Add(new Border { Height = 1, Background = border, Margin = new Thickness(0, 8, 0, 8) });
                sp.Children.Add(new TextBlock { Text = "PROGRESS: " + snap.completionPercent + "%  |  STREAK: " + snap.streak + "d  |  LVL " + snap.level, FontFamily = new FontFamily("Consolas"), FontWeight = FontWeights.Bold, FontSize = 11, Foreground = ink });
                if (!string.IsNullOrEmpty(snap.slipQuote))
                {
                    sp.Children.Add(new TextBlock { Text = "\n\"" + snap.slipQuote + "\"\n— " + snap.slipAuthor, FontFamily = new FontFamily("Consolas"), FontSize = 10, Foreground = muted, TextWrapping = TextWrapping.Wrap });
                }
                slip.Child = sp;
                host.Children.Add(slip);
            }
        }

        // 5. WIDGET MANAGER
        private void BuildWidgetsTab(StackPanel host, Brush ink, Brush muted, Brush accent, Brush border)
        {
            host.Children.Add(new TextBlock { Text = "Desktop Widget Manager", FontSize = 20, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 4) });
            host.Children.Add(new TextBlock { Text = "Add multiple independent sticky-note widgets directly onto your Windows desktop wallpaper.", FontSize = 12, Foreground = muted, Margin = new Thickness(0, 0, 0, 12) });

            Border addCard = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(14), Margin = new Thickness(0, 0, 0, 12) };
            StackPanel asp = new StackPanel();
            WrapPanel row = new WrapPanel();
            ComboBox cbLayout = new ComboBox { Width = 115, Margin = new Thickness(0, 0, 8, 6) };
            foreach (string l in new string[] { "Small", "Medium", "Large", "Receipt" }) cbLayout.Items.Add(l);
            cbLayout.SelectedIndex = 1;
            ComboBox cbTheme = new ComboBox { Width = 155, Margin = new Thickness(0, 0, 8, 6) };
            foreach (ThemePalette p in ThemeCatalog.All) cbTheme.Items.Add(p.displayName);
            cbTheme.SelectedIndex = 0;
            Button bAdd = PrimaryBtn("+ Add Widget");
            bAdd.Margin = new Thickness(0, 0, 0, 6);
            bAdd.Click += delegate { controller.AddWidget(Convert.ToString(cbLayout.SelectedItem), Convert.ToString(cbTheme.SelectedItem)); };
            row.Children.Add(cbLayout); row.Children.Add(cbTheme); row.Children.Add(bAdd);
            asp.Children.Add(row);

            WrapPanel bulk = new WrapPanel { Margin = new Thickness(0, 6, 0, 0) };
            Button bShowAll = SecondaryBtn("Show All"); bShowAll.Margin = new Thickness(0, 0, 6, 4); bShowAll.Click += delegate { controller.SetAllWidgetsVisible(true); };
            Button bHideAll = SecondaryBtn("Hide All"); bHideAll.Margin = new Thickness(0, 0, 6, 4); bHideAll.Click += delegate { controller.SetAllWidgetsVisible(false); };
            Button bReset = SecondaryBtn("Reset Positions"); bReset.Margin = new Thickness(0, 0, 6, 4); bReset.Click += delegate { controller.ResetAllWidgetPositions(); };
            Button bDefaults = SecondaryBtn("Restore Default Layout"); bDefaults.Margin = new Thickness(0, 0, 6, 4); bDefaults.Click += delegate { controller.RestoreDefaultWidgets(); };
            Button bNoClick = SecondaryBtn("Disable All Click-Through"); bNoClick.Margin = new Thickness(0, 0, 6, 4); bNoClick.Click += delegate { controller.DisableAllClickThrough(); };
            bulk.Children.Add(bShowAll); bulk.Children.Add(bHideAll); bulk.Children.Add(bReset); bulk.Children.Add(bDefaults); bulk.Children.Add(bNoClick);
            asp.Children.Add(bulk);
            addCard.Child = asp;
            host.Children.Add(addCard);

            foreach (WidgetConfig cfg in controller.WidgetConfigs)
            {
                WidgetConfig cc = cfg;
                ThemePalette tp = ThemeCatalog.GetByName(cc.theme);
                Border wc = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(12), Margin = new Thickness(0, 0, 0, 8) };
                StackPanel wsp = new StackPanel();
                DockPanel head = new DockPanel();
                StackPanel swatchAndName = new StackPanel { Orientation = Orientation.Horizontal };
                swatchAndName.Children.Add(new Border { Width = 14, Height = 14, CornerRadius = new CornerRadius(3), Background = ThemeCatalog.ToBrush(tp.background), BorderBrush = ThemeCatalog.ToBrush(tp.border), BorderThickness = new Thickness(1), Margin = new Thickness(0, 0, 8, 0), VerticalAlignment = VerticalAlignment.Center });
                swatchAndName.Children.Add(new TextBlock { Text = cc.layout + " · " + cc.theme, FontWeight = FontWeights.Bold, FontSize = 13, Foreground = ink });
                head.Children.Add(swatchAndName);
                head.Children.Add(new TextBlock { Text = (cc.visible ? "Visible" : "Hidden") + " · " + ((int)(cc.opacity * 100)) + "% opacity · (" + (int)cc.left + ", " + (int)cc.top + ")", FontSize = 10, Foreground = muted, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Center });
                wsp.Children.Add(head);

                WrapPanel ctrls = new WrapPanel { Margin = new Thickness(0, 8, 0, 0) };
                Button bVis = SecondaryBtn(cc.visible ? "Hide" : "Show"); bVis.Margin = new Thickness(0, 0, 4, 4); bVis.Click += delegate { controller.ToggleWidgetVisible(cc.id); };
                Button bPin = SecondaryBtn(cc.alwaysOnTop ? "Unpin" : "Pin Top"); bPin.Margin = new Thickness(0, 0, 4, 4); bPin.Click += delegate { controller.ToggleWidgetPin(cc.id); };
                Button bCt = SecondaryBtn(cc.clickThrough ? "Click-Thru ON" : "Click-Thru"); bCt.Margin = new Thickness(0, 0, 4, 4); bCt.Click += delegate { controller.ToggleWidgetClickThrough(cc.id); };
                Button bDup = SecondaryBtn("Duplicate"); bDup.Margin = new Thickness(0, 0, 4, 4); bDup.Click += delegate { controller.DuplicateWidget(cc.id); };
                Button bDel = SecondaryBtn("Remove"); bDel.Margin = new Thickness(0, 0, 8, 4); bDel.Click += delegate { controller.RemoveWidget(cc.id); };

                Slider opSlider = new Slider { Width = 80, Minimum = 0.35, Maximum = 1.0, Value = cc.opacity, VerticalAlignment = VerticalAlignment.Center, ToolTip = "Widget opacity" };
                opSlider.ValueChanged += delegate { controller.SetWidgetOpacity(cc.id, opSlider.Value); };

                ctrls.Children.Add(bVis); ctrls.Children.Add(bPin); ctrls.Children.Add(bCt); ctrls.Children.Add(bDup); ctrls.Children.Add(bDel);
                ctrls.Children.Add(new TextBlock { Text = "Opacity:", FontSize = 10, Foreground = muted, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(4, 0, 4, 0) });
                ctrls.Children.Add(opSlider);
                wsp.Children.Add(ctrls);

                CheckBox cbStart = new CheckBox { Content = "Restore on Windows startup", IsChecked = cc.showOnStartup, FontSize = 11, Foreground = muted, Margin = new Thickness(0, 4, 0, 0) };
                cbStart.Checked += delegate { cc.showOnStartup = true; controller.SaveWidgets(); };
                cbStart.Unchecked += delegate { cc.showOnStartup = false; controller.SaveWidgets(); };
                wsp.Children.Add(cbStart);

                wc.Child = wsp;
                host.Children.Add(wc);
            }
        }

        // 6. SETTINGS
        private void BuildSettingsTab(StackPanel host, Brush ink, Brush muted, Brush accent, Brush border)
        {
            host.Children.Add(new TextBlock { Text = "Settings & Data", FontSize = 20, FontWeight = FontWeights.Bold, Foreground = ink, Margin = new Thickness(0, 0, 0, 12) });

            Border card = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(16), Margin = new Thickness(0, 0, 0, 12) };
            StackPanel sp = new StackPanel();

            CheckBox cbMin = new CheckBox { Content = "Minimize to system tray", IsChecked = controller.Settings.minimizeToTray, Foreground = ink, Margin = new Thickness(0, 0, 0, 6) };
            cbMin.Checked += delegate { controller.Settings.minimizeToTray = true; StorageService.SaveSettings(controller.Settings); };
            cbMin.Unchecked += delegate { controller.Settings.minimizeToTray = false; StorageService.SaveSettings(controller.Settings); };
            sp.Children.Add(cbMin);

            CheckBox cbClose = new CheckBox { Content = "Close main window to tray (keep widgets alive)", IsChecked = controller.Settings.closeToTray, Foreground = ink, Margin = new Thickness(0, 0, 0, 6) };
            cbClose.Checked += delegate { controller.Settings.closeToTray = true; StorageService.SaveSettings(controller.Settings); };
            cbClose.Unchecked += delegate { controller.Settings.closeToTray = false; StorageService.SaveSettings(controller.Settings); };
            sp.Children.Add(cbClose);

            CheckBox cbStartup = new CheckBox { Content = "Launch Dayslip automatically at Windows sign-in (background)", IsChecked = Win32Helper.IsStartupEnabled(), Foreground = ink, Margin = new Thickness(0, 0, 0, 10) };
            cbStartup.Checked += delegate { Win32Helper.SetStartupEnabled(true); controller.Settings.startWithWindows = true; StorageService.SaveSettings(controller.Settings); };
            cbStartup.Unchecked += delegate { Win32Helper.SetStartupEnabled(false); controller.Settings.startWithWindows = false; StorageService.SaveSettings(controller.Settings); };
            sp.Children.Add(cbStartup);

            sp.Children.Add(SectionLabel("NOTIFICATIONS", muted));
            CheckBox cbMile = new CheckBox { Content = "Notify on streak milestones (3, 7, 14, 30, 60, 100, 365 days)", IsChecked = controller.Settings.notifyMilestones, Foreground = ink, Margin = new Thickness(0, 0, 0, 4) };
            cbMile.Checked += delegate { controller.Settings.notifyMilestones = true; StorageService.SaveSettings(controller.Settings); };
            cbMile.Unchecked += delegate { controller.Settings.notifyMilestones = false; StorageService.SaveSettings(controller.Settings); };
            sp.Children.Add(cbMile);

            CheckBox cbCh = new CheckBox { Content = "Notify on challenge completion", IsChecked = controller.Settings.notifyChallenges, Foreground = ink, Margin = new Thickness(0, 0, 0, 4) };
            cbCh.Checked += delegate { controller.Settings.notifyChallenges = true; StorageService.SaveSettings(controller.Settings); };
            cbCh.Unchecked += delegate { controller.Settings.notifyChallenges = false; StorageService.SaveSettings(controller.Settings); };
            sp.Children.Add(cbCh);

            CheckBox cbRem = new CheckBox { Content = "Daily reminder notification (once per evening if incomplete)", IsChecked = controller.Settings.notifyReminders, Foreground = ink, Margin = new Thickness(0, 0, 0, 12) };
            cbRem.Checked += delegate { controller.Settings.notifyReminders = true; StorageService.SaveSettings(controller.Settings); };
            cbRem.Unchecked += delegate { controller.Settings.notifyReminders = false; StorageService.SaveSettings(controller.Settings); };
            sp.Children.Add(cbRem);

            sp.Children.Add(Label("Thermal Printer Inbox Directory", ink));
            TextBox tbInbox = Input(controller.Settings.thermalInboxDir, border);
            sp.Children.Add(tbInbox);
            Button bInbox = SecondaryBtn("Save Inbox Path"); bInbox.HorizontalAlignment = HorizontalAlignment.Left; bInbox.Margin = new Thickness(0, 0, 0, 12);
            bInbox.Click += delegate { controller.Settings.thermalInboxDir = tbInbox.Text.Trim(); StorageService.SaveSettings(controller.Settings); MessageBox.Show("Thermal inbox path saved.", "Dayslip"); };
            sp.Children.Add(bInbox);

            sp.Children.Add(SectionLabel("BACKUP & ACCOUNT", muted));
            WrapPanel tools = new WrapPanel { Margin = new Thickness(0, 4, 0, 8) };
            Button bExport = SecondaryBtn("Export Backup JSON"); bExport.Margin = new Thickness(0, 0, 6, 4);
            bExport.Click += delegate
            {
                WinForms.SaveFileDialog sfd = new WinForms.SaveFileDialog { Filter = "JSON Files (*.json)|*.json", FileName = "dayslip-backup-" + DateTime.Now.ToString("yyyyMMdd") + ".json" };
                if (sfd.ShowDialog() == WinForms.DialogResult.OK)
                {
                    StorageService.ExportBackup(sfd.FileName, controller.Settings, controller.WidgetConfigs, controller.LocalStore);
                    MessageBox.Show("Backup exported to:\n" + sfd.FileName, "Dayslip Backup");
                }
            };
            Button bImport = SecondaryBtn("Import Backup JSON"); bImport.Margin = new Thickness(0, 0, 6, 4);
            bImport.Click += delegate
            {
                WinForms.OpenFileDialog ofd = new WinForms.OpenFileDialog { Filter = "JSON Files (*.json)|*.json" };
                if (ofd.ShowDialog() == WinForms.DialogResult.OK)
                {
                    controller.ImportBackupFromFile(ofd.FileName);
                }
            };
            Button bUpdate = PrimaryBtn("Check for Updates"); bUpdate.Margin = new Thickness(0, 0, 6, 4);
            bUpdate.Click += delegate { controller.CheckForUpdatesWithDialog(); };
            Button bSignOut = SecondaryBtn(controller.IsLocalOnly ? "Connect Server Account" : "Sign Out"); bSignOut.Margin = new Thickness(0, 0, 6, 4);
            bSignOut.Click += delegate { controller.SignOut(); };
            tools.Children.Add(bExport); tools.Children.Add(bImport); tools.Children.Add(bUpdate); tools.Children.Add(bSignOut);
            sp.Children.Add(tools);

            sp.Children.Add(new TextBlock
            {
                Text = "Version: Dayslip v1.0.0  ·  Data folder: " + StorageService.DataDir,
                FontSize = 10,
                Foreground = muted,
                Margin = new Thickness(0, 6, 0, 0),
                TextWrapping = TextWrapping.Wrap
            });

            card.Child = sp;
            host.Children.Add(card);
        }

        private Border BuildHabitCard(GridModel g, string todayIso, Brush ink, Brush muted, Brush border)
        {
            GridModel cg = g;
            bool done = g.todayEntry != null;
            Border gc = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(12, 9, 12, 9), Margin = new Thickness(0, 0, 0, 8) };
            StackPanel gsp = new StackPanel();
            DockPanel gTop = new DockPanel();
            gTop.Children.Add(new TextBlock { Text = g.name + (string.IsNullOrEmpty(g.unit) ? "" : " (" + g.unit + ")"), FontWeight = FontWeights.Bold, FontSize = 13, Foreground = ink });
            StackPanel right = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            right.Children.Add(new TextBlock { Text = done ? "Done" : "Pending", FontSize = 11, FontWeight = FontWeights.SemiBold, Foreground = done ? ThemeCatalog.ToBrush("#2A6E3F") : muted, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 8, 0) });
            if (done)
            {
                Button bUndo = SecondaryBtn("Undo");
                bUndo.Padding = new Thickness(6, 2, 6, 2);
                bUndo.Click += delegate { controller.UndoCheckIn(cg.id, todayIso); };
                right.Children.Add(bUndo);
            }
            gTop.Children.Add(right);
            gsp.Children.Add(gTop);

            Grid vr = new Grid { Margin = new Thickness(0, 6, 0, 6) };
            vr.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(82) });
            vr.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            TextBox valBox = new TextBox { Text = done ? g.todayEntry.ValueText : "", FontSize = 11, Padding = new Thickness(5, 3, 5, 3), Margin = new Thickness(0, 0, 6, 0), ToolTip = string.IsNullOrEmpty(g.unit) ? "Optional value" : g.unit };
            TextBox noteBox = new TextBox { Text = done ? g.todayEntry.note : "", FontSize = 11, Padding = new Thickness(5, 3, 5, 3), ToolTip = "Optional note" };
            Grid.SetColumn(valBox, 0); Grid.SetColumn(noteBox, 1);
            vr.Children.Add(valBox); vr.Children.Add(noteBox);
            gsp.Children.Add(vr);

            WrapPanel sws = new WrapPanel();
            foreach (LegendItemModel li in g.legend)
            {
                LegendItemModel cli = li;
                bool sel = done && g.todayEntry.legendId == li.id;
                Button b = new Button { Content = li.label, FontSize = 11, Padding = new Thickness(9, 4, 9, 4), Margin = new Thickness(0, 0, 6, 4), Background = ThemeCatalog.ToBrush(li.color), Foreground = ink, BorderBrush = sel ? ink : border, BorderThickness = new Thickness(sel ? 2 : 1), Cursor = Cursors.Hand };
                b.Click += delegate
                {
                    double? pv = null; double dv;
                    if (double.TryParse(valBox.Text.Trim(), out dv) && dv >= 0) pv = dv;
                    controller.RecordCheckIn(cg.id, todayIso, cli.id, noteBox.Text.Trim(), pv);
                };
                sws.Children.Add(b);
            }
            gsp.Children.Add(sws);
            gc.Child = gsp;
            return gc;
        }

        private static TextBlock Label(string t, Brush fg) { return new TextBlock { Text = t, FontSize = 11, FontWeight = FontWeights.SemiBold, Foreground = fg }; }
        private static TextBlock SectionLabel(string t, Brush fg) { return new TextBlock { Text = t, FontSize = 10, FontWeight = FontWeights.Bold, Foreground = fg, Margin = new Thickness(2, 10, 0, 5) }; }
        private static TextBox Input(string val, Brush border) { return new TextBox { Text = val, Padding = new Thickness(9, 7, 9, 7), Margin = new Thickness(0, 3, 0, 10), Background = Brushes.White, BorderBrush = border }; }
        private static Button PrimaryBtn(string t) { return new Button { Content = t, Padding = new Thickness(14, 7, 14, 7), Background = ThemeCatalog.ToBrush("#C85A32"), Foreground = Brushes.White, BorderBrush = ThemeCatalog.ToBrush("#C85A32"), FontWeight = FontWeights.SemiBold, FontSize = 12, Cursor = Cursors.Hand }; }
        private static Button SecondaryBtn(string t) { return new Button { Content = t, Padding = new Thickness(10, 6, 10, 6), Background = ThemeCatalog.ToBrush("#FFFDF8"), Foreground = ThemeCatalog.ToBrush("#231F20"), BorderBrush = ThemeCatalog.ToBrush("#DFD5C5"), FontSize = 11, FontWeight = FontWeights.SemiBold, Cursor = Cursors.Hand }; }
        private static Border Card(string title, string body, Brush ink, Brush muted, Brush border)
        {
            Border b = new Border { Background = ThemeCatalog.ToBrush("#FFFDF8"), BorderBrush = border, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(16) };
            StackPanel sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = title, FontWeight = FontWeights.Bold, FontSize = 14, Foreground = ink });
            sp.Children.Add(new TextBlock { Text = body, FontSize = 12, Foreground = muted, Margin = new Thickness(0, 4, 0, 0) });
            b.Child = sp;
            return b;
        }
        private static UIElement StatCell(int col, string big, string cap, Brush bigC, Brush capC)
        {
            StackPanel sp = new StackPanel();
            Grid.SetColumn(sp, col);
            sp.Children.Add(new TextBlock { Text = big, FontSize = 22, FontWeight = FontWeights.Bold, Foreground = bigC, HorizontalAlignment = HorizontalAlignment.Center });
            sp.Children.Add(new TextBlock { Text = cap, FontSize = 9, FontWeight = FontWeights.Bold, Foreground = capC, HorizontalAlignment = HorizontalAlignment.Center });
            return sp;
        }
    }
}
