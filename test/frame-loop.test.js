import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFrameLoop } from '../runtime/frames/frame-loop.js';
import { whenIdle } from '../runtime/frames/when-idle.js';

function run(options = {}) {
  const said = [];
  let asked = 0,
    clock = 0;
  const loop = createFrameLoop({
    step: (dt, _now, drawn) => (said.push(['step', Number(dt.toFixed(3))]), drawn),
    render: () => said.push(['render']),
    requestFrame: () => asked++,
    clock: () => (clock += 2),
    ...options,
  });
  return { ...loop, said, asked: () => asked };
}

test('the first frame marks the time, each after it is a step and a drawing, and a hitch is not made up all at once', () => {
  const l = run({ onResume: () => l.said.push(['resumed']) });
  l.frame(1000);
  l.frame(1016);
  l.frame(2016);
  assert.deepEqual(l.said, [['resumed'], ['step', 0.016], ['render'], ['step', 0.1], ['render']]);
  assert.equal(l.asked(), 3);
  l.rest();
  l.frame(9000);
  assert.deepEqual(l.said.at(-1), ['resumed']);
});

test('a paused world neither steps nor counts the time it lay still', () => {
  let paused = false;
  const l = run({ isPaused: () => paused });
  l.frame(1000);
  paused = true;
  l.frame(5000);
  paused = false;
  l.frame(9000);
  assert.deepEqual(l.said, []);
  l.frame(9020);
  assert.deepEqual(l.said[0], ['step', 0.02]);
});

test('a frame passed over is not stepped, and one under a panel is stepped and not drawn', () => {
  let take = true;
  const l = run({ takeFrame: () => take, isDrawn: () => false });
  l.frame(1000);
  take = false;
  l.frame(1016);
  take = true;
  l.frame(1032);
  assert.deepEqual(l.said, [['step', 0.032]]);
});

test('the readings cover half a second, or what there is when they are asked for', () => {
  const read = [],
    l = run({ onReadout: r => read.push({ ...r }) });
  l.frame(1000);
  for (let i = 1; i <= 25; i++) l.frame(1000 + 20 * i);
  assert.equal(read.length, 1);
  assert.equal(Math.round(read[0].fps), 50);
  assert.equal(read[0].frames, 25);
  assert.equal(read[0].scriptMs, 2);
  l.readOutSoon();
  l.frame(1510);
  assert.equal(read.length, 2);
  assert.equal(Math.round(read[1].ms), 10);
});

test('an idle task waits for the page, or for a timer where the page cannot say', () => {
  const asked = [];
  whenIdle(() => asked.push('ran'), { timeout: 40, page: { requestIdleCallback: (f, o) => (asked.push(o.timeout), f()) } });
  whenIdle(() => asked.push('ran'), { otherwise: 9, page: { setTimeout: (f, ms) => (asked.push(ms), f()) } });
  assert.deepEqual(asked, [40, 'ran', 9, 'ran']);
});
