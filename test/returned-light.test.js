import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Scene, PerspectiveCamera, FogExp2, Vector4 } from 'three';
import { createDayCycle } from '../rendering/sky/day-cycle.js';
import { luminanceOf } from '../math/numbers/color.js';
import { layGroundGlow, layGroundShade, layReturnedLight, setReturnedLight } from '../rendering/materials/returned-light.js';

const level = color => luminanceOf(color),
  sand = new Color(1.1, 0.82, 0.5),
  blueOf = color => color.b / color.r;

test('returned light takes blue from the sky and leaves its brightness', () => {
  const sky = new Color(0.385, 0.543, 0.816),
    lit = layReturnedLight(sky.clone(), setReturnedLight(new Vector4(), sand, 0.34));
  assert.ok(Math.abs(luminanceOf(lit) - luminanceOf(sky)) < 1e-9);
  assert.ok(blueOf(lit) < blueOf(sky) * 0.75 && blueOf(lit) > 1, 'less blue, and still a cool light');
  assert.deepEqual(layReturnedLight(sky.clone(), setReturnedLight(new Vector4(), sand, 0)).toArray(), sky.toArray());
  assert.deepEqual(setReturnedLight(new Vector4(), new Color(0, 0, 0), 1).toArray(), [0, 0, 0, 0], 'black ground returns nothing');
});

test('a red horizon and a blue height add up to no violet', () => {
  const lit = layReturnedLight(new Color(0.78, 0.765, 0.954), setReturnedLight(new Vector4(), sand, 0.27));
  assert.ok(lit.g >= Math.sqrt(lit.r * lit.b) - 1e-9);
  assert.ok(blueOf(lit) > 0.95, 'still no warm light');
});

test('only an open sun sends light back from the ground', () => {
  const scene = new Scene(),
    space = { id: 'shore', flyable: true, ground: () => 0, env: { bounce: sand.toArray() } },
    skyLight = groundReturn => {
      const surfaceUniforms = { uEnvSky: { value: new Color() } };
      scene.fog = new FogExp2(0, 0.001);
      const cycle = createDayCycle({
        scene,
        camera: new PerspectiveCamera(),
        surfaceUniforms,
        lighting: { groundReturn },
        getSpace: () => space,
      });
      cycle.env.flow = false;
      return (hour, state = {}) => {
        Object.assign(cycle.env, { time: hour, wet: 0, dust: 0 }, state);
        cycle.update(0.05);
        return surfaceUniforms.uEnvSky.value.clone();
      };
    },
    bare = skyLight(0),
    returned = skyLight(0.34);
  assert.ok(blueOf(returned(0.5)) < blueOf(bare(0.5)) * 0.8, 'noon');
  for (const [name, hour, state] of [
    ['midnight', 0, {}],
    ['closed sky', 0.5, { wet: 1 }],
    ['blown dust', 0.5, { dust: 1 }],
  ])
    assert.deepEqual(returned(hour, state).toArray(), bare(hour, state).toArray(), name);
  space.env.indoor = 0.6;
  assert.deepEqual(returned(0.5).toArray(), bare(0.5).toArray(), 'a room');
});

test('the ground glows as its own light makes it, never less than it was laid', () => {
  const returned = setReturnedLight(new Vector4(), sand, 0.34),
    laid = new Color(0.27, 0.23, 0.18),
    glow = layGroundGlow(laid.clone(), returned, 0.43, 3, 1);
  assert.ok(Math.abs(luminanceOf(glow) - (0.43 * 3) / Math.PI) < 1e-9);
  assert.ok(glow.r / glow.b > laid.r / laid.b, 'in its own colour');
  assert.deepEqual(layGroundGlow(laid.clone(), returned, 0.43, 0.2, 1).toArray(), laid.toArray(), 'in little light');
  assert.deepEqual(layGroundGlow(laid.clone(), returned, 0.43, 3, 0).toArray(), laid.toArray(), 'at night');
});

test('ground in its own shadow gives back the sky alone: dimmer and bluer than in the sun', () => {
  const returned = setReturnedLight(new Vector4(), sand, 0.34),
    sky = new Color(0.14, 0.2, 0.3),
    sunlit = layGroundGlow(new Color(0.27, 0.23, 0.18), returned, 0.43, 3, 1),
    shaded = layGroundShade(sunlit.clone(), returned, 0.43, sky, 1);
  assert.ok(level(shaded) < level(sunlit) / 3);
  assert.ok(blueOf(shaded) > blueOf(sunlit) * 1.5);
  assert.ok(Math.abs(shaded.g - returned.y * 0.43 * sky.g) < 1e-9, 'its own colour under the light of the sky');
  assert.deepEqual(layGroundShade(sunlit.clone(), returned, 0.43, sky, 0).toArray(), sunlit.toArray(), 'none of it in shadow');
});

test('only under a high open sun does whatever is turned from it look on its own shadow', () => {
  let probe;
  const scene = new Scene(),
    space = { id: 'shore', flyable: true, ground: () => 0, env: { bounce: sand.toArray() } };
  scene.fog = new FogExp2(0, 0.001);
  const cycle = createDayCycle({
      scene,
      camera: new PerspectiveCamera(),
      skyPMREM: { update: params => (probe = params) },
      getSpace: () => space,
    }),
    at = (hour, state = {}) => {
      Object.assign(cycle.env, { time: hour / 24, wet: 0, dust: 0 }, state);
      cycle.update(0.05);
      return [probe.shadeColor.clone(), probe.bounceColor.clone()];
    };
  cycle.env.flow = false;
  const [shade, sunlit] = at(12);
  assert.ok(level(shade) < level(sunlit) / 2 && blueOf(shade) > blueOf(sunlit), 'noon');
  const { groundLoss } = cycle.env;
  assert.ok(groundLoss.r > groundLoss.g && groundLoss.g > groundLoss.b && groundLoss.r < 1, 'the foot loses more warm light');
  at(12, { cloud: 0 });
  assert.equal(level(groundLoss), 0, 'thick cloud casts no local shadow');
  cycle.env.cloud = 0.5;
  for (const [name, hour, state] of [
    ['evening', 17.2, {}],
    ['dusk', 18.4, {}],
    ['midnight', 0, {}],
    ['closed sky', 12, { wet: 1 }],
    ['blown dust', 12, { dust: 1 }],
  ]) {
    const [dark, lit] = at(hour, state);
    assert.deepEqual(dark.toArray(), lit.toArray(), name);
    assert.equal(level(groundLoss), 0, name);
  }
  space.env.indoor = 0.6;
  const [dark, lit] = at(12);
  assert.deepEqual(dark.toArray(), lit.toArray(), 'a room');
  assert.equal(level(groundLoss), 0, 'a room');
});

test('a window lets in the whole bright day, not the blue of open shade', () => {
  const scene = new Scene();
  scene.fog = new FogExp2(0, 0.001);
  const cycle = createDayCycle({ scene, camera: new PerspectiveCamera() }),
    { env } = cycle,
    skyAt = hour => {
      Object.assign(env, { time: hour / 24, wet: 0, dust: 0, cloud: 0.5 });
      cycle.update(0.05);
      return env.horizon.clone().lerp(env.zenith, 0.38);
    };
  env.flow = false;
  const shade = skyAt(12);
  assert.ok(level(env.window) > 2 * level(shade) && blueOf(env.window) < blueOf(shade), 'noon');
  for (const hour of [17.2, 18.4, 22, 0]) {
    const sky = skyAt(hour);
    assert.ok(Math.hypot(env.window.r - sky.r, env.window.g - sky.g, env.window.b - sky.b) < 1e-9, `the sky's own light at ${hour}`);
  }
});

test('the side turned from the sun stands two to three stops under the sunlit one, over fields and over sand', () => {
  const space = { id: 'plain', flyable: true, ground: () => 0, env: {} },
    surfaceUniforms = { uEnvSky: { value: new Color() }, uEnvGround: { value: new Color() } },
    scene = new Scene();
  scene.fog = new FogExp2(0, 0.001);
  const cycle = createDayCycle({ scene, camera: new PerspectiveCamera(), surfaceUniforms, getSpace: () => space });
  cycle.env.flow = false;
  const stops = (hour, bounce) => {
    space.env.bounce = bounce;
    Object.assign(cycle.env, { time: hour, wet: 0, dust: 0 });
    for (let i = 0; i < 40; i++) cycle.update(0.05);
    const { sun, hemi } = cycle,
      shade =
        (level(surfaceUniforms.uEnvSky.value) + level(surfaceUniforms.uEnvGround.value)) / 2 +
        (hemi.intensity * (level(hemi.color) + level(hemi.groundColor))) / 2,
      upright = Math.hypot(cycle.env.lightDir.x, cycle.env.lightDir.z);
    return Math.log2((shade + sun.intensity * upright * level(sun.color)) / shade);
  };
  for (const hour of [0.36, 0.42, 0.62, 0.66])
    for (const [land, bounce, least, most] of [
      ['fields', undefined, 1.2, 2.6],
      ['sand', sand.toArray(), 0.9, 2.2],
    ]) {
      const under = stops(hour, bounce);
      assert.ok(under > least && under < most, `${land} at ${hour}: ${under.toFixed(2)} stops`);
    }
});
