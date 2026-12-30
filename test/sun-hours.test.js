import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayOfYear, prayerHours, sunHours } from '../math/light/sun-hours.js';

const ANKARA = { latitude: 39.93, longitude: 32.86, zone: 3 },
  clock = text => text.split(':').reduce((sum, part, i) => sum + part / 60 ** i, 0);

test('the prayers begin when the calendars of Ankara have them, in winter and in summer', () => {
  // dawn, noon, afternoon, sunset, night, as printed for the city
  for (const [day, printed] of [
    [dayOfYear(12, 29), ['6:33', '12:56', '15:18', '17:39', '19:04']],
    [dayOfYear(6, 24), ['3:18', '12:56', '16:54', '20:28', '22:15']],
  ]) {
    const told = Object.values(prayerHours(sunHours({ ...ANKARA, day })));
    printed.forEach((text, i) => {
      const off = (told[i] - clock(text)) * 60;
      assert.ok(Math.abs(off) < 3.5, `day ${day}, prayer ${i}: ${off.toFixed(1)} minutes off ${text}`);
    });
  }
});

test("by the sun's own time noon is at twelve, and at the equinox it rises at six and sets at six anywhere", () => {
  for (const latitude of [-35, 0, 40, 60]) {
    const { noon, rises, sets } = sunHours({ latitude, longitude: 77, day: dayOfYear(9, 25) });
    assert.ok(
      Math.abs(noon - 12) < 0.3 && Math.abs(rises - 5.8) < 0.3 && Math.abs(sets - 17.9) < 0.3,
      `${latitude}: ${noon} ${rises} ${sets}`,
    );
  }
});

test('where the sun does not set there is no hour at which it does', () => {
  assert.ok(Number.isNaN(sunHours({ latitude: 75, day: dayOfYear(6, 21) }).sets));
});
