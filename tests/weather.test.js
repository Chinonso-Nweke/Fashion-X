const assert = require('assert');
const W = require('../lib/weather');
assert.deepStrictEqual(W.summarise({ current: { temperature_2m: 31.46, precipitation: 0, weather_code: 1 } }), { tempC: 31.5, rain: false, label: 'partly cloudy' });
assert.strictEqual(W.summarise({ current: { temperature_2m: 24, precipitation: 0, weather_code: 63 } }).rain, true);
assert.strictEqual(W.summarise({ current: { temperature_2m: 24, precipitation: 0.4, weather_code: 3 } }).rain, true);
assert.strictEqual(W.summarise({}), null);
assert.strictEqual(W.summarise({ current: { temperature_2m: 'x' } }), null);
(async () => {
  const ok = (j) => async () => ({ ok: true, json: async () => j });
  assert.strictEqual((await W.geocode('Enugu', ok({ results: [{ name: 'Enugu', country: 'Nigeria', latitude: 6.45, longitude: 7.5 }] }))).name, 'Enugu, Nigeria');
  await assert.rejects(() => W.geocode('zzzz', ok({})), /Could not find/);
  await assert.rejects(() => W.fetchWeather(1, 2, async () => ({ ok: false })), /unavailable/);
  assert.strictEqual((await W.fetchWeather(6.4, 7.5, ok({ current: { temperature_2m: 29, precipitation: 0, weather_code: 0 } }))).label, 'clear sky');
  console.log('WEATHER ALL PASSED');
})();
