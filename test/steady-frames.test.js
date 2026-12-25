import assert from 'node:assert/strict';
import test from 'node:test';
import { createSteadyFrames } from '../runtime/frames/steady-frames.js';

// A page whose frames come `gap` milliseconds apart for `seconds`, from `start`; returns the time after the last and the frames drawn.
function run(steady, start, seconds, gap) {
  let drawn = 0,
    now = start;
  for (const end = start + seconds * 1000; now < end; now += gap) if (steady.frame(now)) drawn++;
  return { now, drawn };
}

function page({ own = 0.8, least = 0.6, ...options } = {}) {
  const page = { scale: own, fitHeld: false, notes: [], time: 0 };
  page.steady = createSteadyFrames({
    ownScale: () => own,
    leastScale: () => least,
    setScale: scale => (page.scale = scale),
    judged: mode => mode === 'play',
    mode: () => 'play',
    holdFit: held => (page.fitHeld = held),
    note: (what, scale, shown) => page.notes.push([what, scale, Math.round(shown)]),
    clock: () => page.time,
    settleMs: 1000,
    stepSettleMs: 200,
    ...options,
  });
  return page;
}

test('frames at the full rate are all drawn and nothing is changed', () => {
  const p = page();
  const { drawn } = run(p.steady, 0, 10, 1000 / 60);
  assert.ok(drawn >= 600 && drawn <= 601);
  assert.equal(p.scale, 0.8);
  assert.equal(p.notes.length, 0);
  assert.equal(p.fitHeld, false);
});

test('a rate a little short shrinks the world a step at a time, and holds the fit meanwhile', () => {
  const p = page();
  const { now } = run(p.steady, 0, 6, 1000 / 52);
  assert.equal(p.notes[0][0], 'scale');
  assert.equal(p.notes[0][1], 0.75);
  assert.ok(p.scale < 0.8 && p.scale >= 0.6);
  assert.equal(p.fitHeld, true, 'a smaller world can still mend it: the preset is left alone');
  assert.equal(p.steady.pace.halved, false);
  run(p.steady, now, 30, 1000 / 52);
  assert.equal(p.scale, 0.6, 'down to the least, no further');
});

test('a preset without a smaller world that is a little short is left to the fit, which may step down', () => {
  const p = page({ own: 1, least: 1 });
  let held = false;
  for (let now = 0; now < 20000; now += 1000 / 52) (p.steady.frame(now), (held ||= p.fitHeld));
  assert.equal(held, false, 'nothing here can mend it: held, it would stay short for good');
  assert.equal(p.steady.pace.halved, false, 'and it is not uneven');
});

test('an uneven rate takes the least world at once, then every other refresh', () => {
  const p = page();
  let { now } = run(p.steady, 0, 5, 1000 / 40);
  assert.equal(p.scale, 0.6, 'the least at once');
  ({ now } = run(p.steady, now, 6, 1000 / 40));
  assert.equal(p.steady.pace.halved, true);
  assert.ok(p.notes.some(n => n[0] === 'halved'));
  assert.equal(p.fitHeld, false, 'nothing left to give: the fit may step down');
  const { drawn } = run(p.steady, now, 2, 1000 / 60);
  assert.ok(drawn >= 58 && drawn <= 62, 'every other refresh of sixty: ' + drawn);
});

test('the halved rate tries every refresh again after a while, and keeps it if it holds', () => {
  const p = page({ own: 1, least: 1 });
  let { now } = run(p.steady, 0, 5, 1000 / 40);
  assert.equal(p.steady.pace.halved, true);
  ({ now } = run(p.steady, now, 25, 1000 / 60));
  assert.equal(p.steady.pace.halved, false);
  assert.ok(p.notes.some(n => n[0] === 'full'));
  assert.equal(p.scale, 1, 'a preset with no smaller world is only ever halved');
});

test('a held pace draws every refresh at the preset`s own size, and other modes are not judged', () => {
  const p = page();
  let { now } = run(p.steady, 0, 6, 1000 / 52);
  assert.ok(p.scale < 0.8);
  p.time = now;
  p.steady.hold(true);
  assert.equal(p.scale, 0.8);
  const { drawn } = run(p.steady, now, 4, 1000 / 30);
  assert.equal(drawn, 120);
  assert.equal(p.steady.pace.halved, false);

  const idle = { scale: 1 };
  const steady = createSteadyFrames({ ownScale: () => 1, leastScale: () => 0.5, setScale: s => (idle.scale = s), judged: () => false });
  run(steady, 0, 10, 1000 / 20);
  assert.equal(idle.scale, 1);
  const off = createSteadyFrames({
    ownScale: () => 1,
    leastScale: () => 0.5,
    setScale: s => (idle.scale = s),
    judged: () => true,
    active: () => false,
  });
  run(off, 0, 10, 1000 / 20);
  assert.equal(idle.scale, 1);
});

// A page whose frames show `rate(scale)` a second at the world's share of each side drawn now, for `seconds`.
function runAt(p, start, seconds, rate) {
  let now = start;
  for (const end = start + seconds * 1000; now < end; now += 1000 / rate(p.scale)) {
    p.time = now;
    p.steady.frame(now);
  }
  return now;
}

const promptRecovery = { kept: 48, fullSeconds: 3, growMs: 4000, nextGrowMs: 0, retryMs: [6000, 45000, 120000, 300000] };

test('a world that shrank for a passing load grows back to its own size within seconds once the view fits', () => {
  const p = page({ getRecovery: () => promptRecovery });
  let now = run(p.steady, 0, 4, 1000 / 40).now; // a scene's first seconds: far short
  assert.equal(p.scale, 0.6, 'the least at once');
  now = runAt(p, now, 30, () => 60); // then the view fits a refresh at any size
  assert.equal(p.scale, 0.8, 'back to its own: ' + JSON.stringify(p.notes));
  assert.equal(p.steady.pace.halved, false);
});

test('a world that fits only part of the way grows to the largest size that holds, and tries the next later', () => {
  const p = page({ getRecovery: () => promptRecovery }),
    rate = scale => (scale > 0.71 ? 52 : 60); // the view holds sixty up to 0.7 of each side
  let now = run(p.steady, 0, 4, 1000 / 40).now;
  now = runAt(p, now, 40, rate);
  assert.equal(p.scale, 0.7, JSON.stringify(p.notes));
  const tries = p.notes.filter(([what, scale]) => what === 'scale' && scale === 0.75).length;
  runAt(p, now, 40, rate);
  assert.ok(
    p.notes.filter(([what, scale]) => what === 'scale' && scale === 0.75).length <= tries + 1,
    'a failed size is tried later and later',
  );
});

test('a halved rate goes back to every refresh where the view is short of sixty but not uneven', () => {
  const p = page({ own: 1, least: 1, getRecovery: () => promptRecovery });
  let { now } = run(p.steady, 0, 5, 1000 / 40); // a passing load: halved
  assert.equal(p.steady.pace.halved, true);
  ({ now } = run(p.steady, now, 15, 1000 / 50)); // the view's own rate, short but even enough
  assert.equal(p.steady.pace.halved, false, JSON.stringify(p.notes));
  assert.ok(p.notes.some(n => n[0] === 'full'));
});

test('reapplying a preset picks up its recovery settings, including the original thresholds when no override is present', () => {
  let recovery;
  const p = page({ own: 1, least: 1, getRecovery: () => recovery });
  let now = 0;
  for (const policy of [undefined, promptRecovery, undefined]) {
    recovery = policy;
    p.time = now;
    p.steady.presetChanged();
    now = runAt(p, now, 5, () => 40);
    assert.equal(p.steady.pace.halved, true);
    now = runAt(p, now, 25, () => 50);
    assert.equal(p.steady.pace.halved, !policy);
  }
});
