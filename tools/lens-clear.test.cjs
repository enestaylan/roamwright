'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { buildMeshBvh, checkShotLens, createLensJudge } = require('./lens-clear.cjs');
const { createMovementJudge } = require('./movement-check.cjs');

const DT = 1 / 30;
const CAMERA = { eye: [0, 1.65, 5], aim: [0, 1.55, 0], fov: 48, aspect: 16 / 9 };
const SPEAKER = { kind: 'head', id: 'speaker', actorId: 'speaker', point: [0, 1.62, 0], radius: 0.1, speaking: true };
const AIM = { kind: 'aim', id: 'aim', point: [0, 1.55, 0] };

function runShot(obstaclesAt, { seconds = 2, targets = [SPEAKER, AIM], camera = CAMERA, cutAt = -1, limits } = {}) {
  const judge = createLensJudge(limits);
  for (let i = 0; i <= Math.round(seconds / DT); i++) {
    const t = i * DT;
    const cut = cutAt >= 0 && Math.abs(t - cutAt) < DT * 0.5;
    judge.frame({
      film: 'test_film',
      t,
      dt: DT,
      cut,
      lens: { camera, targets, obstacles: obstaclesAt(t) },
    });
  }
  return judge.faults();
}

/** Builds a small axis-aligned box as a raw triangle mesh for BVH tests. */
function boxMesh(x0, y0, z0, x1, y1, z1) {
  const faces = [
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    [
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
    ],
    [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    [
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
    ],
    [
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
    ],
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
  ];
  const out = [];
  for (const [a, b, c, d] of faces) out.push(...a, ...b, ...c, ...a, ...c, ...d);
  return buildMeshBvh(new Float32Array(out));
}

test('a mast before a face is reported with blocker, time, duration and coverage', () => {
  const mast = { kind: 'cylinder', name: 'mainmast', a: [0, 0, 2.5], b: [0, 12, 2.5], radius: 0.22 };
  const faults = runShot(() => [mast], { seconds: 2 });
  const head = faults.find(f => f.targetKind === 'head');
  assert.ok(head, 'mast before face must report a head fault');
  assert.equal(head.film, 'test_film');
  assert.equal(head.blocker, 'mainmast');
  assert.ok(head.duration >= 1.9, `expected duration ~2s, got ${head.duration}`);
  assert.ok(head.faceCover >= 0.9, `expected face covered >=90%, got ${head.faceCover}`);
  assert.ok(head.widthShare > 0.08, `expected mast width >8% of frame, got ${head.widthShare}`);
  assert.match(head.measure, /mainmast covers \d+% of face/);
});

test('a rope beside a face is no fault', () => {
  // Shroud 0.45 m to the right of the line of sight at z = 2.5: clear of the 0.1 m face disc and clear of aim.
  const rope = { kind: 'line', name: 'shroud', a: [0.45, 0, 2.5], b: [0.45, 10, 2.5], radius: 0.022 };
  assert.deepEqual(
    runShot(() => [rope], { seconds: 3 }),
    [],
  );
});

test('a thin rope crossing briefly (< 1% width, < 0.5 s) is no fault, but staying across the face is', () => {
  // Radius 0.01 m -> 2 cm diameter at distance 2.5 m (~0.5% of picture width on 48 deg 16:9).
  const thinBrief = t => {
    const x = t >= 0.8 && t <= 1.1 ? 0 : 2; // crosses for 0.3 s (< 0.5 s)
    return [{ kind: 'line', name: 'ratline', a: [x, 0, 2.5], b: [x, 8, 2.5], radius: 0.01 }];
  };
  assert.deepEqual(runShot(thinBrief, { seconds: 2 }), []);

  // Same thin rope sitting across the face for 1.2 s (>= 0.5 s) IS a fault.
  const thinStays = t => {
    const x = t >= 0.5 && t <= 1.7 ? 0 : 2;
    return [{ kind: 'line', name: 'ratline', a: [x, 0, 2.5], b: [x, 8, 2.5], radius: 0.01 }];
  };
  const faults = runShot(thinStays, { seconds: 2.5 });
  assert.ok(faults.some(f => f.targetId === 'speaker' && f.blocker === 'ratline' && f.duration >= 1.1));
});

test('a shoulder that passes in front of a face is reported, while the speaker’s own shoulder is ignored', () => {
  const passer = t => {
    // Walks across z = 2.5 from x = -0.8 to x = +0.8 in 1.6 s: shoulder crosses the lens for ~0.4 s.
    const x = -0.8 + t * 1.0;
    return [
      {
        kind: 'body',
        name: 'guard',
        actorId: 'guard',
        parts: [
          { part: 'shoulder', a: [x - 0.22, 1.48, 2.5], b: [x + 0.22, 1.48, 2.5], radius: 0.14 },
          { part: 'torso', a: [x, 0.9, 2.5], b: [x, 1.5, 2.5], radius: 0.18 },
        ],
      },
      // Speaker's own body at z = 0 must never block speaker's own head.
      {
        kind: 'body',
        name: 'speaker',
        actorId: 'speaker',
        parts: [{ part: 'shoulder', a: [-0.2, 1.45, 0], b: [0.2, 1.45, 0], radius: 0.14 }],
      },
    ];
  };
  const faults = runShot(passer, { seconds: 1.6 });
  const head = faults.find(f => f.targetId === 'speaker');
  assert.ok(head, 'passing shoulder must report a fault on speaker');
  assert.match(head.blocker, /shoulder \(guard\)|torso \(guard\)/);
  assert.ok(head.duration >= 0.2 && head.duration < 1.0);
  assert.ok(!faults.some(f => f.blocker.includes('(speaker)')));
});

test('a wall between the lens and the face blocks both face and picture', () => {
  const wall = { kind: 'box', name: 'stone wall', min: [-3, 0, 2.2], max: [3, 4, 2.6] };
  const faults = runShot(() => [wall], { seconds: 1.5 });
  const head = faults.find(f => f.targetId === 'speaker');
  const aim = faults.find(f => f.targetKind === 'aim');
  assert.ok(head && aim);
  assert.equal(head.blocker, 'stone wall');
  assert.equal(head.faceCover, 1);
  assert.ok(aim.pictureCover > 0.7);
});

test('a clear shot and flat ground beneath the target produce no faults', () => {
  const flatGround = { kind: 'ground', name: 'ground', sample: () => 0 };
  const wallBehind = { kind: 'box', name: 'back wall', min: [-4, 0, -2], max: [4, 4, -1.5] };
  assert.deepEqual(
    runShot(() => [flatGround, wallBehind], { seconds: 3 }),
    [],
  );

  // A hill rising in front of the target DOES block the shot.
  const hill = { kind: 'ground', name: 'ground', sample: (_x, z) => (z > 1.5 && z < 3.5 ? 2.4 : 0) };
  const blocked = runShot(() => [hill], { seconds: 1.5 });
  assert.ok(blocked.some(f => f.blocker === 'ground'));
});

test('a thin triangle mesh rope is caught by the cone query and classified as rope', () => {
  // 3 cm thick vertical rope mesh between lens (z=5) and head (z=0), slightly offset so centre ray misses it.
  const bvh = boxMesh(0.03, 0, 2.485, 0.06, 6, 2.515);
  const ropeMesh = { kind: 'mesh', name: 'carrack', autoClassify: true, bvh };
  const hits = checkShotLens({ camera: CAMERA, targets: [SPEAKER], obstacles: [ropeMesh] });
  assert.equal(hits.length, 1);
  assert.match(hits[0].blocker, /rope/i);
  assert.ok(hits[0].widthShare < 0.03, `expected narrow rope widthShare, got ${hits[0].widthShare}`);
});

test('a single-sided wall seen from behind and the subject being filmed at aim are ignored', () => {
  // Single-sided triangle at z=4.5 whose front normal faces -z (away from camera at z=5 looking toward z=0).
  const backWall = buildMeshBvh(new Float32Array([-3, 0, 4.5, 3, 0, 4.5, 0, 4, 4.5])); // (B-A)x(C-A) = (0,0,+24) -> faces +z!
  // Swap winding so normal faces -z (away from camera at z=5):
  const backFacingWall = buildMeshBvh(new Float32Array([-3, 0, 4.5, 0, 4, 4.5, 3, 0, 4.5]));
  const frontHits = checkShotLens({
    camera: { ...CAMERA, near: 0.1 },
    targets: [SPEAKER],
    obstacles: [{ kind: 'mesh', name: 'front wall', side: 0, bvh: backWall }],
  });
  const backHits = checkShotLens({
    camera: { ...CAMERA, near: 0.1 },
    targets: [SPEAKER],
    obstacles: [{ kind: 'mesh', name: 'room shell', side: 0, bvh: backFacingWall }],
  });
  assert.equal(frontHits.length, 1);
  assert.equal(backHits.length, 0);

  // An actor whose head is a shot target standing right on the aim line does not count as blocking `aim`.
  const subjectBody = {
    kind: 'body',
    actorId: 'speaker',
    name: 'speaker',
    parts: [{ part: 'torso', a: [0, 0.5, 0.2], b: [0, 1.5, 0.2], radius: 0.2 }],
  };
  const aimHits = checkShotLens({
    camera: { ...CAMERA, near: 0.1 },
    targets: [SPEAKER, { kind: 'aim', id: 'aim', point: [0, 1.4, 0], radius: 0.35 }],
    obstacles: [subjectBody],
  });
  assert.equal(aimHits.length, 0);
});

test('movement-check.cjs calls lens-clear.cjs by one line and reports LENS faults', () => {
  const judge = createMovementJudge();
  const wall = { kind: 'box', name: 'pillar', min: [-0.6, 0, 2.2], max: [0.6, 4, 2.6] };
  for (let i = 0; i <= 45; i++) {
    const t = i * DT;
    judge.frame({
      t,
      dt: DT,
      cut: false,
      people: 1,
      caption: null,
      bodies: [],
      lens: { camera: CAMERA, targets: [SPEAKER], obstacles: [wall] },
    });
  }
  const lensFaults = judge.faults().filter(f => f.kind === 'LENS');
  assert.equal(lensFaults.length, 1);
  assert.equal(lensFaults[0].body, 'speaker');
  assert.match(lensFaults[0].measure, /pillar covers 100% of face/);
});

test('a head cut off by the edge of the picture counts from half a second on: somebody walks past', () => {
  const spans = seconds => {
    const judge = createLensJudge(),
      hit = {
        targetKind: 'head',
        targetId: 'giant',
        blocker: 'edge of the picture',
        blockerKind: 'edge',
        faceCover: 1,
        pictureCover: 0,
        widthShare: 1,
        dist: 1,
      };
    for (let t = 1; t < 1 + seconds; t += DT) judge.frame({ t, dt: DT, lens: { hits: [hit] } });
    return judge.spans().length;
  };
  assert.deepEqual([spans(0.3), spans(0.8)], [0, 1]);
});
