import assert from 'node:assert/strict';
import test from 'node:test';
import { herdArrays } from '../rendering/animals/animal-herd-cast.js';
import { alongCurve, curveBetween, curveWay, turnsAtMost } from '../motion/animals/beast-way.js';
import { headAtHalt } from '../motion/herds/crowd-herd.js';
import { easeHeading, followRoutine, walkRound } from '../motion/crowds/crowd-routine.js';
import { grazeHerd } from '../motion/herds/herd-graze.js';
import { herdStep, layStep, stepOn } from '../motion/herds/herd-step.js';
import { MIX_SLOTS, PoseMix, mixOf } from '../motion/bodies/pose-mix.js';
import { packPoseTable, tablePoint } from '../motion/bodies/pose-table.js';
import { mulberry32 } from '../math/numbers/random.js';

const FRAME = 1 / 60;

test('a pose comes out of its table as it went in, to a fraction of a millimetre and of a degree', () => {
  const random = mulberry32(3),
    poses = Array.from({ length: 3 }, () => ({
      position: Float32Array.from({ length: 900 }, () => 3 * random() - 1),
      normal: Int8Array.from(
        Array.from({ length: 300 }, () => {
          const way = [random() - 0.5, random() - 0.5, random() - 0.5],
            size = Math.hypot(...way);
          return way.map(v => Math.round((v / size) * 127));
        }).flat(),
      ),
    })),
    table = packPoseTable(poses);
  assert.equal(table.data.byteLength / (900 * 3), 8 / 3, 'eight bytes a point');
  poses.forEach(({ position, normal }, pose) => {
    for (let i = 0; i < 300; i++) {
      const [x, y, z, nx, ny, nz] = tablePoint(table, pose, i),
        way = normal.slice(i * 3, i * 3 + 3),
        size = Math.hypot(...way);
      assert.ok(Math.hypot(x - position[i * 3], y - position[i * 3 + 1], z - position[i * 3 + 2]) < 2.5e-4);
      assert.ok((nx * way[0] + ny * way[1] + nz * way[2]) / size > 0.9999);
    }
  });
});

// What a row of numbers, one to a pose, comes to under a mix.
const shown = (mix, values) => {
  const slots = new Float32Array(MIX_SLOTS);
  mix.write(slots, 0, true);
  const parts = mixOf(slots),
    whole = parts.reduce((sum, [, share]) => sum + share, 0);
  assert.ok(Math.abs(whole - 1) < 1e-3, `the shares come to 1, not ${whole}`);
  return parts.reduce((sum, [pose, share]) => sum + values[pose] * share, 0) / whole;
};

test('between the poses of a stride a body goes on along a curve, without a corner', () => {
  const mix = new PoseMix(),
    count = 12,
    swing = Array.from({ length: count }, (_, k) => Math.sin((k / count) * 2 * Math.PI)),
    at = phase => {
      mix.begin().loop(0, count, phase, 1);
      return shown(mix, swing);
    };
  let last = at(-0.01),
    speed = (at(0) - last) / 0.01;
  for (let phase = 0.0025; phase < 2; phase += 0.0025) {
    const now = at(phase),
      goes = (now - at(phase - 0.0025)) / 0.0025;
    assert.ok(Math.abs(now - Math.sin(phase * 2 * Math.PI)) < 0.006, `${now} at ${phase}`);
    assert.ok(Math.abs(goes - speed) < 0.35, `its speed jumps by ${goes - speed} at ${phase}`);
    [last, speed] = [now, goes];
  }
  const row = [0, 1, 2, 3, 4];
  for (let along = 0; along <= 1; along += 0.01) {
    mix.begin().row(0, 5, along, 1);
    assert.ok(Math.abs(shown(mix, row) - 4 * along) < 1e-2, 'an even row goes evenly, to its ends');
  }
  const slots = new Float32Array(MIX_SLOTS);
  mix.write(slots, 0, false);
  assert.ok(
    slots[0] < 0 && Math.abs(mixOf(slots).reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-3,
    'one without a shadow is the same body',
  );
});

// One level of a beast as a herd draws it, and where its four soles are under a mix.
function herdBeast(build) {
  const random = Math.random;
  Math.random = mulberry32(5);
  const [level] = herdArrays({
    ...{ build, coat: build === 'horse' ? 0x6a4630 : null, speed: 1.3, moments: 12, rests: ['graze', 'lie'], look: null, size: 1 },
    levels: [{ skin: 1, cell: 0, from: 0 }],
  }).levels;
  Math.random = random;
  const { table, rows } = level,
    soles = [[], [], [], []], // by the legs' order: fore left, fore right, hind left, hind right
    slots = new Float32Array(MIX_SLOTS),
    point = [];
  for (let i = 0; i < table.vertices; i++) {
    const [x, y, z] = tablePoint(table, rows.rests[0][0], i, point);
    if (y < 0.03 && Math.abs(x) > 0.02) soles[(Math.sign(x) === Math.sign(level.feet.home[0][0]) ? 0 : 1) + (z < 0 ? 2 : 0)].push(i);
  }
  // where the card puts them (rendering/bodies/pose-legs.js): each by its own leg's place in the stride, and bent along the way with the body
  const mix = new PoseMix();
  const feetOf = step =>
    soles.map((sole, k) => {
      const leg = step.feet.legs[k],
        foot = [0, -Infinity, 0];
      mix.begin().loop(rows.walk[0], rows.walk[1], leg.pose, leg.share);
      if (leg.share < 1) mix.add(rows.rests[0][0], 1 - leg.share);
      mix.write(slots, 0, true);
      const parts = mixOf(slots),
        whole = parts.reduce((sum, [, share]) => sum + share, 0);
      for (const v of sole) {
        let y = 0;
        for (const [pose, share] of parts) {
          tablePoint(table, pose, v, point);
          foot[0] += (point[0] * share) / whole / sole.length;
          foot[2] += (point[2] * share) / whole / sole.length;
          y += (point[1] * share) / whole;
        }
        foot[1] = Math.max(foot[1], y);
      }
      const z = foot[2] + leg.offZ,
        x = foot[0] + leg.offX,
        turn = z * (z > 0 ? step.fore : step.aft);
      foot[0] = 0.5 * z * turn * (1 - turn ** 2 / 12) + x * Math.cos(turn);
      foot[2] = z * (1 - turn ** 2 / 6) - x * Math.sin(turn);
      return foot;
    });
  return { ...level, feetOf };
}

/**
 * Follows a beast through its round and says how mechanical it goes.
 * @returns {{ held: number, slides: number, leap: number, spins: number }} The share of the frames it walks in whose pose is the one before; the metres
 *   its standing feet slide for each metre it goes; the furthest a foot goes in one frame, metres; and the radians it turns without a step on.
 */
function watched(beast, rounds, seconds) {
  const mix = new PoseMix(),
    kind = { stride: beast.stride, pace: beast.pace, quick: false, feet: beast.feet, stands: beast.stands },
    at = {};
  let held = 0,
    frames = 0,
    slid = 0,
    went = 0,
    leap = 0,
    spun = 0;
  for (const g of rounds) {
    const step = herdStep();
    curveWay(g, 1.7);
    let dir = null,
      last = null,
      shownLast = '';
    for (let f = 0; f < seconds / FRAME; f++) {
      followRoutine(g, f * FRAME, at, headAtHalt);
      dir = dir === null ? at.yaw : easeHeading(dir, at.yaw, FRAME, 12);
      stepOn(step, { x: at.x, z: at.z, s: 1, ry: dir }, { ...at, clock: f * FRAME }, kind);
      layStep(step, beast.rows, mix);
      const cos = Math.cos(dir),
        sin = Math.sin(dir),
        feet = beast.feetOf(step).map(([x, y, z]) => [at.x + x * cos + z * sin, y, at.z - x * sin + z * cos]),
        shownNow = mix.slots.slice(0, mix.used).join() + step.feet.legs.map(leg => leg.pose + leg.offZ).join();
      if (last) {
        const far = feet.map((foot, k) => Math.hypot(foot[0] - last.feet[k][0], foot[2] - last.feet[k][2]));
        leap = Math.max(leap, ...far);
        if (at.speed > 0) {
          frames++;
          if (shownNow === shownLast) held++;
          went += Math.hypot(at.x - last.x, at.z - last.z);
          far.forEach((slide, k) => (slid += step.feet.legs[k].air || last.air[k] ? 0 : slide / 4));
        }
      }
      if (last && Math.hypot(at.x - last.x, at.z - last.z) < 1e-4) spun += Math.abs(dir - last.dir);
      last = { x: at.x, z: at.z, feet, dir, air: step.feet.legs.map(leg => leg.air) };
      shownLast = shownNow;
    }
  }
  return { held: held / frames, slides: slid / went, leap, spins: spun };
}

for (const build of ['camel', 'horse', 'cow'])
  test(`a ${build} of a herd has a new pose in every frame, its feet stay where they stand, and no act cuts into another`, () => {
    const beast = herdBeast(build),
      file = walkRound(
        [
          { x: 0, z: 0, w: 9 },
          { x: 14, z: 0 },
          { x: 20, z: 5, w: 9 },
        ],
        1.3,
        { retrace: true },
      ),
      walk = watched(beast, [file], 55),
      graze = watched(beast, grazeHerd(mulberry32(5), { count: 3, x: 0, z: 0 }), 90);
    if (process.env.SAY) console.log(build, JSON.stringify({ walk, graze }));
    for (const [act, seen] of Object.entries({ walk, graze })) {
      assert.equal(seen.held, 0, `${act}: frames without a new pose`);
      // a walking foot swings at three times the body's pace, about 0.08 m a frame, half as fast again where it catches up in a turn: eight held poses a stride threw it 0.45 m and more
      assert.ok(seen.leap < 0.16, `${act}: a foot goes ${seen.leap.toFixed(3)} m in a frame`);
    }
    assert.ok(walk.slides < 0.012, `on a way its feet slide ${walk.slides.toFixed(3)} m a metre`);
    assert.ok(graze.slides < 0.03, `in the short steps of grazing ${graze.slides.toFixed(3)} m a metre`);
    assert.ok(graze.spins < 0.6, `at a halt it turns ${graze.spins.toFixed(2)} radians on the spot in all`);
  });

test('a beast told to walk but held where it is comes to stand on its feet, and walks on when it is let go', () => {
  const step = herdStep(),
    kind = { stride: 1, pace: 1.3, quick: false },
    place = { x: 0, z: 0, s: 1 };
  for (let i = 0; i < 180; i++) {
    if (i < 60 || i >= 120) place.x += 1.3 * FRAME;
    stepOn(step, place, { clock: i * FRAME, speed: 1.3, travel: 1.3 * i * FRAME, head: 0, rest: 0 }, kind);
    if (i === 59) assert.ok(step.share > 0.999, 'on its way it walks');
    if (i === 119) assert.equal(step.share, 0, 'held a second, it stands');
  }
  assert.ok(step.share > 0.999, 'let go, it walks');
});

test('the way of a beast comes round from one heading to another in arcs and a straight, and takes its time from the halt', () => {
  const random = mulberry32(9),
    at = { x: 0, z: 0, yaw: 0 };
  for (let i = 0; i < 400; i++) {
    const [dx, dz, from, to] = [8 * random() - 4, 8 * random() - 4, 6 * random() - 3, i % 3 ? 6 * random() - 3 : null],
      curve = curveBetween(dx, dz, from, to, 0.2 + random());
    if (!curve) continue;
    alongCurve(curve, curve.length, at);
    assert.ok(Math.hypot(at.x - dx, at.z - dz) < 1e-6, 'it ends where it is to');
    assert.ok(to === null || Math.abs(Math.sin((at.yaw - to) / 2)) < 1e-6, 'and as it is to face');
    alongCurve(curve, 0, at);
    assert.ok(Math.hypot(at.x, at.z) < 1e-9 && Math.abs(at.yaw - from) < 1e-9);
  }
  const round = () => walkRound([{ x: 0, z: 0, w: 14 }, { x: 9, z: 0, w: 14 }], 1.3), // prettier-ignore
    [straight, curved] = [round(), round()];
  curveWay(curved, 1.5);
  assert.equal(curved.T, straight.T, 'its round takes as long');
  curved.legs.forEach((leg, i) => {
    assert.ok(leg.len > straight.legs[i].len && leg.len < 1.45 * straight.legs[i].len + 0.36);
    const { radius, first, last, straight: on } = leg.curve,
      turned = Math.abs(first) + Math.abs(last),
      slow = Math.max(radius / 1.3, 1 / turnsAtMost(1.5));
    assert.ok(Math.abs(leg.tw - on / 1.3 - turned * slow) < 1e-9, 'at the pace it had, and no faster round than it turns');
  });
});

test('one that comes into sight as its clock begins, or whose clock halts or leaps, is whole', () => {
  const beast = herdBeast('cow'),
    kind = { stride: beast.stride, pace: beast.pace, quick: false, feet: beast.feet, stands: beast.stands },
    random = mulberry32(4);
  for (let round = 0; round < 200; round++) {
    const step = herdStep();
    let clock = round % 2 ? 0 : 1000,
      x = 0;
    for (let i = 0; i < 12; i++) {
      const dt = [0, 0.02, FRAME, 0.1, 0.3, -5, 1000][Math.floor(random() * 7)],
        speed = [0, 0.85, 1.3][Math.floor(random() * 3)];
      clock += dt;
      x += speed * Math.max(0, dt);
      stepOn(step, { x, z: 0, s: 1, ry: random() * dt }, { clock, speed, travel: x, head: random(), rest: i % 2, left: random() }, kind);
      const told = [
        step.fore,
        step.aft,
        step.own,
        ...step.feet.legs.flatMap(leg => [leg.x, leg.z, leg.pose, leg.share, leg.offX, leg.offZ]),
      ];
      assert.ok(told.every(Number.isFinite), `${told}`);
    }
  }
});

test('a beast of a herd near the eye blinks at a halt, and one further off is cast without', () => {
  const { levels } = herdArrays({
      ...{ build: 'cow', coat: null, speed: 1.3, moments: 4, rests: ['graze', 'lie'], look: null, size: 1 },
      levels: [2, 1].map(skin => ({ skin, cell: 0, from: 0 })),
    }),
    [{ table, rows }, far] = levels,
    [first, count] = rows.rests[0],
    [open, twin] = [[], []];
  assert.ok(!far.rows.shut);
  for (const pose of [first, first + count - 1, rows.rests[1][0] + rows.rests[1][1] - 1]) {
    let moved = 0;
    for (let i = 0; i < table.vertices; i++) {
      tablePoint(table, pose, i, open);
      tablePoint(table, rows.shut[pose], i, twin);
      const off = Math.hypot(open[0] - twin[0], open[1] - twin[1], open[2] - twin[2]);
      assert.ok(off < 0.05);
      if (off > 0.004) moved++;
    }
    assert.ok(moved > 20 && moved < 0.05 * table.vertices, `the lids alone, ${moved} of ${table.vertices}`);
  }
  const step = herdStep(),
    kind = { stride: far.stride, pace: far.pace, quick: false, feet: far.feet, stands: far.stands },
    mix = new PoseMix(),
    slots = new Float32Array(MIX_SLOTS);
  let shut = 0,
    most = 0;
  for (let i = 0; i < 60 * 30; i++) {
    stepOn(step, { x: 3, z: 5, s: 1, ry: 0 }, { clock: i / 60, speed: 0, travel: 0, head: 0, rest: 0 }, kind);
    layStep(step, rows, mix);
    mix.write(slots, 0, true);
    const parts = mixOf(slots),
      closed = parts.reduce((sum, [pose, share]) => sum + (pose === rows.shut[first] ? share : 0), 0);
    assert.ok(Math.abs(parts.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-3);
    most = Math.max(most, closed);
    if (closed > 0.5) shut++;
  }
  assert.ok(most > 0.95 && shut > 10 && shut < 60 * 6, `${shut} frames of 1800 with its eyes shut`);
});
