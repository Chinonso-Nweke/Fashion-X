// Open-Meteo: free, no key. Attribution is shown in the app footer.
const KINDS = [
  [[0], 'clear sky'], [[1, 2], 'partly cloudy'], [[3], 'cloudy'], [[45, 48], 'foggy'],
  [[51, 53, 55, 56, 57], 'drizzle'], [[61, 63, 65, 66, 67, 80, 81, 82], 'rain'],
  [[71, 73, 75, 77, 85, 86], 'snow'], [[95, 96, 99], 'thunderstorms'],
];
const RAINY = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

function summarise(json) {
  const c = json && json.current;
  if (!c || !Number.isFinite(Number(c.temperature_2m))) return null;
  const code = Number(c.weather_code);
  const hit = KINDS.find(([codes]) => codes.includes(code));
  return { tempC: Math.round(Number(c.temperature_2m) * 10) / 10, rain: RAINY.has(code) || Number(c.precipitation) > 0, label: hit ? hit[1] : '' };
}

async function fetchWeather(lat, lon, fetchImpl) {
  const f = fetchImpl || fetch;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,precipitation,weather_code`;
  const r = await f(u, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('Weather is unavailable right now.');
  const w = summarise(await r.json());
  if (!w) throw new Error('Weather is unavailable right now.');
  return w;
}

async function geocode(name, fetchImpl) {
  const f = fetchImpl || fetch;
  const r = await f(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(10000) });
  const j = r.ok ? await r.json() : {};
  const p = j.results && j.results[0];
  if (!p) throw new Error('Could not find that place. Try a nearby city.');
  return { lat: p.latitude, lon: p.longitude, name: [p.name, p.country].filter(Boolean).join(', ') };
}

module.exports = { summarise, fetchWeather, geocode };
