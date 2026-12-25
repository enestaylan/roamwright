import assert from 'node:assert/strict';
import test from 'node:test';
import { LessEqualDepth, PerspectiveCamera, ShaderChunk, UniformsLib, Vector2, Vector3 } from 'three';
import { createFlock } from 'roamwright/rendering/animals/flocks.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createCloudTextures } from 'roamwright/math/textures/cloud-textures.js';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { WEATHER_SPELLS, WEATHER_TIMES, createWeather } from 'roamwright/motion/weather/weather.js';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createSunMoonCycle, createHazeFollower } from 'roamwright/rendering/sky/daylight.js';
import { installHeightHaze } from 'roamwright/rendering/sky/height-haze.js';
import { createSky } from 'roamwright/rendering/sky/sky.js';
import { wingedLook } from './winged-shape.js';

test('a seeded cloud sheet is periodic and its coverage matches the terrain shadow channel', () => {
  const textures = createCloudTextures({ seed: 42, volumeSeed: 17 });
  const field = textures.field(),
    volume = textures.volume(),
    a = new Uint8ClampedArray(4),
    b = a.slice();
  for (let i = 0; i < 24; i++) {
    const u = i / 32,
      v = ((i * 7) % 32) / 32;
    field(u, v, a);
    field(u + 1, v - 2, b);
    assert.deepEqual(a, b);
    assert.ok(Math.abs((a[0] + a[3] / 255 - 0.5) / 255 - textures.coverage(u, v)) < 0.00001);
    volume(u, v, a, 0.5);
    volume(u, v, b, 1.5);
    assert.deepEqual(a, b);
  }
});

test('wind, weather, cloud projection and daylight can run in independent worlds', () => {
  const breeze = createWind(),
    other = createWind();
  breeze.update(20, 1);
  assert.equal(breeze.wind.gust, 1);
  assert.equal(other.uniforms.uWindDrift.value.length(), 0);
  const field = createCloudField({ windFactor: 3 });
  const angle = createSunMoonCycle();
  const sun = new Vector3(),
    moon = new Vector3();
  assert.equal(angle(0, 0, 0, sun, moon), 0);
  assert.ok(Math.abs(sun.length() - 1) < 1e-9 && Math.abs(moon.length() - 1) < 1e-9);
  field.place(0, 0, new Vector2(30, 50), sun, 0.4, 1);
  assert.ok(field.overhead.z > 0);
  const follow = createHazeFollower({ fixedHeight: 2 });
  assert.equal(follow(1, 0, 0, 20, 1), 20);
  assert.ok(follow(1, 1, 0, 40, 1) > 20);
  assert.equal(follow(1, 2, 0, 100, null), 2);
  const weather = createWeather({ random: () => 0.5 });
  const state = { wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: 1 };
  const region = { spell: 'squall', every: [10, 12], lasts: [3, 5] };
  for (let i = 0; i < 64; i++) weather(state, 1, 0.4, { region, weather: region, x: 0, z: 0 });
  assert.equal(state.rain, 1);
  assert.equal(state.gust, 1);
  weather(state, 1, 0.4, { ambientDust: 0.7 });
  assert.equal(state.rain, 0);
  assert.equal(state.dust, 0.7);
});

test("a world's own spells and timings: a spell named by the caller, an unknown name as rain, faster rain", () => {
  const fresh = () => ({ wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: 1 });
  const run = (weather, spell, seconds) => {
    const state = fresh(),
      region = { spell, every: [10, 12], lasts: [3, 5] };
    for (let i = 0; i < seconds; i++) weather(state, 1, 0.5, { region, weather: region, x: 0, z: 0 });
    return state;
  };
  const spells = { ...WEATHER_SPELLS, gale: { wets: true, gusts: true, gather: 4 }, haar: {} };
  const own = createWeather({ random: () => 0.5, spells, times: { rainStarts: 2 } });
  const gale = run(own, 'gale', 8);
  assert.equal(gale.wet, 1, 'its cloud is in after four seconds');
  assert.equal(gale.gust, 1);
  assert.equal(gale.rain, 1, 'the rain comes on in two');
  assert.equal(run(own, 'haar', 60).wet, 0, 'a spell that neither wets nor dusts brings no cloud');
  const plain = createWeather({ random: () => 0.5 });
  assert.ok(Math.abs(run(plain, 'gale', 8).wet - 8 / WEATHER_TIMES.gather) < 1e-9, 'a name it does not know is a plain rain');
  assert.equal(run(plain, 'gale', 8).gust, 0);
});

test('a staged rain falls whatever the spells, the quiet or the land say: over rainComes seconds, or at once', () => {
  const weather = createWeather({ random: () => 0.5 });
  const state = { wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: -1 };
  const calm = { spell: 'rain', every: [1000, 1200], lasts: [3, 5] };
  const at = (rain, rainComes, place = calm) => ({ region: 'town', weather: place, x: 0, z: 0, quiet: true, rain, rainComes });
  weather(state, 1, 0.7, at(1, 4));
  assert.equal(state.wet, 0.25, 'cloud and rain come on together, a quarter in one of four seconds');
  assert.equal(state.rain, 0.25);
  for (let i = 0; i < 3; i++) weather(state, 1, 0.7, at(1, 4));
  assert.equal(state.rain, 1, 'hard rain in four seconds, under a quiet that holds the spells');
  assert.ok(state.damp < 0.1, 'the ground only starting to darken');
  weather(state, 1, 0.7, at(0, 4));
  assert.ok(state.rain < 1 && state.rain > 0.8, 'when the story stops it, the rain eases off as rain does');
  const room = { wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: -1 };
  weather(room, 0.016, 0.98, at(0.8, 0, null));
  assert.deepEqual([room.wet, room.rain], [0.8, 0.8], 'at once, where the land has no weather');
  assert.ok(room.damp >= 0.8, 'the ground wet with it');
  weather(room, 0.016, 0.98, at(0, 0, null));
  assert.equal(room.rain, 0, 'and with no staged rain, no weather there');
});

test('height haze installs and releases Three.js fog chunks and uniforms', () => {
  const previous = ShaderChunk.fog_fragment;
  const haze = installHeightHaze();
  assert.notEqual(ShaderChunk.fog_fragment, previous);
  haze.setMist(3, 5, 0.7);
  assert.equal(UniformsLib.fog.uHaze.value[16], 3);
  haze.dispose();
  assert.equal(ShaderChunk.fog_fragment, previous);
  assert.equal(UniformsLib.fog.uHaze, undefined);
});

test('turning wind bends plants without spinning wave fronts around the origin', async () => {
  const { WIND_SWAY_GLSL } = await import('roamwright/motion/weather/wind.js');
  const breeze = createWind({ direction: Math.PI / 2, swing: 0.2 });
  const { uWindAxis, uWind } = breeze.uniforms;
  breeze.update(12, 1);
  assert.ok(Math.abs(uWind.value.x) > 0.1);
  assert.ok(Math.abs(uWindAxis.value.x) < 1e-10);
  assert.equal(uWindAxis.value.y, 1);
  assert.match(WIND_SWAY_GLSL, /dot\(root.xz, uWindAxis\)/);
});

test('the wind sway shader names the shared wind uniforms and one function', async () => {
  const { WIND_SWAY_GLSL } = await import('roamwright/motion/weather/wind.js');
  assert.match(
    WIND_SWAY_GLSL,
    /vec2 windSway\(vec3 root, float height, float lean, float wave, float waveRate, float flutter, float flutterRate, float flutterSpread, float phase\)/,
  );
  assert.match(WIND_SWAY_GLSL, /uWind/);
  assert.match(WIND_SWAY_GLSL, /uTime/);
});

test('createSky derives the moon disc smoothstep from moonRadius and applies moonColor', () => {
  const field = {
    fieldGLSL: 'uniform sampler2D uCloudField;',
    dip: '0.12',
    projection: 1.4,
    fadeStart: '0.02',
    fadeEnd: '0.15',
    uniforms: { uCloudField: { value: null } },
    sheetSpan: 16,
    textureSize: 256,
  };
  const dome = { sampleGLSL: 'vec4 cloudDome(vec3 d) { return vec4(0.0); }', uniforms: {} };
  const small = createSky({ field, dome, moonRadius: 0.015, moonColor: [0.95, 0.85, 0.7] });
  const large = createSky({ field, dome, moonRadius: 0.05, moonColor: [0.7, 0.8, 0.95] });
  assert.notEqual(small.material.fragmentShader, large.material.fragmentShader);
  assert.match(small.material.fragmentShader, /vec3\(0\.95, 0\.85, 0\.7\)/);
  assert.match(large.material.fragmentShader, /smoothstep\(0\.99844, 0\.99906, md\)/);
  assert.equal(small.mesh.renderOrder, 1000, 'sky draws last in the opaque pass so early-Z skips occluded terrain and buildings');
  assert.equal(small.material.depthFunc, LessEqualDepth);
  assert.match(small.material.fragmentShader, /if \(d\.y <= 0\.02\) return vec4\(0\.0\);/);
  // Each ridge layer is read only below the highest its four-octave noise can reach (sum of amplitudes 0.9552...).
  const ceiling = [0, 1, 2, 3].reduce((sum, octave) => sum + 0.54 * 0.46 ** octave, 0);
  for (const [floor, height] of [
    [0.28, 0.078],
    [0.34, 0.056],
    [0.4, 0.038],
  ])
    assert.ok(small.material.fragmentShader.includes(`${((ceiling - floor) * height + 1e-4).toFixed(5)} * ridgeReach + aa`));
  small.dispose();
  large.dispose();
});

test('createFlock publishes dynamic boundingSphere and mirrorBox once updated', () => {
  const lens = new PerspectiveCamera();
  const flock = createFlock({ count: 6, size: 0.6, look: wingedLook(), time: { value: 0 }, lens, random: mulberry32(1) });
  assert.equal(flock.mesh.frustumCulled, false);
  flock.update(100, 40, -200, 30, 12, 1.0);
  assert.equal(flock.mesh.frustumCulled, true);
  assert.equal(flock.mesh.boundingSphere.center.x, 100);
  assert.ok(flock.mesh.boundingSphere.radius > 30);
  assert.ok(flock.mesh.userData.mirrorBox.min.x < 100 && flock.mesh.userData.mirrorBox.max.x > 100);
});
