import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { FLAME_KINDS, createFlameSources, fireSitesAlong } from '../rendering/light/flame-sources.js';
import { createFireLightWatch, hourShadow } from '../rendering/light/fire-light-watch.js';
import { createSiteEffects } from '../rendering/effects/site-effects.js';
import { shakeCamera } from '../rendering/effects/particle-emitters.js';
import {
  SITE_RANGE,
  createSiteSchedule,
  hearthsLit,
  particleInterval,
  mistAbout,
  releaseSpaceSites,
  siteRank,
  wreckFires,
} from '../runtime/towns/effect-sites.js';

test('sites near the viewer in its space send up particles at their rate, and owe no burst after a pause', () => {
  const schedule = createSiteSchedule(),
    sites = [
      { type: 'smoke', x: 0, z: 0, rate: 16 },
      { type: 'smoke', x: SITE_RANGE + 50, z: 0, rate: 16 },
      { type: 'fire', x: 2000, z: 0, rate: 16, far: 2500 },
      { type: 'mist', space: 'hall', x: 0, z: 0, rate: 16 },
    ],
    sent = new Map(),
    send = s => sent.set(s, (sent.get(s) ?? 0) + 1);
  for (let i = 0; i < 16; i++) schedule.run(sites, 'world', 0, 0, 1 / 16, 1, 1, send); // a second at 16 particles a second
  assert.equal(sent.get(sites[0]), 16);
  assert.equal(sent.get(sites[1]), undefined, 'out of range');
  assert.equal(sent.get(sites[2]), 16, 'a site seen from far');
  assert.equal(sent.get(sites[3]), undefined, 'in another space');
  sent.clear();
  schedule.run(sites, 'world', 0, 0, 60, 1, 1, send);
  assert.equal(sent.get(sites[0]), 6, 'a long frame sends a few, not a minute of them');
  assert.equal(schedule.emitterOf(sites[0]), sites[0].emitter);
});

test("a hearth smokes only while the hour's share of lit hearths is above its rank", () => {
  const schedule = createSiteSchedule(),
    hearth = { type: 'smoke', hearth: true, x: 12, z: -40, rate: 100 },
    rank = siteRank(12, -40);
  let count = 0;
  schedule.run([hearth], 'world', 0, 0, 1, 1, rank - 0.01, () => count++);
  assert.equal(count, 0);
  schedule.run([hearth], 'world', 0, 0, 1, 1, rank + 0.01, () => count++);
  assert.ok(count > 0);
  assert.ok(rank >= 0 && rank < 1);
});

test('a particle has the room of its space: its own bounds, or floor to roof in a flown space', () => {
  const room = [],
    out = { set: (floor, top) => room.splice(0, 2, floor, top) };
  assert.equal(particleInterval({ particleBounds: (x, y, z, o) => (o.set(1, 2), true) }, { x: 0, y: 0, z: 0 }, out), true);
  assert.deepEqual(room, [1, 2]);
  assert.equal(particleInterval({ flightRoom: true, ceiling: () => 3, ground: () => 1 }, { x: 0, y: 0, z: 0 }, out), true);
  assert.deepEqual(room, [1, 4]);
  assert.equal(particleInterval({ flightRoom: true, roofHeight: () => NaN, ground: () => 0 }, { x: 0, y: 0, z: 0 }, out), false);
  assert.equal(particleInterval({ ground: () => 0 }, { x: 0, y: 0, z: 0 }, out), false);
});

test('a shake moves the camera in dying waves and is spent at its end', () => {
  const shake = { shake: 0.3, shakeT: 0.6, shakeDur: 0.6, off: new Vector3() },
    position = new Vector3();
  let most = 0;
  for (let i = 0; i < 40; i++) {
    position.set(0, 0, 0);
    shakeCamera(shake, position, 1 / 30);
    most = Math.max(most, position.length());
  }
  assert.ok(most > 0 && most < 0.3);
  assert.equal(shake.shake, 0);
  position.set(1, 2, 3);
  shakeCamera(shake, position, 1 / 30);
  assert.deepEqual(position.toArray(), [1, 2, 3], 'nothing moves once spent');
});

test('the fire lights go to the nearest fires at night, and flashes and spells take their turn', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    { sourceOf, flicker, hourShare } = createFlameSources({ kinds: FLAME_KINDS }),
    sites = [];
  for (let i = 0; i < 10; i++) sites.push({ type: 'fire', x: i * 6, y: 0, z: 0, rate: 2 });
  let clock = 0;
  const watch = createFireLightWatch({
    parent: scene,
    camera,
    sites,
    flameOf: s => (s.glow ??= sourceOf(s, s.type === 'fire' ? 'fire' : 'lantern', 1)),
    flicker,
    hourShare,
    elapsed: () => clock,
    frame: () => Math.round(clock * 30),
    spaceId: () => 'world',
    ground: () => 0,
    openLight: () => 0.2,
    direct: () => 0.5,
  });
  watch.build('medium');
  const lights = scene.children.filter(o => o.isPointLight);
  assert.equal(lights.length, 5);
  assert.equal(lights[0].castShadow, true);
  watch.fitShadow('low');
  assert.equal(lights[0].castShadow, false);
  for (let i = 0; i < 60; i++) {
    clock += 0.1;
    watch.update(0.1, 1);
  }
  assert.ok(
    lights.every(l => l.intensity > 0),
    'five fires hold the five lights at night',
  );
  assert.ok(watch.lead.on && watch.lead.intensity > 0);
  const { camera: eye } = lights[0].shadow,
    usual = eye.near;
  for (const site of sites) site.glow.clear = 0.6;
  watch.update(0.1, 1);
  assert.ok(eye.near > 0.6 && eye.near < 0.65, 'the shadow begins just past the frame of its lamp');
  for (const site of sites) site.glow.clear = 0;
  watch.update(0.1, 1);
  assert.equal(eye.near, usual);
  watch.flash(0, 2, 0, [1, 1, 1], 4, 0.5);
  assert.equal(sites.length, 11);
  assert.equal(sites.at(-1).born, clock);
  assert.equal(sites.at(-1).life, 0.5);
  for (let i = 0; i < 20; i++) {
    clock += 0.1;
    watch.update(0.1, 1);
  }
  assert.equal(sites.length, 10, 'a flash that has died away is let go');
  const spell = watch.spell(0.5, 0.5, 1);
  spell.move({ x: 1, y: 2, z: 3 }, 30);
  assert.equal(sites.at(-1).kind, 'glow');
  spell.release();
  assert.equal(sites.length, 10);
});

test("a fire light's shadow follows its flame's hour: none by day, full by night, a smooth rise between", () => {
  const { sourceOf, hourShare } = createFlameSources({ kinds: FLAME_KINDS }),
    brazier = sourceOf({ type: 'fire', x: 0, y: 0, z: 0 }, 'brazier', 1),
    glow = sourceOf({ type: 'light', x: 0, y: 0, z: 0 }, 'glow', 1),
    dusk = [0.1, 0.3];
  assert.equal(hourShadow(hourShare, brazier, 0, dusk), 0, 'by day');
  assert.equal(hourShadow(hourShare, brazier, 0.1, dusk), 0, 'until its flame has gone a tenth of the way to its night share');
  assert.equal(hourShadow(hourShare, brazier, 0.3, dusk), 1);
  assert.equal(hourShadow(hourShare, brazier, 1), 1, "at night, with the engine's own dusk");
  assert.equal(hourShadow(hourShare, brazier, 0), 0, "by day, with the engine's own dusk");
  let last = 0;
  for (let n = 0.1; n <= 0.3; n += 0.01) {
    const k = hourShadow(hourShare, brazier, n, dusk);
    assert.ok(k >= last && k <= 1, 'it only rises through dusk');
    last = k;
  }
  assert.equal(hourShadow(hourShare, glow, 0, dusk), 1, 'a flame as strong by day as by night casts at every hour');
});

test('a fire light by day neither casts nor redraws its shadow, and at night it does as before', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    { sourceOf, flicker, hourShare } = createFlameSources({ kinds: FLAME_KINDS }),
    sites = [{ type: 'fire', x: 3, y: 0, z: 0, rate: 2 }];
  let clock = 0,
    stir = 0;
  const watch = createFireLightWatch({
    parent: scene,
    camera,
    sites,
    flameOf: s => (s.glow ??= sourceOf(s, 'brazier', 1)),
    flicker,
    hourShare,
    elapsed: () => clock,
    frame: () => Math.round(clock * 30),
    spaceId: () => 'world',
    ground: () => 0,
    openLight: () => 0.2,
    direct: () => 0.5,
    stirs: () => stir++, // something near the flame moves on every frame
  });
  watch.build('medium');
  const light = scene.children.find(o => o.isPointLight && o.castShadow),
    run = night => {
      let redraws = 0;
      for (let i = 0; i < 60; i++) {
        clock += 1 / 30;
        light.shadow.needsUpdate = false; // as the renderer does once it has drawn it
        watch.update(1 / 30, night);
        if (light.shadow.needsUpdate) redraws++;
      }
      return redraws;
    };
  assert.equal(run(0), 0, 'nothing is redrawn by day');
  assert.ok(light.intensity > 0, 'though the fire still lights what is round it');
  assert.equal(light.shadow.intensity, 0);
  assert.ok(light.castShadow, 'its program is the same by day as by night');
  assert.ok(run(1) >= 25, 'at night it is redrawn every other frame while people move near it');
  assert.equal(light.shadow.intensity, 1);
});

test('refreshShadow forces a point-shadow redraw even when nothing nearby stirred', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    { sourceOf, flicker, hourShare } = createFlameSources({ kinds: FLAME_KINDS }),
    sites = [{ type: 'fire', x: 3, y: 0, z: 0, rate: 2 }];
  let clock = 0;
  const watch = createFireLightWatch({
    parent: scene,
    camera,
    sites,
    flameOf: s => (s.glow ??= sourceOf(s, 'brazier', 1)),
    flicker,
    hourShare,
    elapsed: () => clock,
    frame: () => Math.round(clock * 60),
    spaceId: () => 'world',
    ground: () => 0,
    openLight: () => 0.2,
    direct: () => 0.5,
    stirs: () => false,
  });
  watch.build('medium');
  const light = scene.children.find(o => o.isPointLight && o.castShadow);
  // Settle the light's fade-in and initial redraw before checking quiet-frame skipping.
  for (let i = 0; i < 4; i++) {
    clock += 1 / 60;
    light.shadow.needsUpdate = false;
    watch.update(1 / 60, 1);
  }
  light.shadow.needsUpdate = false;
  clock += 1 / 60;
  watch.update(1 / 60, 1);
  assert.equal(light.shadow.needsUpdate, false, 'steady scene does not redraw on quiet frame');
  watch.refreshShadow();
  clock += 1 / 60;
  watch.update(1 / 60, 1);
  assert.equal(light.shadow.needsUpdate, true, 'refreshShadow forces an immediate redraw on the next lit frame');
});

test("a released space's sites leave the list, in order, and no other space's", () => {
  const sites = [
    { type: 'fire', space: 'hall', x: 0, z: 0 },
    { type: 'smoke', x: 1, z: 0 },
    { type: 'fire', space: 'hall', x: 2, z: 0 },
    { type: 'fire', space: 'cellar', x: 3, z: 0 },
  ];
  const kept = [sites[1], sites[3]];
  assert.equal(releaseSpaceSites(sites, 'hall'), 2);
  assert.deepEqual(sites, kept);
  assert.equal(releaseSpaceSites(sites, 'hall'), 0);
});

test('mist lies in banks round a place, on its ground', () => {
  const banks = mistAbout({ x: 100, z: 0, count: 12, reach: [5, 20], up: 0.5, ground: x => x / 10, size: 3, space: 'mere' });
  assert.equal(banks.length, 12);
  for (const { type, x, y, z, size, space } of banks) {
    const out = Math.hypot(x - 100, z);
    assert.ok(out >= 5 && out <= 20 && Math.abs(y - x / 10 - 0.5) < 1e-9);
    assert.deepEqual([type, size, space], ['mist', 3, 'mere']);
  }
});

test('a wreck burns in several places, its smoke over some of its fires', () => {
  const sites = wreckFires({
      x: 0,
      z: 0,
      ground: () => 4,
      fires: 6,
      columns: 2,
      reach: [3, 9],
      seed: 11,
      fire: { size: [1, 2] },
      smoke: { aside: 0 },
    }),
    [fires, smoke] = ['fire', 'smoke'].map(kind => sites.filter(({ type }) => type === kind));
  assert.deepEqual([fires.length, smoke.length], [6, 2]);
  assert.ok(
    fires.every(
      ({ x, y, z, size, far }) => Math.hypot(x, z) >= 3 && Math.hypot(x, z) <= 9 && y >= 6 && size >= 1 && size <= 2 && far === 550,
    ),
  );
  assert.ok(new Set(fires.map(({ size }) => size)).size === 6, 'no two alike');
  for (const column of smoke) assert.ok(fires.some(({ x, y, z }) => x === column.x && z === column.z && column.y >= y + 8));
  assert.deepEqual(wreckFires({ x: 0, z: 0, ground: () => 4, seed: 11 }), wreckFires({ x: 0, z: 0, ground: () => 4, seed: 11 }));
});

test('a line of fires is greatest at its middle and gives smoke off some', () => {
  const sites = fireSitesAlong({ x: 10, y: 2, z: 5, turn: Math.PI / 2, long: 12, wide: 0, uneven: 0, more: { far: 260 } }),
    [fires, smoke] = ['fire', 'smoke'].map(kind => sites.filter(({ type }) => type === kind));
  assert.deepEqual([fires.length, smoke.length], [6, 2]);
  assert.ok(fires[2].size > fires[1].size && fires[1].size > fires[0].size);
  assert.ok(fires.every(({ x, z, y }) => Math.abs(z - 5) < 1e-9 && Math.abs(x - 10) <= 6 && y === 2));
  assert.ok(smoke.every(({ y, far }) => y === 5 && far === 260));
  assert.equal(fireSitesAlong({ x: 0, y: 0, z: 0, smokes: 0 }).length, 6);
});

test('hearths burn by the hour: most before supper, few at night, or as another people live', () => {
  assert.ok(hearthsLit(18) > 0.8 && hearthsLit(2) < 0.2 && hearthsLit(12) > hearthsLit(15));
  assert.equal(hearthsLit(0), hearthsLit(24));
  assert.equal(
    hearthsLit(6, [
      [0, 1],
      [12, 0],
      [24, 1],
    ]),
    0.5,
  );
});

test("a town's chimneys smoke by themselves near the viewer, at the hours their hearths are lit", () => {
  let lit = 0;
  const camera = new PerspectiveCamera(),
    effects = createSiteEffects({ fxScene: new Scene(), camera, groundAt: () => 0, lit: () => lit, pool: 60, random: () => 0.4 }),
    puffs = () => effects.pools.alpha.pts.geometry.instanceCount;
  effects.sites.push({ type: 'smoke', x: 3, y: 6, z: 0, size: 0.8, rate: 8, hearth: true });
  for (let i = 0; i < 60; i++) effects.update(1 / 60);
  const none = puffs();
  lit = 1;
  for (let i = 0; i < 120; i++) effects.update(1 / 60);
  assert.ok(puffs() > none, `${puffs()} puffs, ${none} before`);
  effects.clear();
  assert.equal(effects.sites.length, 0);
});
