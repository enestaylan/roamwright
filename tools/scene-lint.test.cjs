'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { formatLintReport, lintCatalog, lintMarkers, lintScene, parseSceneLintArgs } = require('./scene-lint.cjs');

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

test('the short end of a walk is no slide, and a swarm may hang about somebody', () => {
  const scene = {
    id: 'walk',
    dur: 10,
    cast: { a: { p: [0, 0] }, b: { p: [8, 0] }, swarm: { p: [4, 4] } },
    steps: [
      [1, 'move', 'a', 3, 0, 2],
      [3, 'move', 'a', 3.9, 0, 0.55],
      [5, 'move', 'swarm', 8, 0, 4],
    ],
  };
  const kinds = options => lintScene(scene, options).map(({ kind }) => kind);
  assert.deepEqual(kinds({ takesRoom: id => id !== 'swarm' }), []);
  assert.deepEqual(kinds(), ['OVERLAP']);
  scene.steps[1][0] = 4; // from standing still it is one
  assert.ok(kinds().includes('SLIDE'));
});

test('lintCatalog filters by errorsOnly and formats deterministic text and JSON output', () => {
  const clean = {
    id: 'quiet',
    dur: 10,
    marker: [0, 0],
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
    marker: [0, 0],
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

  assert.deepEqual(
    lintScene({ ...closingFade, id: 'dawn', steps: [[2, 'hour', 0.25, false, 20]] }).filter(f => f.kind === 'HOUR'),
    [],
    'a dawn that comes slowly is no slip',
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

test('lintScene flags out-of-order steps and camera keys as ORDER errors while allowing simultaneous ties', () => {
  const ordered = {
    id: 'ordered_ties',
    dur: 20,
    cast: { a: { p: [0, 0] } },
    steps: [
      [0, 'pose', 'a', 'idle'],
      [2, 'pose', 'a', 'talk'],
      [2, 'look', 'a', [1, 1, 1]],
      [5, 'pose', 'a', 'idle'],
    ],
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [10, 0, 1.6, 5, 0, 1, 0, 0],
      [20, 0, 1.6, 5, 0, 1, 0, 0],
    ],
    narration: ['Short beat.'],
  };
  assert.deepEqual(
    lintScene(ordered).filter(f => f.kind === 'ORDER'),
    [],
    'chronological steps with same-second ties should pass ORDER',
  );

  const scrambled = {
    ...ordered,
    id: 'scrambled_steps',
    steps: [
      [0, 'pose', 'a', 'idle'],
      [5, 'pose', 'a', 'talk'],
      [3.2, 'pose', 'a', 'idle'],
    ],
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [12, 0, 1.6, 5, 0, 1, 0, 0],
      [10, 0, 1.6, 5, 0, 1, 0, 0],
    ],
  };
  const findings = lintScene(scrambled).filter(f => f.kind === 'ORDER');
  assert.equal(findings.length, 2);
  assert.match(findings[0].text, /3\.2 s precedes previous step at 5 s/);
  assert.match(findings[1].text, /camera key at 10 s precedes previous key at 12 s/);
  const res = lintCatalog([scrambled], { errorsOnly: true });
  assert.equal(res.hasErrors, true);
  assert.equal(res.report[0].found.filter(f => f.kind === 'ORDER').length, 2);
});

test('lintMarkers and lintCatalog flag markers closer than clearance in the same space', () => {
  const base = (id, space, marker, at) => ({
    id,
    dur: 20,
    space,
    at,
    marker,
    cast: { a: { p: [0, 0] } },
    steps: [[1, 'pose', 'a', 'idle']],
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [20, 0, 1.6, 5, 0, 1, 0, 0],
    ],
    narration: ['Short beat.'],
  });

  const a = base('plaza_one', 'valley', [10, 10]);
  const b = base('plaza_two', 'valley', [10, 10]); // coincident (0 m)
  const c = base('plaza_near', 'valley', [18, 10]); // 8 m from both a and b (< 11 m)
  const d = base('plaza_far', 'valley', [35, 10]); // >= 17 m from all
  const e = base('other_land', 'island', [10, 10]); // same coords, different space

  const full = lintCatalog([a, b, c, d, e], { errorsOnly: true });
  assert.equal(full.hasErrors, true);
  assert.deepEqual(
    full.report.map(r => [r.id, r.found.map(f => f.kind)]),
    [
      ['plaza_one', []],
      ['plaza_two', ['MARKER']],
      ['plaza_near', ['MARKER', 'MARKER']],
      ['plaza_far', []],
      ['other_land', []],
    ],
  );

  // Single-scene --only lint still checks against the entire catalog.
  const onlyFirst = lintCatalog([a, b, d], { only: ['plaza_one'], errorsOnly: true });
  assert.equal(onlyFirst.hasErrors, true);
  assert.equal(onlyFirst.report.length, 1);
  assert.match(onlyFirst.report[0].found[0].text, /0\.0 m from plaza_two/);

  // Custom markerOf resolves named anchors and compact indoor clearance.
  const places = { hall: { x: 100, z: 200 } };
  const named = [
    base('indoor_a', 'study', [0, 0], 'hall'),
    base('indoor_b', 'study', [3, 0], 'hall'),
    base('indoor_c', 'study', [3.5, 0], 'hall'),
  ];
  const map = lintMarkers(named, {
    markerOf: ev => {
      const anchor = places[ev.at];
      return anchor
        ? { space: ev.space, x: anchor.x + ev.marker[0], z: anchor.z + ev.marker[1], minApart: ev.space === 'study' ? 2 : 11 }
        : null;
    },
  });
  assert.equal(map.get('indoor_b'), undefined, '3 m apart in an indoor space with minApart 2 should pass');
  assert.equal(map.get('indoor_c')?.length, 1, '0.5 m apart in an indoor space should fail MARKER');
});

test('lintScene rejects an unknown act and names its cue and nearest valid act', () => {
  const scene = {
    id: 'misspelled_act',
    dur: 5,
    cast: { a: { p: [0, 0] } },
    steps: [[1, 'act', 'a', 'reachDwn']],
  };
  const options = { actorActions: () => ['bow', 'reachDown'], actorPoses: () => ['reach'] };
  const findings = lintScene(scene, options).filter(f => f.kind === 'ACT');
  assert.equal(findings.length, 1);
  assert.match(findings[0].text, /cue 1 \(a\) names unknown act 'reachDwn'; nearest valid act 'reachDown'/);
  assert.equal(lintCatalog([scene], { ...options, errorsOnly: true }).hasErrors, true);
});

test('lintScene rejects a pose nobody can hold, and passes one they can', () => {
  const scene = {
    id: 'misspelled_pose',
    dur: 5,
    cast: { a: { p: [0, 0] } },
    steps: [
      [1, 'pose', 'a', 'reach'],
      [2, 'pose', 'a', 'b'],
    ],
  };
  const findings = lintScene(scene, { actorPoses: () => ['reach'] }).filter(f => f.kind === 'ACT');
  assert.equal(findings.length, 1);
  assert.match(findings[0].text, /names unknown pose 'b'/);
  assert.equal(lintScene(scene, { actorPoses: () => null }).filter(f => f.kind === 'ACT').length, 0); // a beast's are its body's own
});

test('lintScene rejects a pose used as an act and suggests the pose verb', () => {
  const scene = {
    id: 'pose_as_act',
    dur: 5,
    cast: { a: { p: [0, 0] } },
    steps: [
      [1, 'act', 'a', 'reach'],
      [2, 'act', 'a', 'reachDown'],
    ],
  };
  const options = { actorActions: () => ['bow', 'punch', 'reachDown'], actorPoses: () => ['reach'] };
  const findings = lintScene(scene, options).filter(f => f.kind === 'ACT');
  assert.equal(findings.length, 1, 'the real act beside the bad cue should pass');
  assert.match(findings[0].text, /cue 1 \(a\) uses pose 'reach' as an act; use 'pose' instead/);
  assert.match(findings[0].text, /nearest valid act 'reachDown'/);
});

test('lintMarkers rejects a scene offered without finite marker coordinates', () => {
  const scene = { id: 'unmarked', dur: 5, cast: {}, steps: [] };
  const result = lintCatalog([scene], { errorsOnly: true });
  assert.equal(result.hasErrors, true);
  assert.equal(result.report[0].found.length, 1);
  assert.match(result.report[0].found[0].text, /no finite two-coordinate marker/);
});

test('lintCatalog rejects an offered marker whose scene does not exist', () => {
  const scene = { id: 'real_scene', dur: 5, marker: [0, 0], cast: {}, steps: [] };
  const orphan = lintCatalog([scene], {
    offeredMarkers: [{ id: 'empty_plaza', scene: 'missing_scene' }],
    errorsOnly: true,
  });
  assert.equal(orphan.hasErrors, true);
  assert.equal(orphan.report.length, 2);
  assert.equal(orphan.report[1].id, 'marker:empty_plaza');
  assert.match(orphan.report[1].found[0].text, /names unknown scene 'missing_scene'/);

  const resolved = lintCatalog([scene], { offeredMarkers: [{ id: 'plaza', scene: 'real_scene' }] });
  assert.equal(resolved.report.length, 1, 'a resolved offered marker adds no catalogue row');
  assert.equal(resolved.hasErrors, false);
});

test('lintScene asks a burst of light with no speed to give one or say it is only a flash', () => {
  const scene = {
    id: 'bursts',
    dur: 10,
    cast: {},
    steps: [
      [1, 'burst', 'dust', [0, 0, 0], 20, 2], // stuff: thrown at its kind's own speed
      [2, 'burst', 'gold', [0, 0, 0], 20, 1], // BURST
      [3, 'burst', 'gold', [0, 0, 0], 0, 1], // only a flash, and says so
      [4, 'burst', 'gold', [0, 0, 0], 20, 1, 3],
      [5, 'burst', 'glimmer', [0, 0, 0], 8, 1], // BURST: a world's own name for a colour
    ],
  };
  assert.deepEqual(
    lintScene(scene)
      .filter(f => f.kind === 'BURST')
      .map(f => f.t),
    [2, 5],
  );
  const named = lintScene(scene, { burstNeedsSpeed: kind => kind !== 'glimmer' && kind !== 'dust' });
  assert.deepEqual(
    named.filter(f => f.kind === 'BURST').map(f => f.t),
    [2],
  );
});

test('lintScene flags a standing pose on a body that is down, but not a rise, a move first, or a pose kept on the ground', () => {
  const scene = {
    id: 'down_scene',
    dur: 30,
    cast: { a: { p: [0, 0], pose: 'kneel' }, b: { p: [4, 0] }, c: { p: [8, 0] }, d: { p: [12, 0] } },
    steps: [
      [1, 'pose', 'a', 'talk'], // RISE: speaks from the knee and stands
      [2, 'pose', 'b', 'crouch'],
      [3, 'pose', 'b', 'idle'], // rises on purpose
      [4, 'pose', 'b', 'reach'],
      [5, 'pose', 'c', 'lie'],
      [6, 'move', 'c', 9, 0, 2], // moved: up on its feet to walk
      [9, 'pose', 'c', 'point'],
      [10, 'pose', 'd', 'prone'],
      [11, 'mood', 'd', 'pain'],
      [12, 'pose', 'd', 'guard'], // RISE
    ],
    cam: [],
  };
  const rises = lintScene(scene).filter(f => f.kind === 'RISE');
  assert.deepEqual(
    rises.map(f => f.t),
    [1, 12],
  );
  assert.match(rises[0].text, /a takes the standing pose 'talk' while down \('kneel'\)/);
});

test('lintScene flags a visible place step within 0.6 s of a camera cut as PLACECUT', () => {
  const base = steps => ({
    id: 'place_cut',
    dur: 25,
    marker: [0, 0],
    cast: { a: { p: [0, 0] }, hidden: { p: [2, 0], hide: true } },
    steps,
    cam: [
      [0, 0, 1.6, 5, 0, 1, 0, 1],
      [10, 4, 1.6, 5, 4, 1, 0, 1],
      [25, 4, 1.6, 5, 4, 1, 0, 0],
    ],
    narration: ['Short beat.'],
  });
  const bad = base([
    [9.5, 'place', 'a', 3, 0], // 0.5 s before cut at 10 s
    [10.2, 'place', 'a', 4, 0], // 0.2 s after cut at 10 s
    [10.3, 'place', 'hidden', 5, 0], // hidden actor: allowed
    [11.0, 'place', 'a', 4, 1], // 1.0 s after cut: outside 0.6 s window
  ]);
  const findings = lintScene(bad).filter(f => f.kind === 'PLACECUT');
  assert.deepEqual(
    findings.map(f => f.t),
    [9.5, 10.2],
  );
  assert.match(findings[0].text, /a is placed at 9\.5 s, 0\.50 s from the cut at 10 s/);
  assert.equal(lintCatalog([bad], { errorsOnly: true }).hasErrors, true);
  assert.equal(lintCatalog([bad], { errorsOnly: true, placeCutsOf: () => [9.5, 10.2] }).hasErrors, false);

  const onCut = base([[10, 'place', 'a', 4, 0]]);
  assert.deepEqual(
    lintScene(onCut).filter(f => f.kind === 'PLACECUT'),
    [],
    'a place right on the cut should pass PLACECUT',
  );
});
