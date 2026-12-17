import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDayCycle, luminanceOf } from '../rendering/day-cycle.js';
import { DEFAULT_SKY_PALETTE, resolveSkyPalette } from '../rendering/day-cycle-defaults.js';
import { createTwilight } from '../rendering/twilight.js';

function makeFixture(extra = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0, 0.001);
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.5, 5000);
  camera.position.set(10, 8, -20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  const renderer = { toneMappingExposure: 1 };
  const state = { mode: 'play', elapsed: 0, frame: 0 };
  const space = {
    id: 'valley',
    flyable: true,
    water: true,
    waterLevel: 1,
    env: null,
    weather: null,
    cx: 0,
    cz: 0,
    rim: 4000,
    ceiling: 0,
    flightRoom: false,
    ground: () => 5,
  };
  const cycle = createDayCycle({
    scene,
    camera,
    renderer,
    getSpace: () => space,
    getState: () => state,
    ...extra,
  });
  return { scene, camera, renderer, state, space, cycle };
}

test('createDayCycle runs with defaults alone and shifts light smoothly between noon and midnight', () => {
  const { scene, cycle } = makeFixture();
  cycle.env.flow = false;
  cycle.env.time = 0.5;
  cycle.update(0.05);
  const noonLight = cycle.openLight();
  const noonSun = cycle.sun.intensity;
  assert.ok(cycle.env.day > 0.99);
  assert.ok(cycle.env.night < 0.01);
  assert.ok(noonSun > 2.5);
  assert.ok(cycle.sun.position.y > 100);

  cycle.env.time = 0.96;
  cycle.env.days = 14.5;
  cycle.update(0.05);
  const nightLight = cycle.openLight();
  assert.ok(cycle.env.night > 0.9);
  assert.ok(nightLight < noonLight * 0.4);
  assert.ok(cycle.sun.color.b > cycle.sun.color.r, 'moonlight is cooler than noon sunlight');

  cycle.dispose();
  assert.equal(scene.children.length, 0);
});

test('overcast, dust, interiors, under-glow, focus shadow quantization, and cadence behave as configured', () => {
  const { space, state, cycle } = makeFixture();
  cycle.env.flow = false;
  cycle.env.time = 0.5;
  cycle.update(0.05);
  const clearSun = cycle.sun.intensity;
  const clearFog = cycle.env.fog.clone();

  cycle.env.wet = 0.8;
  cycle.env.rain = 0.5;
  cycle.update(0.05);
  assert.ok(cycle.sun.intensity < clearSun * 0.5, 'overcast dims direct sun');
  assert.ok(luminanceOf(cycle.env.zenith) > 0.1);

  cycle.env.wet = 0;
  cycle.env.rain = 0;
  cycle.env.dust = 0.9;
  cycle.update(0.05);
  assert.ok(cycle.env.horizon.r > cycle.env.horizon.b, 'dust turns the horizon sandy');
  assert.notEqual(cycle.env.fog.r, clearFog.r);

  cycle.env.dust = 0;
  space.flyable = false;
  space.env = { indoor: 0.5 };
  cycle.sun.castShadow = false;
  cycle.update(0.05);
  assert.ok(cycle.sun.intensity < clearSun * 0.2, 'unshadowed indoor room attenuates sun through roof');

  space.env = { glow: { dir: [0, -0.5, 1], c: [1, 0.4, 0.1], i: 2 } };
  cycle.update(0.05);
  assert.ok(cycle.glow.intensity > 1.5);

  space.env = null;
  space.flyable = true;
  cycle.shadowCfg.every = 2;
  cycle.shadowCfg.focus = { x: 20, z: 30, r: 12, frame: 5 };
  state.frame = 5;
  cycle.update(0.05);
  assert.ok(cycle.sun.shadow.camera.right < cycle.shadowCfg.range, 'focus tightens shadow frustum');
  assert.equal(cycle.sun.shadow.needsUpdate, true, 'first frame without a shadow map always updates');
});

test('sky, cloud, ridge, glow, and room uniforms follow the active space and clock', () => {
  const scalar = () => ({ value: 0 }),
    vector2 = () => ({ value: new THREE.Vector2() }),
    vector3 = () => ({ value: new THREE.Vector3() }),
    vector4 = () => ({ value: new THREE.Vector4() }),
    colour = () => ({ value: new THREE.Color() });
  const skyMaterial = {
    uniforms: {
      uSunDir: vector3(),
      uMoonDir: vector3(),
      uMoonLit: scalar(),
      uZenith: colour(),
      uHorizon: colour(),
      uSunCol: colour(),
      uNight: scalar(),
      uDusk: scalar(),
      uDay: scalar(),
      uLow: scalar(),
      uTime: scalar(),
      uCloud: scalar(),
      uWet: scalar(),
      uDust: scalar(),
      uCloudDir: vector3(),
      uCloudLight: colour(),
      uCloudAt: vector2(),
      uThin: scalar(),
      uGlowDir: vector3(),
      uGlow: colour(),
      uRidges: vector4(),
      uRidgeTint: colour(),
      uViewerXZ: vector2(),
    },
  };
  const surfaceUniforms = {
    uSunLight: scalar(),
    uNightSky: scalar(),
    uGroundLift: scalar(),
    uHorizonLight: vector4(),
    uSky: colour(),
    uDamp: scalar(),
    uDust: scalar(),
  };
  const { scene, space, cycle } = makeFixture({
    skyMaterial,
    surfaceUniforms,
    clouds: { overhead: { x: 620, z: -340 }, sheetSpan: 1000 },
  });
  space.env = {
    glow: { dir: [0.4, -0.2, 0.8], c: [1, 0.42, 0.15], i: 1.6, sky: 0.7 },
    ridges: { strength: 0.48, seed: 19.3, scale: 0.82, mist: 0.3, tint: [0.16, 0.12, 0.08] },
    moonTurn: Math.PI,
  };
  Object.assign(cycle.env, { time: 0.75, flow: false, wet: 0.2, damp: 0.3, dust: 0.1, cloud: 0.4 });
  cycle.update(0.05);
  const u = skyMaterial.uniforms;
  for (const key of ['uMoonLit', 'uNight', 'uDusk', 'uDay', 'uLow', 'uCloud', 'uWet', 'uDust', 'uThin'])
    assert.ok(Number.isFinite(u[key].value), key);
  assert.equal(u.uWet.value, 0.2);
  assert.equal(u.uDust.value, 0.1);
  assert.equal(surfaceUniforms.uDamp.value, 0.3);
  assert.equal(surfaceUniforms.uDust.value, 0.1);
  assert.ok(Math.abs(u.uCloudAt.value.x - 0.62) < 1e-6);
  assert.ok(Math.abs(u.uCloudAt.value.y - 0.66) < 1e-6);
  assert.ok(u.uGlow.value.r > 0 && u.uGlowDir.value.length() > 0);
  assert.deepEqual(u.uRidges.value.toArray(), [0.48, 19.3, 0.82, 0.3]);
  assert.deepEqual(u.uRidgeTint.value.toArray(), [0.16, 0.12, 0.08]);
  assert.ok(Math.abs(u.uViewerXZ.value.x - 10 / 6000) < 1e-9);
  assert.ok(Math.abs(u.uViewerXZ.value.y + 20 / 6000) < 1e-9);
  assert.ok(scene.environmentIntensity > 0);

  const turnedMoon = u.uMoonDir.value.clone();
  space.env.moonTurn = 0;
  cycle.update(0.05);
  assert.notDeepEqual(u.uMoonDir.value.toArray(), turnedMoon.toArray());
  const hour = cycle.env.time;
  cycle.env.goal = 0.9;
  cycle.update(0.2);
  assert.notEqual(cycle.env.time, hour, 'a clock goal advances the hour');

  space.env = { amb: 0.61 };
  cycle.update(0.05);
  assert.equal(cycle.env.ambIntensity, 0.61);
  assert.equal(scene.environmentIntensity, 0.25);
  assert.equal(u.uRidges.value.x, 0, 'an enclosed room has no far ridge silhouette');
  assert.equal(u.uGlow.value.r, 0);
});

test('resolveSkyPalette clones defaults and applies caller overrides without mutating defaults', () => {
  const custom = resolveSkyPalette({ dayZen: [0.2, 0.4, 0.8] });
  assert.equal(custom.dayZen.r, 0.2);
  assert.equal(DEFAULT_SKY_PALETTE.dayZen[0], 0.1);
});

test("a space's own sky lays its colours over the hour's and dims the sun by its light share", () => {
  const { space, cycle, scene } = makeFixture();
  cycle.env.flow = false;
  cycle.env.time = 0.5;
  cycle.update(0.05);
  const plainZenith = cycle.env.zenith.clone(),
    plainSun = cycle.sun.intensity;
  space.env = { fog: 0.002, sky: { zenith: [0.3, 0.3, 0.3], horizon: [0.4, 0.4, 0.42], sun: [0.8, 0.8, 0.8], light: 0.25 } };
  cycle.update(0.05);
  assert.ok(Math.abs(cycle.env.zenith.r - 0.3) < 1e-6 && Math.abs(cycle.env.zenith.b - 0.3) < 1e-6, 'the zenith is the grey asked for');
  assert.notDeepEqual(cycle.env.zenith.toArray(), plainZenith.toArray());
  assert.ok(Math.abs(cycle.sun.intensity - plainSun * 0.25) < 1e-6, 'the sun is a quarter as strong');
  assert.ok(Math.abs(scene.fog.color.b - 0.42) < 1e-6, 'the fog takes the own horizon');
  space.env.sky = { zenith: [0, 0, 0], share: 0.5 };
  cycle.update(0.05);
  assert.ok(Math.abs(cycle.env.zenith.b - plainZenith.b * 0.5) < 1e-6, 'a half share blends half way');
  space.env = null;
  cycle.update(0.05);
  assert.deepEqual(cycle.env.zenith.toArray(), plainZenith.toArray(), 'a space without its own sky keeps the hour’s');
});

test('bounded outdoor fog keeps the ground in view aloft without changing shots or larger lands', () => {
  const { scene, camera, state, space, cycle } = makeFixture();
  space.env = { fog: 0.04 };
  space.flight = { bx: 120, bz: 120 };
  space.origin = { y: 80 };
  camera.position.y = 89;
  cycle.update(0);
  assert.equal(scene.fog.density, 0.04);
  camera.position.y = 600;
  cycle.update(0);
  assert.ok(scene.fog.density * 520 < 0.8);
  state.mode = 'scene';
  cycle.update(0);
  assert.equal(scene.fog.density, 0.04);
  state.mode = 'play';
  delete space.flight;
  cycle.update(0);
  assert.equal(scene.fog.density, 0.04);
  scene.fog = new THREE.Fog(0, 1, 20);
  cycle.update(0);
  assert.equal(scene.fog.density, undefined);
});

test('setFogFar tightens camera.far to fog extinction in quantized steps and restores base far when cleared', () => {
  const { space, cycle, camera } = makeFixture();
  const baseFar = camera.far;
  space.flyable = true;
  space.env = { fog: 0.00108 };
  cycle.setFogFar({ extinction: 2.7, min: 1800, max: baseFar, step: 100 });
  cycle.update(0.05);
  assert.equal(camera.far, 2500, 'tightens far plane to quantized extinction distance (2.7 / 0.00108 = 2500 m)');
  // Non-flyable space restores base far plane
  space.flyable = false;
  cycle.update(0.05);
  assert.equal(camera.far, baseFar, 'non-flyable space restores base camera.far');
  // Re-entering flyable space re-applies, and setFogFar(null) restores immediately
  space.flyable = true;
  cycle.update(0.05);
  assert.equal(camera.far, 2500);
  cycle.setFogFar(null);
  assert.equal(camera.far, baseFar, 'clearing fogFar restores base camera.far');
});

test('setFogFar applies groundMin and nightMax near ground while keeping aerial reach, and shadowCfg.nightEvery paces night shadows', () => {
  const { space, state, cycle, camera } = makeFixture();
  const baseFar = camera.far;
  space.flyable = true;
  space.env = { fog: 0.0025 };
  cycle.env.flow = false;
  cycle.env.time = 0.5; // noon
  camera.position.set(0, 5, 0);
  cycle.setFogFar({ extinction: 2.5, min: 1800, groundMin: 1100, nightMax: 750, max: 5000, step: 100 });
  cycle.update(0.05);
  assert.equal(camera.far, 1100, 'groundMin allows tighter far plane near the ground in daytime');
  camera.position.set(0, 80, 0);
  cycle.update(0.05);
  assert.equal(camera.far, 1800, 'aerial height restores min horizon reach');
  // Night at ground level clamps to nightMax
  cycle.env.time = 0.0;
  camera.position.set(0, 5, 0);
  cycle.update(0.05);
  assert.equal(camera.far, 750, 'nightMax clamps far plane at ground level under night darkness');
  // shadowCfg.nightEvery paces directional shadows slower at night
  cycle.sun.shadow.map = {};
  cycle.shadowCfg.every = 4;
  cycle.shadowCfg.nightEvery = 12;
  state.frame = 4;
  cycle.update(0.05);
  assert.equal(cycle.sun.shadow.needsUpdate, false, 'skips frame 4 at night under nightEvery=12');
  state.frame = 12;
  cycle.update(0.05);
  assert.equal(cycle.sun.shadow.needsUpdate, true, 'updates on frame 12 at night under nightEvery=12');
  cycle.setFogFar(null);
  assert.equal(camera.far, baseFar);
});

test('after sunset the sky turns a deep blue and darkens to night by the end of astronomical twilight', () => {
  const skyMaterial = {
    uniforms: Object.fromEntries(
      ['uNight', 'uDusk', 'uDay', 'uLow', 'uMoonLit', 'uTime', 'uCloud', 'uWet', 'uDust', 'uThin'].map(key => [key, { value: 0 }]),
    ),
  };
  for (const key of ['uSunDir', 'uMoonDir', 'uCloudDir', 'uGlowDir']) skyMaterial.uniforms[key] = { value: new THREE.Vector3() };
  for (const key of ['uZenith', 'uHorizon', 'uSunCol', 'uCloudLight', 'uGlow', 'uRidgeTint'])
    skyMaterial.uniforms[key] = { value: new THREE.Color() };
  skyMaterial.uniforms.uCloudAt = { value: new THREE.Vector2() };
  skyMaterial.uniforms.uViewerXZ = { value: new THREE.Vector2() };
  skyMaterial.uniforms.uRidges = { value: new THREE.Vector4() };
  const { cycle } = makeFixture({ skyMaterial, orbit: { sunRise: 1, sunOffset: 0, sunTilt: 0 } });
  const u = skyMaterial.uniforms;
  cycle.env.flow = false;
  cycle.env.days = 14.75; // the moon full and opposite the sun
  // with the sun on a vertical circle, its depth in degrees is 360 x the time past sunset
  const at = depth => {
    cycle.env.time = 0.75 + depth / 360;
    cycle.update(0.05);
    return {
      zenith: cycle.env.zenith.clone(),
      horizon: cycle.env.horizon.clone(),
      stars: u.uNight.value,
      glow: u.uDusk.value,
      moon: cycle.sun.intensity,
    };
  };
  const sunset = at(-0.01),
    blue = at(4),
    civil = at(6),
    nautical = at(12),
    night = at(18.5),
    deep = at(40);
  const blueness = c => c.b / (c.r + c.g + c.b);
  assert.ok(blueness(blue.zenith) > blueness(sunset.zenith), 'the zenith is bluer in the blue hour than at sunset');
  assert.ok(blue.zenith.b > 0.15, 'and still bright');
  assert.ok(blue.horizon.b > blue.horizon.r * 0.9, 'the horizon away from the afterglow has turned from orange to blue');
  for (const [lighter, darker] of [
    [blue, civil],
    [civil, nautical],
    [nautical, night],
  ]) {
    assert.ok(luminanceOf(darker.zenith) < luminanceOf(lighter.zenith), 'the sky darkens all through twilight');
    assert.ok(darker.stars >= lighter.stars && darker.glow <= lighter.glow, 'stars come out as the afterglow fades');
  }
  assert.ok(luminanceOf(nautical.zenith) > 1.5 * luminanceOf(deep.zenith), 'nautical twilight is not yet night');
  assert.ok(
    civil.stars > 0 && civil.stars < 0.3 && nautical.stars > 0.8,
    'the first stars at the end of civil twilight, most by its nautical end',
  );
  assert.ok(civil.moon < 0.5 * night.moon, 'the moon does not outshine the blue hour');
  assert.equal(night.glow, 0, 'no afterglow past 15°');
  for (const key of ['r', 'g', 'b']) {
    assert.ok(Math.abs(night.zenith[key] - deep.zenith[key]) < 1e-9, 'astronomical night is the night sky');
    assert.ok(Math.abs(night.horizon[key] - deep.horizon[key]) < 1e-9);
  }
});

test('the twilight leaves the day and the deep night as they were', () => {
  const sky = resolveSkyPalette();
  const { update } = createTwilight(sky);
  for (const sunHeight of [0.6, 0.2, 0.02, 0, -0.32, -0.9]) {
    const zenith = new THREE.Color(0.1, 0.2, 0.3),
      horizon = new THREE.Color(0.4, 0.5, 0.6);
    const state = update(sunHeight, zenith, horizon);
    const near = (colour, expected) => colour.toArray().every((value, i) => Math.abs(value - expected[i]) < 1e-12);
    assert.ok(
      near(zenith, sunHeight >= 0 ? [0.1, 0.2, 0.3] : sky.nightZen.toArray()),
      'the zenith is the hour’s by day, the night’s past twilight',
    );
    assert.ok(near(horizon, sunHeight >= 0 ? [0.4, 0.5, 0.6] : sky.nightHor.toArray()), 'and so is the horizon');
    if (sunHeight >= 0) assert.deepEqual([state.duskShare, state.arch, state.dark, state.moonShare], [1, 0, 0, 0]);
    else assert.deepEqual([state.duskShare, state.arch, state.dark, state.moonShare], [0, 0, 1, 1]);
  }
});
