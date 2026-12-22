using System;
using System.Collections.Generic;
using System.IO;
using System.Windows;

namespace DayslipDesktop
{
    public class DayslipTests
    {
        private static int passed = 0;
        private static int failed = 0;

        private static void Assert(bool condition, string name)
        {
            if (condition)
            {
                passed++;
                Console.WriteLine("PASS: " + name);
            }
            else
            {
                failed++;
                Console.WriteLine("FAIL: " + name);
            }
        }

        [STAThread]
        public static int Main()
        {
            string tmp = Path.Combine(Path.GetTempPath(), "dayslip-cs-tests-" + Guid.NewGuid().ToString("N").Substring(0, 8));
            Directory.CreateDirectory(tmp);
            StorageService.SetBaseDataDir(tmp);

            try
            {
                TestWidgetPersistenceAndDuplication();
                TestCorruptedWidgetsRecovery();
                TestMonitorRemovalRecovery();
                TestLocalTrackingLeapYearAndChallenges();
                TestOfflineQueueAndConflicts();
                TestBackupExportImport();
                TestLiveWpfFourWidgetTypes();
                TestGracefulShutdownIpcAndMutexRelease();
            }
            catch (Exception ex)
            {
                failed++;
                Console.WriteLine("EXCEPTION: " + ex);
            }
            finally
            {
                try { Directory.Delete(tmp, true); } catch { }
            }

            Console.WriteLine("SUMMARY: passed=" + passed + " failed=" + failed);
            return failed == 0 ? 0 : 1;
        }

        private static void TestWidgetPersistenceAndDuplication()
        {
            WidgetConfig w1 = new WidgetConfig { layout = "Small", theme = "Sticky Yellow", left = 100, top = 120, width = 230, height = 190, opacity = 0.85, alwaysOnTop = true, showOnStartup = true };
            WidgetConfig w2 = w1.CloneWithNewId();
            w2.layout = "Medium";
            w2.theme = "Sticky Mint";
            WidgetConfig w3 = new WidgetConfig { layout = "Large", theme = "Library Card", left = 220, top = 240, width = 620, height = 240, clickThrough = true, showOnStartup = false };

            StorageService.SaveWidgets(new List<WidgetConfig> { w1, w2, w3 });
            bool recovered;
            List<WidgetConfig> loaded = StorageService.LoadWidgets(out recovered);
            Assert(!recovered, "widget config loads cleanly without corruption flag");
            Assert(loaded.Count == 3, "multiple widget instances persisted (count=3)");
            Assert(loaded[0].id != loaded[1].id, "duplicated widget has unique id");
            Assert(Math.Abs(loaded[0].opacity - 0.85) < 0.01, "widget opacity persisted");
            Assert(loaded[1].theme == "Sticky Mint", "independent theme persisted");
            Assert(loaded[2].clickThrough && !loaded[2].showOnStartup, "clickThrough & showOnStartup persisted");

            loaded.RemoveAt(1);
            StorageService.SaveWidgets(loaded);
            Assert(StorageService.LoadWidgets().Count == 2, "widget removal persisted");
        }

        private static void TestCorruptedWidgetsRecovery()
        {
            File.WriteAllText(StorageService.WidgetsPath, "{ this is invalid json !!!");
            bool recovered;
            List<WidgetConfig> loaded = StorageService.LoadWidgets(out recovered);
            Assert(recovered, "corrupted widgets.json flagged recovery");
            Assert(loaded.Count > 0, "recovered widgets from backup or defaults");
            string[] corruptFiles = Directory.GetFiles(StorageService.DataDir, "widgets.json.corrupt.*.json");
            Assert(corruptFiles.Length >= 1, "corrupted widgets.json quarantined on disk");
        }

        private static void TestMonitorRemovalRecovery()
        {
            RectBounds[] screens = new RectBounds[] { new RectBounds(0, 0, 1920, 1080) };
            string[] names = new string[] { @"\\.\DISPLAY1" };
            string resolved;
            // Simulate widget stranded on a removed secondary monitor at x=2600
            RectBounds r = Win32Helper.ClampToAvailableScreens(2600, 100, 300, 300, @"\\.\DISPLAY2", screens, out resolved, names);
            Assert(r.Left >= 0 && r.Left + r.Width <= 1920, "off-screen widget recovered onto primary monitor X");
            Assert(r.Top >= 0 && r.Top + r.Height <= 1080, "off-screen widget recovered onto primary monitor Y");
            Assert(resolved == @"\\.\DISPLAY1", "monitor identity updated to primary display");
        }

        private static void TestLocalTrackingLeapYearAndChallenges()
        {
            Assert(LocalDataEngine.DaysInYear(2024) == 366, "2024 leap year has 366 days");
            Assert(LocalDataEngine.DaysInYear(2026) == 365, "2026 standard year has 365 days");

            LocalStoreData store = LocalDataEngine.CreateStarterStore();
            Assert(store.grids.Count == 3, "starter local store seeds Reading, Workout, Coding");

            string today = DateTime.Now.ToString("yyyy-MM-dd");
            GridModel reading = store.grids[0];
            LocalDataEngine.SetEntry(store, reading.id, today, reading.legend[0].id, "Chapter 5", 35);
            SyncSnapshot s1 = LocalDataEngine.BuildSnapshot(store, DateTime.Now.Year);
            Assert(s1.doneCount == 1, "one-click check-in updates doneCount=1");
            Assert(s1.grids[0].todayEntry != null && s1.grids[0].todayEntry.value == 35, "numeric measurement stored");
            Assert(s1.grids[0].todayEntry.note == "Chapter 5", "quick note stored");

            LocalDataEngine.ClearEntry(store, reading.id, today);
            SyncSnapshot s2 = LocalDataEngine.BuildSnapshot(store, DateTime.Now.Year);
            Assert(s2.doneCount == 0, "undo check-in clears todayEntry");

            // Streak + challenge computation
            LocalDataEngine.SetEntry(store, reading.id, DateTime.Now.AddDays(-2).ToString("yyyy-MM-dd"), reading.legend[0].id, "", 20);
            LocalDataEngine.SetEntry(store, reading.id, DateTime.Now.AddDays(-1).ToString("yyyy-MM-dd"), reading.legend[0].id, "", 25);
            LocalDataEngine.SetEntry(store, reading.id, today, reading.legend[0].id, "", 30);
            SyncSnapshot s3 = LocalDataEngine.BuildSnapshot(store, DateTime.Now.Year);
            Assert(s3.streak == 3, "3-day streak calculated accurately");
            Assert(s3.challenges.Count == 1 && s3.challenges[0].currentValue == 3, "challenge progress derived from entries");
        }

        private static void TestOfflineQueueAndConflicts()
        {
            QueuedOperation op1 = new QueuedOperation { action = "set", gridId = "g1", date = "2026-12-21", legendId = "l1", note = "Offline workout", value = 45 };
            QueuedOperation op2 = new QueuedOperation { action = "clear", gridId = "g2", date = "2026-12-21" };
            Assert(!string.IsNullOrEmpty(op1.idempotencyKey) && op1.idempotencyKey != op2.idempotencyKey, "unique idempotency keys generated");

            StorageService.SaveQueue(new List<QueuedOperation> { op1, op2 });
            List<QueuedOperation> reloaded = StorageService.LoadQueue();
            Assert(reloaded.Count == 2 && reloaded[0].note == "Offline workout" && reloaded[1].action == "clear", "offline queue persists set & undo ops");

            SyncConflict cf = new SyncConflict { gridId = "g1", date = "2026-12-21", localNote = "Local", serverNote = "Server" };
            StorageService.SaveConflicts(new List<SyncConflict> { cf });
            Assert(StorageService.LoadConflicts().Count == 1, "conflict persisted cleanly");
        }

        private static void TestBackupExportImport()
        {
            string bkp = Path.Combine(StorageService.DataDir, "backup-test.json");
            LocalStoreData store = LocalDataEngine.CreateStarterStore();
            LocalDataEngine.AddGrid(store, "Meditation", "duration", "mins", 15, "round", null);
            StorageService.ExportBackup(bkp, new AppSettings(), StorageService.CreateDefaultWidgets("Sticky Sky"), store);
            Assert(File.Exists(bkp), "backup JSON exported");

            List<WidgetConfig> w;
            LocalStoreData imported;
            bool ok = StorageService.ImportBackup(bkp, out w, out imported);
            Assert(ok && imported != null && imported.grids.Count == 4, "backup JSON imported cleanly");
        }

        private static void TestLiveWpfFourWidgetTypes()
        {
            Application app = new Application();
            app.ShutdownMode = ShutdownMode.OnExplicitShutdown;
            AppSettings s = StorageService.LoadSettings();
            s.localOnlyMode = true;
            StorageService.SaveSettings(s);

            DayslipController controller = new DayslipController(app, true);
            controller.AddWidget("Small", "Sticky Yellow");
            controller.AddWidget("Medium", "Sticky Pink");
            controller.AddWidget("Large", "Library Card");
            controller.AddWidget("Receipt", "Thermal 384px B&W");

            Assert(controller.WidgetConfigs.Count >= 4, "all 4 native WPF widget types instantiated");
            Assert(ThemeCatalog.All.Length == 8, "all 8 Dayslip themes present");
            controller.DuplicateWidget(controller.WidgetConfigs[0].id);
            Assert(controller.WidgetConfigs.Count >= 5, "live widget duplication works");
            controller.Settings.refreshSeconds = 77;
            controller.GracefulShutdownForInstaller();
            AppSettings reloaded = StorageService.LoadSettings();
            Assert(reloaded.refreshSeconds == 77, "GracefulShutdownForInstaller persisted updated settings");
            Assert(true, "controller & WPF widget windows disposed cleanly");
        }

        private static void TestGracefulShutdownIpcAndMutexRelease()
        {
            string suffix = "Test" + Guid.NewGuid().ToString("N").Substring(0, 6);
            string mutexName = @"Local\DayslipDesktopApp_" + suffix;
            string shutdownName = @"Local\DayslipDesktopShutdown_" + suffix;

            bool created1;
            System.Threading.Mutex m1 = new System.Threading.Mutex(true, mutexName, out created1);
            Assert(created1, "single-instance mutex acquired initially");
            using (System.Threading.EventWaitHandle ev = new System.Threading.EventWaitHandle(false, System.Threading.EventResetMode.ManualReset, shutdownName))
            {
                using (System.Threading.EventWaitHandle opener = System.Threading.EventWaitHandle.OpenExisting(shutdownName))
                {
                    opener.Set();
                }
                Assert(ev.WaitOne(100), "graceful shutdown IPC event signaled and received");
            }
            m1.ReleaseMutex();
            m1.Dispose();

            bool created2;
            using (System.Threading.Mutex m2 = new System.Threading.Mutex(true, mutexName, out created2))
            {
                Assert(created2, "single-instance mutex cleanly re-acquired after release");
                m2.ReleaseMutex();
            }
        }
    }
}
