using System;
using System.Collections.Generic;
using System.Globalization;

namespace DayslipDesktop
{
    public static class LocalDataEngine
    {
        public static LocalStoreData CreateStarterStore()
        {
            LocalStoreData store = new LocalStoreData();
            store.userName = "Local Desk";
            store.slipTitle = "THE DAILY ISSUE";
            int yr = DateTime.Now.Year;

            store.grids.Add(MakeStarterGrid("local-reading", "Reading", "count", "pages", 20, "square", yr,
                new string[] { "Deep Read", "10+ Pages", "Skimmed" },
                new string[] { "#00C48C", "#FFC530", "#7EC8E3" }));
            store.grids.Add(MakeStarterGrid("local-workout", "Workout", "duration", "mins", 30, "round", yr,
                new string[] { "Full Session", "Light Move", "Rest Day" },
                new string[] { "#E05A47", "#F6AA6B", "#B8C0CC" }));
            store.grids.Add(MakeStarterGrid("local-coding", "Coding", "duration", "hrs", 2, "square", yr,
                new string[] { "3+ hrs", "1-2 hrs", "< 1 hr" },
                new string[] { "#2A9D8F", "#E9C46A", "#F4A261" }));

            ChallengeModel ch = new ChallengeModel();
            ch.id = "ch-30-code";
            ch.name = "30 Days of Consistency";
            ch.description = "Log at least one habit every day.";
            ch.gridId = "";
            ch.mode = "days";
            ch.startDate = DateTime.Now.AddDays(-7).ToString("yyyy-MM-dd");
            ch.endDate = DateTime.Now.AddDays(22).ToString("yyyy-MM-dd");
            ch.targetValue = 30;
            ch.unit = "days";
            store.challenges.Add(ch);
            return store;
        }

        private static GridModel MakeStarterGrid(string id, string name, string mType, string unit, double target, string shape, int year, string[] labels, string[] colors)
        {
            GridModel g = new GridModel();
            g.id = id;
            g.name = name;
            g.measurementType = mType;
            g.unit = unit;
            g.dailyTarget = target;
            g.shape = shape;
            g.year = year;
            g.isActive = true;
            for (int i = 0; i < labels.Length; i++)
            {
                LegendItemModel li = new LegendItemModel();
                li.id = id + "-l" + i;
                li.label = labels[i];
                li.color = colors[i];
                g.legend.Add(li);
            }
            return g;
        }

        public static GridModel AddGrid(LocalStoreData store, string name, string mType, string unit, double? target, string shape, List<LegendItemModel> legend)
        {
            GridModel g = new GridModel();
            g.id = "lg-" + Guid.NewGuid().ToString("N").Substring(0, 8);
            g.name = name.Trim();
            g.measurementType = string.IsNullOrWhiteSpace(mType) ? "completion" : mType;
            g.unit = unit != null ? unit.Trim() : "";
            g.dailyTarget = target;
            g.shape = shape == "round" ? "round" : "square";
            g.year = DateTime.Now.Year;
            g.isActive = true;
            if (legend != null && legend.Count > 0)
            {
                g.legend = legend;
            }
            else
            {
                g.legend.Add(new LegendItemModel { id = g.id + "-l0", label = "Done", color = "#00C48C" });
                g.legend.Add(new LegendItemModel { id = g.id + "-l1", label = "Light", color = "#FFC530" });
                g.legend.Add(new LegendItemModel { id = g.id + "-l2", label = "Rest", color = "#A4B0BE" });
            }
            store.grids.Add(g);
            return g;
        }

        public static void SetEntry(LocalStoreData store, string gridId, string dateIso, string legendId, string note, double? value)
        {
            foreach (GridModel g in store.grids)
            {
                if (g.id != gridId) continue;
                g.entries.RemoveAll(delegate(EntryModel e) { return e.date == dateIso; });
                EntryModel em = new EntryModel();
                em.date = dateIso;
                em.legendId = legendId;
                em.note = note ?? "";
                em.value = value;
                em.updatedAt = DateTime.UtcNow.ToString("o");
                g.entries.Add(em);
                if (dateIso == DateTime.Now.ToString("yyyy-MM-dd")) g.todayEntry = em;
                break;
            }
        }

        public static void ClearEntry(LocalStoreData store, string gridId, string dateIso)
        {
            foreach (GridModel g in store.grids)
            {
                if (g.id != gridId) continue;
                g.entries.RemoveAll(delegate(EntryModel e) { return e.date == dateIso; });
                if (dateIso == DateTime.Now.ToString("yyyy-MM-dd")) g.todayEntry = null;
                break;
            }
        }

        public static int DaysInYear(int year)
        {
            return DateTime.IsLeapYear(year) ? 366 : 365;
        }

        public static List<string> GetYearDates(int year)
        {
            List<string> dates = new List<string>();
            DateTime cur = new DateTime(year, 1, 1);
            DateTime end = new DateTime(year, 12, 31);
            while (cur <= end)
            {
                dates.Add(cur.ToString("yyyy-MM-dd"));
                cur = cur.AddDays(1);
            }
            return dates;
        }

        public static int ComputeCurrentStreak(HashSet<string> activeDates, string todayIso)
        {
            DateTime today;
            if (!DateTime.TryParseExact(todayIso, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out today))
                today = DateTime.Now.Date;
            DateTime cursor = activeDates.Contains(todayIso) ? today : today.AddDays(-1);
            int streak = 0;
            while (activeDates.Contains(cursor.ToString("yyyy-MM-dd")))
            {
                streak++;
                cursor = cursor.AddDays(-1);
            }
            return streak;
        }

        public static int ComputeLongestStreak(HashSet<string> activeDates)
        {
            List<string> sorted = new List<string>(activeDates);
            sorted.Sort(StringComparer.Ordinal);
            int best = 0;
            int run = 0;
            DateTime prev = DateTime.MinValue;
            foreach (string s in sorted)
            {
                DateTime cur;
                if (!DateTime.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out cur)) continue;
                if (prev != DateTime.MinValue && (cur - prev).TotalDays == 1) run++;
                else run = 1;
                if (run > best) best = run;
                prev = cur;
            }
            return best;
        }

        public static void ComputeChallenge(ChallengeModel ch, List<GridModel> grids, string todayIso)
        {
            HashSet<string> uniqueDates = new HashSet<string>();
            double sum = 0;
            foreach (GridModel g in grids)
            {
                if (!string.IsNullOrEmpty(ch.gridId) && g.id != ch.gridId) continue;
                foreach (EntryModel e in g.entries)
                {
                    if (string.CompareOrdinal(e.date, ch.startDate) < 0 || string.CompareOrdinal(e.date, ch.endDate) > 0) continue;
                    uniqueDates.Add(e.date);
                    sum += (e.value.HasValue && e.value.Value > 0) ? e.value.Value : 1.0;
                }
            }
            if (ch.mode == "streak") ch.currentValue = ComputeLongestStreak(uniqueDates);
            else if (ch.mode == "sum") ch.currentValue = Math.Round(sum, 2);
            else ch.currentValue = uniqueDates.Count;

            double target = Math.Max(1.0, ch.targetValue);
            ch.percent = Math.Min(100, (int)Math.Round((ch.currentValue / target) * 100.0));
            ch.completed = ch.currentValue >= target;
            DateTime endDt;
            DateTime td;
            if (DateTime.TryParseExact(ch.endDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out endDt) &&
                DateTime.TryParseExact(todayIso, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out td))
            {
                ch.daysRemaining = Math.Max(0, (int)(endDt - td).TotalDays);
            }
            else
            {
                ch.daysRemaining = 0;
            }
            ch.status = ch.completed ? "completed" : (string.CompareOrdinal(todayIso, ch.endDate) > 0 ? "ended" : "active");
        }

        public static SyncSnapshot BuildSnapshot(LocalStoreData store, int selectedYear)
        {
            string todayIso = DateTime.Now.ToString("yyyy-MM-dd");
            SyncSnapshot snap = new SyncSnapshot();
            snap.syncedAt = DateTime.UtcNow.ToString("o");
            snap.todayIso = todayIso;
            snap.dayOfYear = DateTime.Now.DayOfYear;
            snap.daysInYear = DaysInYear(DateTime.Now.Year);
            snap.selectedYear = selectedYear > 0 ? selectedYear : DateTime.Now.Year;
            snap.userName = store.userName;
            snap.slipTitle = store.slipTitle;
            snap.availableYears.Add(DateTime.Now.Year);
            snap.availableYears.Add(DateTime.Now.Year - 1);
            if (!snap.availableYears.Contains(snap.selectedYear)) snap.availableYears.Add(snap.selectedYear);
            snap.availableYears.Sort();
            snap.availableYears.Reverse();

            HashSet<string> allDates = new HashSet<string>();
            int done = 0;
            foreach (GridModel g in store.grids)
            {
                if (!g.isActive) continue;
                GridModel copy = new GridModel();
                copy.id = g.id;
                copy.name = g.name;
                copy.description = g.description;
                copy.icon = g.icon;
                copy.year = g.year;
                copy.shape = g.shape;
                copy.measurementType = g.measurementType;
                copy.unit = g.unit;
                copy.dailyTarget = g.dailyTarget;
                copy.isActive = g.isActive;
                copy.legend = g.legend;
                copy.entries = new List<EntryModel>();
                copy.recentEntries = new List<EntryModel>();
                string yrPrefix = snap.selectedYear + "-";
                string cutoff = DateTime.Now.AddDays(-90).ToString("yyyy-MM-dd");

                foreach (EntryModel e in g.entries)
                {
                    allDates.Add(e.date);
                    if (e.date == todayIso) copy.todayEntry = e;
                    if (e.date.StartsWith(yrPrefix)) copy.entries.Add(e);
                    if (string.CompareOrdinal(e.date, cutoff) >= 0) copy.recentEntries.Add(e);
                    LegendItemModel li = g.FindLegend(e.legendId);
                    if (li != null)
                    {
                        ActivityItemModel act = new ActivityItemModel();
                        act.gridId = g.id;
                        act.gridName = g.name;
                        act.date = e.date;
                        act.label = li.label;
                        act.color = li.color;
                        act.note = e.note;
                        act.value = e.value;
                        act.unit = g.unit;
                        act.updatedAt = e.updatedAt ?? e.date;
                        snap.recentActivity.Add(act);
                    }
                }
                if (copy.todayEntry != null) done++;
                snap.grids.Add(copy);
            }

            snap.recentActivity.Sort(delegate(ActivityItemModel a, ActivityItemModel b)
            {
                return string.CompareOrdinal(b.updatedAt, a.updatedAt);
            });
            if (snap.recentActivity.Count > 10) snap.recentActivity.RemoveRange(10, snap.recentActivity.Count - 10);

            snap.doneCount = done;
            snap.totalGrids = snap.grids.Count;
            snap.completionPercent = snap.totalGrids > 0 ? (int)Math.Round((done * 100.0) / snap.totalGrids) : 0;
            snap.streak = ComputeCurrentStreak(allDates, todayIso);
            snap.longestStreak = ComputeLongestStreak(allDates);

            int weekActive = 0;
            for (int i = 0; i < 7; i++)
            {
                if (allDates.Contains(DateTime.Now.AddDays(-i).ToString("yyyy-MM-dd"))) weekActive++;
            }
            snap.weeklyConsistency = (int)Math.Round((weekActive * 100.0) / 7.0);

            int completedChallenges = 0;
            foreach (ChallengeModel ch in store.challenges)
            {
                ComputeChallenge(ch, store.grids, todayIso);
                if (ch.completed) completedChallenges++;
                snap.challenges.Add(ch);
            }
            snap.totalXp = (allDates.Count * 10) + (completedChallenges * 50);
            snap.level = (snap.totalXp / 150) + 1;
            snap.xpInLevel = snap.totalXp % 150;
            snap.xpForNextLevel = 150;
            snap.slipNumber = allDates.Count.ToString("000");
            snap.slipTitleLine = store.slipTitle;
            snap.slipQuote = "How we spend our days is, of course, how we spend our lives.";
            snap.slipAuthor = "Annie Dillard";
            snap.slipBook = "The Writing Life";
            snap.slipPrompt = "Which small square mattered most today?";
            return snap;
        }

        public static Dictionary<string, object> SerializeStore(LocalStoreData store)
        {
            List<Dictionary<string, object>> grids = new List<Dictionary<string, object>>();
            foreach (GridModel g in store.grids)
            {
                List<Dictionary<string, object>> legs = new List<Dictionary<string, object>>();
                foreach (LegendItemModel l in g.legend)
                {
                    legs.Add(new Dictionary<string, object> { { "id", l.id }, { "label", l.label }, { "color", l.color } });
                }
                List<Dictionary<string, object>> ents = new List<Dictionary<string, object>>();
                foreach (EntryModel e in g.entries)
                {
                    ents.Add(new Dictionary<string, object>
                    {
                        { "date", e.date },
                        { "legendId", e.legendId },
                        { "note", e.note ?? "" },
                        { "value", e.value },
                        { "updatedAt", e.updatedAt ?? "" }
                    });
                }
                grids.Add(new Dictionary<string, object>
                {
                    { "id", g.id }, { "name", g.name }, { "description", g.description ?? "" },
                    { "icon", g.icon ?? "sparkles" }, { "year", g.year }, { "shape", g.shape ?? "square" },
                    { "measurementType", g.measurementType ?? "completion" }, { "unit", g.unit ?? "" },
                    { "dailyTarget", g.dailyTarget }, { "isActive", g.isActive },
                    { "legend", legs }, { "entries", ents }
                });
            }
            List<Dictionary<string, object>> chs = new List<Dictionary<string, object>>();
            foreach (ChallengeModel c in store.challenges)
            {
                chs.Add(new Dictionary<string, object>
                {
                    { "id", c.id }, { "name", c.name }, { "description", c.description ?? "" },
                    { "gridId", c.gridId ?? "" }, { "mode", c.mode ?? "days" },
                    { "startDate", c.startDate ?? "" }, { "endDate", c.endDate ?? "" },
                    { "targetValue", c.targetValue }, { "unit", c.unit ?? "days" }
                });
            }
            return new Dictionary<string, object>
            {
                { "userName", store.userName ?? "Local Desk" },
                { "slipTitle", store.slipTitle ?? "THE DAILY ISSUE" },
                { "grids", grids },
                { "challenges", chs }
            };
        }

        public static LocalStoreData DeserializeStore(Dictionary<string, object> d)
        {
            LocalStoreData store = new LocalStoreData();
            store.userName = JsonHelper.AsString(d, "userName", "Local Desk");
            store.slipTitle = JsonHelper.AsString(d, "slipTitle", "THE DAILY ISSUE");
            if (d.ContainsKey("grids"))
            {
                foreach (object go in JsonHelper.AsList(d["grids"]))
                {
                    Dictionary<string, object> gd = JsonHelper.AsDict(go);
                    if (gd == null) continue;
                    GridModel g = new GridModel();
                    g.id = JsonHelper.AsString(gd, "id", Guid.NewGuid().ToString("N").Substring(0, 8));
                    g.name = JsonHelper.AsString(gd, "name", "Habit");
                    g.description = JsonHelper.AsString(gd, "description", "");
                    g.icon = JsonHelper.AsString(gd, "icon", "sparkles");
                    g.year = JsonHelper.AsInt(gd, "year", DateTime.Now.Year);
                    g.shape = JsonHelper.AsString(gd, "shape", "square");
                    g.measurementType = JsonHelper.AsString(gd, "measurementType", "completion");
                    g.unit = JsonHelper.AsString(gd, "unit", "");
                    g.dailyTarget = JsonHelper.AsNullableDouble(gd, "dailyTarget");
                    g.isActive = JsonHelper.AsBool(gd, "isActive", true);
                    if (gd.ContainsKey("legend"))
                    {
                        foreach (object lo in JsonHelper.AsList(gd["legend"]))
                        {
                            Dictionary<string, object> ld = JsonHelper.AsDict(lo);
                            if (ld == null) continue;
                            g.legend.Add(new LegendItemModel
                            {
                                id = JsonHelper.AsString(ld, "id", Guid.NewGuid().ToString("N").Substring(0, 6)),
                                label = JsonHelper.AsString(ld, "label", "Done"),
                                color = JsonHelper.AsString(ld, "color", "#00C48C")
                            });
                        }
                    }
                    if (gd.ContainsKey("entries"))
                    {
                        foreach (object eo in JsonHelper.AsList(gd["entries"]))
                        {
                            Dictionary<string, object> ed = JsonHelper.AsDict(eo);
                            if (ed == null) continue;
                            EntryModel em = new EntryModel
                            {
                                date = JsonHelper.AsString(ed, "date", ""),
                                legendId = JsonHelper.AsString(ed, "legendId", ""),
                                note = JsonHelper.AsString(ed, "note", ""),
                                value = JsonHelper.AsNullableDouble(ed, "value"),
                                updatedAt = JsonHelper.AsString(ed, "updatedAt", "")
                            };
                            if (!string.IsNullOrEmpty(em.date)) g.entries.Add(em);
                        }
                    }
                    store.grids.Add(g);
                }
            }
            if (d.ContainsKey("challenges"))
            {
                foreach (object co in JsonHelper.AsList(d["challenges"]))
                {
                    Dictionary<string, object> cd = JsonHelper.AsDict(co);
                    if (cd == null) continue;
                    store.challenges.Add(new ChallengeModel
                    {
                        id = JsonHelper.AsString(cd, "id", Guid.NewGuid().ToString("N").Substring(0, 8)),
                        name = JsonHelper.AsString(cd, "name", "Challenge"),
                        description = JsonHelper.AsString(cd, "description", ""),
                        gridId = JsonHelper.AsString(cd, "gridId", ""),
                        mode = JsonHelper.AsString(cd, "mode", "days"),
                        startDate = JsonHelper.AsString(cd, "startDate", DateTime.Now.ToString("yyyy-MM-dd")),
                        endDate = JsonHelper.AsString(cd, "endDate", DateTime.Now.AddDays(30).ToString("yyyy-MM-dd")),
                        targetValue = JsonHelper.AsDouble(cd, "targetValue", 30),
                        unit = JsonHelper.AsString(cd, "unit", "days")
                    });
                }
            }
            return store;
        }
    }
}
