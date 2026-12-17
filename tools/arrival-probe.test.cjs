'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { arrivalPhoneScript, formatArrivalLine, parseArrivalArgs, summarizeFrameGaps } = require('./arrival-probe.cjs');

test('parseArrivalArgs parses addresses, jumps, screen, and flags', () => {
  const parsed = parseArrivalArgs([
    '--rounds=3',
    '--quality=medium',
    '--watch=5',
    '--settle=6000',
    '--threshold=35',
    '--stretches=4',
    '--stills',
    '--screen=1920x1080@2',
    'location/harbour',
    'location/village->location/harbour',
  ]);
  assert.equal(parsed.rounds, 3);
  assert.equal(parsed.quality, 'medium');
  assert.equal(parsed.watchSeconds, 5);
  assert.equal(parsed.settleMs, 6000);
  assert.equal(parsed.thresholdMs, 35);
  assert.equal(parsed.stretches, 4);
  assert.equal(parsed.stills, true);
  assert.equal(parsed.stillsOnly, false);
  assert.deepEqual(parsed.screen, { width: 1920, height: 1080, deviceScaleFactor: 2 });
  assert.deepEqual(parsed.targets, [
    { mode: 'address', address: 'location/harbour', label: 'location/harbour' },
    { mode: 'jump', from: 'location/village', to: 'location/harbour', label: 'location/village->location/harbour' },
  ]);

  const phone = parseArrivalArgs(['--phone-script', 'out/probe.js', '--jump=location/citadel', '--no-profile']);
  assert.equal(phone.phoneScript, 'out/probe.js');
  assert.equal(phone.jump, 'location/citadel');
  assert.equal(phone.profile, false);

  const emulated = parseArrivalArgs(['--phone', 'location/harbour']);
  assert.equal(emulated.phone, true);
  assert.equal(emulated.quality, 'medium');
  assert.equal(parseArrivalArgs(['--phone', '--quality=high', 'location/harbour']).quality, 'high');

  const fresh = parseArrivalArgs(['--fresh=7', '--parallel', 'location/harbour']);
  assert.deepEqual(fresh.targets, [{ mode: 'address', address: 'location/harbour', label: 'location/harbour' }]);
  assert.equal(fresh.renewal.fresh, true);
  assert.equal(fresh.renewal.start, 7);
  assert.equal(fresh.renewal.parallel, true);
  assert.equal(parseArrivalArgs(['location/harbour']).renewal.fresh, false);
});

test('summarizeFrameGaps computes max, maxShown, p95, and over-threshold frames', () => {
  const summary = summarizeFrameGaps(
    [
      { ms: 16.5, atMs: 16, phase: 'fade-out' },
      { ms: 92.4, atMs: 120, phase: 'hidden' },
      { ms: 16.7, atMs: 150, phase: 'fade-in' },
      { ms: 54.2, atMs: 220, phase: 'shown' },
      { ms: 16.6, atMs: 240, phase: 'shown' },
    ],
    40,
  );
  assert.equal(summary.count, 5);
  assert.equal(summary.maxMs, 92.4);
  assert.equal(summary.maxShownMs, 54.2);
  assert.equal(summary.over.length, 2);
  assert.deepEqual(summary.over[0], { ms: 92.4, atMs: 120, phase: 'hidden' });
  assert.deepEqual(summary.over[1], { ms: 54.2, atMs: 220, phase: 'shown' });
  assert.deepEqual(summarizeFrameGaps([], 40), { count: 0, maxMs: 0, maxShownMs: 0, p95Ms: 0, over: [] });
});

test('formatArrivalLine formats both address and jump summaries', () => {
  const addr = formatArrivalLine('this#1 address location/harbour', {
    mode: 'address',
    readyMs: 1850,
    revealMs: 910,
    revealFrames: 55,
    thresholdMs: 40,
    frames: [
      { ms: 16.6, atMs: 16, phase: 'fade-in' },
      { ms: 128.4, atMs: 145, phase: 'fade-in' },
    ],
  });
  assert.match(addr, /max\s+128\.4ms/);
  assert.match(addr, />40ms:\s*1/);
  assert.match(addr, /128@145\(f\)/);
  assert.match(addr, /ready 1850ms reveal \+910ms\/55f/);

  const jump = formatArrivalLine('this#1 jump village->harbour', {
    mode: 'jump',
    jumpMs: 880,
    jumpFrames: 52,
    thresholdMs: 40,
    frames: [{ ms: 16.7, atMs: 17, phase: 'shown' }],
  });
  assert.match(jump, />40ms:\s*0 \[none\]/);
  assert.match(jump, /jump 880ms\/52f/);
});

test('arrivalPhoneScript produces syntactically valid JS bound to the debug contract', () => {
  const source = arrivalPhoneScript({ debugName: 'WORLD', jumpTarget: 'location/citadel', watchMs: 3000 });
  assert.doesNotThrow(() => new Function(source));
  assert.match(source, /"debugName":"WORLD"/);
  assert.match(source, /"jumpTarget":"location\/citadel"/);
  assert.match(source, /"reportAddress":"\/__roamwright-report"/);
});
