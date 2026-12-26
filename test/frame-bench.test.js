// What a page tells of its own frames, on a renderer and a card that only count.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrameBench } from '../rendering/measure/frame-bench.js';
import { createProbeFilm, inHeldLight } from '../runtime/frames/probe-world.js';

function benchOn(given = {}) {
  const seen = { steps: 0, draws: 0 },
    page = { mode: 'play' },
    renderer = { info: { render: { calls: 7, triangles: 90 } }, domElement: { width: 800, height: 600 } };
  const made = createFrameBench({
    page,
    step: () => seen.steps++,
    draw: () => seen.draws++,
    renderer,
    cardDone: async () => ({ at: performance.now() }),
    ...given,
  });
  return { ...made, page, seen };
}

test('the frames are handed over back to back, and the loop rests meanwhile', async () => {
  const { bench, page, seen } = benchOn(),
    told = await bench(5);
  assert.deepEqual(seen, { steps: 6, draws: 6 }, 'one more before the clock starts');
  assert.deepEqual([told.calls, told.tris, told.px, page.measuring], [7, 90, '800x600', false]);
  await assert.rejects(benchOn({ isReady: () => false }).bench(), /still being built/);
});

test('each part is left out by itself and put back', async () => {
  const turns = [],
    part = name => ({ off: () => turns.push(`-${name}`), back: () => turns.push(`+${name}`) });
  const { stageTimes } = benchOn({ stages: () => ({ shade: part('shade'), glow: null, mirror: part('mirror') }) }),
    told = await stageTimes();
  assert.deepEqual(turns, ['-shade', '+shade', '-mirror', '+mirror']);
  assert.deepEqual([Object.keys(told), told.glow], [['whole', 'script', 'shade', 'glow', 'mirror'], 0]);
});

test('the fixed views are gone through at one hour each, and the visitor has the page back as it was', async () => {
  const air = { time: 0.3, flow: true },
    turns = [],
    at = { x: 4, y: 2, z: 6 };
  const { perfTest, page } = benchOn({
    views: {
      list: () => [
        { name: 'the quay', hour: 0.5, eye: at, target: at },
        { name: 'the mill', hour: 0.6, eye: at, target: at },
      ],
      camera: { position: { copy() {} }, lookAt() {} },
      player: { x: 0, z: 0 },
      air,
      holdQuality: isHeld => turns.push(isHeld),
      holdSize: wide => turns.push(wide),
      note: () => ({ hour: air.time, mode: page.mode }),
      end: () => turns.push('end'),
    },
  });
  const rows = await perfTest({ w: 100, h: 50, only: 'mill' });
  assert.deepEqual([rows.length, rows[0].view, rows[0].hour, rows[0].mode, rows.size], [1, 'the mill', 0.6, 'inspect', '200x100']);
  assert.deepEqual([turns, air, page.mode], [[true, 100, 'end', 0, false], { time: 0.3, flow: true }, 'play']);
});

test('a film is wound on without a picture and held, and the light stands for the long trials alone', async () => {
  const director = { ev: { id: 'arrival' }, t: 0, ready: true, ending: false, paused: false },
    page = { mode: 'scene' };
  let landed = 0;
  const film = createProbeFilm({ director, page, step: seconds => (director.t += seconds), land: () => landed++ });
  await film.seekScene(3);
  assert.ok(Math.abs(director.t - 3) < 0.1, String(director.t));
  assert.deepEqual([landed, page.measuring, film.getScene().active], [1, undefined, true]);
  film.holdScene(true);
  assert.equal(director.paused, true);
  const air = { flow: true };
  assert.equal(await inHeldLight(air, 'density', async () => air.flow), false);
  assert.equal(await inHeldLight(air, 'cuts', async () => air.flow), true);
  assert.equal(air.flow, true);
});
