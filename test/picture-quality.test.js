import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, DirectionalLight, PerspectiveCamera, Vector3 } from 'three';
import { createHeldRange, createPictureQuality, sizeShadowMap } from '../rendering/picture/picture-quality.js';
import { createSceneCompiles } from '../rendering/loading/scene-compiles.js';
import { heardAt, isRoom, roofOver, stoneUnder } from '../motion/solids/space-conditions.js';
import { smokeLight, smokeShadowsOver } from '../rendering/effects/smoke-shadows.js';
import { colourRain } from '../rendering/sky/rain-streaks.js';
import { askBy, createPad } from '../motion/visitor/walk-keys.js';
import { createShadowMiddle } from '../rendering/shadows/shadow-middle.js';
import { callShare } from '../runtime/sound/call-places.js';

const HIGH = { shadow: 2048, range: 120, shadowEvery: 2, post: true, contact: 0.5, grass: 40, detail: 1, clouds: 6, fogFar: 900 },
  LOW = { shadow: 0, range: 60, post: false, contact: 0, grass: 0, detail: 0.5, clouds: 2 };

function phone() {
  const heard = [],
    say =
      name =>
      (...given) =>
        heard.push([name, ...given]),
    figures = {},
    shadows = {},
    post = {},
    camera = new PerspectiveCamera(60, 1, 0.1, 5000),
    sun = new DirectionalLight(),
    quality = createPictureQuality({
      ...{ figures, taken: ['grass', 'detail'], unsaid: { still: false }, close: ['detail'], camera, sun, shadows, post, sized: true },
      apply: Object.fromEntries(['resize', 'fogFar', 'farShadow', 'lean', 'passes', 'drawn', 'closer'].map(name => [name, say(name)])),
    });
  return {
    quality,
    figures,
    shadows,
    post,
    camera,
    sun,
    heard,
    told: name =>
      heard
        .filter(([each]) => each === name)
        .at(-1)
        ?.slice(1),
  };
}

test('a level is put to use over the shadow, the passes and the figures the builders read', () => {
  const { quality, figures, shadows, post, sun, told } = phone();
  quality.draw(HIGH);
  assert.deepEqual(figures, { grass: 40, detail: 1, still: false, worldScale: 1, worldLeast: 1 });
  assert.deepEqual(shadows, { range: 120, every: 2, nightEvery: 2 });
  assert.deepEqual([sun.castShadow, sun.shadow.mapSize.x, sun.shadow.autoUpdate], [true, 2048, false]);
  assert.deepEqual([post.contact, post.scale, post.aoEnabled], [0.5, 1, true]);
  assert.deepEqual([told('fogFar'), told('farShadow'), told('drawn')], [[900], [2048], [false]]);
});

test('a level the page takes by itself keeps the shading in use', () => {
  const { quality, figures, shadows, sun, told } = phone();
  quality.draw(HIGH);
  quality.draw(LOW, quality.shading());
  assert.equal(figures.grass, 0);
  assert.deepEqual([sun.castShadow, sun.shadow.mapSize.x, shadows.range], [true, 2048, 120]); // its own shadow says nothing: the kept one's
  assert.deepEqual([told('passes'), told('drawn')], [[HIGH], [true]]);
  quality.draw(LOW);
  assert.deepEqual([sun.castShadow, shadows.range, told('farShadow')], [false, 60, [0]]);
});

test('a close view sees less for a while, and all is given back', () => {
  const { quality, figures, shadows, camera, told } = phone(),
    close = { detail: 0.3, range: 16, worldScale: 0.6 },
    court = { far: 80 };
  quality.draw({ ...HIGH, closeView: close });
  quality.view(court);
  assert.deepEqual([camera.far, figures.detail, figures.worldScale, shadows.range, figures.sceneView], [80, 0.3, 0.6, 16, court]);
  assert.deepEqual(told('fogFar'), [null]);
  quality.view({ far: 200, detail: 0.2 }); // a cut to another, with a figure of its own
  assert.deepEqual([camera.far, figures.detail], [200, 0.2]);
  quality.view(null);
  assert.deepEqual([camera.far, figures.detail, shadows.range, told('fogFar')], [5000, 1, 120, [900]]);
  quality.draw(HIGH); // has no close views: what is asked for changes nothing
  quality.view(court);
  assert.equal(camera.far, 5000);
});

test('a shadow map is let go only for another size, a range given back once', () => {
  const light = new DirectionalLight();
  let gone = 0;
  sizeShadowMap(light, 1024);
  light.shadow.map = { dispose: () => gone++ };
  sizeShadowMap(light, 1024);
  sizeShadowMap(light, 0);
  assert.deepEqual([gone, light.castShadow], [0, false]);
  sizeShadowMap(light, 512);
  assert.deepEqual([gone, light.castShadow, light.shadow.map], [1, true, null]);
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000),
    hold = createHeldRange(camera);
  for (const [far, sees] of [
    [null, 1000],
    [50, 50],
    [80, 80],
    [null, 1000],
    [null, 1000],
  ]) {
    hold(far);
    assert.equal(camera.far, sees);
  }
});

test('the whole scene brings its layers and passes, a root built later only itself', async () => {
  const said = [],
    note = name => root => (said.push(`${name} ${root ?? ''}`.trim()), Promise.resolve()),
    renderer = { setRenderTarget: target => said.push(target ? `into ${target}` : 'screen') },
    warmup = Object.fromEntries(['compiled', 'compiledInTurn', 'compiledPaced', 'warmShadowPass'].map(name => [name, note(name)])),
    begin = createSceneCompiles({
      ...{ renderer, scene: 'scene', camera: 'eye', warmup, target: () => 'picture', beside: root => [note('heights')(root)] },
      ...{
        inPicture: () => ['sparks'],
        onScreen: () => ['names'],
        passes: note('passes'),
        after: () => note('last')(),
        onFirst: note('first'),
      },
    });
  await begin('scene', false, false, undefined, true);
  assert.deepEqual(said.splice(0), [
    ...['first', 'heights scene', 'into picture', 'compiledPaced scene', 'compiled sparks', 'screen', 'compiled names'],
    ...['warmShadowPass scene', 'passes', 'last'],
  ]);
  await begin('house', true);
  assert.deepEqual(said.splice(0), ['heights house', 'into picture', 'compiledInTurn house', 'screen', 'warmShadowPass house']);
  await begin('house', true, true);
  assert.ok(said.includes('compiled house'));
});

test('a set says of the whole of itself what a land samples', () => {
  assert.equal(stoneUnder({ paved: true }, 0, 0), true);
  assert.equal(stoneUnder({ paved: true, pavedAt: x => x > 5 }, 0, 0), false);
  assert.deepEqual(heardAt({ water: true }, 0, 0, {}), { shore: 0.3, city: 0, harbour: 0, stream: 0, region: '' });
  assert.equal(heardAt({ ambienceAt: (x, z, out) => (out.shore = x) }, 7, 0, {}).shore, 7);
});

test('smoke casts by day under the open sky, and less through rain and dust', () => {
  const sky = { sunDir: new Vector3(0, 1, 0), day: 1, wet: 0, dust: 0 },
    seen = [];
  assert.equal(smokeLight(sky), 1);
  assert.ok(smokeLight({ ...sky, wet: 1 }) < 0.2);
  let roofed = false,
    asked = 0;
  const update = smokeShadowsOver(
    { update: (...given) => seen.push(given) },
    {
      ...{ sites: [], eye: new Vector3(3, 0, 4), sky, wind: { x: 1, z: 0, speed: 5 }, ground: () => 0 },
      ...{ roofed: () => roofed, before: () => asked++ },
    },
  );
  update();
  roofed = true;
  update();
  assert.deepEqual(
    seen.map(given => given[4]),
    [1, 0],
  );
  assert.deepEqual([seen[0][1], seen[0][5], seen[0][8], asked], [3, 5, -Infinity, 1]);
});

test('rain takes the light of its sky, and shows by night', () => {
  const lamps = new Color(1, 0.5, 0),
    noon = colourRain(new Color(), new Color(1, 1, 1), { day: 1, night: 0, fog: new Color(1, 1, 1) }, lamps),
    night = colourRain(new Color(), new Color(0, 0, 0), { day: 0, night: 1, fog: new Color(0, 0, 0) }, lamps);
  assert.ok(Math.abs(noon.r - 1.45) < 1e-9);
  assert.deepEqual([night.r > 0.2, night.b > night.r], [true, true]);
});

test('a beast calls by its hours', () => {
  const cock = { day: 0.2, night: 0, dawn: 1.4 };
  assert.equal(callShare(cock, { time: 0.25, day: 0.3 }), 1.4);
  assert.equal(callShare(cock, { time: 0.5, day: 1 }), 0.2);
  assert.equal(callShare(cock, { time: 0, day: 0 }), 0);
});

test('a shadow is laid about the viewer, or about a shot while it is named and fits', () => {
  const eye = { x: 5, y: 3, z: 0 },
    middleOf = createShadowMiddle({ eye, ground: x => (x > 100 ? NaN : 1) }),
    focus = { x: 40, z: 2, r: 12, frame: 7 };
  assert.deepEqual({ ...middleOf({ range: 90, focus }, 9) }, { x: 40, y: 1, z: 2 });
  assert.equal(middleOf({ range: 90, focus }, 10).x, 5, 'named too long ago');
  assert.equal(middleOf({ range: 10, focus }, 7).x, 5, 'wider than the shadow');
  assert.equal(middleOf({ range: 900, focus: { ...focus, x: 200 } }, 7).y, 3, 'no ground there: as high as the eye');
});

test('a room has a roof and a light of its own', () => {
  assert.equal(roofOver({ ceiling: () => 4 }, 0, 0), 4);
  assert.equal(roofOver({ roofHeight: () => Infinity }, 0, 0), null);
  assert.deepEqual([isRoom({ env: { amb: 1 } }), isRoom({ env: { amb: 1 }, flyable: true }), isRoom({})], [true, false, false]);
});

test('keys and stick ask a player for the same things', () => {
  const input = { fly: true },
    pad = createPad();
  askBy(input, new Set(['KeyW', 'ArrowUp', 'KeyA', 'KeyE', 'Space', 'ShiftRight']), pad);
  assert.deepEqual(input, { fly: true, right: -1, forward: 1, run: true, jump: true, up: 1 });
  Object.assign(pad, { x: 0.6, y: -0.8, up: -1 });
  askBy(input, new Set(), pad);
  assert.deepEqual(input, { fly: true, right: 0.6, forward: 0.8, run: true, jump: false, up: -1 });
});
