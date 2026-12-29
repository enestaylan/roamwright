import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { birdBody, birdSpeck } from '../geometry/animals/bird-body.js';
import { birdKind } from '../geometry/animals/bird-breeds.js';
import { BIRD_BONES, birdFrame } from '../geometry/animals/bird-frame.js';
import { BIRD_KINDS, wingbeat } from '../geometry/animals/bird-kinds.js';
import { mulberry32 } from '../math/numbers/random.js';
import { birdBearing } from '../motion/animals/bird-bearing.js';
import { birdHerd } from '../rendering/animals/bird-cast.js';
import {
  flapPose,
  landPose,
  landSeconds,
  peckPose,
  preenPose,
  risePose,
  riseSeconds,
  strideOf,
  walkPose,
} from '../motion/animals/bird-gaits.js';
import { LEG, POSE, levelPose, poseBird, standPose } from '../motion/animals/bird-pose.js';
import { createBirdFigure } from '../rendering/animals/bird-figure.js';
import { createBirdFlock } from '../rendering/animals/bird-flock.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const NAMES = Object.keys(BIRD_KINDS),
  blank = () => new Float32Array(POSE.count),
  bones = () => new Float32Array(BIRD_BONES * 16);

// A body's points under a pose.
function posed(body, frame, pose) {
  const m = poseBird(frame, pose, bones()),
    out = new Float32Array(body.position.length);
  for (let i = 0; i < out.length / 3; i++) {
    const [x, y, z] = body.position.subarray(i * 3, i * 3 + 3);
    let whole = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) whole += body.skinWeight[j];
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const w = body.skinWeight[j] / whole,
        o = body.skinIndex[j] * 16;
      if (w) for (let c = 0; c < 3; c++) out[i * 3 + c] += w * (m[o + c] * x + m[o + 4 + c] * y + m[o + 8 + c] * z + m[o + 12 + c]);
    }
  }
  return out;
}
const extent = (points, axis) => {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = axis; i < points.length; i += 3) {
    lo = Math.min(lo, points[i]);
    hi = Math.max(hi, points[i]);
  }
  return [lo, hi];
};

test('every kind of bird has the span and stands on the ground at every detail, whole and within its budget', () => {
  for (const name of NAMES) {
    const kind = birdKind(name),
      frame = birdFrame(kind);
    for (const [detail, most] of [
      [2, 19000],
      [1, 2000],
      [0, 260],
    ]) {
      const body = birdBody(name, detail),
        triangles = body.index.length / 3,
        points = body.position.length / 3;
      assert.ok(triangles <= most, `${name} ${detail}: ${triangles} triangles`);
      assert.ok(body.position.every(Number.isFinite) && body.index.every(i => i < points));
      const spread = extent(posed(body, frame, levelPose(frame, blank())), 0),
        span = spread[1] - spread[0];
      if (detail) assert.ok(Math.abs(span / kind.span - 1) < 0.12, `${name} ${detail}: ${span} m across, not ${kind.span}`);
      const stood = posed(body, frame, standPose(frame, blank())),
        [low] = extent(stood, 1);
      assert.ok(Math.abs(low) < 0.012 + kind.span * 0.01, `${name} ${detail}: its lowest point at ${low}`);
    }
    assert.equal(birdSpeck(name).index.length / 3, 14);
  }
});

test('a wing beats as fast as its mass and span ask, and a larger bird slower', () => {
  // Pennycuick, J. Exp. Biol. 199 (1996): a pigeon about 6 to 7 a second, a raven about 4, a griffon under 3
  const beat = name => wingbeat(birdKind(name));
  assert.ok(beat('pigeon') > 5.5 && beat('pigeon') < 8);
  assert.ok(beat('raven') > 3.3 && beat('raven') < 4.8);
  assert.ok(beat('vulture') > 2 && beat('vulture') < 3);
  assert.ok(beat('starling') > beat('pigeon') && beat('crow') > beat('raven') && beat('raven') > beat('condor'));
});

test('a walking bird keeps a foot where it is put, and its head still between thrusts', () => {
  for (const name of NAMES) {
    const frame = birdFrame(birdKind(name)),
      stride = strideOf(frame),
      pose = blank(),
      N = 240;
    let slid = 0,
      held = 0,
      both = 0,
      last = null;
    for (let i = 0; i <= N; i++) {
      walkPose(frame, pose, (i / N) % 1);
      const gone = (i / N) * stride,
        now = {
          feet: [0, 1].map(side => ({
            y: pose[POSE.leg + side * LEG.count + LEG.y],
            z: pose[POSE.leg + side * LEG.count + LEG.z] + gone,
          })),
          head: pose[POSE.headZ] + gone,
        };
      if (now.feet.every(f => f.y > 0)) both++;
      if (last) {
        now.feet.forEach((f, side) => {
          if (f.y === 0 && last.feet[side].y === 0 && Math.abs(f.z - last.feet[side].z) < stride * 0.3)
            slid = Math.max(slid, Math.abs(f.z - last.feet[side].z));
        });
        if (Math.abs(now.head - last.head) < (stride / N) * 0.35) held++;
      }
      last = now;
    }
    assert.ok(slid < stride * 1e-3, `${name}: a planted foot slides ${slid} m in a frame`);
    assert.equal(both, 0, `${name}: a foot is always on the ground`);
    if (frame.neck * 0.5 >= stride * 0.31) assert.ok(held > N * 0.5, `${name}: its head is still for ${held} of ${N}`);
  }
});

test('no pose folds, tears or sinks: every bone is whole, and what stands stays over the ground', () => {
  for (const name of NAMES) {
    const kind = birdKind(name),
      frame = birdFrame(kind),
      body = birdBody(name, 1),
      pose = blank();
    const poses = {
      peck: k => peckPose(frame, pose, k),
      breast: k => preenPose(frame, pose, 0, k),
      shoulder: k => preenPose(frame, pose, 1, k),
      wing: k => preenPose(frame, pose, 2, k),
      walk: k => walkPose(frame, pose, k % 1),
      flap: k => flapPose(frame, pose, k % 1),
      rise: k => risePose(frame, pose, k),
      land: k => landPose(frame, pose, k),
    };
    for (const [what, at] of Object.entries(poses))
      for (let i = 0; i <= 8; i++) {
        const points = posed(body, frame, at(i / 8));
        assert.ok(points.every(Number.isFinite), `${name}: ${what}`);
        const reach = Math.max(...[0, 1, 2].map(axis => extent(points, axis)).map(([lo, hi]) => hi - lo));
        assert.ok(reach < kind.span * 1.35 + kind.length, `${name}: ${what} at ${i} reaches ${reach} m`);
        if (what === 'peck' || what === 'breast' || what === 'walk')
          assert.ok(extent(points, 1)[0] > -0.03 - kind.span * 0.012, `${name}: ${what} at ${i} is ${extent(points, 1)[0]} m down`);
      }
  }
});

test('a bird springs from and lands in the very pose it stands in', () => {
  for (const name of NAMES) {
    const frame = birdFrame(birdKind(name)),
      stood = standPose(frame, blank()),
      last = landPose(frame, blank(), 1);
    const up = frame.stands.y;
    for (const i of [POSE.lean, POSE.headPitch, POSE.wing, POSE.leg + LEG.x])
      assert.ok(Math.abs(last[i] - stood[i]) < 0.02, `${name}: ${i}`);
    for (const i of [POSE.headY, POSE.leg + LEG.y]) assert.ok(Math.abs(last[i] + up - stood[i]) < 0.01, `${name}: ${i}`);
    assert.ok(riseSeconds(frame.kind) > 0.5 && landSeconds(frame.kind) < 2);
  }
});

const flockOf = (options, eye = [0, 1.7, 0]) => {
  const lens = new PerspectiveCamera();
  lens.position.set(...eye);
  return { lens, flock: createBirdFlock({ kind: 'gull', count: 40, lens, random: mulberry32(5), ...options }) };
};
const drawn = flock => {
  let n = 0;
  flock.mesh.traverse(m => {
    if (!m.isInstancedMesh) return;
    m.geometry.attributes.aPose.onUploadCallback(); // as the renderer does before it draws
    n += m.count;
  });
  return n;
};

test('a flock draws each bird once, at the level its distance asks, and none beyond its range', () => {
  const { flock, lens } = flockOf({ showNear: 400 });
  for (let t = 0; t < 1; t += 1 / 30) flock.update(0, 30, 0, 30, 6, t, 10);
  assert.equal(drawn(flock), 40);
  lens.position.set(300, 2, 0);
  flock.update(0, 30, 0, 30, 6, 1.1, 10);
  assert.equal(drawn(flock), 40);
  assert.equal(flock.mesh.count, 40, 'all of them specks');
  lens.position.set(900, 2, 0);
  flock.update(0, 30, 0, 30, 6, 1.2, 10);
  assert.ok(!flock.mesh.visible || drawn(flock) === 0);
  flock.clear();
  assert.equal(drawn(flock), 0);
  flock.dispose();
});

test('small birds scatter before one of prey, those on the wing and those that stand, and gather again', () => {
  let hunter = null;
  const perches = Array.from({ length: 8 }, (_, i) => ({ x: i, y: 2, z: 0 })),
    { flock } = flockOf({ count: 24, perches, startle: 2, feared: () => hunter }, [0, 1.7, 90]),
    { birds } = flock,
    out = () => Math.max(...birds.map(b => Math.hypot(b.ox, b.oy, b.oz)));
  let t = 0,
    most = 0;
  const run = seconds => {
    for (const end = t + seconds; t < end; t += 1 / 60) {
      const was = birds.map(b => [b.x, b.y, b.z]);
      flock.update(0, 12, 0, 9, 2, t, 9);
      if (t > 0.1) birds.forEach((b, i) => (most = Math.max(most, Math.hypot(b.x - was[i][0], b.y - was[i][1], b.z - was[i][2]))));
    }
  };
  run(2);
  assert.equal(out(), 0);
  hunter = { x: 4, y: 9, z: 4 };
  run(3);
  assert.ok(out() > 5, `out of its way: ${out()}`);
  assert.ok(
    birds.slice(0, 8).every(b => b.state !== 0),
    'and off the ground',
  );
  assert.ok(most < 1, `none jumps: ${most}`);
  hunter = null;
  run(12);
  assert.ok(out() < 0.1);
  flock.dispose();
});

test('a flock may have only some of its birds out, and all of them again', () => {
  const { flock } = flockOf({ perches: [{ x: 3, y: 2, z: 0 }] });
  for (const [asked, seen] of [
    [12.4, 12],
    [0, 0],
    [99, 40],
  ]) {
    flock.only(asked);
    flock.update(0, 30, 0, 30, 6, 1, 10);
    assert.equal(drawn(flock), seen);
  }
  flock.dispose();
});

test('no two birds of a flock beat in step', () => {
  const { flock } = flockOf({ count: 24 });
  flock.update(0, 40, 0, 30, 6, 3, 10);
  const beats = new Set(flock.birds.map(b => (((3 * b.own + b.ph) % 1) + 1).toFixed(3)));
  assert.ok(beats.size > 20);
});

test('perched birds stand on their perches, go up one after another before a visitor and come back', () => {
  const perches = Array.from({ length: 12 }, (_, i) => ({ x: i * 1.5, y: 4, z: 0, yaw: 0 })),
    { flock, lens } = flockOf({ kind: 'pigeon', count: 12, perches, startle: 6 }, [0, 1.7, 60]),
    up = () => flock.birds.filter(b => b.y > 4.3).length;
  let t = 0;
  const run = seconds => {
    for (const end = t + seconds; t < end; t += 1 / 30) flock.update(8, 12, 0, 10, 2, t, 9);
  };
  run(20);
  flock.birds.forEach((b, i) => assert.deepEqual([b.x, b.y, b.z], [perches[i].x, 4, 0]));
  lens.position.set(0, 4, 3);
  const seen = new Set();
  for (let i = 0; i < 90; i++) {
    run(1 / 15);
    seen.add(up());
  }
  assert.ok(seen.size > 4, 'they do not rise as one: ' + [...seen]);
  assert.equal(up(), 12);
  lens.position.set(0, 4, 90);
  run(60);
  assert.equal(up(), 0);
});

test('a noise in the world puts up the standing birds of a flock that hangs in a place of its own', () => {
  const noise = { number: 0, x: 0, y: 0, z: 0, reach: 0 },
    perches = Array.from({ length: 6 }, (_, i) => ({ x: i, y: 4, z: 0 })),
    { flock } = flockOf({ kind: 'pigeon', count: 6, perches, noise }, [0, 1.7, 60]),
    town = new Group();
  town.position.set(500, 0, 0);
  town.add(flock.mesh);
  town.updateMatrixWorld(true);
  const upAfter = (x, from) => {
    Object.assign(noise, { number: noise.number + 1, x, reach: 20 });
    for (let t = from; t < from + 3; t += 1 / 30) flock.update(8, 12, 0, 10, 2, t, 9);
    return flock.birds.filter(b => b.y !== 4).length;
  };
  assert.equal(upAfter(0, 0), 0, 'it burst half a kilometre off');
  assert.equal(upAfter(503, 3), 6);
});

test('a figure of a bird stands its height, walks as it is moved, flies and comes down, and looks on when its clock is set back', () => {
  const figure = createBirdFigure({ kind: 'raven', height: 1.4, material: new MeshStandardMaterial() }),
    a = { ...figure, pose: 'perch', seed: 0.3 },
    w = {},
    { state, skeleton } = figure.bird;
  assert.equal(figure.height, 1.4);
  let t = 500;
  const run = (seconds, v = 0) => {
    for (const end = t + seconds; t < end; t += 1 / 60) {
      a.group.position.z += v / 60;
      birdBearing(a, w, 1 / 60, t);
      assert.ok(skeleton.matrices.every(Number.isFinite));
    }
  };
  run(2);
  assert.ok(state.pose[POSE.wing] > 0.9, 'its wings are shut');
  run(2, 0.4);
  assert.ok(state.phase > 0.5, 'it walks');
  a.pose = 'fly';
  run(6);
  assert.ok(state.pose[POSE.wing] < 0.5, 'they are open');
  a.pose = 'perch';
  run(5);
  assert.ok(state.pose[POSE.wing] > 0.9);
  t = 1;
  let turned = 0;
  const before = state.n;
  run(8);
  turned = state.n - before;
  assert.ok(turned > 2);
  w.talking = true;
  let gape = 0;
  for (let i = 0; i < 60; i++) {
    run(1 / 60);
    gape = Math.max(gape, state.pose[POSE.jaw]);
  }
  assert.ok(gape > 0.2, 'it opens its bill as it speaks');
});

test('a herd of hens is cast from the bird, its feet on the ground, pecking and settling', () => {
  const herd = atOnce(birdHerd({ build: 'hen', moments: 6, rests: ['peck', 'settle'] })),
    { rests, walk } = atOnce(herd.frames(() => [herd.skin(1)]));
  assert.equal(herd.skins.length, 3);
  assert.equal(walk.frames.length, 6);
  const top = ([geometry]) => extent(geometry.attributes.position.array, 1)[1],
    [peck, settle] = rests;
  assert.ok(top(settle[0]) > 0.34 && top(settle[0]) < 0.5, 'a hen stands about 40 cm tall');
  assert.ok(top(settle.at(-1)) < top(settle[0]) - 0.08);
  assert.ok(peck.length > 4);
  for (const [geometry] of walk.frames) assert.ok(Math.abs(extent(geometry.attributes.position.array, 1)[0]) < 0.02);
});
