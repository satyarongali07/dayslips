using System;
using System.Collections.Generic;
using System.IO;

namespace DayslipDesktop
{
    public class SessionData
    {
        public string serverUrl;
        public string token;
        public string expiresAt;
        public string userId;
        public string userName;
        public string slipTitle;
    }

    public class AppSettings
    {
        public bool minimizeToTray;
        public bool closeToTray;
        public bool startWithWindows;
        public int refreshSeconds;
        public string thermalInboxDir;
        public string defaultWidgetTheme;
        public double defaultWidgetOpacity;
        public bool notifyReminders;
        public int reminderHour;
        public bool notifyMilestones;
        public bool notifyChallenges;
        public bool notifyDailySummary;
        public bool localOnlyMode;
        public string lastReminderDate;
        public string lastSummaryDate;
        public int lastKnownStreakMilestone;
        public List<string> notifiedChallengeIds;

        public AppSettings()
        {
            this.minimizeToTray = true;
            this.closeToTray = true;
            this.startWithWindows = false;
            this.refreshSeconds = 60;
            this.thermalInboxDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                "MorningSlips",
                "inbox"
            );
            this.defaultWidgetTheme = "Sticky Yellow";
            this.defaultWidgetOpacity = 1.0;
            this.notifyReminders = false;
            this.reminderHour = 20;
            this.notifyMilestones = true;
            this.notifyChallenges = true;
            this.notifyDailySummary = false;
            this.localOnlyMode = false;
            this.lastReminderDate = "";
            this.lastSummaryDate = "";
            this.lastKnownStreakMilestone = 0;
            this.notifiedChallengeIds = new List<string>();
        }
    }

    public class WidgetConfig
    {
        public string id;
        public string layout;
        public string theme;
        public double left;
        public double top;
        public double width;
        public double height;
        public string monitorDevice;
        public double opacity;
        public bool alwaysOnTop;
        public bool clickThrough;
        public bool visible;
        public bool showOnStartup;
        public string gridId;
        public int selectedYear;
        public string filterMode;
        public string receiptDateMode;

        public WidgetConfig()
        {
            this.id = Guid.NewGuid().ToString("N").Substring(0, 8);
            this.layout = "Medium";
            this.theme = "Sticky Yellow";
            this.left = 80;
            this.top = 80;
            this.width = 290;
            this.height = 350;
            this.monitorDevice = "";
            this.opacity = 1.0;
            this.alwaysOnTop = true;
            this.clickThrough = false;
            this.visible = true;
            this.showOnStartup = true;
            this.gridId = "";
            this.selectedYear = DateTime.Now.Year;
            this.filterMode = "All";
            this.receiptDateMode = "yesterday";
        }

        public WidgetConfig CloneWithNewId()
        {
            WidgetConfig c = new WidgetConfig();
            c.id = Guid.NewGuid().ToString("N").Substring(0, 8);
            c.layout = this.layout;
            c.theme = this.theme;
            c.left = this.left + 28;
            c.top = this.top + 28;
            c.width = this.width;
            c.height = this.height;
            c.monitorDevice = this.monitorDevice;
            c.opacity = this.opacity;
            c.alwaysOnTop = this.alwaysOnTop;
            c.clickThrough = false; // never duplicate click-through invisibly by default
            c.visible = true;
            c.showOnStartup = this.showOnStartup;
            c.gridId = this.gridId;
            c.selectedYear = this.selectedYear;
            c.filterMode = this.filterMode;
            c.receiptDateMode = this.receiptDateMode;
            return c;
        }
    }

    public class QueuedOperation
    {
        public string idempotencyKey;
        public string action; // "set" or "clear"
        public string gridId;
        public string date;
        public string legendId;
        public string note;
        public double? value;
        public string baseUpdatedAt;
        public bool force;
        public string createdAt;

        public QueuedOperation()
        {
            this.idempotencyKey = Guid.NewGuid().ToString("N");
            this.action = "set";
            this.note = "";
            this.force = false;
            this.createdAt = DateTime.UtcNow.ToString("o");
        }
    }

    public class SyncConflict
    {
        public string idempotencyKey;
        public string gridId;
        public string date;
        public string action;
        public string localLegendId;
        public string localNote;
        public double? localValue;
        public string serverLegendId;
        public string serverNote;
        public double? serverValue;
        public string serverUpdatedAt;
        public string detectedAt;

        public SyncConflict()
        {
            this.detectedAt = DateTime.UtcNow.ToString("o");
            this.localNote = "";
            this.serverNote = "";
        }
    }

    public class LegendItemModel
    {
        public string id;
        public string label;
        public string color;
    }

    public class EntryModel
    {
        public string date;
        public string legendId;
        public string note;
        public double? value;
        public string updatedAt;

        public string ValueText
        {
            get { return this.value.HasValue ? Convert.ToString(this.value.Value) : ""; }
        }
    }

    public class GridModel
    {
        public string id;
        public string name;
        public string description;
        public string icon;
        public int year;
        public string shape;
        public string measurementType;
        public string unit;
        public double? dailyTarget;
        public bool isActive;
        public List<LegendItemModel> legend;
        public EntryModel todayEntry;
        public List<EntryModel> entries;
        public List<EntryModel> recentEntries;

        public GridModel()
        {
            this.description = "";
            this.icon = "sparkles";
            this.year = DateTime.Now.Year;
            this.shape = "square";
            this.measurementType = "completion";
            this.unit = "";
            this.isActive = true;
            this.legend = new List<LegendItemModel>();
            this.entries = new List<EntryModel>();
            this.recentEntries = new List<EntryModel>();
        }

        public EntryModel FindEntry(string dateIso)
        {
            foreach (EntryModel e in this.entries)
            {
                if (e.date == dateIso) return e;
            }
            foreach (EntryModel e in this.recentEntries)
            {
                if (e.date == dateIso) return e;
            }
            return null;
        }

        public LegendItemModel FindLegend(string legendId)
        {
            foreach (LegendItemModel li in this.legend)
            {
                if (li.id == legendId) return li;
            }
            return this.legend.Count > 0 ? this.legend[0] : null;
        }
    }

    public class ChallengeModel
    {
        public string id;
        public string name;
        public string description;
        public string gridId;
        public string mode; // days, streak, sum
        public string startDate;
        public string endDate;
        public double currentValue;
        public double targetValue;
        public string unit;
        public int percent;
        public bool completed;
        public int daysRemaining;
        public string status;
    }

    public class ActivityItemModel
    {
        public string gridId;
        public string gridName;
        public string date;
        public string label;
        public string color;
        public string note;
        public double? value;
        public string unit;
        public string updatedAt;
    }

    public class SyncSnapshot
    {
        public string syncedAt;
        public string todayIso;
        public int dayOfYear;
        public int daysInYear;
        public int selectedYear;
        public List<int> availableYears;
        public string userName;
        public string slipTitle;
        public int doneCount;
        public int totalGrids;
        public int completionPercent;
        public int streak;
        public int longestStreak;
        public int weeklyConsistency;
        public int level;
        public int xpInLevel;
        public int xpForNextLevel;
        public int totalXp;
        public string slipNumber;
        public string slipTitleLine;
        public string slipWeather;
        public string slipQuote;
        public string slipAuthor;
        public string slipBook;
        public string slipPrompt;
        public string slipRecordedSummary;
        public List<GridModel> grids;
        public List<ChallengeModel> challenges;
        public List<ActivityItemModel> recentActivity;

        public SyncSnapshot()
        {
            this.availableYears = new List<int>();
            this.grids = new List<GridModel>();
            this.challenges = new List<ChallengeModel>();
            this.recentActivity = new List<ActivityItemModel>();
            this.todayIso = DateTime.Now.ToString("yyyy-MM-dd");
            this.selectedYear = DateTime.Now.Year;
            this.dayOfYear = DateTime.Now.DayOfYear;
            this.daysInYear = DateTime.IsLeapYear(DateTime.Now.Year) ? 366 : 365;
            this.xpForNextLevel = 150;
            this.level = 1;
            this.slipTitle = "THE DAILY ISSUE";
        }
    }

    public class LocalStoreData
    {
        public string userName;
        public string slipTitle;
        public List<GridModel> grids;
        public List<ChallengeModel> challenges;

        public LocalStoreData()
        {
            this.userName = "Local Desk";
            this.slipTitle = "THE DAILY ISSUE";
            this.grids = new List<GridModel>();
            this.challenges = new List<ChallengeModel>();
        }
    }

    public class ActiveTimerState
    {
        public string gridId;
        public DateTime startedUtc;
    }

    public class ThemePalette
    {
        public string displayName;
        public string apiId;
        public string background;
        public string headerStrip;
        public string ink;
        public string muted;
        public string accent;
        public string border;
    }
}
