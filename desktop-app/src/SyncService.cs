using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;

namespace DayslipDesktop
{
    public class AuthResult
    {
        public bool ok;
        public string error;
        public SessionData session;
    }

    public class SyncResult
    {
        public bool ok;
        public bool unauthorized;
        public string error;
        public SyncSnapshot snapshot;
        public int flushedCount;
        public int duplicateCount;
        public int conflictCount;
    }

    public class ReceiptFetchResult
    {
        public bool ok;
        public bool notModified;
        public byte[] pngBytes;
        public string etag;
        public string error;
    }

    public class SyncService : IDisposable
    {
        private readonly HttpClient http;

        public SyncService()
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            this.http = new HttpClient();
            this.http.Timeout = TimeSpan.FromSeconds(15);
        }

        public static SyncSnapshot ParseSnapshot(string json)
        {
            Dictionary<string, object> root = JsonHelper.AsDict(JsonHelper.Deserialize(json));
            if (root == null) return null;

            SyncSnapshot snap = new SyncSnapshot();
            snap.syncedAt = JsonHelper.AsString(root, "syncedAt", "");
            snap.todayIso = JsonHelper.AsString(root, "todayIso", DateTime.Now.ToString("yyyy-MM-dd"));
            snap.dayOfYear = JsonHelper.AsInt(root, "dayOfYear", DateTime.Now.DayOfYear);
            snap.daysInYear = JsonHelper.AsInt(root, "daysInYear", LocalDataEngine.DaysInYear(DateTime.Now.Year));
            snap.selectedYear = JsonHelper.AsInt(root, "selectedYear", DateTime.Now.Year);

            if (root.ContainsKey("availableYears"))
            {
                foreach (object yo in JsonHelper.AsList(root["availableYears"]))
                {
                    int y;
                    if (yo != null && int.TryParse(Convert.ToString(yo), out y)) snap.availableYears.Add(y);
                }
            }
            if (snap.availableYears.Count == 0) snap.availableYears.Add(snap.selectedYear);

            Dictionary<string, object> user = JsonHelper.AsDict(root.ContainsKey("user") ? root["user"] : null);
            snap.userName = JsonHelper.AsString(user, "name", "");
            snap.slipTitle = JsonHelper.AsString(user, "slipTitle", "THE DAILY ISSUE");

            Dictionary<string, object> summary = JsonHelper.AsDict(root.ContainsKey("summary") ? root["summary"] : null);
            snap.doneCount = JsonHelper.AsInt(summary, "doneCount", 0);
            snap.totalGrids = JsonHelper.AsInt(summary, "totalGrids", 0);
            snap.completionPercent = JsonHelper.AsInt(summary, "completionPercent", 0);
            snap.streak = JsonHelper.AsInt(summary, "streak", 0);
            snap.longestStreak = JsonHelper.AsInt(summary, "longestStreak", 0);
            snap.weeklyConsistency = JsonHelper.AsInt(summary, "weeklyConsistency", 0);
            snap.level = JsonHelper.AsInt(summary, "level", 1);
            snap.xpInLevel = JsonHelper.AsInt(summary, "xpInLevel", 0);
            snap.xpForNextLevel = JsonHelper.AsInt(summary, "xpForNextLevel", 150);
            snap.totalXp = JsonHelper.AsInt(summary, "totalXp", 0);

            Dictionary<string, object> slip = JsonHelper.AsDict(root.ContainsKey("slip") ? root["slip"] : null);
            snap.slipNumber = JsonHelper.AsString(slip, "number", "001");
            snap.slipTitleLine = JsonHelper.AsString(slip, "title", snap.slipTitle);
            snap.slipWeather = JsonHelper.AsString(slip, "weather", "");
            snap.slipQuote = JsonHelper.AsString(slip, "quote", "");
            snap.slipAuthor = JsonHelper.AsString(slip, "author", "");
            snap.slipBook = JsonHelper.AsString(slip, "book", "");
            snap.slipPrompt = JsonHelper.AsString(slip, "prompt", "");
            snap.slipRecordedSummary = JsonHelper.AsString(slip, "recordedSummary", "");

            if (root.ContainsKey("grids"))
            {
                foreach (object gObj in JsonHelper.AsList(root["grids"]))
                {
                    Dictionary<string, object> gd = JsonHelper.AsDict(gObj);
                    if (gd == null) continue;
                    GridModel g = new GridModel();
                    g.id = JsonHelper.AsString(gd, "id", "");
                    g.name = JsonHelper.AsString(gd, "name", "Habit");
                    g.description = JsonHelper.AsString(gd, "description", "");
                    g.icon = JsonHelper.AsString(gd, "icon", "sparkles");
                    g.year = JsonHelper.AsInt(gd, "year", snap.selectedYear);
                    g.shape = JsonHelper.AsString(gd, "shape", "square");
                    g.measurementType = JsonHelper.AsString(gd, "measurementType", "completion");
                    g.unit = JsonHelper.AsString(gd, "unit", "");
                    g.dailyTarget = JsonHelper.AsNullableDouble(gd, "dailyTarget");
                    g.isActive = JsonHelper.AsBool(gd, "isActive", true);

                    if (gd.ContainsKey("legend"))
                    {
                        foreach (object lObj in JsonHelper.AsList(gd["legend"]))
                        {
                            Dictionary<string, object> ld = JsonHelper.AsDict(lObj);
                            if (ld == null) continue;
                            g.legend.Add(new LegendItemModel
                            {
                                id = JsonHelper.AsString(ld, "id", ""),
                                label = JsonHelper.AsString(ld, "label", ""),
                                color = JsonHelper.AsString(ld, "color", "#C85A32")
                            });
                        }
                    }
                    if (gd.ContainsKey("todayEntry") && gd["todayEntry"] != null)
                    {
                        Dictionary<string, object> te = JsonHelper.AsDict(gd["todayEntry"]);
                        if (te != null)
                        {
                            g.todayEntry = new EntryModel
                            {
                                date = JsonHelper.AsString(te, "date", snap.todayIso),
                                legendId = JsonHelper.AsString(te, "legendId", ""),
                                note = JsonHelper.AsString(te, "note", ""),
                                value = JsonHelper.AsNullableDouble(te, "value"),
                                updatedAt = JsonHelper.AsString(te, "updatedAt", "")
                            };
                        }
                    }
                    if (gd.ContainsKey("entries"))
                    {
                        foreach (object eObj in JsonHelper.AsList(gd["entries"]))
                        {
                            Dictionary<string, object> ed = JsonHelper.AsDict(eObj);
                            if (ed == null) continue;
                            g.entries.Add(new EntryModel
                            {
                                date = JsonHelper.AsString(ed, "date", ""),
                                legendId = JsonHelper.AsString(ed, "legendId", ""),
                                note = JsonHelper.AsString(ed, "note", ""),
                                value = JsonHelper.AsNullableDouble(ed, "value"),
                                updatedAt = JsonHelper.AsString(ed, "updatedAt", "")
                            });
                        }
                    }
                    if (gd.ContainsKey("recentEntries"))
                    {
                        foreach (object rObj in JsonHelper.AsList(gd["recentEntries"]))
                        {
                            Dictionary<string, object> rd = JsonHelper.AsDict(rObj);
                            if (rd == null) continue;
                            g.recentEntries.Add(new EntryModel
                            {
                                date = JsonHelper.AsString(rd, "date", ""),
                                legendId = JsonHelper.AsString(rd, "legendId", ""),
                                note = JsonHelper.AsString(rd, "note", ""),
                                value = JsonHelper.AsNullableDouble(rd, "value"),
                                updatedAt = JsonHelper.AsString(rd, "updatedAt", "")
                            });
                        }
                    }
                    snap.grids.Add(g);
                }
            }

            if (root.ContainsKey("challenges"))
            {
                foreach (object cObj in JsonHelper.AsList(root["challenges"]))
                {
                    Dictionary<string, object> cd = JsonHelper.AsDict(cObj);
                    if (cd == null) continue;
                    snap.challenges.Add(new ChallengeModel
                    {
                        id = JsonHelper.AsString(cd, "id", ""),
                        name = JsonHelper.AsString(cd, "name", "Challenge"),
                        currentValue = JsonHelper.AsDouble(cd, "currentValue", 0),
                        targetValue = JsonHelper.AsDouble(cd, "targetValue", 1),
                        unit = JsonHelper.AsString(cd, "unit", ""),
                        percent = JsonHelper.AsInt(cd, "percent", 0),
                        completed = JsonHelper.AsBool(cd, "completed", false),
                        daysRemaining = JsonHelper.AsInt(cd, "daysRemaining", 0),
                        status = JsonHelper.AsString(cd, "status", "active")
                    });
                }
            }

            if (root.ContainsKey("recentActivity"))
            {
                foreach (object aObj in JsonHelper.AsList(root["recentActivity"]))
                {
                    Dictionary<string, object> ad = JsonHelper.AsDict(aObj);
                    if (ad == null) continue;
                    snap.recentActivity.Add(new ActivityItemModel
                    {
                        gridId = JsonHelper.AsString(ad, "gridId", ""),
                        gridName = JsonHelper.AsString(ad, "gridName", ""),
                        date = JsonHelper.AsString(ad, "date", ""),
                        label = JsonHelper.AsString(ad, "label", ""),
                        color = JsonHelper.AsString(ad, "color", "#C85A32"),
                        note = JsonHelper.AsString(ad, "note", ""),
                        value = JsonHelper.AsNullableDouble(ad, "value"),
                        unit = JsonHelper.AsString(ad, "unit", ""),
                        updatedAt = JsonHelper.AsString(ad, "updatedAt", "")
                    });
                }
            }

            return snap;
        }

        public AuthResult Login(string serverUrl, string email, string password)
        {
            AuthResult res = new AuthResult();
            try
            {
                string url = serverUrl.Trim().TrimEnd('/') + "/api/desktop/auth";
                string payload = JsonHelper.Serialize(new Dictionary<string, object>
                {
                    { "email", email.Trim() },
                    { "password", password },
                    { "deviceName", Environment.MachineName }
                });
                HttpResponseMessage resp = http.PostAsync(url, new StringContent(payload, Encoding.UTF8, "application/json")).Result;
                string body = resp.Content.ReadAsStringAsync().Result;
                Dictionary<string, object> d = JsonHelper.AsDict(JsonHelper.Deserialize(body));
                if (!resp.IsSuccessStatusCode)
                {
                    res.ok = false;
                    res.error = JsonHelper.AsString(d, "error", "Sign in failed (HTTP " + (int)resp.StatusCode + ").");
                    return res;
                }
                Dictionary<string, object> u = JsonHelper.AsDict(d.ContainsKey("user") ? d["user"] : null);
                SessionData s = new SessionData();
                s.serverUrl = serverUrl.Trim().TrimEnd('/');
                s.token = JsonHelper.AsString(d, "token", "");
                s.expiresAt = JsonHelper.AsString(d, "expiresAt", "");
                s.userId = JsonHelper.AsString(u, "id", "");
                s.userName = JsonHelper.AsString(u, "name", "");
                s.slipTitle = JsonHelper.AsString(u, "slipTitle", "THE DAILY ISSUE");
                res.ok = true;
                res.session = s;
            }
            catch (Exception ex)
            {
                res.ok = false;
                res.error = ex.GetBaseException().Message;
            }
            return res;
        }

        public void Logout(SessionData session)
        {
            if (session == null || string.IsNullOrEmpty(session.token)) return;
            try
            {
                HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Delete, session.serverUrl + "/api/desktop/auth");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                http.SendAsync(req).Wait(5000);
            }
            catch { }
        }

        public SyncResult SyncNow(SessionData session, int selectedYear)
        {
            SyncResult sr = new SyncResult();
            try
            {
                // 1. Flush offline queue safely (never discard on failure!)
                List<QueuedOperation> queue = StorageService.LoadQueue();
                if (queue.Count > 0)
                {
                    List<Dictionary<string, object>> items = new List<Dictionary<string, object>>();
                    foreach (QueuedOperation op in queue)
                    {
                        Dictionary<string, object> item = new Dictionary<string, object>
                        {
                            { "idempotencyKey", op.idempotencyKey },
                            { "action", string.IsNullOrEmpty(op.action) ? "set" : op.action },
                            { "gridId", op.gridId },
                            { "date", op.date },
                            { "note", op.note ?? "" },
                            { "value", op.value },
                            { "force", op.force }
                        };
                        if (!string.IsNullOrEmpty(op.legendId)) item["legendId"] = op.legendId;
                        if (op.baseUpdatedAt != null) item["baseUpdatedAt"] = op.baseUpdatedAt;
                        items.Add(item);
                    }

                    HttpRequestMessage qReq = new HttpRequestMessage(HttpMethod.Post, session.serverUrl + "/api/desktop/checkin");
                    qReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                    qReq.Content = new StringContent(JsonHelper.Serialize(new Dictionary<string, object> { { "items", items } }), Encoding.UTF8, "application/json");
                    HttpResponseMessage qResp = http.SendAsync(qReq).Result;
                    if (qResp.StatusCode == HttpStatusCode.Unauthorized)
                    {
                        sr.ok = false;
                        sr.unauthorized = true;
                        sr.error = "Session expired or revoked. Pending changes are safely preserved locally.";
                        return sr;
                    }
                    if (qResp.IsSuccessStatusCode)
                    {
                        string qBody = qResp.Content.ReadAsStringAsync().Result;
                        Dictionary<string, object> qd = JsonHelper.AsDict(JsonHelper.Deserialize(qBody));
                        sr.flushedCount = JsonHelper.AsInt(qd, "saved", 0) + JsonHelper.AsInt(qd, "cleared", 0);
                        sr.duplicateCount = JsonHelper.AsInt(qd, "duplicates", 0);

                        List<SyncConflict> existingConflicts = StorageService.LoadConflicts();
                        if (qd != null && qd.ContainsKey("conflicts"))
                        {
                            foreach (object co in JsonHelper.AsList(qd["conflicts"]))
                            {
                                Dictionary<string, object> cd = JsonHelper.AsDict(co);
                                if (cd == null) continue;
                                Dictionary<string, object> se = JsonHelper.AsDict(cd.ContainsKey("serverEntry") ? cd["serverEntry"] : null);
                                SyncConflict sc = new SyncConflict();
                                sc.idempotencyKey = JsonHelper.AsString(cd, "idempotencyKey", "");
                                sc.gridId = JsonHelper.AsString(cd, "gridId", "");
                                sc.date = JsonHelper.AsString(cd, "date", "");
                                sc.action = JsonHelper.AsString(cd, "action", "set");
                                sc.localLegendId = JsonHelper.AsString(cd, "localLegendId", "");
                                sc.localNote = JsonHelper.AsString(cd, "localNote", "");
                                sc.localValue = JsonHelper.AsNullableDouble(cd, "localValue");
                                if (se != null)
                                {
                                    sc.serverLegendId = JsonHelper.AsString(se, "legendId", "");
                                    sc.serverNote = JsonHelper.AsString(se, "note", "");
                                    sc.serverValue = JsonHelper.AsNullableDouble(se, "value");
                                    sc.serverUpdatedAt = JsonHelper.AsString(se, "updatedAt", "");
                                }
                                existingConflicts.RemoveAll(delegate(SyncConflict x) { return x.gridId == sc.gridId && x.date == sc.date; });
                                existingConflicts.Add(sc);
                                sr.conflictCount++;
                            }
                            StorageService.SaveConflicts(existingConflicts);
                        }
                        // Clear flushed queue only after server accepted the batch
                        StorageService.SaveQueue(new List<QueuedOperation>());
                    }
                    else
                    {
                        sr.ok = false;
                        sr.error = "Queue sync failed (HTTP " + (int)qResp.StatusCode + "). Pending changes preserved.";
                        return sr;
                    }
                }

                // 2. Fetch full desk snapshot for selectedYear
                int yr = selectedYear > 0 ? selectedYear : DateTime.Now.Year;
                HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Get, session.serverUrl + "/api/desktop/sync?year=" + yr);
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                HttpResponseMessage resp = http.SendAsync(req).Result;
                if (resp.StatusCode == HttpStatusCode.Unauthorized)
                {
                    sr.ok = false;
                    sr.unauthorized = true;
                    sr.error = "Session expired or revoked.";
                    return sr;
                }
                if (!resp.IsSuccessStatusCode)
                {
                    sr.ok = false;
                    sr.error = "Sync failed (HTTP " + (int)resp.StatusCode + ").";
                    return sr;
                }
                string rawJson = resp.Content.ReadAsStringAsync().Result;
                StorageService.SaveSyncCache(rawJson);
                sr.snapshot = ParseSnapshot(rawJson);
                sr.ok = true;
            }
            catch (Exception ex)
            {
                sr.ok = false;
                sr.error = ex.GetBaseException().Message;
            }
            return sr;
        }

        public ReceiptFetchResult FetchReceiptPng(SessionData session, string dateParam, string themeApiId, bool forceThermal)
        {
            ReceiptFetchResult res = new ReceiptFetchResult();
            string cacheKey = (forceThermal ? "thermal_" : "") + dateParam + "_" + themeApiId;
            try
            {
                string qs = "?date=" + Uri.EscapeDataString(dateParam) + "&theme=" + Uri.EscapeDataString(themeApiId);
                if (forceThermal) qs += "&thermal=1";
                HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Get, session.serverUrl + "/api/desktop/receipt" + qs);
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                string savedEtag = StorageService.LoadReceiptEtag(cacheKey);
                if (!string.IsNullOrEmpty(savedEtag))
                {
                    req.Headers.TryAddWithoutValidation("If-None-Match", savedEtag);
                }
                HttpResponseMessage resp = http.SendAsync(req).Result;
                if (resp.StatusCode == HttpStatusCode.NotModified)
                {
                    res.ok = true;
                    res.notModified = true;
                    res.pngBytes = StorageService.LoadReceiptCache(cacheKey);
                    res.etag = savedEtag;
                    return res;
                }
                if (!resp.IsSuccessStatusCode)
                {
                    res.ok = false;
                    res.error = "HTTP " + (int)resp.StatusCode;
                    return res;
                }
                byte[] bytes = resp.Content.ReadAsByteArrayAsync().Result;
                string newEtag = resp.Headers.ETag != null ? resp.Headers.ETag.Tag : "";
                StorageService.SaveReceiptCache(cacheKey, bytes, newEtag);
                res.ok = true;
                res.pngBytes = bytes;
                res.etag = newEtag;
            }
            catch (Exception ex)
            {
                res.ok = false;
                res.error = ex.GetBaseException().Message;
                res.pngBytes = StorageService.LoadReceiptCache(cacheKey);
            }
            return res;
        }

        public bool CreateRemoteGrid(SessionData session, string name, string mType, string unit, double? target, string shape, List<LegendItemModel> legend, out string error)
        {
            error = "";
            try
            {
                List<Dictionary<string, object>> legs = new List<Dictionary<string, object>>();
                foreach (LegendItemModel li in legend)
                {
                    legs.Add(new Dictionary<string, object> { { "label", li.label }, { "color", li.color } });
                }
                Dictionary<string, object> payload = new Dictionary<string, object>
                {
                    { "name", name },
                    { "measurementType", mType },
                    { "unit", unit ?? "" },
                    { "dailyTarget", target },
                    { "shape", shape },
                    { "legend", legs }
                };
                HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Post, session.serverUrl + "/api/desktop/grids");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                req.Content = new StringContent(JsonHelper.Serialize(payload), Encoding.UTF8, "application/json");
                HttpResponseMessage resp = http.SendAsync(req).Result;
                if (!resp.IsSuccessStatusCode)
                {
                    error = "HTTP " + (int)resp.StatusCode;
                    return false;
                }
                return true;
            }
            catch (Exception ex)
            {
                error = ex.GetBaseException().Message;
                return false;
            }
        }

        public bool DeleteRemoteGrid(SessionData session, string gridId)
        {
            try
            {
                HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Delete, session.serverUrl + "/api/desktop/grids");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                req.Content = new StringContent(JsonHelper.Serialize(new Dictionary<string, object> { { "id", gridId } }), Encoding.UTF8, "application/json");
                HttpResponseMessage resp = http.SendAsync(req).Result;
                return resp.IsSuccessStatusCode;
            }
            catch { return false; }
        }

        public bool CreateRemoteChallenge(SessionData session, string name, string mode, double target, string unit, string startDate, string endDate, string gridId, out string error)
        {
            error = "";
            try
            {
                Dictionary<string, object> payload = new Dictionary<string, object>
                {
                    { "name", name },
                    { "mode", mode },
                    { "targetValue", target },
                    { "unit", unit },
                    { "startDate", startDate },
                    { "endDate", endDate },
                    { "gridId", string.IsNullOrEmpty(gridId) ? null : gridId }
                };
                HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Post, session.serverUrl + "/api/desktop/challenges");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.token);
                req.Content = new StringContent(JsonHelper.Serialize(payload), Encoding.UTF8, "application/json");
                HttpResponseMessage resp = http.SendAsync(req).Result;
                if (!resp.IsSuccessStatusCode)
                {
                    error = "HTTP " + (int)resp.StatusCode;
                    return false;
                }
                return true;
            }
            catch (Exception ex)
            {
                error = ex.GetBaseException().Message;
                return false;
            }
        }

        public string CheckVersion(string serverUrl)
        {
            try
            {
                string resp = http.GetStringAsync(serverUrl.TrimEnd('/') + "/api/desktop/version").Result;
                Dictionary<string, object> d = JsonHelper.AsDict(JsonHelper.Deserialize(resp));
                string latest = JsonHelper.AsString(d, "version", "1.0.0");
                bool avail = JsonHelper.AsBool(d, "available", false);
                return avail ? ("Latest server release: v" + latest + " (installed: v1.0.0).") : "You are running Dayslip v1.0.0.";
            }
            catch
            {
                return "Unable to check for updates while offline.";
            }
        }

        public void Dispose()
        {
            try { http.Dispose(); } catch { }
        }
    }
}
