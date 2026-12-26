import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import {
  TROOP_EASE,
  TROOP_SADDLE,
  TROOP_UNSEEN,
  collapse,
  defaultTroopRole,
  marchPace,
  musterTroop,
  refreshTroopOpponents,
  sendTroopMember,
  standTroop,
  stepTroopMember,
  troopSlot,
} from '../motion/troops/troop-director.js';
import { applyTroopCue } from '../motion/troops/troop-cues.js';
import { troopMemberLift } from '../motion/troops/troop-lift.js';
import { treadTroop } from '../motion/troops/troop-steps.js';
import { createTroopSpacing } from '../motion/troops/troop-spacing.js';
import { createVolleyState } from '../motion/troops/troop-volleys.js';
import { createTroopDirector } from '../rendering/people/troop-director.js';
import { createTroopVolleys } from '../rendering/people/troop-volleys.js';

const flushMicrotasks = async () => {
  for (let i = 0; i < 4; i++) await new Promise(setImmediate);
};

test('musterTroop, troopSlot and marchPace compute deterministic staggered ranks and eased marches', () => {
  const rng = mulberry32(42);
  const spec = { n: 12, wide: 4, gap: [1.2, 1.4], loose: 0.25, kind: 'trooper' };
  const m = musterTroop(spec, rng, { hasStandard: true });
  assert.equal(m.list.length, 12);
  assert.equal(m.ranks.length, 12);
  assert.equal(m.files.length, 12);
  assert.ok(m.halfWidth >= 1.2);

  const out = { x: 0, z: 0 };
  troopSlot(m.list[0], 10, -5, Math.PI / 2, 1, out);
  assert.ok(Math.abs(out.x - (10 + m.list[0].slotZ)) < 1e-6);
  assert.ok(Math.abs(out.z - (-5 - m.list[0].slotX)) < 1e-6);

  const p0 = marchPace(0, { at: 0, rate: 0 }, TROOP_EASE);
  const pMid = marchPace(0.5, { at: 0, rate: 0 }, TROOP_EASE);
  const pEnd = marchPace(1, { at: 0, rate: 0 }, TROOP_EASE);
  assert.equal(p0.at, 0);
  assert.equal(p0.rate, 0);
  assert.ok(Math.abs(pMid.at - 0.5) < 1e-6);
  assert.ok(pMid.rate > 1);
  assert.ok(Math.abs(pEnd.at - 1) < 1e-6);
  assert.equal(pEnd.rate, 0);
});

test('applyTroopCue and stepTroopMember drive go, fight, fall, rise, role, show and hide', () => {
  const rng = mulberry32(77);
  const specA = { n: 28, wide: 7, gap: [1.1, 1.3], kind: 'trooper', body: 'north', at: [0, 0], face: [0, 20] };
  const specB = { n: 28, wide: 7, gap: [1.1, 1.3], kind: 'raider', body: 'south', at: [0, 8], face: [0, -20] };
  const makeTroop = (name, spec) => {
    const m = musterTroop(spec, rng);
    const troop = {
      name,
      spec,
      ...m,
      ranged: false,
      at: { x: spec.at[0], z: spec.at[1] },
      yaw: Math.atan2(spec.face[0] - spec.at[0], spec.face[1] - spec.at[1]),
      facing: 0,
      cx: 0,
      cz: 0,
      busy: false,
      fighting: false,
      visible: true,
      engageDepth: 0,
      volleyTarget: null,
      nextVolleyAt: 0,
      nextDustAt: 0,
      dustCursor: 0,
      phase: 0.4,
    };
    standTroop(troop);
    return troop;
  };
  const a = makeTroop('lineA', specA);
  const b = makeTroop('lineB', specB);
  const host = { troops: { lineA: a, lineB: b }, opponentsDirty: true };
  assert.equal(defaultTroopRole(specA), 'ready');
  assert.equal(defaultTroopRole({ mounted: true }), 'ride');
  assert.equal(defaultTroopRole({ kind: 'mob' }), 'wait');

  // March A forward
  applyTroopCue(host, [0, 'cue', 'demo', 'go', 'lineA', 0, 3, 4, 0, 20], { x: 0, z: 0 }, 0);
  assert.equal(a.busy, true);
  for (let step = 0; step < 25; step++) {
    for (const g of a.list) stepTroopMember(g, step * 0.25, 0.25, 0);
  }
  assert.ok(Math.abs(a.list[0].az - (3 + a.list[0].slotZ)) < 1e-4);

  // Engage in melee and check opponent matching
  applyTroopCue(host, [6, 'cue', 'demo', 'fight', ['lineA', 'lineB'], 1.2], { x: 0, z: 0 }, 6);
  refreshTroopOpponents([a, b]);
  assert.ok(a.engageDepth > 0.3 && b.engageDepth > 0.3);
  assert.equal(a.volleyTarget, b);

  // Fall with full wipe and verify fall-land callback
  let landed = 0;
  applyTroopCue(host, [8, 'cue', 'demo', 'fall', 'lineA', 1, 1], { x: 0, z: 0 }, 8);
  for (let step = 0; step < 20; step++) {
    for (const g of a.list) stepTroopMember(g, 8 + step * 0.15, 0.15, a.engageDepth, () => landed++);
  }
  assert.equal(landed, a.list.length);
  assert.ok(a.list.every(g => Math.abs(g.fall) === 1));

  // Rise back up
  applyTroopCue(host, [12, 'cue', 'demo', 'rise', 'lineA', 0.5], { x: 0, z: 0 }, 12);
  for (let step = 0; step < 30; step++) {
    for (const g of a.list) stepTroopMember(g, 12 + step * 0.15, 0.15, 0);
  }
  assert.ok(a.list.every(g => Math.abs(g.fall) < 1e-5));

  // Hide and show
  applyTroopCue(host, [17, 'cue', 'demo', 'hide', 'lineB'], { x: 0, z: 0 }, 17);
  assert.equal(b.visible, false);
  assert.ok(b.list.every(g => g.home === TROOP_UNSEEN && g.out === -1));
  applyTroopCue(host, [18, 'cue', 'demo', 'show', 'lineB'], { x: 0, z: 0 }, 18);
  assert.equal(b.visible, true);
  assert.ok(b.list.every(g => g.home === undefined && g.out === -1));

  // Role switch maps armed 'wait' to 'ready'
  applyTroopCue(host, [19, 'cue', 'demo', 'role', 'lineA', 'wait'], { x: 0, z: 0 }, 19);
  assert.ok(a.list.every(g => g.role === 'ready'));
  sendTroopMember(a.list[0], { x: 5, z: 5, start: 0, duration: 0, yawEnd: 0.5 });
  assert.equal(a.list[0].ax, 5);

  // Standing a hidden troop anew (a scene reset) unsettles members already shown, so they hide at once even on screen
  b.spec.hide = true;
  for (const g of b.list) g.out = 1;
  standTroop(b);
  assert.ok(b.list.every(g => g.home === TROOP_UNSEEN && g.out === -1));
  b.spec.hide = undefined;
});

test('a troop stands raised whole by its lift, or heaped into a mound highest at its middle, and shoots from where it stands', () => {
  assert.equal(troopMemberLift({}, 0.5, 0, 0.5), 0);
  assert.equal(troopMemberLift({ lift: 6 }, 0.2, 0.9, 0.1), 6);
  // the middle of a heap is its top; its front and rear ranks and its edges lie on the ground it stands on
  assert.ok(troopMemberLift({ heap: 2 }, 0.5, 0, 0) >= 1.4);
  assert.equal(troopMemberLift({ heap: 2, lift: 1 }, 0, 0, 0.9), 1);
  assert.equal(troopMemberLift({ heap: 2 }, 0.5, 1, 0.9), 0);
  const roofSpec = { n: 12, wide: 6, kind: 'trooper', lift: 7.5 },
    roof = { ...musterTroop(roofSpec, mulberry32(5)), spec: roofSpec, at: { x: 0, z: 0 }, yaw: 0 };
  standTroop(roof);
  assert.ok(roof.list.every(g => g.lift === 7.5));
  const heapSpec = { n: 40, wide: 8, kind: 'guard', heap: 1.6, down: true },
    heap = { ...musterTroop(heapSpec, mulberry32(6)), spec: heapSpec, at: { x: 0, z: 0 }, yaw: 0 };
  standTroop(heap);
  const lifts = heap.list.map(g => g.lift);
  assert.ok(Math.max(...lifts) > 1 && Math.min(...lifts) === 0);
  // a rider keeps the saddle however the troop is raised
  const riders = { n: 4, wide: 4, mounted: true, lift: 3 },
    mounted = { ...musterTroop(riders, mulberry32(7)), spec: riders, at: { x: 0, z: 0 }, yaw: 0 };
  standTroop(mounted);
  assert.ok(mounted.list.every(g => g.lift === TROOP_SADDLE));
  // archers on the roof loose from its height, and their shafts come down on whoever stands on a heap at its height
  const volleys = createVolleyState({ pool: 8, gravity: 9.8, speed: 40, stick: 4, saddle: 1.2, unseen: TROOP_UNSEEN }),
    archers = { list: [{ ax: 0, az: 0, lift: 7.5, fall: 0, home: 0 }], ranged: true },
    targets = { list: [{ ax: 0, az: 40, lift: 1.2, fall: 0, home: 0 }] };
  assert.ok(
    volleys.launch(
      archers,
      targets,
      () => 0,
      0,
      () => 0.5,
    ).fired > 0,
  );
  let from = NaN,
    to = NaN;
  volleys.sample(0.141, null, (_i, _x, y) => (from = y)); // the shaft as it leaves the string
  volleys.sample(3, (_i, _x, y) => (to = y));
  assert.ok(Math.abs(from - 9.05) < 0.05, `loosed from ${from}`);
  assert.ok(Math.abs(to - 1.35) < 1e-4, `struck at ${to}`);
});

test('a troop can retreat facing forward and cheer without creating new crowd members', () => {
  const spec = { n: 5, wide: 5, kind: 'guard' },
    troop = { ...musterTroop(spec, mulberry32(21)), spec, at: { x: 0, z: 0 }, yaw: 0 },
    host = { troops: { wall: troop } },
    anchor = { x: 0, z: 0 };
  standTroop(troop);
  const member = troop.list[0],
    originalZ = member.az;
  applyTroopCue(host, [0, 'cue', 'demo', 'back', 'wall', 0, -1, 2, 0, 10], anchor, 0);
  stepTroopMember(member, 1, 0.5, 0);
  assert.ok(member.az < originalZ);
  assert.equal(member.yaw, 0);
  treadTroop(troop.list, 0.5);
  stepTroopMember(member, 1.5, 0.5, 0);
  treadTroop(troop.list, 0.5);
  assert.ok(member.ahead < 0, 'whoever backs away steps backwards');
  applyTroopCue(host, [2, 'cue', 'demo', 'cheer', 'wall', 2.6], anchor, 2);
  assert.equal(troop.list[0], member);
  assert.ok(member.cheerAt >= 2 && member.cheerEnd > 4.5);
  standTroop(troop);
  assert.equal(member.cheerAt, 0);
  assert.equal(member.cheerEnd, 0);
});

test('createVolleyState and createTroopVolleys launch ballistic arcs, stick on impact, and recycle', async () => {
  const rng = mulberry32(101);
  const fromTroop = {
    ranged: true,
    list: Array.from({ length: 8 }, (_, i) => ({ ax: i * 1.2, az: 0, fall: 0, mounted: false, home: undefined })),
  };
  const toTroop = {
    ranged: false,
    list: Array.from({ length: 8 }, (_, i) => ({ ax: i * 1.2, az: 45, fall: 0, mounted: false, home: undefined })),
  };
  const state = createVolleyState({ pool: 32, saddle: TROOP_SADDLE });
  const launched = state.launch(fromTroop, toTroop, () => 0, 0, rng);
  assert.ok(launched.fired >= 10);

  let drawnMid = 0,
    impacts = 0;
  state.sample(
    1.0,
    () => impacts++,
    (_i, _x, y) => {
      if (y > 2) drawnMid++;
    },
  );
  assert.ok(drawnMid > 0, 'arrows arc high in mid-flight');
  state.sample(
    3.5,
    () => impacts++,
    () => {},
  );
  assert.ok(impacts > 0, 'arrows register ground impacts');
  assert.equal(
    state.sample(
      10,
      () => {},
      () => {},
    ),
    0,
    'arrows recycle after stick time',
  );

  // Rendering wrapper builds instanced mesh and updates matrices
  const group = new THREE.Group();
  const dusts = [];
  const flat = { ground: () => 0 };
  const volleys = createTroopVolleys({
    group,
    camera: { position: { x: 0, z: 20 } },
    onDust: (...args) => dusts.push(args),
  });
  await flushMicrotasks();
  volleys.launch(fromTroop, toTroop, flat, 0, mulberry32(101));
  volleys.draw(1.0, flat);
  assert.equal(volleys.mesh.visible, true);
  assert.ok(volleys.mesh.count > 0);
  volleys.draw(3.5, flat);
  assert.ok(dusts.length > 0);
  volleys.reset();
  assert.equal(volleys.mesh.count, 0);
  assert.equal(volleys.mesh.visible, false);
});

test('a volley loosed on command gives each shooter a target of its own, flat and fast, gone with the man it strikes', () => {
  const line = Array.from({ length: 4 }, (_, i) => ({ ax: i, az: 0, fall: 0, home: undefined })),
    foes = Array.from({ length: 6 }, (_, i) => ({ ax: i, az: 12 + i * 0.5, fall: 0, home: undefined }));
  line[3].fall = 1; // a fallen man looses nothing
  foes[0].home = TROOP_UNSEEN; // nor is a hidden one shot
  const state = createVolleyState({ pool: 16 }),
    struck = [];
  const res = state.loose(
    line,
    foes,
    () => 0,
    10,
    mulberry32(3),
    { spread: 0 },
    (member, at) => struck.push([member, at]),
  );
  assert.equal(res.fired, 3);
  assert.equal(new Set(struck.map(([member]) => member)).size, 3, 'no man is shot twice');
  assert.ok(!struck.some(([member]) => member === foes[0]));
  for (const [member, at] of struck) {
    const flight = at - 10;
    assert.ok(flight > 0.2 && flight < 0.4, 'a quarrel crosses twelve metres in about a quarter of a second');
    assert.ok(member.az >= 12);
  }
  let highest = 0,
    lengths = 0;
  state.sample(
    10.1,
    () => {},
    (_i, _x, y, _z, _yaw, _pitch, length) => {
      highest = Math.max(highest, y);
      lengths = length;
    },
  );
  assert.ok(highest < 1.7, 'it flies flat, at the body');
  assert.ok(lengths < 0.5, 'a quarrel is short');
  let impacts = 0;
  assert.equal(
    state.sample(
      11,
      () => impacts++,
      () => {},
    ),
    0,
    'a shaft that struck a man is not left in the air',
  );
  assert.equal(impacts, 0);
  const limited = state.loose(line, foes, () => 0, 20, mulberry32(3), { shots: 1 });
  assert.equal(limited.fired, 1, 'shots limits the volley');
});

test('a host looses a volley on command, and the men struck fall as their quarrels arrive', async () => {
  let elapsed = 0;
  const director = createTroopDirector({
    seed: 5,
    camera: { position: { x: 0, z: 0 } },
    getTime: () => elapsed,
    addCrowd: list => {
      for (let i = 0; i < list.length; i++) list[i] = new CrowdFigure(list[i]);
    },
  });
  const sp = { id: 'hall', group: new THREE.Group(), ground: () => 0 };
  const tick = director.raiseHost(sp, 'hall', [
    {
      originX: 0,
      originZ: 0,
      troops: {
        bows: { body: 'ours', kind: 'guard', tones: [0x445566], n: 6, wide: 6, at: [0, 0], face: [0, 20] },
        foes: { body: 'theirs', kind: 'guard', tones: [0x998877], n: 10, wide: 5, at: [0, 14], face: [0, -20] },
      },
    },
  ]);
  await flushMicrotasks();
  director.cue('hall', [0, 'cue', 'hall', 'loose', 'bows', 'foes', { spread: 0.1 }], { x: 0, z: 0 });
  const foes = director.hostTroop('hall', 'foes');
  assert.equal(foes.filter(g => g.fallAt !== undefined).length, 6, 'six quarrels, six men struck');
  for (let i = 1; i <= 8; i++) {
    elapsed = i * 0.25;
    tick(0.25);
  }
  assert.equal(foes.filter(g => g.fall).length, 6, 'and they are down');
  director.cue('hall', [2, 'cue', 'hall', 'loose', 'bows', 'foes', { kill: false }], { x: 0, z: 0 });
  assert.equal(foes.filter(g => g.fallAt !== undefined).length, 0, 'a volley that is not to kill fells no one');
});

test('createTroopDirector raises opposing troops, steps cues, emits foley/dust and resets', async () => {
  let elapsed = 0;
  const camera = { position: { x: 0, z: 0 } };
  const dusts = [];
  const clashes = [];
  const volleys = [];
  const crowdsAdded = [];
  const director = createTroopDirector({
    seed: 17,
    camera,
    getTime: () => elapsed,
    addCrowd: (list, { tones, x: cx, z: cz, range: near, kind, body: bodyId, space: spaceId }) => {
      for (let i = 0; i < list.length; i++) list[i] = new CrowdFigure(list[i]);
      crowdsAdded.push({ list, tones, cx, cz, near, kind, bodyId, spaceId });
    },
    onDust: (...args) => dusts.push(args),
    onClash: (...args) => clashes.push(args),
    onVolley: (...args) => volleys.push(args),
  });
  const sp = { id: 'plain', group: new THREE.Group(), ground: () => 0 };
  const tick = director.raiseHost(sp, 'skirmish', [
    {
      originX: 0,
      originZ: 0,
      troops: {
        northArchers: { body: 'north', kind: 'trooper', tones: [0x5e1f2a], n: 24, wide: 6, at: [0, -18], face: [0, 20] },
        southLine: { body: 'south', kind: 'raider', tones: [0x2a4a6a], n: 24, wide: 6, at: [0, 18], face: [0, -20] },
      },
    },
  ]);
  await flushMicrotasks();
  assert.equal(crowdsAdded.length, 2);
  assert.equal(director.hostTroop('skirmish', 'northArchers').length, 24);

  director.cue('skirmish', [0, 'cue', 'skirmish', 'fight', ['northArchers', 'southLine'], 1.1], { x: 0, z: 0 });
  for (let i = 0; i < 12; i++) {
    elapsed = i * 0.25;
    tick(0.25);
  }
  assert.ok(dusts.length > 0);
  assert.ok(clashes.length > 0);
  assert.ok(volleys.length > 0);

  director.resetAll();
  assert.equal(director.getHost('skirmish').troops.northArchers.fighting, false);
  director.releaseSpace('another-place');
  assert.ok(director.getHost('skirmish'));
  director.releaseSpace('plain');
  assert.equal(director.getHost('skirmish'), null);
  assert.equal(director.hostTroop('skirmish', 'northArchers'), undefined);
});

test('a troop issues from one gate a member at a time, each unseen until it leaves and then walking to its place', () => {
  const spec = { n: 6, wide: 3, gap: [2, 3], loose: 0, kind: 'beast', beast: 'brood', at: [0, 0], face: [0, 10] };
  const m = musterTroop(spec, mulberry32(5));
  const troop = { spec, ...m, at: { x: 0, z: 0 }, yaw: 0, cx: 0, cz: 0, phase: 0 };
  standTroop(troop);
  const host = { troops: { brood: troop }, opponentsDirty: false };
  applyTroopCue(host, [0, 'cue', 'set', 'issue', 'brood', 0, 50, 0, 10, 0.5, 5, 0, 0], { x: 0, z: 0 }, 2);
  for (const g of troop.list) {
    assert.equal(g.home, TROOP_UNSEEN);
    assert.equal(g.hx, 0);
    assert.equal(g.hz, 50);
  }
  stepTroopMember(troop.list[0], 2, 0.1, 0);
  stepTroopMember(troop.list[5], 2, 0.1, 0);
  assert.equal(troop.list[0].home, undefined, 'the first leaves at once');
  assert.equal(troop.list[5].home, TROOP_UNSEEN, 'the last waits its turn');
  for (let t = 2; t < 30; t += 0.25) for (const g of troop.list) stepTroopMember(g, t, 0.25, 0);
  for (const g of troop.list) {
    assert.equal(g.home, undefined);
    const mark = troopSlot(g, 0, 10, Math.PI, 1, { x: 0, z: 0 });
    assert.ok(Math.hypot(g.hx - mark.x, g.hz - mark.z) < 1e-6, 'each ends in its place');
    assert.ok(Math.abs(g.yaw - Math.PI) < 1e-6, 'facing the mark it was given');
  }
  standTroop(troop);
  assert.ok(
    troop.list.every(g => g.showAt === undefined && g.home === undefined),
    'a restart forgets the issue',
  );
});

test("createTroopDirector draws a world's own beast kinds through their makers", async () => {
  const camera = { position: { x: 0, z: 0 } },
    made = [],
    drawn = [];
  const director = createTroopDirector({
    seed: 3,
    camera,
    getTime: () => 0,
    addCrowd: () => {},
    beastKinds: {
      brood(group, n) {
        made.push(n);
        return { begin: () => drawn.push('begin'), beast: (x, y, z) => drawn.push([x, z]), end: () => drawn.push('end') };
      },
    },
  });
  const sp = { id: 'plain', group: new THREE.Group(), ground: () => 0 };
  const tick = director.raiseHost(sp, 'gate', [
    { originX: 0, originZ: 0, troops: { brood: { beast: 'brood', tones: [0xffffff], n: 8, wide: 4, at: [0, 20], face: [0, 0] } } },
  ]);
  assert.deepEqual(made, [8], 'one maker call for the host, sized to its beasts');
  tick(0.016);
  assert.equal(drawn[0], 'begin');
  assert.equal(drawn.at(-1), 'end');
  assert.equal(drawn.filter(Array.isArray).length, 8);
});

test('a column in step keeps its ranks apart over a long march, at one speed', () => {
  const spec = { n: 32, wide: 4, gap: [1.15, 1.5], loose: 0.1, at: [0, 0], kind: 'trooper', inStep: true },
    troop = { ...musterTroop(spec, mulberry32(7)), name: 'column', spec, at: { x: 0, z: 0 }, yaw: 0, visible: true };
  standTroop(troop);
  applyTroopCue(
    { troops: { column: troop }, opponentsDirty: true },
    [0, 'cue', 'demo', 'go', 'column', 0, 180, 130, 0, 900],
    { x: 0, z: 0 },
    0,
  );
  let nearest = Infinity;
  for (let t = 0; t <= 131; t += 0.5) {
    for (const g of troop.list) stepTroopMember(g, t, 0.5, 0);
    for (const a of troop.list) for (const b of troop.list) if (a !== b) nearest = Math.min(nearest, Math.hypot(a.ax - b.ax, a.az - b.az));
    if (t === 65) assert.ok(Math.abs(troop.list[0].speed - 180 / 130) < 0.03, 'the pace asked for');
  }
  assert.ok(nearest > 0.6, `nearest ${nearest.toFixed(2)} m`);
});

test('createTroopSpacing keeps upright foot and mounted members apart while respecting vertical levels and still hosts', () => {
  const spacing = createTroopSpacing();
  const makeMember = (ax, az, lift = 0, s = 1) => ({ ax, az, lift, s, yaw: 0, home: undefined, fall: 0, sepX: 0, sepZ: 0 });
  const ground = {
    visible: true,
    spec: { kind: 'guard' },
    list: [makeMember(0, 0), makeMember(0.05, 0), makeMember(0.1, 0), makeMember(0.05, 0.05)],
  };
  const parapet = {
    visible: true,
    spec: { kind: 'guard' },
    list: [makeMember(0, 0, 8.85)], // directly over ground[0] on a wall walk: must not push ground members
  };
  spacing.space([ground, parapet], 0, { snap: true });
  for (let i = 0; i < ground.list.length; i++) {
    for (let j = i + 1; j < ground.list.length; j++) {
      const d = Math.hypot(ground.list[i].ax - ground.list[j].ax, ground.list[i].az - ground.list[j].az);
      assert.ok(d >= 0.54, `ground pair (${i}, ${j}) separated: ${d.toFixed(3)} m`);
    }
  }
  assert.equal(parapet.list[0].ax, 0, 'elevated parapet defender untouched by ground troop');
  assert.equal(parapet.list[0].az, 0);

  // Calling space repeatedly on an unstepped still host does not drift members away from their base positions.
  const before = ground.list.map(g => [g.ax, g.az]);
  for (let k = 0; k < 20; k++) spacing.space([ground, parapet], 1 / 30);
  for (let i = 0; i < ground.list.length; i++) {
    assert.ok(Math.hypot(ground.list[i].ax - before[i][0], ground.list[i].az - before[i][1]) < 0.05, 'still troop does not drift');
  }
});

test('createTroopDirector keeps crowded melee guards a body’s width apart without jitter', () => {
  let simTime = 0;
  const director = createTroopDirector({
    seed: 19,
    camera: { position: { x: 0, z: 0 } },
    getTime: () => simTime,
    addCrowd() {},
  });
  const sp = { id: 'square', group: new THREE.Group(), ground: () => 0 };
  const tick = director.raiseHost(sp, 'barricade', [
    {
      originX: 0,
      originZ: 0,
      troops: {
        guards: { body: 'defenders', kind: 'guard', tones: [0x666666], n: 24, wide: 6, gap: [1.1, 1.1], at: [0, 0], face: [0, 20] },
      },
    },
  ]);
  director.cue('barricade', [0, 'cue', 'barricade', 'fight', 'guards', 1], { x: 0, z: 0 });
  const list = director.hostTroop('barricade', 'guards');
  let nearest = Infinity;
  for (let step = 0; step < 360; step++) {
    simTime = step / 30;
    tick(1 / 30);
    if (step % 3 !== 0) continue;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        nearest = Math.min(nearest, Math.hypot(list[i].ax - list[j].ax, list[i].az - list[j].az));
      }
    }
  }
  assert.ok(nearest >= 0.48, `melee guards kept at least a body's width apart (min ${nearest.toFixed(3)} m)`);
});

test("a crowd's fallen gather speed to the ground and lie still after", () => {
  assert.equal(collapse(0), 0);
  assert.equal(collapse(1), 1);
  const down = [0.2, 0.4, 0.6, 0.8].map((share, i, all) => collapse(share) - (i ? collapse(all[i - 1]) : 0));
  assert.ok(
    down.every((part, i) => !i || part > down[i - 1]),
    down.join(' '),
  );
  assert.ok(Math.abs(collapse(0.95) - 1) < 0.06);
});

test('a host set apart in steps stands where one set apart at once does', () => {
  const crowd = () => ({
      visible: true,
      spec: { kind: 'guard' },
      list: Array.from({ length: 40 }, (_, i) => ({ ax: (i % 7) * 0.3, az: Math.floor(i / 7) * 0.3, s: 1, yaw: i, home: undefined })),
    }),
    once = crowd(),
    stepped = crowd();
  const moved = createTroopSpacing().space([once], 0, { snap: true }),
    work = createTroopSpacing().snapWork([stepped]);
  let steps = 0,
    step = work.next();
  for (; !step.done; step = work.next()) steps++;
  assert.ok(steps > 0);
  assert.equal(step.value, moved);
  assert.deepEqual(stepped, once);
});

test('no member of a troop has the coat of whoever stands beside or before it', () => {
  for (const rng of [mulberry32(5), () => 0.5]) {
    const wide = 9,
      { list } = musterTroop({ n: 90, wide }, rng);
    for (let i = 1; i < list.length; i++) {
      assert.notEqual(list[i].coat, list[i - 1].coat);
      if (i >= wide) assert.notEqual(list[i].coat, list[i - wide].coat);
    }
    assert.ok(list.every(({ coat }) => coat >= 0 && coat < 97));
  }
});
