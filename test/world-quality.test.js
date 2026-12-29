import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHash } from 'node:crypto';
import { resolveDevicePresets } from '../runtime/device/device-quality.js';
import { levelFaults } from '../runtime/device/level-faults.js';
import { createLevelFigures } from '../runtime/device/quality-ladder.js';
import { LEVELS, presetOf } from '../runtime/device/quality-store.js';
import { createWholeLadder } from '../runtime/device/whole-ladder.js';
import { FOLLOWED_STEPS, createWorldLevels } from '../rendering/world/world-levels.js';
import {
  DESK_FRAME,
  DESK_MEDIUM,
  DESK_STEPS,
  PHONE_FRAME,
  PHONE_MEDIUM,
  PHONE_STEPS,
  QUALITY_FULLER,
  QUALITY_LEVELS,
  createWorldQuality,
} from '../rendering/world/world-quality.js';

const DESK_LADDER = { steps: DESK_STEPS, medium: DESK_MEDIUM, frame: DESK_FRAME },
  PHONE_LADDER = { steps: PHONE_STEPS, medium: PHONE_MEDIUM, frame: PHONE_FRAME };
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
// what a part has at a phone's Medium, and how many parts have less than their whole there
const leastOf = name => PHONE_STEPS.find(step => step.name === name).settings.at(PHONE_MEDIUM[name] ?? -1),
  GIVEN_UP = PHONE_STEPS.filter(({ name }) => PHONE_MEDIUM[name] !== 0).length;

test('a phone opens at Medium, with every part at its least, and says what is reduced', t => {
  const { quality, seen, sun, shadowCfg } = world(t, { device: PHONE });
  assert.equal(seen.name, 'medium');
  assert.equal(sun.shadow.mapSize.x, leastOf('shadow').shadow);
  assert.equal(shadowCfg.every, leastOf('shadow').shadowEvery);
  assert.equal(seen.screen, leastOf('size').drawScale);
  assert.equal(seen.clouds, leastOf('air').clouds);
  assert.equal(quality.reducedNow()[0], 'size of the picture');
  assert.equal(quality.reducedNow().length, GIVEN_UP);
});

test('it opens on the level between two presets that held on a former visit, called by its preset', t => {
  const { quality, seen } = world(t, { device: PHONE }, 'medium+card1');
  assert.equal(seen.name, 'medium');
  assert.equal(quality.getName(), 'medium');
  assert.equal(quality.reducedNow().length, GIVEN_UP - 1);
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
  const { orders, reduced: givenUp } = createWholeLadder(DESK_LADDER),
    first = givenUp(orders.card.at(-2));
  assert.deepEqual(first, ['shadows'], 'shadows drawn every other frame go first: it gains a frame and is not seen');
  for (const { settings } of DESK_STEPS)
    for (const figures of settings)
      assert.ok(!('drawScale' in figures) && !('worldScale' in figures), "no part makes a desk's picture smaller");
});

test("a desk's Medium is the last setting of every part, and a world's own part comes with both presets", t => {
  const last = Object.assign({}, ...DESK_STEPS.map(({ name, settings }) => settings.at(DESK_MEDIUM[name] ?? -1))),
    mirror = { name: 'mirror', settings: [{ mirror: true }, { mirror: false }], down: [{ card: 0.5, loss: 0.8 }] },
    { quality, seen } = world(t, { device: DESK, ladder: { steps: [mirror] } });
  assert.equal(seen.level.mirror, true);
  quality.chooseQuality('medium');
  assert.equal(seen.level.mirror, false);
  for (const [key, value] of Object.entries(last)) assert.equal(seen.level[key], value, key);
  assert.equal(seen.post.bloomEvery, last.bloomEvery);
  assert.equal(seen.post.aoEnabled, last.aoEnabled);
});

// The figures of every level a page may take by itself, as a world of the engine gets them, with the order Automatic goes in.
function figuresOn(aim) {
  const ladder = createWholeLadder(aim === 'performance' ? PHONE_LADDER : DESK_LADDER),
    laidOver = under => Object.fromEntries(LEVELS.map(each => [each, { ...under[each], ...ladder.figuresOf(each) }])),
    figuresOf = createLevelFigures(resolveDevicePresets(laidOver(QUALITY_LEVELS), { aim }, laidOver({})), ladder),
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
  assert.deepEqual([print('performance'), print('quality')], ['fceea55da709c67f', '3b904c67ac23d621']);
});

test('Ultra has every figure of the levels, none at less than High, and Automatic never takes it', () => {
  const { ultra, ...rest } = QUALITY_LEVELS,
    parts = Object.assign({}, ...PHONE_STEPS.map(({ settings }) => settings[0]));
  for (const [high, ladder] of [
    [rest.high, DESK_LADDER],
    [{ ...rest.high, ...parts }, PHONE_LADDER],
  ]) {
    const { orders, names, figuresOf } = createWholeLadder(ladder);
    const levels = { ...rest, phone: figuresOf('low'), full: parts, high, ultra };
    assert.deepEqual(levelFaults({ levels, fuller: QUALITY_FULLER, automatic: [...names, ...orders.card, ...orders.script] }), []);
  }
});

test('Low is reached by small steps, and what the eye misses most is given up there alone', () => {
  for (const ladder of [DESK_LADDER, PHONE_LADDER]) {
    const { orders, figuresOf, placeOf, reduced, timesOf } = createWholeLadder(ladder);
    for (const order of Object.values(orders)) {
      const below = order.slice(1, order.indexOf('medium'));
      assert.ok(below.length >= 2 && below.every(level => presetOf(level) === 'low'), `${order}`);
      for (const level of below) {
        const { post, shadow, crowd } = figuresOf(level);
        assert.ok(post && shadow > 0 && crowd === 1, `${level}: the passes, the sun's shadows and everybody are still there`);
      }
      order.slice(1).forEach((level, i) => {
        const [less, more] = [placeOf(order[i]), placeOf(level)];
        assert.ok(
          Object.keys(more).every(name => more[name] <= less[name]),
          `${level} gives back, and takes nothing`,
        );
        const { card, script } = timesOf(order[i], level);
        assert.ok(card >= 1 && script >= 1, level);
      });
    }
    assert.deepEqual(reduced('low').slice(0, 3).sort(), ['people about', 'shadows', 'soft edges and glow']);
    const low = figuresOf('low');
    assert.deepEqual([low.post, low.shadow, low.crowd], [false, 0, 0.5]);
  }
});

test('a tool draws with any place on the ladder, and starts where the device does', t => {
  const { quality, seen, sun } = world(t, { device: PHONE }),
    { start, full, use, steps } = quality.byHand;
  assert.equal(start.shadow, PHONE_MEDIUM.shadow);
  assert.ok(steps.every(({ name }) => full[name] === 0));
  use({ ...full, shadow: 3, size: 2 }, 0.5);
  assert.equal(sun.shadow.mapSize.x, PHONE_STEPS.find(({ name }) => name === 'shadow').settings[3].shadow);
  assert.equal(seen.screen, 0.375);
  assert.equal(seen.level.crowd, 1);
});

test('a part that nothing here has is idle, and one that a world raises is told each level', () => {
  const levels = createWorldLevels(),
    told = [];
  assert.deepEqual(levels.idle(), [...FOLLOWED_STEPS]);
  levels.tell({ reach: 1 });
  let isWet = false;
  const leave = levels.follow({ houses: true, mirror: () => isWet }, ({ reach }) => told.push(reach));
  assert.deepEqual(levels.idle(), ['people', 'crowd', 'mirror']);
  isWet = true;
  assert.deepEqual(levels.idle(), ['people', 'crowd']);
  levels.tell({ reach: 0.6 });
  leave();
  levels.tell({ reach: 1 });
  assert.deepEqual(told, [1, 0.6]);
});

test('a level of other programs waits until they have linked, and one chosen meanwhile takes its place', async t => {
  const asked = [],
    { quality, seen } = world(t, {
      device: DESK,
      link: (level, signal) => new Promise(done => asked.push({ level, signal, done })),
    });
  quality.chooseQuality('medium');
  assert.equal(seen.name, 'medium');
  assert.equal(asked.length, 0); // drawn by the same programs as before
  quality.chooseQuality('low');
  assert.equal(seen.name, 'medium');
  assert.equal(asked[0].level.post, false);
  quality.chooseQuality('high'); // by the programs still in use
  assert.equal(seen.name, 'high');
  assert.ok(asked[0].signal.aborted);
  asked[0].done();
  await null;
  assert.equal(seen.name, 'high');
  quality.chooseQuality('low');
  asked[1].done();
  await null;
  assert.equal(seen.name, 'low');
});

test('a change from Low to Medium that hangs is given up after some seconds: the picture goes on at Low, the console says so, and it may be asked for again', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const told = t.mock.method(console, 'warn', () => {});
  let hangs = false,
    signal = null;
  const { quality, seen } = world(t, {
    device: DESK,
    link: (_, stop) => ((signal = stop), hangs ? new Promise(() => {}) : null),
  });
  quality.chooseQuality('low');
  hangs = true;
  quality.chooseQuality('medium');
  t.mock.timers.tick(9000);
  assert.equal(seen.name, 'low');
  assert.equal(told.mock.callCount(), 0);
  t.mock.timers.tick(1500);
  assert.equal(seen.name, 'low');
  assert.equal(quality.getName(), 'low');
  assert.equal(quality.levelNow(), 'low');
  assert.equal(quality.chosenQuality(), 'low');
  assert.equal(quality.getLevel().post, false);
  assert.ok(signal.aborted);
  assert.match(told.mock.calls[0].arguments[0], /medium is given up.*stays at low/);
  hangs = false;
  quality.chooseQuality('medium');
  assert.equal(seen.name, 'medium');
  t.mock.timers.tick(20000);
  assert.equal(told.mock.callCount(), 1);
});

test('a change whose programs fail is given up at once', async t => {
  const told = t.mock.method(console, 'warn', () => {}),
    { quality, seen } = world(t, { device: DESK, link: () => Promise.reject(new Error('the card is gone')) });
  quality.chooseQuality('medium');
  quality.chooseQuality('low');
  await new Promise(setImmediate);
  assert.equal(seen.name, 'medium');
  assert.equal(quality.getName(), 'medium');
  assert.match(told.mock.calls[0].arguments[0], /the card is gone/);
});

test('the level an address names goes before one the world holds; without it the world holds its own', t => {
  const own = Object.getOwnPropertyDescriptor(globalThis, 'location'),
    openAt = search => {
      Object.defineProperty(globalThis, 'location', { value: { pathname: '/w/', search }, configurable: true });
      return world(t, { device: DESK, level: 'medium' }).quality;
    };
  t.after(() => (own ? Object.defineProperty(globalThis, 'location', own) : delete globalThis.location));
  assert.equal(openAt('').getName(), 'medium');
  assert.equal(openAt('?quality=low').getName(), 'low');
  assert.equal(openAt('?quality=ultra').chosenQuality(), 'ultra');
  assert.equal(openAt('?quality=auto').chosenQuality(), null);
});
