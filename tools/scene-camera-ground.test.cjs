'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  checkCatalogCameraGround,
  checkSceneCameraGround,
  collapseViolationSpans,
  formatCameraGroundReport,
  parseCameraGroundArgs,
  sampleCameraEye,
  sampleCarriedOrigin,
} = require('./scene-camera-ground.cjs');

test('parseCameraGroundArgs parses flags, numeric options, and CSV filters', () => {
  assert.deepEqual(
    parseCameraGroundArgs([
      '--lands=coast,highland',
      '--only=ambush,parley',
      '--skip=draft',
      '--src=/repo/src',
      '--step=0.25',
      '--min=1.5',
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
      asJson: true,
      allSamples: true,
    },
  );
  assert.throws(() => parseCameraGroundArgs(['--bogus']), /unknown option/);
  assert.throws(() => parseCameraGroundArgs(['--step=0']), /positive/);
  assert.throws(() => parseCameraGroundArgs(['--min=-1']), /non-negative/);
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
      // t=0..1.5: over valley (ground=5), eye=7 (clearance +2.0 m, OK)
      [0, 0, 2, 0, 0, 1, 5, 1],
      [1.5, 0, 2, 0, 0, 1, 5, 0],
      // t=2..3.5: over hill (x=30, ground=15), eye=5+3=8 (clearance -7.0 m, UNDERGROUND)
      [2, 30, 3, 0, 0, 1, 0, 1],
      [3.5, 30, 3, 0, 0, 1, 0, 0],
      // t=4..4.5: back over valley (ground=5), eye=7 (clearance +2.0 m, OK)
      [4, 0, 2, 0, 0, 1, 5, 1],
      [4.5, 0, 2, 0, 0, 1, 5, 0],
      // t=5..7: anchor shifted to ridge (y=8, ground=8), eye=8+0.9=8.9 (clearance +0.9 m < 1.2 m)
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
