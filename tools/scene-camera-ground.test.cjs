'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  DEFAULT_LOW_MIN_HEIGHT,
  checkCatalogCameraGround,
  checkSceneCameraGround,
  collapseViolationSpans,
  formatCameraGroundReport,
  parseCameraGroundArgs,
} = require('./scene-camera-ground.cjs');
const { cameraSpanAt, isCameraSampleLow, isLowCameraRow, sampleCameraEye, sampleCarriedOrigin } = require('./scene-camera-track.cjs');

test('parseCameraGroundArgs parses flags, numeric options, and CSV filters', () => {
  assert.deepEqual(
    parseCameraGroundArgs([
      '--lands=coast,highland',
      '--only=ambush,parley',
      '--skip=draft',
      '--src=/repo/src',
      '--step=0.25',
      '--min=1.5',
      '--low-min=0.5',
      '--json',
      '--all-samples',
    ]),
    {
      lands: ['coast', 'highland'],
      only: ['ambush', 'parley'],
      skip: ['draft'],
      src: '/repo/src',
      stepSeconds: 0.25,
      minHeight: 1.5,
      lowMinHeight: 0.5,
      asJson: true,
      allSamples: true,
    },
  );
  assert.equal(parseCameraGroundArgs([]).lowMinHeight, DEFAULT_LOW_MIN_HEIGHT);
  assert.throws(() => parseCameraGroundArgs(['--bogus']), /unknown option/);
  assert.throws(() => parseCameraGroundArgs(['--step=0']), /positive/);
  assert.throws(() => parseCameraGroundArgs(['--min=-1']), /non-negative/);
  assert.throws(() => parseCameraGroundArgs(['--low-min=-0.2']), /non-negative/);
});

test('sampleCameraEye matches cubic smoothstep easing and hard-cut holding', () => {
  const origin = { x: 100, y: 20, z: -50 };
  const keys = [
    [0, 0, 2, 0, 0, 1, 5, 1],
    [10, 10, 4, 0, 0, 1, 5, 0],
    [10.1, -20, 6, 8, 0, 1, 0, 1],
    [20, -20, 6, 8, 0, 1, 0, 0],
  ];
  // midpoint of smoothstep(0.5) is exactly 0.5
  assert.deepEqual(sampleCameraEye(keys, 5, origin), { x: 105, y: 23, z: -50 });
  // quarter-point of smoothstep(0.25) is 0.15625
  const quarter = sampleCameraEye(keys, 2.5, origin);
  assert.ok(Math.abs(quarter.x - (100 + 1.5625)) < 1e-9);
  assert.ok(Math.abs(quarter.y - (20 + 2 + 2 * 0.15625)) < 1e-9);
  // before a hard cut at 10.1, holds key at 10
  assert.deepEqual(sampleCameraEye(keys, 10.05, origin), { x: 110, y: 24, z: -50 });
  const steady = keys.map((row, i) => (i ? row : [...row.slice(0, 7), row[7] ?? 0, row[8] ?? 40, { steady: true }]));
  assert.equal(sampleCameraEye(steady, 2.5, origin).x, 102.5, 'a steady key runs at one speed');
  // at the hard cut 10.1, jumps to the cut key
  assert.deepEqual(sampleCameraEye(keys, 10.1, origin), { x: 80, y: 26, z: -42 });
});

test('sampleCarriedOrigin tracks a camOn actor through place and move steps', () => {
  const anchor = { x: 10, y: 5, z: 20 };
  const event = {
    camOn: 'skiff',
    cast: { skiff: { p: [0, 0] } },
    steps: [
      [2, 'move', 'skiff', 20, -10, 4],
      [8, 'place', 'skiff', 50, 5],
    ],
  };
  assert.deepEqual(sampleCarriedOrigin(event, 1, anchor, event.steps), { x: 10, y: 5, z: 20 });
  assert.deepEqual(sampleCarriedOrigin(event, 4, anchor, event.steps), { x: 20, y: 5, z: 15 });
  assert.deepEqual(sampleCarriedOrigin(event, 7, anchor, event.steps), { x: 30, y: 5, z: 10 });
  assert.deepEqual(sampleCarriedOrigin(event, 8.5, anchor, event.steps), { x: 60, y: 5, z: 25 });
});

test('checkSceneCameraGround flags underground and sub-1.2 m eyes across hills and anchor shifts', () => {
  const groundAt = (x, z) => (x > 20 ? 15 : z < -20 ? 8 : 5);
  const anchors = {
    valley: { x: 0, y: 5, z: 0 },
    ridge: { x: 0, y: 8, z: -30 },
  };
  const scene = {
    id: 'ridge_watch',
    at: 'valley',
    dur: 7,
    steps: [[5, 'anchor', 'ridge']],
    cam: [
      // over valley (ground 5 m, eye 7 m, clearance +2.0 m)
      [0, 0, 2, 0, 0, 1, 5, 1],
      [1.5, 0, 2, 0, 0, 1, 5, 0],
      // over hill at x 30 (ground 15 m, eye 8 m, clearance -7.0 m, underground)
      [2, 30, 3, 0, 0, 1, 0, 1],
      [3.5, 30, 3, 0, 0, 1, 0, 0],
      // back over valley (ground 5 m, eye 7 m, clearance +2.0 m)
      [4, 0, 2, 0, 0, 1, 5, 1],
      [4.5, 0, 2, 0, 0, 1, 5, 0],
      // anchor shifted to ridge (ground 8 m, eye 8.9 m, clearance +0.9 m below 1.2 m)
      [5, 0, 0.9, 0, 0, 1, 5, 1],
      [7, 0, 0.9, 0, 0, 1, 5, 0],
    ],
  };
  const result = checkSceneCameraGround(scene, {
    groundAt,
    resolveAnchor: (ev, key) => anchors[key || ev.at],
    stepSeconds: 0.5,
    minHeight: 1.2,
  });
  assert.equal(result.ok, false);
  assert.equal(result.minClearance, -7);
  assert.equal(result.minAt, 2);
  assert.equal(result.spans.length, 2);
  assert.deepEqual(
    result.spans.map(s => [s.from, s.to, s.worstClearance]),
    [
      [2, 3.5, -7],
      [5, 7, 0.9],
    ],
  );
});

test('checkSceneCameraGround respects explicit lensFloor when above ground and rejects underground eyes', () => {
  const groundAt = () => 10;
  const resolveAnchor = () => ({ x: 0, y: 10, z: 0 });
  const lowOk = checkSceneCameraGround(
    {
      id: 'low_ok',
      dur: 2,
      lensFloor: 0.3,
      cam: [
        [0, 0, 0.4, 0, 0, 1, 5, 1],
        [2, 0, 0.4, 0, 0, 1, 5, 0],
      ],
    },
    { groundAt, resolveAnchor },
  );
  assert.equal(lowOk.ok, true);
  assert.equal(lowOk.threshold, 0.3);

  const underground = checkSceneCameraGround(
    {
      id: 'low_buried',
      dur: 2,
      lensFloor: 0.3,
      cam: [
        [0, 0, -0.2, 0, 0, 1, 5, 1],
        [2, 0, -0.2, 0, 0, 1, 5, 0],
      ],
    },
    { groundAt, resolveAnchor },
  );
  assert.equal(underground.ok, false);
  assert.equal(underground.minClearance, -0.2);
});

test('checkSceneCameraGround accepts deliberate low-marked rows down to 0.4 m, isolates hard cuts, and rejects below-floor or buried eyes', () => {
  const groundAt = () => 10;
  const resolveAnchor = () => ({ x: 0, y: 10, z: 0 });
  assert.equal(isLowCameraRow([0, 0, 0.8, 0, 0, 1, 5, 1, 0, 'low']), true);
  assert.equal(isLowCameraRow([0, 0, 0.8, 0, 0, 1, 5, 1, 0, { low: true }]), true);
  assert.equal(isLowCameraRow([0, 0, 0.8, 0, 0, 1, 5, 1, 38]), false);
  assert.equal(isLowCameraRow([0, 0, 0.8, 0, 0, 1, 5, 1, 0, false]), false);

  const mixedKeys = [
    [0, 0, 1.6, 0, 0, 1, 5, 1],
    [1.9, 0, 1.6, 0, 0, 1, 5, 0],
    [2, 0, 0.45, 0, 0, 0.5, 5, 1, 0, 'low'],
    [4, 0, 0.9, 0, 0, 0.5, 5, 0, 0, 'low'],
    [4.1, 0, 1.0, 0, 0, 1, 5, 1], // unmarked after a hard cut: must fail
    [6, 0, 1.0, 0, 0, 1, 5, 0],
  ];
  assert.equal(isCameraSampleLow(mixedKeys, 1), false);
  assert.equal(isCameraSampleLow(mixedKeys, 1.95), false);
  assert.equal(isCameraSampleLow(mixedKeys, 2), true);
  assert.equal(isCameraSampleLow(mixedKeys, 3.5), true);
  assert.equal(isCameraSampleLow(mixedKeys, 4.1), false);

  const mixed = checkSceneCameraGround({ id: 'mixed_low', dur: 6, cam: mixedKeys }, { groundAt, resolveAnchor });
  assert.equal(mixed.ok, false);
  assert.equal(mixed.spans.length, 1);
  assert.equal(mixed.spans[0].from, 4.5);
  assert.equal(mixed.spans[0].to, 6);

  const lowPass = checkSceneCameraGround(
    {
      id: 'low_pass',
      dur: 4,
      cam: [
        [0, 0, 0.4, 0, 0, 0.6, 5, 1, 36, 'low'],
        [4, 0, 1.1, 0, 0, 0.6, 5, 0, 36, 'low'],
      ],
    },
    { groundAt, resolveAnchor },
  );
  assert.equal(lowPass.ok, true);

  const tooLow = checkSceneCameraGround(
    {
      id: 'low_too_low',
      dur: 2,
      cam: [
        [0, 0, 0.35, 0, 0, 0.5, 5, 1, 0, 'low'],
        [2, 0, 0.35, 0, 0, 0.5, 5, 0, 0, 'low'],
      ],
    },
    { groundAt, resolveAnchor },
  );
  assert.equal(tooLow.ok, false);
  assert.equal(tooLow.violations[0].threshold, 0.4);
  assert.equal(tooLow.violations[0].low, true);

  const buriedLow = checkSceneCameraGround(
    {
      id: 'low_underground',
      dur: 2,
      cam: [
        [0, 0, -0.1, 0, 0, 0.5, 5, 1, 0, 'low'],
        [2, 0, -0.1, 0, 0, 0.5, 5, 0, 0, 'low'],
      ],
    },
    { groundAt, resolveAnchor },
  );
  assert.equal(buriedLow.ok, false);
  assert.equal(buriedLow.minClearance, -0.1);
});

test('checkCatalogCameraGround filters by only/skip and formats deterministic text and JSON reports', () => {
  const groundAt = () => 0;
  const resolveAnchor = () => ({ x: 0, y: 0, z: 0 });
  const scenes = [
    {
      id: 'clear_shot',
      dur: 2,
      cam: [
        [0, 0, 1.8, 0, 0, 1, 5, 1],
        [2, 0, 1.8, 0, 0, 1, 5, 0],
      ],
    },
    {
      id: 'buried_shot',
      dur: 2,
      cam: [
        [0, 0, -2.5, 0, 0, 1, 5, 1],
        [2, 0, -2.5, 0, 0, 1, 5, 0],
      ],
    },
  ];
  const full = checkCatalogCameraGround(scenes, { groundAt, resolveAnchor });
  assert.equal(full.ok, false);
  assert.equal(full.checked, 2);
  assert.equal(full.failed.length, 1);

  const text = formatCameraGroundReport([{ land: 'coast', ...full }]);
  assert.match(text, /FAIL buried_shot\s+min=-2\.50m at t=0s/);
  assert.match(text, /UNDERGROUND/);
  assert.match(text, /FAIL: 2 scenes, 1 failed/);

  const parsed = JSON.parse(formatCameraGroundReport([{ land: 'coast', ...full }], { asJson: true }));
  assert.equal(parsed[0].land, 'coast');
  assert.equal(parsed[0].failed[0].id, 'buried_shot');

  const skipped = checkCatalogCameraGround(scenes, { groundAt, resolveAnchor, skip: ['buried_shot'] });
  assert.equal(skipped.ok, true);
  assert.match(formatCameraGroundReport([{ land: 'coast', ...skipped }]), /PASS: 1 scenes, 0 failed/);

  assert.equal(collapseViolationSpans([], 0.5).length, 0);
});

test('checkSceneCameraGround replays state steps via onState and restores default state afterward', () => {
  let active = 'surface';
  const transitions = [];
  const groundAt = () => (active === 'cavern' ? -20 : 25);
  const resolveAnchor = () => ({ x: 0, y: 25, z: 0 });
  const scene = {
    id: 'cavern_cut',
    dur: 6,
    steps: [[3, 'state', 'cavern']],
    cam: [
      [0, 0, 2, 0, 0, 1, 5, 1],
      [2.5, 0, 2, 0, 0, 1, 5, 0],
      // eye is y = 25 + (-43) = -18, which is +2 m above cavern floor (-20)
      [3, 0, -43, 0, 0, -44, 5, 1],
      [6, 0, -43, 0, 0, -44, 5, 0],
    ],
  };
  const result = checkSceneCameraGround(scene, {
    groundAt,
    resolveAnchor,
    onState: next => {
      active = next ?? 'surface';
      transitions.push(next);
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.minClearance, 2);
  assert.equal(active, 'surface');
  assert.deepEqual(transitions, ['cavern', null]);

  const hooks = [];
  checkCatalogCameraGround([scene], {
    groundAt,
    resolveAnchor,
    beforeScene: ev => hooks.push(`before:${ev.id}`),
    afterScene: ev => hooks.push(`after:${ev.id}`),
    onState: next => {
      active = next ?? 'surface';
    },
  });
  assert.deepEqual(hooks, ['before:cavern_cut', 'after:cavern_cut']);
});

test('checkSceneCameraGround resolves the opening anchor before a state step at 0 s', () => {
  let active = 'deck';
  const groundAt = () => (active === 'sunk' ? -6 : 1.5);
  const resolveAnchor = () => ({ x: 0, y: groundAt(0, 0), z: 0 });
  const scene = {
    id: 'sunk_open',
    dur: 4,
    steps: [[0, 'state', 'sunk']],
    // eye is y = 1.5 + (-1) = 0.5 from the deck's anchor, 6.5 m over the sunk floor (-6)
    cam: [
      [0, 0, -1, 0, 0, -1, 5, 1],
      [4, 0, -1, 0, 0, -1, 5, 0],
    ],
  };
  const result = checkSceneCameraGround(scene, {
    groundAt,
    resolveAnchor,
    onState: next => {
      active = next ?? 'deck';
    },
  });
  assert.equal(result.ok, true);
  assert.equal(result.minClearance, 6.5);
  assert.equal(active, 'deck');
});
