import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createQualityLadder } from '../runtime/device/quality-ladder.js';
import { createHash } from 'node:crypto';
import { resolveDevicePresets } from '../runtime/device/device-quality.js';
import { levelFaults } from '../runtime/device/level-faults.js';
import { createLevelFigures } from '../runtime/device/quality-ladder.js';
import { LEVELS } from '../runtime/device/quality-store.js';
import {
  DESK_FRAME,
  DESK_STEPS,
  PHONE_FRAME,
  PHONE_LEVELS,
  PHONE_STEPS,
  QUALITY_FULLER,
  QUALITY_LEVELS,
  createWorldQuality,
} from '../rendering/world/world-quality.js';

const PHONE = { kind: 'phone', handheld: true, aim: 'performance', memoryGB: 6, cores: 6 },
  DESK = { kind: 'desktop', handheld: false, aim: 'quality', memoryGB: 32, cores: 10 };
/** A world of nothing but what a level changes; `kept` is the level a former visit left. */
function world(t, options, kept) {
  const box = new Map(kept ? [['w:quality-fit', kept]] : []),
    storage = { getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, value), removeItem: key => box.delete(key) };
  for (const name of ['localStorage', 'sessionStorage']) {
    const own = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {
      value: name === 'localStorage' ? storage : { ...storage, getItem: () => null },
      configurable: true,
    });
    t.after(() => (own ? Object.defineProperty(globalThis, name, own) : delete globalThis[name]));
  }
  const seen = {},
    gl = { getExtension: () => null, getParameter: () => 'Apple GPU', RENDERER: 1 },
    sun = { castShadow: true, shadow: { mapSize: new THREE.Vector2(1, 1), map: null } },
    shadowCfg = {};
  const quality = createWorldQuality({
    renderer: { getContext: () => gl },
    sky: {
      cycle: { sun, shadowCfg, fitShadowCamera() {}, setFogFar: fog => (seen.fog = fog) },
      setClouds: clouds => (seen.clouds = clouds),
      setRain: rain => (seen.rain = rain),
    },
    picture: { post: (seen.post = { on: true, scale: 1 }), use: level => (seen.contact = level.contact) },
    resize: share => (seen.screen = share),
    onLevel: (level, name) => Object.assign(seen, { level, name }),
    name: 'w',
    ...options,
  });
  quality.start();
  return { quality, seen, sun, shadowCfg };
}
const leastOf = name => PHONE_STEPS.find(step => step.name === name).settings.at(-1);

test('a phone opens at Medium, with every part at its least, and says what is reduced', t => {
  const { quality, seen, sun, shadowCfg } = world(t, { device: PHONE });
  assert.equal(seen.name, 'medium');
  assert.equal(sun.shadow.mapSize.x, leastOf('shadow').shadow);
  assert.equal(shadowCfg.every, leastOf('shadow').every);
  assert.equal(seen.screen, leastOf('size').screen);
  assert.equal(seen.clouds, leastOf('air').clouds);
  assert.equal(quality.reducedNow()[0], 'size of the picture');
  assert.equal(quality.reducedNow().length, PHONE_STEPS.length);
});

test('it opens on the level between two presets that held on a former visit, called by its preset', t => {
  const { quality, seen } = world(t, { device: PHONE }, 'medium+card1');
  assert.equal(seen.name, 'medium');
  assert.equal(quality.getName(), 'medium');
  assert.equal(quality.reducedNow().length, PHONE_STEPS.length - 1);
  assert.equal(quality.getLevel(), seen.level);
});

test('a world adds a part of its own, pins one and gives an order; its figures come with the level', t => {
  const mirror = {
      name: 'mirror',
      words: 'reflections',
      settings: [{ mirror: true }, { mirror: false }],
      down: [{ card: 0.5, loss: 0.8 }],
    },
    ladder = { steps: [mirror], order: ['mirror'], pin: { shadow: 1 } };
  const opened = world(t, { device: PHONE, ladder });
  assert.equal(opened.seen.level.mirror, false);
  assert.equal(opened.sun.shadow.mapSize.x, 1024);
  assert.ok(opened.quality.reducedNow().includes('reflections'));
  assert.equal(world(t, { device: PHONE, ladder }, 'medium+card1').seen.level.mirror, true);
});

test('High by hand is whole on a phone', t => {
  const { quality, seen } = world(t, { device: PHONE });
  quality.chooseQuality('high');
  assert.equal(seen.screen, 1);
  assert.deepEqual(quality.reducedNow(), []);
  assert.throws(() => world(t, { device: PHONE, ladder: { pin: { fog: 1 } } }), /no step "fog"/);
});

test('a desk opens on High with everything whole, and gives up one part at a time without a smaller picture', t => {
  const whole = world(t, { device: DESK });
  assert.deepEqual(whole.seen.level, { ...QUALITY_LEVELS.high });
  assert.deepEqual(whole.quality.reducedNow(), []);
  const reduced = world(t, { device: DESK }, 'medium+card1');
  assert.equal(reduced.quality.getName(), 'medium');
  assert.ok(reduced.quality.reducedNow().length > 0);
  assert.equal(reduced.seen.screen, 1);
  const { card } = createQualityLadder({ steps: DESK_STEPS }).orders,
    first = createQualityLadder({ steps: DESK_STEPS }).reduced(card.at(-2));
  assert.deepEqual(first, ['shadows'], 'shadows drawn every other frame go first: it gains a frame and is not seen');
  for (const { settings } of DESK_STEPS)
    for (const figures of settings) assert.ok(!('screen' in figures) && !('world' in figures), "no part makes a desk's picture smaller");
});

test("a desk's Medium is the last setting of every part, and a world's own part comes with both presets", t => {
  const last = Object.assign({}, ...DESK_STEPS.map(({ settings }) => settings.at(-1))),
    mirror = { name: 'mirror', settings: [{ mirror: true }, { mirror: false }], down: [{ card: 0.5, loss: 0.8 }] },
    { quality, seen } = world(t, { device: DESK, ladder: { steps: [mirror] } });
  assert.equal(seen.level.mirror, true);
  quality.chooseQuality('medium');
  assert.equal(seen.level.mirror, false);
  for (const [key, value] of Object.entries(last)) assert.equal(seen.level[key], value, key);
  assert.equal(seen.post.bloomEvery, last.glowEvery);
  assert.equal(seen.post.aoEnabled, last.occlusion);
});

// The figures of every level a page may take by itself, as a world of the engine gets them, with the order Automatic goes in.
function figuresOn(aim) {
  const [steps, frame] = aim === 'performance' ? [PHONE_STEPS, PHONE_FRAME] : [DESK_STEPS, DESK_FRAME],
    ladder = createQualityLadder({ steps, frame }),
    laidOver = under => Object.fromEntries(LEVELS.map(each => [each, { ...under[each], ...ladder.figuresOf(each) }])),
    figuresOf = createLevelFigures(resolveDevicePresets(laidOver(QUALITY_LEVELS), { aim }, laidOver(PHONE_LEVELS)), ladder),
    sorted = value =>
      Array.isArray(value) || !value || typeof value !== 'object'
        ? value
        : Object.fromEntries(
            Object.keys(value)
              .sort()
              .map(key => [key, sorted(value[key])]),
          );
  return {
    orders: ladder.orders,
    levels: [...new Set([...ladder.names, ...ladder.orders.script])].map(name => [name, sorted(figuresOf(name))]),
  };
}

test('Low, Medium, High and what Automatic has between them are what they were: change a fingerprint only where a change was asked for', () => {
  const print = aim =>
    createHash('sha256')
      .update(JSON.stringify(figuresOn(aim)))
      .digest('hex')
      .slice(0, 16);
  assert.deepEqual([print('performance'), print('quality')], ['2bb392b73113ea14', 'e3cc27a155a3f90a']);
});

test('Ultra has every figure of the levels, none at less than High, and Automatic never takes it', () => {
  const { ultra, ...rest } = QUALITY_LEVELS,
    parts = Object.assign({}, ...PHONE_STEPS.map(({ settings }) => settings[0]));
  for (const [high, steps] of [
    [rest.high, DESK_STEPS],
    [{ ...rest.high, ...parts }, PHONE_STEPS],
  ]) {
    const { orders, names } = createQualityLadder({ steps });
    const levels = { ...rest, phone: PHONE_LEVELS.low, full: parts, high, ultra };
    assert.deepEqual(levelFaults({ levels, fuller: QUALITY_FULLER, automatic: [...names, ...orders.card, ...orders.script] }), []);
  }
});
