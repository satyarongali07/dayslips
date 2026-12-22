function wmoToWords(code: number): string {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly cloudy";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "foggy";
  if (code >= 51 && code <= 57) return "drizzle";
  if (code >= 61 && code <= 67) return "rain, bring umbrella";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "showers, carry umbrella";
  if (code >= 95) return "storm";
  return "mild";
}

export async function fetchCityWeather(city: string): Promise<string> {
  const trimmed = city.trim();
  if (!trimmed) return "";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=1&format=json`,
      { signal: controller.signal, next: { revalidate: 86400 } }
    );
    if (!geoRes.ok) return "";
    const geo = (await geoRes.json()) as {
      results?: { name: string; latitude: number; longitude: number }[];
    };
    const place = geo.results?.[0];
    if (!place) return "";

    const wxRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=temperature_2m_min,temperature_2m_max,weather_code&timezone=auto&forecast_days=1`,
      { signal: controller.signal, next: { revalidate: 1800 } }
    );
    if (!wxRes.ok) return "";
    const wx = (await wxRes.json()) as {
      daily?: {
        temperature_2m_min?: number[];
        temperature_2m_max?: number[];
        weather_code?: number[];
      };
    };

    const lo = Math.round(wx.daily?.temperature_2m_min?.[0] ?? 0);
    const hi = Math.round(wx.daily?.temperature_2m_max?.[0] ?? 0);
    const desc = wmoToWords(wx.daily?.weather_code?.[0] ?? 0);
    const line = `${place.name}, ${lo} to ${hi}°C, ${desc}`;
    return line.slice(0, 48);
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}
