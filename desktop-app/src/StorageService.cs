using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace DayslipDesktop
{
    public static class StorageService
    {
        private static string customBaseDir;

        public static void SetBaseDataDir(string dir)
        {
            customBaseDir = dir;
            if (!string.IsNullOrWhiteSpace(dir))
            {
                Directory.CreateDirectory(dir);
            }
        }

        public static string DataDir
        {
            get
            {
                string dir = customBaseDir;
                if (string.IsNullOrWhiteSpace(dir))
                {
                    string envDir = Environment.GetEnvironmentVariable("DAYSLIP_DATA_DIR");
                    if (!string.IsNullOrWhiteSpace(envDir))
                        dir = envDir;
                    else
                        dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Dayslip");
                }
                Directory.CreateDirectory(dir);
                return dir;
            }
        }

        public static string CacheDir
        {
            get
            {
                string dir = Path.Combine(DataDir, "cache");
                Directory.CreateDirectory(dir);
                return dir;
            }
        }

        private static string SessionPath { get { return Path.Combine(DataDir, "session.dat"); } }
        private static string SettingsPath { get { return Path.Combine(DataDir, "settings.json"); } }
        public static string WidgetsPath { get { return Path.Combine(DataDir, "widgets.json"); } }
        private static string SyncCachePath { get { return Path.Combine(CacheDir, "sync.json"); } }
        private static string QueuePath { get { return Path.Combine(DataDir, "offline-queue.json"); } }
        private static string ConflictsPath { get { return Path.Combine(DataDir, "conflicts.json"); } }
        private static string LocalStorePath { get { return Path.Combine(DataDir, "local-store.json"); } }

        public static string ReceiptCachePath(string key)
        {
            return Path.Combine(CacheDir, "receipt_" + SanitizeKey(key) + ".png");
        }

        public static string ReceiptEtagPath(string key)
        {
            return Path.Combine(CacheDir, "receipt_" + SanitizeKey(key) + ".etag");
        }

        private static string SanitizeKey(string key)
        {
            if (string.IsNullOrEmpty(key)) return "default";
            StringBuilder sb = new StringBuilder();
            foreach (char c in key)
            {
                if (char.IsLetterOrDigit(c) || c == '_' || c == '-') sb.Append(c);
                else sb.Append('_');
            }
            return sb.ToString();
        }

        public static void AtomicWriteText(string targetPath, string content)
        {
            string dir = Path.GetDirectoryName(targetPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            string tmp = targetPath + ".tmp";
            string bak = targetPath + ".bak";
            File.WriteAllText(tmp, content, Encoding.UTF8);
            if (File.Exists(targetPath))
            {
                try { File.Copy(targetPath, bak, true); } catch { }
            }
            if (File.Exists(targetPath))
            {
                try
                {
                    File.Replace(tmp, targetPath, null);
                    return;
                }
                catch { }
            }
            File.Copy(tmp, targetPath, true);
            try { File.Delete(tmp); } catch { }
        }

        private static string ReadJsonWithRecovery(string path, out bool recoveredFromCorruption)
        {
            recoveredFromCorruption = false;
            if (File.Exists(path))
            {
                string raw = File.ReadAllText(path, Encoding.UTF8);
                try
                {
                    JsonHelper.Deserialize(raw);
                    return raw;
                }
                catch
                {
                    // Quarantine corrupt file so we never silently lose user data
                    recoveredFromCorruption = true;
                    string quarantine = path + ".corrupt." + DateTime.Now.ToString("yyyyMMddHHmmss") + ".json";
                    try { File.Copy(path, quarantine, true); } catch { }
                }
            }

            string bak = path + ".bak";
            if (File.Exists(bak))
            {
                try
                {
                    string rawBak = File.ReadAllText(bak, Encoding.UTF8);
                    JsonHelper.Deserialize(rawBak);
                    recoveredFromCorruption = true;
                    return rawBak;
                }
                catch { }
            }
            return null;
        }

        // --- Session (DPAPI encrypted) ---

        public static void SaveSession(SessionData s)
        {
            string json = JsonHelper.Serialize(new Dictionary<string, object>
            {
                { "serverUrl", s.serverUrl ?? "http://localhost:3000" },
                { "token", s.token ?? "" },
                { "expiresAt", s.expiresAt ?? "" },
                { "userId", s.userId ?? "" },
                { "userName", s.userName ?? "" },
                { "slipTitle", s.slipTitle ?? "" }
            });
            byte[] plain = Encoding.UTF8.GetBytes(json);
            byte[] encrypted = ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser);
            string tmp = SessionPath + ".tmp";
            File.WriteAllBytes(tmp, encrypted);
            File.Copy(tmp, SessionPath, true);
            try { File.Delete(tmp); } catch { }
        }

        public static SessionData LoadSession()
        {
            try
            {
                if (!File.Exists(SessionPath)) return null;
                byte[] encrypted = File.ReadAllBytes(SessionPath);
                byte[] plain = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
                Dictionary<string, object> d = JsonHelper.AsDict(JsonHelper.Deserialize(Encoding.UTF8.GetString(plain)));
                if (d == null) return null;
                SessionData s = new SessionData();
                s.serverUrl = JsonHelper.AsString(d, "serverUrl", "http://localhost:3000");
                s.token = JsonHelper.AsString(d, "token", "");
                s.expiresAt = JsonHelper.AsString(d, "expiresAt", "");
                s.userId = JsonHelper.AsString(d, "userId", "");
                s.userName = JsonHelper.AsString(d, "userName", "");
                s.slipTitle = JsonHelper.AsString(d, "slipTitle", "Dayslip");
                if (string.IsNullOrEmpty(s.token)) return null;
                return s;
            }
            catch
            {
                return null;
            }
        }

        public static void ClearSession()
        {
            try { if (File.Exists(SessionPath)) File.Delete(SessionPath); } catch { }
        }

        // --- Settings ---

        public static void SaveSettings(AppSettings s)
        {
            Dictionary<string, object> d = new Dictionary<string, object>
            {
                { "minimizeToTray", s.minimizeToTray },
                { "closeToTray", s.closeToTray },
                { "startWithWindows", s.startWithWindows },
                { "refreshSeconds", Math.Max(15, s.refreshSeconds) },
                { "thermalInboxDir", s.thermalInboxDir ?? "" },
                { "defaultWidgetTheme", s.defaultWidgetTheme ?? "Sticky Yellow" },
                { "defaultWidgetOpacity", Math.Max(0.35, Math.Min(1.0, s.defaultWidgetOpacity)) },
                { "notifyReminders", s.notifyReminders },
                { "reminderHour", Math.Max(0, Math.Min(23, s.reminderHour)) },
                { "notifyMilestones", s.notifyMilestones },
                { "notifyChallenges", s.notifyChallenges },
                { "notifyDailySummary", s.notifyDailySummary },
                { "localOnlyMode", s.localOnlyMode },
                { "lastReminderDate", s.lastReminderDate ?? "" },
                { "lastSummaryDate", s.lastSummaryDate ?? "" },
                { "lastKnownStreakMilestone", s.lastKnownStreakMilestone },
                { "notifiedChallengeIds", s.notifiedChallengeIds ?? new List<string>() }
            };
            AtomicWriteText(SettingsPath, JsonHelper.Serialize(d));
        }

        public static AppSettings LoadSettings()
        {
            AppSettings s = new AppSettings();
            try
            {
                bool corrupt;
                string raw = ReadJsonWithRecovery(SettingsPath, out corrupt);
                if (string.IsNullOrEmpty(raw)) return s;
                Dictionary<string, object> d = JsonHelper.AsDict(JsonHelper.Deserialize(raw));
                if (d == null) return s;
                s.minimizeToTray = JsonHelper.AsBool(d, "minimizeToTray", true);
                s.closeToTray = JsonHelper.AsBool(d, "closeToTray", true);
                s.startWithWindows = JsonHelper.AsBool(d, "startWithWindows", false);
                s.refreshSeconds = Math.Max(15, JsonHelper.AsInt(d, "refreshSeconds", 60));
                string inbox = JsonHelper.AsString(d, "thermalInboxDir", s.thermalInboxDir);
                if (!string.IsNullOrWhiteSpace(inbox)) s.thermalInboxDir = inbox;
                s.defaultWidgetTheme = JsonHelper.AsString(d, "defaultWidgetTheme", "Sticky Yellow");
                s.defaultWidgetOpacity = Math.Max(0.35, Math.Min(1.0, JsonHelper.AsDouble(d, "defaultWidgetOpacity", 1.0)));
                s.notifyReminders = JsonHelper.AsBool(d, "notifyReminders", false);
                s.reminderHour = Math.Max(0, Math.Min(23, JsonHelper.AsInt(d, "reminderHour", 20)));
                s.notifyMilestones = JsonHelper.AsBool(d, "notifyMilestones", true);
                s.notifyChallenges = JsonHelper.AsBool(d, "notifyChallenges", true);
                s.notifyDailySummary = JsonHelper.AsBool(d, "notifyDailySummary", false);
                s.localOnlyMode = JsonHelper.AsBool(d, "localOnlyMode", false);
                s.lastReminderDate = JsonHelper.AsString(d, "lastReminderDate", "");
                s.lastSummaryDate = JsonHelper.AsString(d, "lastSummaryDate", "");
                s.lastKnownStreakMilestone = JsonHelper.AsInt(d, "lastKnownStreakMilestone", 0);
                s.notifiedChallengeIds = new List<string>();
                if (d.ContainsKey("notifiedChallengeIds"))
                {
                    foreach (object item in JsonHelper.AsList(d["notifiedChallengeIds"]))
                    {
                        if (item != null) s.notifiedChallengeIds.Add(Convert.ToString(item));
                    }
                }
            }
            catch { }
            return s;
        }

        // --- Widgets ---

        public static List<WidgetConfig> CreateDefaultWidgets(string defaultTheme)
        {
            List<WidgetConfig> list = new List<WidgetConfig>();
            string theme = string.IsNullOrWhiteSpace(defaultTheme) ? "Sticky Yellow" : defaultTheme;
            double right = 1200;
            try { right = System.Windows.SystemParameters.WorkArea.Right; } catch { }

            WidgetConfig med = new WidgetConfig();
            med.layout = "Medium";
            med.theme = theme;
            med.left = Math.Max(40, right - 320);
            med.top = 48;
            med.width = 296;
            med.height = 360;
            med.alwaysOnTop = true;
            med.visible = true;
            med.showOnStartup = true;
            list.Add(med);
            return list;
        }

        public static List<Dictionary<string, object>> SerializeWidgets(List<WidgetConfig> widgets)
        {
            List<Dictionary<string, object>> arr = new List<Dictionary<string, object>>();
            if (widgets == null) return arr;
            foreach (WidgetConfig w in widgets)
            {
                arr.Add(new Dictionary<string, object>
                {
                    { "id", w.id },
                    { "layout", w.layout },
                    { "theme", w.theme },
                    { "left", w.left },
                    { "top", w.top },
                    { "width", w.width },
                    { "height", w.height },
                    { "monitorDevice", w.monitorDevice ?? "" },
                    { "opacity", Math.Max(0.35, Math.Min(1.0, w.opacity)) },
                    { "alwaysOnTop", w.alwaysOnTop },
                    { "clickThrough", w.clickThrough },
                    { "visible", w.visible },
                    { "showOnStartup", w.showOnStartup },
                    { "gridId", w.gridId ?? "" },
                    { "selectedYear", w.selectedYear > 0 ? w.selectedYear : DateTime.Now.Year },
                    { "filterMode", w.filterMode ?? "All" },
                    { "receiptDateMode", w.receiptDateMode ?? "yesterday" }
                });
            }
            return arr;
        }

        public static void SaveWidgets(List<WidgetConfig> widgets)
        {
            AtomicWriteText(WidgetsPath, JsonHelper.Serialize(SerializeWidgets(widgets)));
        }

        public static List<WidgetConfig> LoadWidgets()
        {
            bool recovered;
            return LoadWidgets(out recovered);
        }

        public static List<WidgetConfig> LoadWidgets(out bool recoveredFromCorruption)
        {
            recoveredFromCorruption = false;
            List<WidgetConfig> list = new List<WidgetConfig>();
            try
            {
                string raw = ReadJsonWithRecovery(WidgetsPath, out recoveredFromCorruption);
                if (string.IsNullOrEmpty(raw))
                {
                    return CreateDefaultWidgets("Sticky Yellow");
                }
                List<object> arr = JsonHelper.AsList(JsonHelper.Deserialize(raw));
                foreach (object item in arr)
                {
                    Dictionary<string, object> d = JsonHelper.AsDict(item);
                    if (d == null) continue;
                    WidgetConfig wc = new WidgetConfig();
                    wc.id = JsonHelper.AsString(d, "id", Guid.NewGuid().ToString("N").Substring(0, 8));
                    wc.layout = JsonHelper.AsString(d, "layout", "Medium");
                    wc.theme = JsonHelper.AsString(d, "theme", "Sticky Yellow");
                    wc.left = JsonHelper.AsDouble(d, "left", 80);
                    wc.top = JsonHelper.AsDouble(d, "top", 80);
                    wc.width = Math.Max(180, JsonHelper.AsDouble(d, "width", 296));
                    wc.height = Math.Max(130, JsonHelper.AsDouble(d, "height", 360));
                    wc.monitorDevice = JsonHelper.AsString(d, "monitorDevice", "");
                    wc.opacity = Math.Max(0.35, Math.Min(1.0, JsonHelper.AsDouble(d, "opacity", 1.0)));
                    wc.alwaysOnTop = JsonHelper.AsBool(d, "alwaysOnTop", true);
                    wc.clickThrough = JsonHelper.AsBool(d, "clickThrough", false);
                    wc.visible = JsonHelper.AsBool(d, "visible", true);
                    wc.showOnStartup = JsonHelper.AsBool(d, "showOnStartup", true);
                    wc.gridId = JsonHelper.AsString(d, "gridId", "");
                    wc.selectedYear = JsonHelper.AsInt(d, "selectedYear", DateTime.Now.Year);
                    wc.filterMode = JsonHelper.AsString(d, "filterMode", "All");
                    wc.receiptDateMode = JsonHelper.AsString(d, "receiptDateMode", "yesterday");
                    list.Add(wc);
                }
                if (list.Count == 0 && recoveredFromCorruption)
                {
                    return CreateDefaultWidgets("Sticky Yellow");
                }
                return list;
            }
            catch
            {
                recoveredFromCorruption = true;
                return CreateDefaultWidgets("Sticky Yellow");
            }
        }

        // --- Sync Cache ---

        public static void SaveSyncCache(string rawJson)
        {
            try { AtomicWriteText(SyncCachePath, rawJson); } catch { }
        }

        public static string LoadSyncCache()
        {
            try
            {
                bool corrupt;
                return ReadJsonWithRecovery(SyncCachePath, out corrupt);
            }
            catch { return null; }
        }

        // --- Receipt Cache + ETag ---

        public static string LoadReceiptEtag(string key)
        {
            try
            {
                string p = ReceiptEtagPath(key);
                if (File.Exists(p)) return File.ReadAllText(p, Encoding.UTF8).Trim();
            }
            catch { }
            return null;
        }

        public static void SaveReceiptCache(string key, byte[] pngBytes, string etag)
        {
            try
            {
                File.WriteAllBytes(ReceiptCachePath(key), pngBytes);
                if (!string.IsNullOrEmpty(etag)) File.WriteAllText(ReceiptEtagPath(key), etag, Encoding.UTF8);
            }
            catch { }
        }

        public static byte[] LoadReceiptCache(string key)
        {
            try
            {
                string p = ReceiptCachePath(key);
                if (File.Exists(p)) return File.ReadAllBytes(p);
            }
            catch { }
            return null;
        }

        // --- Offline Queue ---

        public static List<QueuedOperation> LoadQueue()
        {
            List<QueuedOperation> q = new List<QueuedOperation>();
            try
            {
                bool corrupt;
                string raw = ReadJsonWithRecovery(QueuePath, out corrupt);
                if (string.IsNullOrEmpty(raw)) return q;
                foreach (object o in JsonHelper.AsList(JsonHelper.Deserialize(raw)))
                {
                    Dictionary<string, object> d = JsonHelper.AsDict(o);
                    if (d == null) continue;
                    QueuedOperation op = new QueuedOperation();
                    op.idempotencyKey = JsonHelper.AsString(d, "idempotencyKey", Guid.NewGuid().ToString("N"));
                    op.action = JsonHelper.AsString(d, "action", "set");
                    op.gridId = JsonHelper.AsString(d, "gridId", "");
                    op.date = JsonHelper.AsString(d, "date", "");
                    op.legendId = JsonHelper.AsString(d, "legendId", "");
                    op.note = JsonHelper.AsString(d, "note", "");
                    op.value = JsonHelper.AsNullableDouble(d, "value");
                    op.baseUpdatedAt = d.ContainsKey("baseUpdatedAt") && d["baseUpdatedAt"] != null ? Convert.ToString(d["baseUpdatedAt"]) : null;
                    op.force = JsonHelper.AsBool(d, "force", false);
                    op.createdAt = JsonHelper.AsString(d, "createdAt", DateTime.UtcNow.ToString("o"));
                    if (!string.IsNullOrEmpty(op.gridId) && !string.IsNullOrEmpty(op.date))
                        q.Add(op);
                }
            }
            catch { }
            return q;
        }

        public static void SaveQueue(List<QueuedOperation> q)
        {
            List<Dictionary<string, object>> arr = new List<Dictionary<string, object>>();
            foreach (QueuedOperation op in q)
            {
                arr.Add(new Dictionary<string, object>
                {
                    { "idempotencyKey", op.idempotencyKey },
                    { "action", op.action ?? "set" },
                    { "gridId", op.gridId },
                    { "date", op.date },
                    { "legendId", op.legendId ?? "" },
                    { "note", op.note ?? "" },
                    { "value", op.value },
                    { "baseUpdatedAt", op.baseUpdatedAt },
                    { "force", op.force },
                    { "createdAt", op.createdAt ?? "" }
                });
            }
            AtomicWriteText(QueuePath, JsonHelper.Serialize(arr));
        }

        // --- Sync Conflicts ---

        public static List<SyncConflict> LoadConflicts()
        {
            List<SyncConflict> list = new List<SyncConflict>();
            try
            {
                bool corrupt;
                string raw = ReadJsonWithRecovery(ConflictsPath, out corrupt);
                if (string.IsNullOrEmpty(raw)) return list;
                foreach (object o in JsonHelper.AsList(JsonHelper.Deserialize(raw)))
                {
                    Dictionary<string, object> d = JsonHelper.AsDict(o);
                    if (d == null) continue;
                    SyncConflict c = new SyncConflict();
                    c.idempotencyKey = JsonHelper.AsString(d, "idempotencyKey", "");
                    c.gridId = JsonHelper.AsString(d, "gridId", "");
                    c.date = JsonHelper.AsString(d, "date", "");
                    c.action = JsonHelper.AsString(d, "action", "set");
                    c.localLegendId = JsonHelper.AsString(d, "localLegendId", "");
                    c.localNote = JsonHelper.AsString(d, "localNote", "");
                    c.localValue = JsonHelper.AsNullableDouble(d, "localValue");
                    c.serverLegendId = JsonHelper.AsString(d, "serverLegendId", "");
                    c.serverNote = JsonHelper.AsString(d, "serverNote", "");
                    c.serverValue = JsonHelper.AsNullableDouble(d, "serverValue");
                    c.serverUpdatedAt = JsonHelper.AsString(d, "serverUpdatedAt", "");
                    c.detectedAt = JsonHelper.AsString(d, "detectedAt", "");
                    list.Add(c);
                }
            }
            catch { }
            return list;
        }

        public static void SaveConflicts(List<SyncConflict> conflicts)
        {
            List<Dictionary<string, object>> arr = new List<Dictionary<string, object>>();
            foreach (SyncConflict c in conflicts)
            {
                arr.Add(new Dictionary<string, object>
                {
                    { "idempotencyKey", c.idempotencyKey ?? "" },
                    { "gridId", c.gridId },
                    { "date", c.date },
                    { "action", c.action ?? "set" },
                    { "localLegendId", c.localLegendId ?? "" },
                    { "localNote", c.localNote ?? "" },
                    { "localValue", c.localValue },
                    { "serverLegendId", c.serverLegendId ?? "" },
                    { "serverNote", c.serverNote ?? "" },
                    { "serverValue", c.serverValue },
                    { "serverUpdatedAt", c.serverUpdatedAt ?? "" },
                    { "detectedAt", c.detectedAt ?? "" }
                });
            }
            AtomicWriteText(ConflictsPath, JsonHelper.Serialize(arr));
        }

        // --- Local-First Store ---

        public static LocalStoreData LoadLocalStore()
        {
            try
            {
                bool corrupt;
                string raw = ReadJsonWithRecovery(LocalStorePath, out corrupt);
                if (!string.IsNullOrEmpty(raw))
                {
                    Dictionary<string, object> d = JsonHelper.AsDict(JsonHelper.Deserialize(raw));
                    if (d != null) return LocalDataEngine.DeserializeStore(d);
                }
            }
            catch { }
            LocalStoreData seeded = LocalDataEngine.CreateStarterStore();
            SaveLocalStore(seeded);
            return seeded;
        }

        public static void SaveLocalStore(LocalStoreData store)
        {
            AtomicWriteText(LocalStorePath, JsonHelper.Serialize(LocalDataEngine.SerializeStore(store)));
        }

        // --- Backup Export / Import ---

        public static void ExportBackup(string destFilePath, AppSettings settings, List<WidgetConfig> widgets, LocalStoreData localStore)
        {
            Dictionary<string, object> bundle = new Dictionary<string, object>
            {
                { "exportedAt", DateTime.UtcNow.ToString("o") },
                { "appVersion", "1.0.0" },
                { "settings", JsonHelper.Deserialize(JsonHelper.Serialize(new Dictionary<string, object>
                    {
                        { "minimizeToTray", settings.minimizeToTray },
                        { "closeToTray", settings.closeToTray },
                        { "refreshSeconds", settings.refreshSeconds },
                        { "thermalInboxDir", settings.thermalInboxDir ?? "" },
                        { "defaultWidgetTheme", settings.defaultWidgetTheme ?? "Sticky Yellow" },
                        { "defaultWidgetOpacity", settings.defaultWidgetOpacity },
                        { "notifyReminders", settings.notifyReminders },
                        { "reminderHour", settings.reminderHour },
                        { "notifyMilestones", settings.notifyMilestones },
                        { "notifyChallenges", settings.notifyChallenges },
                        { "notifyDailySummary", settings.notifyDailySummary }
                    }))
                },
                { "widgets", SerializeWidgets(widgets) },
                { "localStore", LocalDataEngine.SerializeStore(localStore) }
            };
            AtomicWriteText(destFilePath, JsonHelper.Serialize(bundle));
        }

        public static bool ImportBackup(string srcFilePath, out List<WidgetConfig> importedWidgets, out LocalStoreData importedStore)
        {
            importedWidgets = null;
            importedStore = null;
            string raw = File.ReadAllText(srcFilePath, Encoding.UTF8);
            Dictionary<string, object> d = JsonHelper.AsDict(JsonHelper.Deserialize(raw));
            if (d == null) return false;
            if (d.ContainsKey("widgets"))
            {
                AtomicWriteText(WidgetsPath, JsonHelper.Serialize(d["widgets"]));
                importedWidgets = LoadWidgets();
            }
            if (d.ContainsKey("localStore"))
            {
                Dictionary<string, object> sd = JsonHelper.AsDict(d["localStore"]);
                if (sd != null)
                {
                    importedStore = LocalDataEngine.DeserializeStore(sd);
                    SaveLocalStore(importedStore);
                }
            }
            return true;
        }
    }
}
