import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpaces } from '../motion/solids/spaces.js';
import { mulberry32 } from '../math/numbers/random.js';
import { cycleDelta } from '../math/numbers/periodic.js';
import { TAU } from '../math/numbers/scalar.js';
import { gatherCompanions, goWith } from '../motion/crowds/crowd-companions.js';
import { createCrowdCompany } from '../motion/crowds/crowd-company.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { gatherKnots, haltPacers } from '../motion/crowds/crowd-gather.js';
import { createWalkFit, followRoutine, walkRound } from '../motion/crowds/crowd-routine.js';
import { pacer, stander } from '../motion/crowds/crowd-stander.js';
import { joinTalks, speakerAt, talkGlance } from '../motion/people/crowd-talk.js';
import { turnPerson } from '../rendering/people/crowd-minding.js';

const STEP = 1 / 30;

// As a crowd registers its records.
const register = folk =>
  folk.map(g => {
    const f = new CrowdFigure(g);
    f.dx = f.bx - f.ax;
    f.dz = f.bz - f.az;
    f.len = Math.hypot(f.dx, f.dz);
    f.pathYaw = Math.atan2(f.dx, f.dz);
    return f;
  });

function street(seed = 3, n = 60) {
  const R = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const x = R() * 90;
    return pacer([x, R() * 8], [x + (R() - 0.5) * 70, R() * 8], { pace: 0.8 + R() * 0.7, random: R, phase: 100, steady: false });
  });
}

// The worst of a routine over a while: its fastest turn, the jump of its speed, and how far its feet's pace is from the ground covered.
function follow(g, seconds = 90) {
  const at = {},
    worst = { turn: 0, jump: 0, slide: 0, run: 0 };
  let was = null;
  for (let t = 0; t < seconds; t += STEP) {
    if (!followRoutine(g, t, at)) {
      was = null;
      continue;
    }
    if (was) {
      const covered = Math.hypot(at.x - was.x, at.z - was.z) / STEP;
      worst.turn = Math.max(worst.turn, Math.abs(cycleDelta(was.yaw, at.yaw, TAU)) / STEP);
      worst.jump = Math.max(worst.jump, Math.abs(at.speed - was.speed) / STEP);
      worst.slide = Math.max(worst.slide, Math.abs(covered - (at.speed + was.speed) / 2));
      worst.run = Math.max(worst.run, at.speed);
      if (at.travel > was.travel) {
        const stepped = ((at.travel - was.travel) / STEP) * ((at.step + was.step) / 2);
        worst.slide = Math.max(worst.slide, Math.abs(covered - stepped));
      }
    }
    was = { ...at };
  }
  return worst;
}

test('a walker sets off, stops and turns as people do, whichever way they were laid out', () => {
  const R = mulberry32(5),
    corner = walkRound(
      [
        { x: 0, z: 0, w: 4 },
        { x: 12, z: 0 },
        { x: 12, z: 9 },
        { x: 20, z: 14 },
      ],
      1.2,
      { rng: R, retrace: true },
    ),
    [plain, halting] = register([
      pacer([0, 0], [14, 3], { pace: 1.1, random: R, steady: false }),
      pacer([0, 0], [14, 3], { pace: 1.1, random: R, steady: false, halt: 5 }),
    ]);
  for (const [name, g] of Object.entries({ corner, plain, halting })) {
    const worst = follow(g);
    assert.ok(worst.turn < 4.2, `${name}: turned at ${worst.turn.toFixed(1)} rad/s`);
    assert.ok(worst.jump < 3.2, `${name}: ${worst.jump.toFixed(1)} m/s2`);
    assert.ok(worst.slide < 0.05, `${name}: feet ${worst.slide.toFixed(3)} m/s off the ground they cover`);
  }
});

test('about half of a street walks in company, one place each, the same on every visit, and nobody is added', () => {
  const folk = street(),
    again = street(),
    n = gatherCompanions(folk, 9);
  gatherCompanions(again, 9);
  assert.deepEqual(folk, again);
  assert.equal(folk.length, 60);
  const together = folk.filter(g => g.group).length;
  assert.ok(n >= 8 && together > 20 && together < 52, `${n} groups of ${together}`);
  assert.ok(
    folk.some(g => g.dash && g.s < 0.85),
    'a child among them',
  );
});

test('those of a group keep one pace a step apart, never through one another, and stop together', () => {
  const folk = street(4, 80);
  haltPacers(folk, 2);
  gatherCompanions(folk, 12);
  const groups = Map.groupBy(
    register(folk).filter(g => g.group),
    g => g.group,
  );
  for (const members of groups.values()) {
    const grown = members.filter(g => !g.dash);
    let nearest = Infinity,
      farthest = 0;
    for (let t = 0; t < 120; t += 0.1) {
      const at = members.map(g => {
        const p = {};
        followRoutine(g, t, p);
        return p;
      });
      for (let i = 0; i < at.length; i++)
        for (let k = i + 1; k < at.length; k++) {
          const d = Math.hypot(at[i].x - at[k].x, at[i].z - at[k].z);
          nearest = Math.min(nearest, d);
          if (i < grown.length && k < grown.length) farthest = Math.max(farthest, d);
        }
    }
    assert.ok(nearest > 0.42, `${nearest.toFixed(2)} m between two middles`);
    assert.ok(farthest < 2.1, `${farthest.toFixed(2)} m between the grown ones`);
  }
});

test('company on a round of legs keeps side by side round its corners and talks where it halts', () => {
  const R = mulberry32(8),
    way = [
      { x: 0, z: 0, w: 5 },
      { x: 10, z: 0 },
      { x: 10, z: 12, w: 4 },
    ],
    folk = [0, 1].map(() => walkRound(way, 1.1, { rng: R, retrace: true }));
  assert.equal(gatherCompanions(folk, 1, { shape: { sizes: [0, 1], children: [0, 0] } }), 1);
  const [a, b] = register(folk),
    pa = {},
    pb = {};
  let talked = 0;
  for (let t = 0; t < a.T; t += 0.1) {
    followRoutine(a, t, pa);
    followRoutine(b, t, pb);
    const d = Math.hypot(pa.x - pb.x, pa.z - pb.z);
    assert.ok(d > 0.42 && d < 1.1, `${d.toFixed(2)} m apart at ${t.toFixed(1)}`);
    if (pa.focus === 'talk' && pb.focus === 'talk') talked++;
  }
  assert.ok(talked > 40, 'they stand and talk');
  assert.ok(follow(b).slide < 0.05);
  assert.equal(
    gatherCompanions(
      [0, 1].map(() => walkRound(way, 1.1, { rng: R })),
      1,
      { clearAt: () => false },
    ),
    0,
    'no room beside',
  );
});

test('a group is fitted to its walls as one, so that no one of it falls out of step', () => {
  const s = createSpaces({ id: 'world' });
  s.addCircle(s.worldSpace, 26, 0.9, 0.5); // in the way of one of the two only
  const folk = [0, 1].map(k => pacer([0, k], [40, k], { pace: 1, random: () => 0.5, steady: false }));
  gatherCompanions(folk, 1, { shape: { sizes: [0, 1], children: [0, 0] } });
  const pair = register(folk),
    fit = createWalkFit(s);
  for (const g of pair) fit(g, s.worldSpace);
  assert.ok(pair[0].len < 26);
  assert.equal(pair[0].len, pair[1].len);
});

test('a companion makes room when one of the two steps aside for somebody', () => {
  const company = createCrowdCompany(),
    [a, b, c] = [1.3, 2.9, 4.1].map(ph => ({ ph, s: 1 }));
  a.group = b.group = 7;
  let nearest = Infinity;
  for (let t = 0; t < 12; t += 1 / 60) {
    company.begin(t, 1 / 60, 0, 3, false);
    const at = [
      { x: -0.36, z: -8 + 1.2 * t, yaw: 0, speed: 1.2 },
      { x: 0.36, z: -8 + 1.2 * t, yaw: 0, speed: 1.2 },
      { x: -0.5, z: 8 - 1.2 * t, yaw: Math.PI, speed: 1.2 },
    ];
    [a, b, c].forEach((g, i) => company.meet(g, at[i], false));
    for (const [i, k] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ])
      nearest = Math.min(nearest, Math.hypot(at[i].x - at[k].x, at[i].z - at[k].z));
  }
  assert.ok(nearest > 0.45, `${nearest.toFixed(2)} m`);
});

test("a dog goes at its owner's heel, and those who carry a load step aside too", () => {
  const [owner] = register([pacer([0, 0], [20, 0], { pace: 1.1, random: () => 0.2, steady: false, halt: 6 })]),
    [dog] = register([{ ph: 3, s: 0.35, ...goWith(owner, { side: 0.6, back: -0.4 }), dash: 0.8 }]),
    p = {},
    q = {};
  for (let t = 0; t < 80; t += 0.5) {
    followRoutine(owner, t, p);
    followRoutine(dog, t, q);
    const d = Math.hypot(p.x - q.x, p.z - q.z);
    assert.ok(d > 0.4 && d < 2.2, `${d.toFixed(2)} m from its owner`);
  }
  const company = createCrowdCompany(),
    porter = { ph: 1, s: 1, role: 'carry' },
    other = { ph: 2, s: 1 };
  let nearest = Infinity;
  for (let t = 0; t < 12; t += 1 / 60) {
    company.begin(t, 1 / 60, 0, 3, false);
    const a = { x: 0, z: -7 + 1.1 * t, yaw: 0, speed: 1.1 },
      b = { x: 0.1, z: 0, yaw: Math.PI, speed: 0 };
    company.meet(porter, a, false);
    company.meet(other, b, false);
    nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.z - b.z));
  }
  assert.ok(nearest > 0.5, `${nearest.toFixed(2)} m`);
});

test('in a knot one speaks at a time, each has a turn, and the others look at the one who speaks', () => {
  const R = mulberry32(6),
    knot = [0, 1, 2].map(k => stander(k, 0, 0, R, { steady: false, role: 'talk' }));
  gatherKnots(knot, 4, { shape: { sizes: [0, 0, 1] } });
  const spoke = new Set();
  let looked = 0,
    turns = 0;
  for (let t = 0; t < 200; t += 0.5) {
    const speaker = speakerAt(knot[0].talk, t);
    assert.ok(knot.every(g => speakerAt(g.talk, t) === speaker));
    spoke.add(speaker);
    if (speaker < 0 || speakerAt(knot[0].talk, t - 1.5) !== speaker) continue;
    turns++;
    const [listener] = knot.filter(g => g.talk.seat !== speaker),
      s = knot[speaker],
      way = cycleDelta(listener.yaw, Math.atan2(s.ax - listener.ax, s.az - listener.az), TAU);
    if (Math.abs(talkGlance(listener.talk, t, listener.ph) - Math.max(-0.95, Math.min(0.95, way))) < 0.02) looked++;
  }
  assert.ok(spoke.has(0) && spoke.has(1) && spoke.has(2));
  assert.ok(looked > 0.95 * turns, `${looked} of ${turns}`);
});

test('someone who stands turns on their feet, no faster than people do, and is still again after', () => {
  const g = new CrowdFigure({ yaw: 0 });
  g.lastSeen = 0;
  let quickest = 0,
    most = 0;
  for (let t = STEP; t < 3; t += STEP) {
    const was = g.dir;
    turnPerson(g, { yaw: Math.PI * 0.9, speed: 0 }, t);
    quickest = Math.max(quickest, (g.dir - was) / STEP);
    most = Math.max(most, g.stepping);
  }
  assert.ok(quickest < 4.7 && Math.abs(g.dir - Math.PI * 0.9) < 0.01);
  assert.ok(most > 0.8 && g.stepping < 0.02, `${most} ${g.stepping}`);
  assert.ok(g.steps > 0.3, 'their feet were lifted');
});

test('talkers put down side by side share a talk; one alone, a walker and those farther off do not', () => {
  const R = mulberry32(6),
    at = (x, z, role = 'talk') => stander(x, z, 0, R, { steady: false, role }),
    folk = [at(0, 0), at(20, 0), at(1.2, 0.5), at(1, 1, 'wait'), at(0, 4)];
  assert.equal(joinTalks(folk), 1);
  assert.deepEqual(
    folk.map(g => !!g.talk),
    [true, false, true, false, false],
  );
  assert.equal(joinTalks(folk), 0, 'once');
});
