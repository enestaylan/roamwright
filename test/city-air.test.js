// A town's light under a world's own sky: lamps, windows, wet streets and what the panes mirror, by the sky's state alone.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CITY_AIR, GLOW_OVER_TOWN, createCityAir } from '../rendering/towns/city-air.js';
import { awakeAt, cityGlassUniforms } from '../rendering/towns/city-glass.js';
import { resolveSkyPalette } from '../rendering/sky/day-cycle-defaults.js';
import { OPEN_PLACE, backLight, cityUniforms, coverUnderSky } from '../rendering/towns/city-material.js';

const picture = new THREE.Texture();
/** A sky with no more of it than the town reads. */
function skyAt({ hour = 12, day = 1, damp = 0, rain = 0, high = 0.8, horizon = [0.56, 0.71, 0.9], strength = 3.1 } = {}) {
  const asked = [],
    sky = {
      asked,
      env: {
        ...{ day, damp, rain, wet: damp },
        lightDir: new THREE.Vector3(0, high, Math.sqrt(1 - high * high)),
        horizon: new THREE.Color(...horizon),
        zenith: new THREE.Color(0.1, 0.27, 0.68),
      },
      sun: { color: new THREE.Color(1, 0.95, 0.86), intensity: strength },
      getHour: () => hour,
      lightOfSky: () => 0.42,
      skyPicture: width => (asked.push(width), picture),
    };
  return sky;
}
const NIGHT = { hour: 22, day: 0, horizon: [0.016, 0.028, 0.048], strength: 0.2 };
const townUnder = (sky, more) => {
  const uniforms = cityGlassUniforms(cityUniforms(), null);
  return { uniforms, air: createCityAir({ sky: skyAt(sky), uniforms, ...more }) };
};
const sum = list => list.reduce((all, one) => all + one, 0);

test('by day the lamps are out and rooms are bright by the window; by night the other way about', () => {
  const day = townUnder(),
    night = townUnder(NIGHT);
  assert.deepEqual([day.uniforms.uNight.value, night.uniforms.uNight.value], [0, 1]);
  assert.deepEqual([day.air.isDark(), night.air.isDark()], [false, true]);
  assert.equal(day.uniforms.uSkyMap.value, picture, 'the panes mirror the very sky of the world');
  for (const name of ['uDaylight', 'uFacing']) {
    const [bright, dim] = [day, night].map(town => sum(town.uniforms[name].value));
    assert.ok(bright > dim * 6 && dim > 0, `${name}: ${bright} by day, ${dim} by night`);
  }
});

test('the light goes over from day to night without a step', () => {
  const sky = skyAt(),
    uniforms = cityGlassUniforms(cityUniforms(), null),
    air = createCityAir({ sky, uniforms });
  let before = null;
  for (let day = 1; day >= 0; day -= 0.01) {
    sky.env.day = day;
    sky.sun.intensity = 3 * day;
    air.update();
    const now = [uniforms.uNight.value, ...uniforms.uDaylight.value, ...uniforms.uFacing.value];
    if (before) now.forEach((value, i) => assert.ok(Math.abs(value - before[i]) < 0.04, `${value} after ${before[i]}`));
    before = now;
  }
});

test('the streets are as wet as the ground of the world, and the river is told the hour', () => {
  const { uniforms, air } = townUnder({ damp: 0.7, rain: 0.4 });
  assert.equal(uniforms.uWet.value, 0.7);
  assert.equal(air.water.rain, 0.4);
  assert.ok(air.water.sun.y > 0 && air.water.colour.r > 0);
});

test('between its fronts a town has more of the sky than open land, and more yet under a closed cloud', () => {
  const [clear, dull] = [skyAt(), skyAt({ damp: 1 })];
  for (const sky of [clear, dull]) createCityAir({ sky, uniforms: cityUniforms() });
  assert.ok(clear.env.fill > 1 && dull.env.fill > clear.env.fill);
});

test("a night's hours go on past midnight, and windows go out one after the other, never by a jump", () => {
  assert.equal(townUnder({ ...NIGHT, hour: 1 }).uniforms.uHour.value, 25);
  assert.equal(townUnder({ ...NIGHT, hour: 20 }).uniforms.uHour.value, 20);
  for (let hour = 0; hour < 24; hour += 0.05) {
    const [now, next] = [awakeAt(hour), awakeAt(hour + 0.05)];
    now.forEach((share, i) => assert.ok(share > 0 && share <= 1 && Math.abs(share - next[i]) < 0.03, `at ${hour}: ${share}, ${next[i]}`));
  }
  assert.deepEqual(awakeAt(1), awakeAt(25));
});

test('a town has habits, lamps and colours of its own, and one without windows is lit as well', () => {
  const sleepless = townUnder(NIGHT, {
    awake: (hour, out) => out.fill(0.9),
    lampsBurn: () => 0.3,
    light: { front: [0.9, 0.9, 0.88] },
    mirrored: 256,
  });
  assert.deepEqual(sleepless.uniforms.uAwake.value, [0.9, 0.9]);
  assert.equal(sleepless.uniforms.uNight.value, 0.3);
  const white = townUnder({}, { light: { front: [0.9, 0.9, 0.88] } });
  assert.ok(sum(white.uniforms.uFacing.value) > sum(townUnder().uniforms.uFacing.value) * 1.5);
  const walls = cityUniforms(),
    sky = skyAt(NIGHT);
  createCityAir({ sky, uniforms: walls }).update();
  assert.equal(walls.uNight.value, 1);
  assert.deepEqual(sky.asked, [], 'and nobody paints a sky that nothing mirrors');
});

test('a town says how bright its night is, and one that says nothing keeps the plain figures', () => {
  const plain = townUnder(NIGHT).uniforms,
    bright = townUnder(NIGHT, { light: { spill: 1.8, gleam: 3, rooms: 2.4, lampColour: [8, 6, 4] } }).uniforms;
  assert.deepEqual([plain.uSpill.value, plain.uGleam.value, plain.uRooms.value], [CITY_AIR.spill, CITY_AIR.gleam, CITY_AIR.rooms]);
  assert.deepEqual([bright.uSpill.value, bright.uGleam.value, bright.uRooms.value], [1.8, 3, 2.4]);
  assert.deepEqual(bright.uLampColour.value.toArray(), [8, 6, 4]);
  assert.equal(cityUniforms().uSpill.value, 0, 'where no air is, nothing comes back up from the street');
});

test('over a town the night is brighter low down and under cloud than over open land', () => {
  const [plain, town] = [resolveSkyPalette({}), resolveSkyPalette(GLOW_OVER_TOWN)];
  for (const name of ['nightHor', 'ovNight']) assert.ok(sum(town[name].toArray()) > sum(plain[name].toArray()), name);
  assert.deepEqual(town.nightZen.toArray(), plain.nightZen.toArray());
});

test('a town that does not sleep has rooms alight at four in the morning, and by day no more than another', () => {
  const alight = (hour, late) => townUnder({ ...NIGHT, hour }, { late }).uniforms.uAwake.value;
  assert.ok(Math.max(...alight(4, 0)) < 0.2);
  assert.ok(Math.min(...alight(4, 0.42)) >= 0.42);
  assert.deepEqual([...alight(12, 0.42)], [...alight(12, 0)]);
});

test("in an open place the shade has the colour of its sky, and by night both have a street's light", () => {
  const [street, open] = [cityUniforms(), cityUniforms(OPEN_PLACE)];
  const [r, g, b] = open.uSkylight.value.toArray();
  assert.ok(r === g && g === b, 'the sky lights it in its own colour');
  assert.ok(street.uSkylight.value.x > 1.3 * street.uSkylight.value.z, 'and is warm between fronts');
  assert.ok(open.uCovered.value.x > 1.3 * open.uCovered.value.z, 'deep under leaves the light is that of the sunlit ground');
  const brightness = ({ x, y, z }) => 0.2126 * x + 0.7152 * y + 0.0722 * z;
  assert.ok(Math.abs(brightness(open.uCovered.value) - brightness(street.uCovered.value)) < 0.01, "as deep as a street's");
  coverUnderSky(open, { r: 0.04, b: 0.265 });
  assert.deepEqual(open.uCovered.value.toArray(), [...OPEN_PLACE.covered], 'a clear sky');
  coverUnderSky(open, { r: 0.35, b: 0.45 });
  assert.ok(open.uCovered.value.x < 1.2 * open.uCovered.value.z, 'a grey one has no blue to take out');
  coverUnderSky(street, { r: 0.35, b: 0.45 });
  assert.deepEqual(street.uCovered.value.toArray(), [0.62, 0.53, 0.44], "a street's fronts are the same under both");
  assert.match(backLight('citySky'), /mix\(uCovered, vec3\(0\.6200,0\.5300,0\.4400\), uNight\)/);
});
