import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { almondEye } from '../geometry/animals/animal-eye.js';
import { earShell } from '../geometry/animals/animal-ear.js';
import { noseLeather } from '../geometry/animals/animal-nose.js';

// The least and the greatest of a flat array of points along an axis.
const extent = (flat, axis) => {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = axis; i < flat.length; i += 3) {
    lo = Math.min(lo, flat[i]);
    hi = Math.max(hi, flat[i]);
  }
  return [lo, hi];
};

test('an eye is a closed dome of rings with its pupil within its iris and its lids sunk into the face', () => {
  const b = new GeometryBuilder();
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  const n = 8;
  almondEye(b, {
    at: [0, 0, 0],
    face: [0, 0, 1],
    up: [0, 1, 0],
    wide: 0.045,
    high: 0.034,
    dome: 0.012,
    iris: 0.026,
    rim: [0.07, 0.05, 0.05],
    irisColours: [
      [0.3, 0.27, 0.1],
      [0.62, 0.53, 0.22],
      [0.8, 0.7, 0.36],
    ],
    pupil: [0.015, 0.012, 0.012],
    pupilSize: [0.004, 0.023],
    segments: n,
    tag: 2,
    lidTag: 0.5,
    bone: 5,
  });
  const count = b.sk.length,
    x = i => b.p[i * 3],
    y = i => b.p[i * 3 + 1],
    z = i => b.p[i * 3 + 2];
  assert.ok(count > 0 && Number.isInteger(count));
  assert.ok(b.p.every(Number.isFinite) && b.n.every(Number.isFinite), 'finite');
  assert.ok(
    b.sk.every(v => v === 5),
    'one bone',
  );
  // three strips (the lid, the dark rim from the opening to the iris, the iris from its edge to its middle), then the middle's
  // fan, the pupil's fan and the glint's
  assert.equal(count, 3 * n * 6 + n * 3 + n * 3 + (n / 2) * 3);
  // the lids' edge is skin and the eyeball wet: the first strip carries the lid's tag, the rest the eye's
  assert.ok(b.tg.slice(0, n * 6).every(t => t === 0.5));
  assert.ok(b.tg.slice(n * 6).every(t => t === 2));
  // the rim lies in the face and the dome swells out of it
  let least = Infinity,
    most = -Infinity;
  for (let i = 0; i < count; i++) {
    least = Math.min(least, z(i));
    most = Math.max(most, z(i));
  }
  assert.ok(least <= 0 && least > -0.004, 'the lids sink a little into the face');
  assert.ok(most > 0.012 && most < 0.015, 'the dome stands proud by its height');
  // the pupil: a thin tall slit within the iris
  const pupilStart = 3 * n * 6 + n * 3;
  for (let i = pupilStart; i < pupilStart + n * 3; i++) assert.ok(Math.abs(x(i)) <= 0.004 + 1e-9 && Math.abs(y(i)) <= 0.023 + 1e-9);
  // the opening is an almond: taller above its middle than below, and no wider than its half-width
  const lidTop = Math.max(...Array.from({ length: n * 6 }, (_, i) => y(i))),
    lidBottom = Math.min(...Array.from({ length: n * 6 }, (_, i) => y(i)));
  assert.ok(lidTop > -lidBottom && lidTop < 0.045 && -lidBottom < 0.04);
  // every triangle (lids, iris, pupil and glint) must be wound to face outward along +face (+z), never back-face culled
  for (let i = 0; i < count; i += 3) {
    const ux = x(i + 1) - x(i),
      uy = y(i + 1) - y(i),
      vx = x(i + 2) - x(i),
      vy = y(i + 2) - y(i),
      cz = ux * vy - uy * vx;
    assert.ok(cz > 0, `eye triangle ${i / 3} faces outward (cz=${cz})`);
  }
});

test('an ear is a thin shell: its inner face and its winding face the opening, its back faces away, and its rim closes', () => {
  const b = new GeometryBuilder();
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  const unit = v => {
      const l = Math.hypot(v[0], v[1], v[2]);
      return [v[0] / l, v[1] / l, v[2] / l];
    },
    up = unit([0.24, 0.96, 0.05]),
    front = unit([0.26, 0.1, 0.96]),
    across = unit([front[1] * up[2] - front[2] * up[1], front[2] * up[0] - front[0] * up[2], front[0] * up[1] - front[1] * up[0]]),
    rows = 4,
    cols = 3,
    face = rows * cols * 6;
  earShell(b, {
    base: [0.1, -0.03, 0.05],
    up,
    across,
    front,
    height: 0.2,
    width: 0.17,
    cup: 0.28,
    lean: 0.05,
    tilt: 0.04,
    slope: 0.4,
    thick: 0.012,
    inner: [0.5, 0.4, 0.4],
    outer: [0.7, 0.6, 0.5],
    tag: 0.5,
    bone: 7,
    rows,
    cols,
  });
  assert.equal(b.sk.length, face * 2);
  assert.ok(b.p.every(Number.isFinite) && b.n.every(Number.isFinite));
  // the way a triangle faces, from its corners
  const facing = i => {
      const ux = b.p[(i + 1) * 3] - b.p[i * 3],
        uy = b.p[(i + 1) * 3 + 1] - b.p[i * 3 + 1],
        uz = b.p[(i + 1) * 3 + 2] - b.p[i * 3 + 2],
        vx = b.p[(i + 2) * 3] - b.p[i * 3],
        vy = b.p[(i + 2) * 3 + 1] - b.p[i * 3 + 1],
        vz = b.p[(i + 2) * 3 + 2] - b.p[i * 3 + 2];
      return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    },
    length = v => Math.hypot(v[0], v[1], v[2]),
    unit3 = v => {
      const l = length(v) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };
  let checked = 0;
  for (let t = 0; t < (face / 3) * 2; t++) {
    const i = t * 3,
      inner = i < face,
      cross = facing(i);
    // a cell at the tip has two corners in one point: its one degenerate triangle faces nowhere
    if (length(cross) < 1e-10) continue;
    checked++;
    const f = unit3(cross),
      n = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]],
      towards = inner ? front : [-front[0], -front[1], -front[2]],
      agree = f[0] * n[0] + f[1] * n[1] + f[2] * n[2],
      opens = f[0] * towards[0] + f[1] * towards[1] + f[2] * towards[2];
    assert.ok(agree > 0, `triangle ${t}: wound as its normal points`);
    assert.ok(opens > 0.2, `triangle ${t}: ${inner ? 'faces the opening' : 'faces away from it'}`);
  }
  assert.ok(checked > face * 0.5, 'most triangles are whole');
  // the rim and the tip thin to nothing: the tip's vertices of both faces are one point
  const along = i => b.p[i * 3] * up[0] + b.p[i * 3 + 1] * up[1] + b.p[i * 3 + 2] * up[2],
    acrossAt = i => b.p[i * 3] * across[0] + b.p[i * 3 + 1] * across[1] + b.p[i * 3 + 2] * across[2],
    all = Array.from({ length: face * 2 }, (_, i) => i),
    tip = all.filter(i => along(i) > 0.19);
  assert.ok(tip.length >= 6);
  for (const i of tip.slice(0, 2))
    for (const j of tip)
      assert.ok(Math.hypot(b.p[i * 3] - b.p[j * 3], b.p[i * 3 + 1] - b.p[j * 3 + 1], b.p[i * 3 + 2] - b.p[j * 3 + 2]) < 1e-9);
  // the root's outer end sits lower than its inner end
  const root = all.filter(i => along(i) < 0.05),
    innermost = root.reduce((a, i) => (acrossAt(i) > acrossAt(a) ? i : a)),
    outermost = root.reduce((a, i) => (acrossAt(i) < acrossAt(a) ? i : a));
  assert.ok(along(innermost) > along(outermost) + 0.03, 'the outer end of the root is lower');
  // the back stands off from the inner face along the inner face's own normal, in the world and not in the ear's frame
  let thick = 0;
  for (let c = 0; c < rows * cols; c++) {
    const i = c * 6,
      j = face + c * 6,
      gap = [b.p[i * 3] - b.p[j * 3], b.p[i * 3 + 1] - b.p[j * 3 + 1], b.p[i * 3 + 2] - b.p[j * 3 + 2]],
      n = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]],
      off = [gap[1] * n[2] - gap[2] * n[1], gap[2] * n[0] - gap[0] * n[2], gap[0] * n[1] - gap[1] * n[0]];
    assert.ok(length(off) < 1e-3 * length(gap) + 1e-7, `cell ${c}: its back lies straight behind it (${length(off)} of ${length(gap)})`);
    thick = Math.max(thick, length(gap));
  }
  assert.ok(thick > 0.008 && thick <= 0.012 + 1e-9, 'and the skin is as thick as asked at its root');
});

test('a nose leather is a rounded triangle pointed below the middle of its foot', () => {
  const b = new GeometryBuilder();
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  b.tg = [];
  noseLeather(b, {
    at: [0, -0.17, 0.38],
    face: [0, 0.2, 0.98],
    up: [0, 0.98, -0.2],
    wide: 0.024,
    high: 0.018,
    depth: 0.008,
    colour: [0.56, 0.31, 0.3],
    tag: 1.6,
    bone: 5,
    segments: 8,
  });
  assert.equal(b.sk.length, 8 * 9);
  assert.ok(b.p.every(Number.isFinite) && b.tg.every(t => t === 1.6));
  const [y0, y1] = extent(b.p, 1);
  assert.ok(y0 < -0.17 - 0.018 && y0 > -0.17 - 0.025, 'its point reaches further below its middle than a circle would');
  assert.ok(y1 < -0.17 + 0.018 && y1 > -0.17 + 0.012, 'and its top less far above it');
  const [z0, z1] = extent(b.p, 2);
  assert.ok(z0 < 0.38 && z1 > 0.385, 'its rim sunk into the muzzle and its dome proud of it');
});

test('earShell supports tip roundness, smooth forward folds, and inner fur with consistent outward winding', () => {
  const make = extra => {
    const b = new GeometryBuilder();
    b.sk = [];
    b.sk2 = [];
    b.skw = [];
    b.tg = [];
    earShell(b, {
      base: [0, 0, 0],
      up: [0, 1, 0],
      across: [-1, 0, 0],
      front: [0, 0, 1],
      height: 0.16,
      width: 0.12,
      cup: 0.26,
      lean: 0.04,
      tilt: 0,
      slope: 0.3,
      thick: 0.014,
      inner: [0.8, 0.76, 0.7],
      outer: [0.45, 0.4, 0.34],
      tag: 0.3,
      bone: 7,
      rows: 7,
      cols: 4,
      ...extra,
    });
    return b;
  };

  // Rounded tip (wolf) stays broader near the upper blade than a sharp pointed tip (jackal).
  const widthNearTip = b => {
    let lo = Infinity,
      hi = -Infinity;
    for (let i = 0; i < b.p.length; i += 3) {
      if (b.p[i + 1] > 0.12 && b.p[i + 1] < 0.145) {
        lo = Math.min(lo, b.p[i]);
        hi = Math.max(hi, b.p[i]);
      }
    }
    return hi - lo;
  };
  const rounded = make({ tip: 0.72, fur: 0.85 });
  const pointed = make({ tip: 0.08, fur: 0.45 });
  const hanging = make({ point: 0, tip: 0.92 });
  assert.ok(widthNearTip(hanging) > 0.06, 'a hound’s hanging lobe keeps half its width near the tip');
  assert.ok(widthNearTip(rounded) > widthNearTip(pointed) * 1.4, 'rounded wolf tip is wider near the apex than pointed jackal tip');

  // Folded terrier ear bends forward along +z past the crease, keeps finite geometry, and winds every triangle with its normal.
  const folded = make({ tip: 0.48, fold: 0.45, bend: 2.15, fur: 0.2 });
  assert.ok(folded.p.every(Number.isFinite) && folded.n.every(Number.isFinite), 'folded ear positions and normals are finite');
  const [, maxY] = extent(folded.p, 1);
  const [, maxZ] = extent(folded.p, 2);
  assert.ok(maxY < 0.14, `folded ear stays lower than upright height (${maxY.toFixed(3)})`);
  assert.ok(maxZ > 0.055, `folded ear flap projects forward along +front (${maxZ.toFixed(3)})`);

  let checked = 0;
  for (let i = 0; i < folded.sk.length; i += 3) {
    const ux = folded.p[(i + 1) * 3] - folded.p[i * 3],
      uy = folded.p[(i + 1) * 3 + 1] - folded.p[i * 3 + 1],
      uz = folded.p[(i + 1) * 3 + 2] - folded.p[i * 3 + 2],
      vx = folded.p[(i + 2) * 3] - folded.p[i * 3],
      vy = folded.p[(i + 2) * 3 + 1] - folded.p[i * 3 + 1],
      vz = folded.p[(i + 2) * 3 + 2] - folded.p[i * 3 + 2],
      cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz = ux * vy - uy * vx;
    if (Math.hypot(cx, cy, cz) < 1e-10) continue;
    checked++;
    const dot = cx * folded.n[i * 3] + cy * folded.n[i * 3 + 1] + cz * folded.n[i * 3 + 2];
    assert.ok(dot > 0, `folded ear triangle ${i / 3} wound consistently with its normal`);
  }
  assert.ok(checked > folded.sk.length * 0.25, 'most folded ear triangles are non-degenerate');
});
