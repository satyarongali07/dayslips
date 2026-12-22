using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Web.Script.Serialization;

namespace DayslipDesktop
{
    public static class JsonHelper
    {
        private static JavaScriptSerializer CreateSerializer()
        {
            JavaScriptSerializer s = new JavaScriptSerializer();
            s.MaxJsonLength = 20 * 1024 * 1024;
            return s;
        }

        public static string Serialize(object obj)
        {
            return CreateSerializer().Serialize(obj);
        }

        public static object Deserialize(string json)
        {
            return CreateSerializer().DeserializeObject(json);
        }

        public static Dictionary<string, object> AsDict(object obj)
        {
            return obj as Dictionary<string, object>;
        }

        public static List<object> AsList(object obj)
        {
            List<object> list = new List<object>();
            if (obj == null || obj is string) return list;
            IEnumerable en = obj as IEnumerable;
            if (en == null) return list;
            foreach (object item in en) list.Add(item);
            return list;
        }

        public static string AsString(Dictionary<string, object> d, string key, string fallback)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return fallback;
            return Convert.ToString(d[key], CultureInfo.InvariantCulture);
        }

        public static int AsInt(Dictionary<string, object> d, string key, int fallback)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return fallback;
            string s = Convert.ToString(d[key], CultureInfo.InvariantCulture);
            int v;
            if (int.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out v)) return v;
            double dv;
            if (double.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out dv)) return (int)Math.Round(dv);
            return fallback;
        }

        public static double AsDouble(Dictionary<string, object> d, string key, double fallback)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return fallback;
            double dv;
            if (double.TryParse(Convert.ToString(d[key], CultureInfo.InvariantCulture), NumberStyles.Any, CultureInfo.InvariantCulture, out dv)) return dv;
            return fallback;
        }

        public static double? AsNullableDouble(Dictionary<string, object> d, string key)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return null;
            string s = Convert.ToString(d[key], CultureInfo.InvariantCulture);
            if (string.IsNullOrWhiteSpace(s)) return null;
            double dv;
            if (double.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out dv)) return dv;
            return null;
        }

        public static bool AsBool(Dictionary<string, object> d, string key, bool fallback)
        {
            if (d == null || !d.ContainsKey(key) || d[key] == null) return fallback;
            bool bv;
            if (bool.TryParse(Convert.ToString(d[key], CultureInfo.InvariantCulture), out bv)) return bv;
            return fallback;
        }
    }
}
