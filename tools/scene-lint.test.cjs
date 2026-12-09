'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { formatLintReport, lintCatalog, lintScene, parseSceneLintArgs } = require('./scene-lint.cjs');

test('parseSceneLintArgs extracts flags and scene id filters', () => {
  assert.deepEqual(parseSceneLintArgs(['--errors', 'bridge', '--json', 'harbour']), {
    errorsOnly: true,
    asJson: true,
    only: ['bridge', 'harbour'],
  });
});

test('lintScene flags speed, slide, reach, charge, empty carry, overlap, hour, camera, caption, and late cues', () => {
  const scene = {
    id: 'test_scene',
    dur: 10,
    cast: {
      a: { p: [0, 0] },
      b: { p: [6, 0] },
      rider: { p: [0, 5] },
    },
    steps: [
      [0.2, 'move', 'a', 1, 0, 0.2], // SLIDE (1 m in 0.2 s)
      [0.5, 'move', 'a', 20, 0, 2], // FAST on foot (9.5 m/s)
      [1.0, 'move', 'b', 2, 0, 1], // RUN on foot (4 m/s)
      [1.2, 'move', 'rider', 50, 5, 2], // FAST riding (25 m/s)
      [2.5, 'pose', 'a', 'carry'], // EMPTY carry
      [3.0, 'act', 'a', 'give', 'b'], // REACH (> 1.3 m)
      [3.2, 'prop', 'letter', 'hand', 'a'],
      [3.5, 'prop', 'letter', 'hand', 'b', undefined, 0.3], // REACH handover
      [4.0, 'attack', 'a', 'b'], // CHARGE (> 1 s run-in)
      [4.5, 'hour', 0.8], // HOUR mid-scene
      [5.0, 'place', 'a', 2.1, 0], // OVERLAP with b at [2, 0]
      [11.0, 'pose', 'a', 'idle'], // LATE step
    ],
    cam: [
      [0, 50, 1.6, 50, 0, 1, 0],
      [6, 50, 1.6, 50, 0, 1, 0], // FARCAM (6 of 10 s)
      [7, 0, 1.6, 0, 0, 1, 0], // CAMSPEED (> 7 m/s)
      [11, 0, 1.6, 0, 0, 1, 0], // LATE cam key
    ],
    narration: ['x'.repeat(200)], // READ (> 17 chars/s)
  };
  const findings = lintScene(scene, { isOnFoot: id => id !== 'rider' });
  const kinds = new Set(findings.map(f => f.kind));
  for (const expected of ['SLIDE', 'FAST', 'RUN', 'EMPTY', 'REACH', 'CHARGE', 'HOUR', 'OVERLAP', 'FARCAM', 'CAMSPEED', 'READ', 'LATE']) {
    assert.ok(kinds.has(expected), `expected finding kind ${expected}, got ${[...kinds].join(', ')}`);
  }
});

test('lintCatalog filters by errorsOnly and formats deterministic text and JSON output', () => {
  const clean = {
    id: 'quiet',
    dur: 10,
    cast: { a: { p: [0, 0] } },
    steps: [[1, 'move', 'a', 3, 0, 1]], // RUN warning only, not an error
    cam: [
      [0, 0, 1.6, 4, 0, 1, 0],
      [10, 0, 1.6, 4, 0, 1, 0],
    ],
    narration: ['Short line.'],
  };
  const all = lintCatalog([clean]);
  assert.equal(all.hasErrors, false);
  assert.equal(all.report[0].found.length, 1);
  assert.equal(all.report[0].found[0].kind, 'RUN');
  assert.match(formatLintReport(all.report), /1 scenes, 1 with findings: RUN 1/);
  assert.deepEqual(JSON.parse(formatLintReport(all.report, { asJson: true }))[0].id, 'quiet');

  const errs = lintCatalog([clean], { errorsOnly: true });
  assert.equal(errs.hasErrors, false);
  assert.equal(errs.report[0].found.length, 0);
  assert.equal(formatLintReport(errs.report), '1 scenes, 0 with findings: ');
});

test('lintScene checks beat-timed captionAt validity, beat ties, and hard scene-break crossings', () => {
  const untimed = {
    id: 'untimed_break',
    dur: 60,
    cast: { a: { p: [0, 0] } },
    steps: [
      [1, 'move', 'a', 2, 0, 2],
      [20, 'fade', 1, 1, 1],
      [22, 'place', 'a', 30, 0],
    ],
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [22, 30, 1.6, 5, 30, 1, 0, 1],
      [60, 30, 1.6, 5, 30, 1, 0, 0],
    ],
    narration: ['Opening room.', 'Second room.'],
  };
  const untimedKinds = new Set(lintScene(untimed).map(f => f.kind));
  assert.ok(untimedKinds.has('CAPBEAT'), 'untimed caption crossing a hard break should warn with CAPBEAT');
  assert.equal(lintCatalog([untimed], { errorsOnly: true }).hasErrors, false);

  const timedGood = { ...untimed, id: 'timed_good', captionAt: [1.6, 22] };
  assert.deepEqual(
    lintScene(timedGood).filter(f => f.kind === 'CAPTIME' || f.kind === 'CAPBEAT'),
    [],
  );

  const timedUntied = { ...untimed, id: 'timed_untied', captionAt: [1.6, 40] };
  const untiedFindings = lintScene(timedUntied).filter(f => f.kind === 'CAPTIME');
  assert.ok(untiedFindings.length >= 2, 'untied caption start and crossed break should both raise CAPTIME');
  assert.equal(lintCatalog([timedUntied], { errorsOnly: true }).hasErrors, true);

  const closingFade = {
    id: 'closing_fade',
    dur: 30,
    cast: { a: { p: [0, 0] }, b: { p: [0, 0], hide: true } },
    steps: [
      [10, 'show', 'b'],
      [10, 'place', 'b', 20, 0],
      [26, 'fade', 2],
    ],
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [10, 0, 1.6, 5, 0, 1, 0, 1],
      [30, 0, 1.6, 5, 0, 1, 0, 0],
    ],
    narration: ['First beat.', 'Second beat.'],
    captionAt: [1.6, 10],
  };
  assert.deepEqual(
    lintScene(closingFade).filter(f => f.kind === 'CAPTIME' || f.kind === 'CAPBEAT'),
    [],
    'closing fade and placing a newly-shown actor should not trigger false breaks',
  );

  const walkMontage = {
    id: 'walk_montage',
    time: 0.74,
    dur: 40,
    cast: { a: { p: [0, 0] } },
    steps: [
      [1, 'move', 'a', 8, 0, 12],
      [16, 'hour', 0.75, true],
      [16, 'place', 'a', 35, 0],
      [16.2, 'move', 'a', 45, 0, 10],
    ],
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [16, 35, 1.6, 5, 35, 1, 0, 1],
      [40, 45, 1.6, 5, 45, 1, 0, 0],
    ],
    narration: ['Walks across the approach and up the ramp.'],
    captionAt: [1.6],
  };
  assert.deepEqual(
    lintScene(walkMontage).filter(f => f.kind === 'CAPTIME' || f.kind === 'CAPBEAT'),
    [],
    'a continuous walk cut-advance and slight sunset tick should not trigger a false break',
  );
});
