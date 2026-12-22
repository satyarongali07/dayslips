using System;
using System.Windows.Media;

namespace DayslipDesktop
{
    public static class ThemeCatalog
    {
        public static readonly ThemePalette[] All = new ThemePalette[]
        {
            Make("Sticky Yellow", "sticky_yellow", "#FFF3B0", "#F6E284", "#231F20", "#6B5F35", "#A64420", "#E8D36B"),
            Make("Sticky Pink", "sticky_pink", "#FADCE4", "#F2C3CF", "#231F20", "#6E4A55", "#A63A5B", "#E6B0BE"),
            Make("Sticky Mint", "sticky_mint", "#D8F3DC", "#BBE5C2", "#1B2E1E", "#4A6B50", "#2A6E3F", "#A9D9B2"),
            Make("Sticky Sky", "sticky_sky", "#D9EEFF", "#BCE0FC", "#1C2B39", "#4B6278", "#1F5D99", "#A6D0F2"),
            Make("Library Card", "library_card", "#FFFDF8", "#EAE0D0", "#231F20", "#6E655E", "#A64420", "#D6C9B6"),
            Make("Pastel Pixels", "pastel_pixels", "#FBF5F3", "#EFE2DE", "#2B2524", "#706360", "#B4533C", "#E2D0CA"),
            Make("Midnight", "midnight", "#1E1B18", "#2B2622", "#F5EFE6", "#B3A79A", "#E07A5F", "#3D3630"),
            Make("Thermal 384px B&W", "thermal_bw", "#FFFFFF", "#EAEAEA", "#000000", "#333333", "#000000", "#000000")
        };

        private static ThemePalette Make(string display, string apiId, string bg, string header, string ink, string muted, string accent, string border)
        {
            ThemePalette p = new ThemePalette();
            p.displayName = display;
            p.apiId = apiId;
            p.background = bg;
            p.headerStrip = header;
            p.ink = ink;
            p.muted = muted;
            p.accent = accent;
            p.border = border;
            return p;
        }

        public static ThemePalette GetByName(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return All[0];
            foreach (ThemePalette p in All)
            {
                if (string.Equals(p.displayName, name, StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(p.apiId, name, StringComparison.OrdinalIgnoreCase))
                {
                    return p;
                }
            }
            return All[0];
        }

        public static Brush ToBrush(string hex)
        {
            try
            {
                SolidColorBrush b = (SolidColorBrush)new BrushConverter().ConvertFromString(hex);
                if (b != null && b.CanFreeze) b.Freeze();
                return b;
            }
            catch
            {
                return Brushes.Transparent;
            }
        }
    }
}
