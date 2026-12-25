import assert from 'node:assert/strict';
import test from 'node:test';
import { HorseFall } from '../motion/animals/horse-fall.js';
import { horseParts } from '../geometry/animals/animal-horse-body.js';
import { HORSE_BUILDS, WITHERS, horseBuild } from '../geometry/animals/horse-breeds.js';
import { EYE_TAG } from '../geometry/animals/animal-skin.js';
import { EYE, headPlace, horseLandmarks } from '../geometry/animals/horse-landmarks.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { visitSkinnedVertices } from '../motion/bodies/skin-vertices.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';

const SKIN = [900, 4200, 14000]; // a horse's skin comes before its eyes, ears and hair: about this many triangles of it at each detail

// The span of a skin's points in withers heights, of those a test keeps: [least, greatest] along an axis.
function span(parts, triangles, K, axis, keep = () => true) {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < triangles * 9; i += 3) {
    const x = parts.position[i] / K,
      y = parts.position[i + 1] / K,
      z = parts.position[i + 2] / K;
    if (!keep(x, y, z)) continue;
    const v = [x, y, z][axis];
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return [lo, hi];
}

const BODY = 4200; // triangles of the middle skin that are surely body: its hair comes after them
test('every build has a horse’s proportions', () => {
  for (const name of Object.keys(HORSE_BUILDS)) {
    const p = horseBuild(name),
      parts = horseParts(0x654321, { cloth: 0, tack: false, build: p, detail: 1, marked: false }),
      of = (axis, keep) => span(parts, BODY, WITHERS * p.size, axis, keep),
      size = ([lo, hi]) => hi - lo,
      withers = of(1, (x, y, z) => z > 0.19 && z < 0.25)[1], // before the neck begins to rise
      back = of(1, (x, y, z) => z > -0.06 && z < 0.04)[1],
      croup = of(1, (x, y, z) => z > -0.3 && z < -0.16)[1],
      long = size(of(2, (x, y, z) => y > 0.6 && y < 0.82 && z < 0.53)),
      chest = size(of(1, (x, y, z) => Math.abs(x) < 0.09 && z > 0.1 && z < 0.22)),
      { poll } = horseLandmarks(p),
      on = [0, 0, 0],
      { along } = headPlace(horseLandmarks(p), p);
    let face = 0;
    for (let i = 0; i < BODY * 9; i += 3) {
      const [x, y, z] = [0, 1, 2].map(k => parts.position[i + k] / (WITHERS * p.size));
      if (z < poll[1]) continue;
      along(x, y, z, on);
      face = Math.max(face, on[2] * p.head);
    }
    assert.ok(Math.abs(withers - 1) < 0.03, `${name}: a height of ${withers} at the withers`);
    assert.ok(withers - back > 0.03, `${name}: the withers rise ${withers - back} above the back`);
    assert.ok(Math.abs(croup - withers) < 0.06, `${name}: the croup is level with the withers, ${croup}`);
    assert.ok(long > 0.95 && long < 1.16, `${name}: as long as it is high, ${long}`);
    assert.ok(chest > 0.42 && chest < 0.53, `${name}: the chest half its height deep, ${chest}`);
    assert.ok(face > 0.4 && face < 0.5, `${name}: a head two fifths of its height, ${face}`);
    assert.ok(poll[0] > 1.05, `${name}: the poll carried above the withers`);
    assert.ok(of(1)[0] > -1e-6 && of(1)[0] < 0.01, `${name}: it stands on the ground`);
  }
});

test('both nostrils are dark hollows, and both eyes lie in the head behind a pupil that lies level as the head is carried, at every detail', () => {
  const p = horseBuild('horse'),
    K = WITHERS * p.size,
    { along } = headPlace(horseLandmarks(p), p),
    on = [0, 0, 0];
  for (const detail of [0, 1, 2]) {
    const parts = horseParts(0xbc8953, { cloth: 0, tack: false, build: p, detail, marked: false });
    for (const side of [1, -1]) {
      const ball = [],
        lids = [];
      let nostril = 255,
        muzzle = 0;
      for (let i = 0; i < parts.aTag.length; i++) {
        along(...[0, 1, 2].map(k => parts.position[i * 3 + k] / K), on);
        if (on[0] * side <= 0.01) continue;
        const red = parts.color[i * 3];
        if (parts.aTag[i] === EYE_TAG) ball.push([on[0], parts.position[i * 3 + 1] / K, parts.position[i * 3 + 2] / K, red]);
        else if (i > SKIN[detail] * 2.9 && Math.hypot(on[1] - EYE[1], on[2] - EYE[2]) < 0.03) lids.push(on[0] * side);
        if (i < SKIN[detail] * 2.9 && Math.hypot(on[1] - 0.004, on[2] - 0.376) < 0.03) {
          nostril = Math.min(nostril, red);
          muzzle = Math.max(muzzle, red);
        }
      }
      assert.ok(nostril < (detail ? 0.5 * muzzle : 20), `the nostril is darker than the muzzle round it: ${nostril}, ${muzzle}`);
      const pupil = ball.filter(v => v[3] < 1),
        size = c => Math.max(...pupil.map(v => v[c])) - Math.min(...pupil.map(v => v[c]));
      assert.ok(pupil.length && size(2) > 1.2 * size(1), `a pupil that lies level, detail ${detail}: ${size(2)} by ${size(1)}`);
      const front = Math.max(...ball.map(v => v[0] * side));
      assert.ok(front < Math.max(...lids) + 1e-4, `the lids stand out over the ball: ${front}, ${Math.max(...lids)}`);
    }
  }
});

// A posed skin's volume against its volume at rest, and the share of its area that is turned inside out.
function posed(H, triangles) {
  const g = H.near,
    count = g.attributes.position.count,
    P = new Float32Array(count * 3),
    N = new Float32Array(count * 3),
    rest = g.attributes.position.array;
  visitSkinnedVertices(H.mesh, g, (i, x, y, z, nx, ny, nz) => {
    P.set([x, y, z], i * 3);
    N.set([nx, ny, nz], i * 3);
  });
  let volume = 0,
    volumeAtRest = 0,
    area = 0,
    turned = 0;
  const across = (Q, a) => {
    const u = [3, 4, 5].map((k, c) => Q[a + k] - Q[a + c]),
      v = [6, 7, 8].map((k, c) => Q[a + k] - Q[a + c]);
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  };
  const dot = (Q, a, m) => Q[a] * m[0] + Q[a + 1] * m[1] + Q[a + 2] * m[2];
  for (let a = 0; a < triangles * 9; a += 9) {
    const m = across(P, a),
      size = Math.hypot(...m);
    volume += dot(P, a, m);
    volumeAtRest += dot(rest, a, across(rest, a));
    area += size;
    if (dot(N, a, m) < -0.2 * size) turned += size;
  }
  return { volume: volume / volumeAtRest, turned: turned / area };
}

test('a horse’s skin keeps its body whole in every pace and act: no part of it pinched away or folded through', () => {
  const H = rigHorseAtOnce(null, { hex: 0x654321, cloth: 0, tack: false, build: 'horse', marked: false, detail: [2, 2] }),
    level = () => 0,
    acts = [
      ...[0, 1.5, 3.6, 6, 10, 13].map(speed => ({ name: speed + ' m/s', speed })),
      { name: 'graze', speed: 0, graze: 1 },
      ...['rear', 'buck', 'toss', 'shake', 'scratch', 'lie', 'rise', 'founder'].map(kind => ({ name: kind, speed: 0, kind })),
    ];
  for (const { name, speed, graze = 0, kind } of acts) {
    H.rig.px = null;
    H.rig.seed = 3;
    H.rig.ph = 0; // the same moments of the stride in every run
    H.graze = graze;
    H.s.fill(0);
    const fall = kind === 'founder' ? new HorseFall() : null;
    let z = 0;
    for (let f = 0; f < 130; f++) {
      H.mesh.position.set(0, 0, (z += speed / 60));
      H.mesh.updateMatrixWorld(true);
      fall?.step(1 / 60);
      horsePose(H, 1 / 60, f / 60, speed, null, kind ? level : null, kind ? { kind, time: f / 60, fall } : null);
      if (f % 18 || (speed && f < 30)) continue;
      const { volume, turned } = posed(H, 13900);
      // at a full gallop both forelegs reach out at once with their elbows open, and the flesh of the upper arms, drawn out of the chest, is counted in both
      assert.ok(volume > 0.86 && volume < (speed > 9 ? 1.21 : 1.17), `${name}: ${volume} of its volume at ${f / 60} s`);
      assert.ok(turned < 0.05, `${name}: ${turned} of its skin turned in at ${f / 60} s`);
    }
  }
});

test('a horse’s barrel keeps its girth from a stand to a full gallop', () => {
  const H = rigHorseAtOnce(null, { hex: 0x654321, cloth: 0, tack: false, build: 'horse', marked: false, detail: [2, 2] }),
    { position, skinIndex, skinWeight } = H.near.attributes,
    fore = H.rig.joints[H.rig.legs[0].bone][2],
    hind = H.rig.joints[H.rig.legs[2].bone][2],
    onLeg = i => [0, 1, 2, 3].reduce((sum, k) => sum + (H.rig.legs.some(({ bone }) => skinIndex.getComponent(i, k) >= bone && skinIndex.getComponent(i, k) < bone + 4) ? skinWeight.getComponent(i, k) : 0), 0),
    // two rings of the trunk's own skin behind the elbows, half way and nearer the stifle
    rings = [0.45, 0.6].map(share => {
      const list = [];
      for (let i = 0; i < 13900 * 3; i++)
        if (Math.abs(position.getZ(i) - fore - (hind - fore) * share) < 0.03 && position.getY(i) > 0.65 * H.rig.leg && onLeg(i) < 0.5) list.push(i);
      return list;
    }),
    at = new Float32Array(position.count * 3),
    girth = (ring, points) => [0, 1].map(axis => Math.max(...ring.map(i => points[i * 3 + axis])) - Math.min(...ring.map(i => points[i * 3 + axis]))),
    rest = rings.map(ring => girth(ring, position.array));
  for (const speed of [0, 3.6, 10, 13]) {
    H.rig.px = null;
    H.rig.seed = 3;
    H.rig.ph = 0;
    H.s.fill(0);
    let z = 0;
    for (let f = 0; f < 90; f++) {
      H.mesh.position.set(0, 0, (z += speed / 60));
      H.mesh.updateMatrixWorld(true);
      horsePose(H, 1 / 60, f / 60, speed, null, null, null);
      if (f < 30 || f % 6) continue;
      visitSkinnedVertices(H.mesh, H.near, (i, x, y) => at.set([x, y], i * 3));
      rings.forEach((ring, r) =>
        girth(ring, at).forEach((size, axis) =>
          assert.ok(Math.abs(size / rest[r][axis] - 1) < 0.035, `${speed} m/s: ${axis ? 'depth' : 'width'} ${size / rest[r][axis]} of its own at ${f / 60} s`),
        ),
      );
    }
  }
}); // prettier-ignore

test('a horse lying down rests on the ground with its legs folded, and gets up onto all four feet', () => {
  const H = rigHorseAtOnce(null, { hex: 0x654321, cloth: 0, tack: false, build: 'horse', marked: false, detail: [0, 0] }),
    { rig } = H,
    lowest = () => {
      let low = Infinity;
      visitSkinnedVertices(H.mesh, H.near, (i, x, y) => {
        if (i < SKIN[0] * 2.9) low = Math.min(low, y); // its hair may brush the ground
      });
      return low;
    };
  for (const seed of [3, 70]) {
    rig.seed = seed;
    for (let t = 0; t < 4; t += 1 / 60) horsePose(H, 1 / 60, t, 0, null, () => 0, { kind: 'lie', time: t });
    assert.ok(rig.y < -0.5 * rig.leg, 'its body is down');
    assert.ok(lowest() > -0.09 && lowest() < 0.05, `it lies on the ground, not in it: ${lowest()}`);
    for (let t = 0; t < 3; t += 1 / 60) horsePose(H, 1 / 60, t, 0, null, () => 0, { kind: 'rise', time: t });
    assert.ok(rig.y > -0.05 * rig.leg, 'it stands again');
    assert.ok(Math.abs(lowest()) < 0.02, 'on its feet');
  }
});

test('a withered horse has empty sockets, and its ribs stand out of its sides', () => {
  const dead = { ...HORSE_BUILDS.horse, withered: 1 },
    live = horseParts(0x3a3a3c, { cloth: 0, tack: false, build: HORSE_BUILDS.horse, detail: 2, marked: false }),
    bare = horseParts(0x3a3a3c, { cloth: 0, tack: false, build: dead, detail: 2, marked: false }),
    // how much the side's width goes up and down along the barrel at one height
    relief = parts => {
      const widest = new Map();
      for (let i = 0; i < SKIN[2] * 9; i += 3) {
        const [x, y, z] = [0, 1, 2].map(k => parts.position[i + k] / WITHERS);
        if (Math.abs(y - 0.75) > 0.015 || z < -0.08 || z > 0.18) continue;
        const at = Math.round(z / 0.01);
        widest.set(at, Math.max(widest.get(at) ?? 0, x));
      }
      const row = [...widest].sort((a, b) => a[0] - b[0]).map(([, x]) => x);
      return row.slice(1, -1).reduce((sum, x, i) => sum + Math.abs(row[i] - 2 * x + row[i + 2]), 0) / row.length;
    };
  assert.ok(live.aTag.includes(Math.fround(EYE_TAG)));
  assert.ok(!bare.aTag.includes(Math.fround(EYE_TAG)));
  assert.ok(relief(bare) > 2 * relief(live), `${relief(bare)} against ${relief(live)}`);
});
