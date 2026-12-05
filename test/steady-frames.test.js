import assert from 'node:assert/strict';
import test from 'node:test';
import { createSteadyFrames } from '../runtime/steady-frames.js';

// A page whose frames come `gap` milliseconds apart for `seconds`, from `start`; returns the time after the last and the frames drawn.
function run(steady, start, seconds, gap) {
  let drawn = 0,
    now = start;
  for (const end = start + seconds * 1000; now < end; now += gap) if (steady.frame(now)) drawn++;
  return { now, drawn };
}

function page({ own = 0.8, least = 0.6 } = {}) {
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
