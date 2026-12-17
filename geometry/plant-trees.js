// Trees of the plant kit, each returning `{ near, far }` parts for `partsGeometry`, with its foot at the origin:
// the broadleaf, conifer, burnt tree, thorn tree, park acacia and cedar. Worker-safe.
import * as THREE from 'three';
import { lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { C, TRS } from './primitives.js';
import { addShape, shapeParts } from './foliage.js';
import { addLeafCards } from './leaf-cards.js';
import { createBroadleaf } from './plant-broadleaf.js';
/**
 * The kit's trees bound to a world's hash, seed and the kit's tints.
 * Every species builder returns `{ near, far }` parts suitable for `partsGeometry`.
 *
 * @param {object} o
 * @param {Function} o.hash - A seeded integer hash (`createHash`), which mottles needles and char.
 * @param {Function} o.barkTint - The kit's bark tint (`createPlantTints`).
 * @param {Function} o.crownTint - The kit's foliage tint (`createPlantTints`).
 * @param {number} [o.seed=0] - The world's seed: the burnt, thorn, acacia and cedar trees grow from streams counted from it.
 * @returns {{broadleaf: Function, conifer: Function, burntTree: Function, thornTree: Function, acacia: Function, cedar: Function}}
 *   Every tree builder takes `variant = 0` and returns `{ near, far }` grown from one form: the near and the far tree of a
 *   variant share its proportions and its seed stream, and variants differ in proportion and arrangement, not in detail. Variant
 *   zero is the kit's own tree; later variants cycle through the kind's forms (three to a kind), each from its own seed stream,
 *   so a wood can draw several trees of one kind. Cedars are about fourteen metres tall.
 *   Use `cedar(variant, { crownOnly: true })` atop an existing bole for a living leader without roots or basal limbs.
 */
export function createTrees({ hash: hash2, barkTint, crownTint, seed = 0 }) {
  const { broadleaf } = createBroadleaf({ barkTint, crownTint });
  const LIMB_NEAR = new THREE.CylinderGeometry(0.62, 1, 1, 7, 1, true).translate(0, 0.5, 0), // a limb of radius 1 at its foot, a metre long
    LIMB_FAR = new THREE.CylinderGeometry(0.62, 1, 1, 4, 1, true).translate(0, 0.5, 0),
    FAR_PLATE = new THREE.Vector3(1.3, 1, 1.3), // a far cedar's plates, one to a limb, stand for the near tree's three
    // the leaf cards of each kind's clumps, near and far: the atlas tile, metres across a card, and how thickly they fill a
    // clump (a far card stands for several near ones, so a far crown keeps the near one's outline with fewer of them)
    THORN_LEAVES = { leaf: 'narrow', card: 0.55, density: 1.3 },
    THORN_FAR = { leaf: 'narrow', card: 1, density: 0.9 },
    ACACIA_LEAVES = { leaf: 'narrow', card: 0.75, density: 1.3, flat: 0.6, droop: 0.15 },
    ACACIA_FAR = { leaf: 'narrow', card: 1.4, density: 0.9, flat: 0.6, droop: 0.15 },
    CEDAR_NEEDLES = { leaf: 'needle', card: 1.2, density: 1.3, flat: 0.8, droop: 0.1 },
    CEDAR_FAR = { leaf: 'needle', card: 2.2, density: 1, flat: 0.8, droop: 0.1 },
    _up = new THREE.Vector3(0, 1, 0),
    _dir = new THREE.Vector3();
  // The matrix that sets a limb (its foot at the origin, standing up y, `radius` at its foot) from point a to point b.
  function limbBetween(a, b, radius) {
    const size = _dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
    return new THREE.Matrix4().compose(
      new THREE.Vector3(...a),
      new THREE.Quaternion().setFromUnitVectors(_up, _dir.normalize()),
      new THREE.Vector3(radius, size, radius),
    );
  }
  // A conifer's forms, by variant: how tall it stands beside the kit's first, how wide its crown and how stout its trunk
  // (shares of the first's), how many whorls of boughs it carries, and how many radians further its boughs droop. The first is
  // a spruce of the middle form, the second a slender spire, the third a low, broad fir. The far tree reads the same form.
  const CONIFER_FORMS = [
    { height: 1, crown: 1, girth: 1, whorls: 10, droop: 0 },
    { height: 1.12, crown: 0.8, girth: 0.86, whorls: 11, droop: -0.08 },
    { height: 0.86, crown: 1.2, girth: 1.2, whorls: 9, droop: 0.12 },
  ];
  // A conifer: a tapering trunk to the top, and whorl after whorl of separate drooping boughs, long at the base and short at the leader.
  function nearConifer(variant = 0) {
    const { height, crown, girth, whorls, droop: lean } = CONIFER_FORMS[variant % CONIFER_FORMS.length],
      near = shapeParts();
    const boughGeo = (() => {
      // one bough along +z: a tapered spray, thicker above than below, its tip hanging
      const R = [
          [0, 0, 0, 0],
          [0.22, 0.25, 0.1, -0.01],
          [0.62, 0.2, 0.075, -0.08],
          [1, 0, 0, -0.22],
        ],
        ring = r =>
          r[1] === 0
            ? [[0, r[3], r[0]]]
            : [
                [-r[1], r[3], r[0]],
                [0, r[3] + r[2], r[0]],
                [r[1], r[3], r[0]],
                [0, r[3] - r[2] * 0.6, r[0]],
              ];
      const pos = [],
        nor = [],
        tri = (a, b, c) => {
          const ux = b[0] - a[0],
            uy = b[1] - a[1],
            uz = b[2] - a[2],
            vx = c[0] - a[0],
            vy = c[1] - a[1],
            vz = c[2] - a[2],
            nx = uy * vz - uz * vy,
            ny = uz * vx - ux * vz,
            mx = (a[0] + b[0] + c[0]) / 3,
            my = (a[1] + b[1] + c[1]) / 3 + 0.05;
          const T = nx * mx + ny * my < 0 ? [a, c, b] : [a, b, c];
          for (const q of T) {
            pos.push(q[0], q[1], q[2]);
            const l = Math.hypot(q[0], (q[1] + 0.05) * 2.2, 0.15) || 1;
            nor.push(q[0] / l, ((q[1] + 0.05) * 2.2) / l, ((q[2] - 0.5) * 0.3) / l);
          }
        };
      for (let k = 0; k < 3; k++) {
        const A = ring(R[k]),
          B = ring(R[k + 1]);
        if (A.length === 1) for (let e = 0; e < 4; e++) tri(A[0], B[e], B[(e + 1) % 4]);
        else if (B.length === 1) for (let e = 0; e < 4; e++) tri(A[e], B[0], A[(e + 1) % 4]);
        else
          for (let e = 0; e < 4; e++) {
            tri(A[e], B[e], B[(e + 1) % 4]);
            tri(A[e], B[(e + 1) % 4], A[(e + 1) % 4]);
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return g;
    })();
    const H = 9.6 * height,
      trunk = new THREE.CylinderGeometry(0.035 * girth, 0.3 * girth, H, 7, 3, true).translate(0, H / 2, 0),
      ta = trunk.attributes.position.array,
      r3 = mulberry32(977 + variant * 1013);
    for (let v = 0; v < ta.length; v += 3)
      if (ta[v + 1] < 0.4) {
        ta[v] *= 1.35;
        ta[v + 2] *= 1.35;
      }
    addShape(near, trunk, TRS(0, 0, 0), barkTint(0x4a3a2a), 0);
    const greens = [0x25432c, 0x2a4b30, 0x2f5334, 0x355b39, 0x3b633d, 0x426b42];
    for (let w = 0; w < whorls; w++) {
      const t = w / (whorls - 1),
        y = (1.5 + t * 7.6) * height,
        len = (3.0 * Math.pow(1 - t, 0.8) + 0.42) * crown,
        nb = t < 0.5 ? 7 : t < 0.85 ? 6 : 5,
        droop = 0.34 - t * 0.5 + lean;
      for (let b = 0; b < nb; b++) {
        const az = ((b + (w % 2) * 0.5 + (r3() - 0.5) * 0.4) / nb) * TAU,
          L = len * (0.8 + r3() * 0.36),
          c = C(greens[Math.min(5, (t * 5.2 + r3() * 1.2) | 0)]);
        addShape(
          near,
          boughGeo,
          TRS(0, y + (r3() - 0.5) * 0.35, 0, L * (1.25 + r3() * 0.3), L * 1.5, L, az, droop + (r3() - 0.5) * 0.16, 0),
          (x, yy, z, o) => {
            const k = (0.6 + 0.5 * z) * (yy > 0 ? 1.08 : 0.8) * (0.9 + 0.2 * hash2(Math.round(x * 40 + b), Math.round(z * 40 + w), 63));
            o[0] = c[0] * k;
            o[1] = c[1] * k;
            o[2] = c[2] * k;
          },
          1,
        );
      }
    }
    const c = C(0x3a5f3e);
    addShape(
      near,
      new THREE.ConeGeometry(0.2, 1.1, 6, 1, true),
      TRS(0, H + 0.3, 0),
      (x, y, z, o) => {
        o[0] = c[0];
        o[1] = c[1];
        o[2] = c[2];
      },
      1,
    );
    return near;
  }
  // A burnt tree's forms, by variant: how far its trunk bends out of true (a share of the kit's first), the height at which it
  // snapped, in metres, and how many charred limbs fork from it (the far tree keeps one fewer: its count is `farLimbs`). The
  // first bent a little and broke at nearly five metres; the second leans hard and broke low; the third stands nearly straight
  // and kept more of its height. The far tree reads the same form.
  const BURNT_FORMS = [
    { bend: 1, snapped: 4.7, limbs: 6, farLimbs: 5 },
    { bend: 1.45, snapped: 3.9, limbs: 5, farLimbs: 4 },
    { bend: 0.55, snapped: 5.4, limbs: 7, farLimbs: 6 },
  ];
  // A burnt tree: a fire-killed trunk, bent and blackened, its top snapped off; charred limbs forking into bare twigs, some burnt back to stubs.
  function nearBurntTree(variant = 0) {
    const near = shapeParts(),
      { bend, snapped, limbs } = BURNT_FORMS[variant % BURNT_FORMS.length],
      rise = snapped / 4.7, // how the tree's heights stretch beside the kit's first
      R = mulberry32(seed + 611 + variant * 1013),
      up = new THREE.Vector3(0, 1, 0),
      d = new THREE.Vector3(),
      q = new THREE.Quaternion(),
      v0 = new THREE.Vector3(),
      sc = new THREE.Vector3();
    const limb = new THREE.CylinderGeometry(0.66, 1, 1, 7, 1, false).translate(0, 0.5, 0); // closed: a snapped end shows its stump
    const char = hex => {
      const c = C(hex);
      return (x, y, z, o) => {
        const h = hash2(Math.round(x * 6 + y * 9), Math.round(z * 6 - y * 4), 612),
          k = (0.72 + 0.5 * h) * (h > 0.88 ? 1.8 : 1);
        o[0] = c[0] * k;
        o[1] = c[1] * k;
        o[2] = c[2] * k * 1.04;
      };
    };
    const seg = (a, b, r, hex = 0x241f1c) => {
      const L = d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
      addShape(
        near,
        limb,
        new THREE.Matrix4().compose(v0.set(...a), q.setFromUnitVectors(up, d.normalize()), sc.set(r, L, r)),
        char(hex),
        0,
      );
    };
    // the trunk's knots, [x, y, z, radius]: the two lower ones where they were, the top stretched to the break and all bent by the form
    const T = [
      [0, 0, 0, 0.44],
      [0.14, 1.7, 0.06, 0.33],
      [0.06, 3.3, -0.14, 0.25],
      [0.24, snapped, 0.02, 0.18],
    ].map(([x, y, z, radius]) => [x * bend, y, z * bend, radius]);
    const at = y => {
      for (let i = 0; i < 3; i++)
        if (y <= T[i + 1][1]) {
          const t = (y - T[i][1]) / (T[i + 1][1] - T[i][1]);
          return [0, 1, 2, 3].map(k => lerp(T[i][k], T[i + 1][k], t));
        }
      return T[3];
    };
    for (let i = 0; i < 3; i++) seg(T[i], T[i + 1], (T[i][3] / 0.9) * (i ? 1 : 1.05), i ? 0x241f1c : 0x2b2420);
    seg([0.24 * bend, 4.68 * rise, 0.02 * bend], [0.32 * bend, 5.05 * rise, 0.1 * bend], 0.13, 0x3a332d); // the splintered break at the top, paler where the wood is newly torn
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + R() * 0.4;
      seg([Math.cos(a) * 0.62, -0.15, Math.sin(a) * 0.62], [Math.cos(a) * 0.12, 0.95, Math.sin(a) * 0.12], 0.17 + R() * 0.06, 0x2b2420);
    } // root flare
    for (let i = 0; i < limbs; i++) {
      const y0 = (1.9 + i * 0.5 + R() * 0.3) * rise,
        a = i * 2.39 + R() * 0.5,
        el = 0.5 + R() * 0.5,
        stub = i < limbs - 1 && R() < 0.3,
        len = (stub ? 0.45 + R() * 0.4 : 1.5 + R() * 1.1) * (1 - i * 0.07);
      const p = at(y0),
        dir = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)],
        r = 0.15 - i * 0.012;
      const mid = [p[0] + dir[0] * len * 0.55, p[1] + dir[1] * len * 0.55 + 0.1, p[2] + dir[2] * len * 0.55],
        end = [p[0] + dir[0] * len, p[1] + dir[1] * len + (stub ? 0 : 0.25), p[2] + dir[2] * len];
      seg(p, mid, r);
      seg(mid, end, r * 0.62);
      if (stub) continue;
      for (let j = 0; j < 2; j++) {
        const b = a + (j ? 0.7 : -0.6) + (R() - 0.5) * 0.4,
          e2 = el + 0.35 + R() * 0.3,
          l2 = len * (0.35 + R() * 0.3),
          from = j ? end : mid;
        const tip = [from[0] + Math.cos(b) * Math.cos(e2) * l2, from[1] + Math.sin(e2) * l2, from[2] + Math.sin(b) * Math.cos(e2) * l2];
        seg(from, tip, r * 0.42);
        if (R() < 0.6) seg(tip, [tip[0] + (R() - 0.5) * 0.5, tip[1] + 0.35 + R() * 0.3, tip[2] + (R() - 0.5) * 0.5], r * 0.22);
      }
    }
    for (const a of [0.4, 2.9]) {
      const p = T[3],
        tip = [p[0] + Math.cos(a) * 0.7, p[1] + 1.0, p[2] + Math.sin(a) * 0.7];
      seg([p[0], p[1] - 0.25, p[2]], tip, 0.075);
      seg(tip, [tip[0] + Math.cos(a + 0.8) * 0.4, tip[1] + 0.5, tip[2] + Math.sin(a + 0.8) * 0.4], 0.04);
    }
    return near;
  }
  // The far conifer: a bare pole and seven tiers of sprays, of its variant's form.
  function farConifer(variant = 0) {
    const { height, crown, girth } = CONIFER_FORMS[variant % CONIFER_FORMS.length],
      parts = shapeParts(),
      poleHeight = 9.5 * height;
    addShape(
      parts,
      new THREE.CylinderGeometry(0.05 * girth, 0.28 * girth, poleHeight, 5, 1, true).translate(0, poleHeight / 2, 0),
      TRS(0, 0, 0),
      barkTint(0x4a3a2a),
      0,
    );
    const spray = new THREE.BufferGeometry();
    spray.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0.36, 0, -0.28, -0.15, 0.64, 0, -0.48, 1, 0, 0.36, 0, 0, -0.48, 1, 0.28, -0.19, 0.52, 0, 0.36, 0, 0.28, -0.19, 0.52, -0.28,
          -0.15, 0.64, -0.28, -0.15, 0.64, 0.28, -0.19, 0.52, 0, -0.48, 1,
        ],
        3,
      ),
    );
    spray.computeVertexNormals();
    for (let t = 0; t < 7; t++)
      for (let b = 0; b < 5; b++) {
        const h = hash2(b, t, 311 + variant),
          size = lerp(3.6, 0.46, t / 6) * (0.75 + 0.4 * h) * crown;
        addShape(
          parts,
          spray,
          TRS(0, (2.2 + t * 1.23 + h * 0.42) * height, 0, size * 1.53, size * 0.9, size, (b * TAU) / 5 + t * 2.399 + h * 0.38),
          crownTint(t < 3 ? 0x304b34 : 0x3a5b3c),
          1,
        );
      }
    return parts;
  }
  // A thorn tree's forms, by variant: how many stems fork from its bole, and how far they reach (a share of the kit's first).
  const THORN_FORMS = [
    { stems: 5, span: 1 },
    { stems: 4, span: 1.2 },
    { stems: 6, span: 0.85 },
  ];
  // A thorn tree: a short crooked bole, forked stems and uneven, open crowns.
  function thornTree(variant = 0) {
    const near = shapeParts(),
      far = shapeParts(),
      { stems, span } = THORN_FORMS[variant % THORN_FORMS.length],
      R = mulberry32(seed + 368 + variant * 1013);
    const limbNear = new THREE.CylinderGeometry(0.21, 0.5, 1, 7, 1, true).translate(0, 0.5, 0);
    const limbFar = new THREE.CylinderGeometry(0.23, 0.5, 1, 4, 1, true).translate(0, 0.5, 0);
    const branch = (a, b, radius, lower = true) => {
      const m = limbBetween(a, b, radius);
      addShape(near, limbNear, m, barkTint(0x62513d), 0);
      if (lower) addShape(far, limbFar, m, barkTint(0x62513d), 0);
    };
    const neck = [-0.18, 1.03, 0.1],
      split = [0.2, 2.36, 0.28];
    branch([0, 0, 0], neck, 0.49);
    branch(neck, split, 0.33);
    for (let i = 0; i < stems; i++) {
      const angle = i * 2.399 + R() * 0.45,
        reach = (1.1 + 0.87 * R()) * span;
      const fork = [Math.cos(angle) * reach * 0.63 + 0.25, 2.57 + R() * 0.37, Math.sin(angle) * reach * 0.68];
      const tip = [Math.cos(angle) * reach + 0.47, fork[1] + 0.43 + R() * 0.6, Math.sin(angle) * reach];
      branch(i < 2 ? neck : split, fork, 0.15 + R() * 0.08);
      branch(fork, tip, 0.082);
      const leaves = [0x565c37, 0x687043, 0x4d5937, 0x697747];
      for (let j = 0; j < 4; j++) {
        const k = j / 3,
          x = lerp(fork[0], tip[0], 0.22 + 0.9 * k) + (R() - 0.5) * 0.85;
        const y = lerp(fork[1], tip[1], 0.45 + 0.65 * k) + R() * 0.49,
          z = lerp(fork[2], tip[2], k) + (R() - 0.5) * 0.94;
        const w = 1.05 + R() * 0.91,
          angle = TAU * R(),
          tint = crownTint(leaves[(i + j) % 4]);
        const m = TRS(x, y, z, w, w * (0.43 + 0.23 * R()), w * (0.83 + R() * 0.32), angle, 0.11);
        addLeafCards(near, m, tint, { ...THORN_LEAVES, seed: 52 + i * 4 + j });
        if (j % 2 === 0) addLeafCards(far, m, tint, { ...THORN_FAR, seed: 52 + i * 4 + j });
      }
    }
    return { near, far };
  }
  // An acacia's forms, by variant: how many limbs climb from the fork, and how far they reach (a share of the kit's first).
  const ACACIA_FORMS = [
    { limbs: 4, span: 1 },
    { limbs: 3, span: 1.15 },
    { limbs: 5, span: 0.88 },
  ];
  // An old acacia of a city park: a short bole forking low into three or four limbs climbing at a slant, and a broad, flat crown in layers, wider than the tree is tall, with sky showing between its tiers.
  function acacia(variant = 0) {
    const near = shapeParts(),
      far = shapeParts(),
      { limbs, span } = ACACIA_FORMS[variant % ACACIA_FORMS.length],
      R = mulberry32(seed + 372 + variant * 1013);
    const branch = (a, b, r, lower = true) => {
      const m = limbBetween(a, b, r);
      addShape(near, LIMB_NEAR, m, barkTint(0x4a3e32), 0);
      if (lower) addShape(far, LIMB_FAR, m, barkTint(0x4a3e32), 0);
    };
    const fork = [0.15, 2.3, -0.1],
      leaves = [0x4f5e30, 0x5a6a36, 0x46552c, 0x63703c];
    branch([0, -0.2, 0], fork, 0.42);
    for (let i = 0; i < limbs; i++) {
      const a = (i * TAU) / limbs + R() * 0.6,
        lean = 0.55 + R() * 0.25,
        L = (3.6 + R() * 1.4) * span;
      const mid = [fork[0] + Math.cos(a) * L * lean * 0.55, fork[1] + L * 0.62, fork[2] + Math.sin(a) * L * lean * 0.55],
        end = [fork[0] + Math.cos(a) * L * lean, fork[1] + L * 0.95, fork[2] + Math.sin(a) * L * lean];
      branch(fork, mid, 0.26);
      branch(mid, end, 0.17);
      for (let j = 0; j < 3; j++) {
        // twigs fanning out flat under the crown
        const b = a + (j - 1) * 0.75 + (R() - 0.5) * 0.3,
          l2 = 1.6 + R() * 1.2,
          tip = [end[0] + Math.cos(b) * l2, end[1] + 0.35 + R() * 0.3, end[2] + Math.sin(b) * l2];
        branch(end, tip, 0.07, j === 1);
        const w = 2.5 + R() * 1.3,
          m = TRS(tip[0], tip[1] + 0.2, tip[2], w, w * (0.36 + 0.12 * R()), w * (0.85 + 0.3 * R()), TAU * R(), 0.05);
        addLeafCards(near, m, crownTint(leaves[(i + j) % 4]), { ...ACACIA_LEAVES, seed: 140 + i * 3 + j });
        if (j !== 1) addLeafCards(far, m, crownTint(leaves[(i + j) % 4]), { ...ACACIA_FAR, seed: 140 + i * 3 + j });
      }
      const w = 3.4 + R(),
        m = TRS(end[0] * 0.6, end[1] + 0.7, end[2] * 0.6, w, w * 0.34, w * 0.9, TAU * R(), 0.04); // the upper tier, set in from the lower
      addLeafCards(near, m, crownTint(leaves[(i + 2) % 4]), { ...ACACIA_LEAVES, seed: 160 + i });
      addLeafCards(far, m, crownTint(leaves[(i + 2) % 4]), { ...ACACIA_FAR, seed: 160 + i });
    }
    return { near, far };
  }
  // The foot of an old cedar: buttress roots flaring from the bole into the ground, and below its lowest living tier the dead
  // limbs it has shed its needles from, bare and grey, drooping, some snapped off short.
  const BUTTRESSES = 5,
    DEAD_LIMBS = 7;
  function cedarFoot(near, far, R, bark) {
    const dead = barkTint(0x6e665c);
    for (let i = 0; i < BUTTRESSES; i++) {
      const a = ((i + R() * 0.6) / BUTTRESSES) * TAU,
        out = 1.3 + R() * 0.8,
        root = limbBetween([Math.cos(a) * 0.3, 1.1 + R() * 0.5, Math.sin(a) * 0.3], [Math.cos(a) * out, -0.35, Math.sin(a) * out], 0.34);
      addShape(near, LIMB_NEAR, root, bark, 0);
      if (i % 2 === 0) addShape(far, LIMB_FAR, root, bark, 0);
    }
    for (let i = 0; i < DEAD_LIMBS; i++) {
      const a = R() * TAU,
        y = 1.9 + R() * 1.5,
        long = R() < 0.3 ? 0.25 + R() * 0.3 : 0.9 + R() * 1.4, // a stub snapped off, or a limb whole
        droop = 0.15 + R() * 0.35,
        foot = [Math.cos(a) * 0.45, y, Math.sin(a) * 0.45],
        end = [foot[0] + Math.cos(a) * long, y - long * droop, foot[2] + Math.sin(a) * long];
      addShape(near, LIMB_FAR, limbBetween(foot, end, 0.06 + 0.02 * R()), dead, 0);
      if (long > 1.2) {
        const b = a + (R() - 0.5) * 1.4,
          twig = [end[0] + Math.cos(b) * 0.5, end[1] + 0.05, end[2] + Math.sin(b) * 0.5],
          from = [lerp(foot[0], end[0], 0.6), lerp(foot[1], end[1], 0.6), lerp(foot[2], end[2], 0.6)];
        addShape(near, LIMB_FAR, limbBetween(from, twig, 0.025), dead, 0);
      }
    }
  }
  // A cedar of dry uplands: a stout bole that keeps its girth high up, a few great limbs reaching out nearly level, and on them
  // broad, flat plates of dark needles in tiers, widest below, with sky between them; an old tree's top spreads flat instead of
  // running to a point. About fourteen metres tall. Its far version keeps the bole, the limbs and a plate at each limb's end.
  function cedar(variant = 0, { crownOnly = false } = {}) {
    const near = shapeParts(),
      far = shapeParts(),
      R = mulberry32(seed + 377 + variant * 1013),
      bark = barkTint(0x4b3e33),
      needles = [0x2c3f2e, 0x324733, 0x283a2b, 0x3a4f36],
      bole = [0.25, 11.2, 0.1];
    for (const [a, b, r] of [
      [[0, -0.4, 0], [0.12, 6, 0.05], 0.62],
      [[0.12, 5.8, 0.05], bole, 0.4],
    ]) {
      addShape(near, LIMB_NEAR, limbBetween(a, b, r), bark, 0);
      addShape(far, LIMB_FAR, limbBetween(a, b, r), bark, 0);
    }
    // the foot from a stream of its own, so a crown alone (crownOnly) is the whole cedar's crown, card for card
    if (!crownOnly) cedarFoot(near, far, mulberry32(seed + 389 + variant * 1013), bark);
    const TIERS = 5;
    for (let k = 0; k < TIERS; k++) {
      const t = k / (TIERS - 1),
        y = 3.4 + k * 1.75 + (R() - 0.5) * 0.5,
        reach = lerp(5.6, 2.6, t) * (0.9 + R() * 0.2),
        limbs = k < 3 ? 4 : 3;
      for (let i = 0; i < limbs; i++) {
        const a = ((i + R() * 0.5) / limbs) * TAU + k * 2.1,
          c = Math.cos(a),
          s = Math.sin(a),
          foot = [lerp(0.12, bole[0], y / bole[1]), y, 0.05],
          end = [foot[0] + c * reach, y + 0.5 + R() * 0.5, foot[2] + s * reach];
        const limb = limbBetween(foot, end, lerp(0.17, 0.09, t));
        addShape(near, LIMB_FAR, limb, bark, 0);
        addShape(far, LIMB_FAR, limb, bark, 0);
        // the plates along the limb, broadest toward its end, flat above and ragged at their edges
        for (const f of [0.42, 0.72, 1]) {
          const w = reach * (0.55 + 0.25 * f) * (0.85 + R() * 0.3),
            m = TRS(
              lerp(foot[0], end[0], f) + (R() - 0.5) * 0.6,
              lerp(foot[1], end[1], f) + 0.15,
              lerp(foot[2], end[2], f) + (R() - 0.5) * 0.6,
              w,
              w * (0.2 + R() * 0.08),
              w * (0.7 + R() * 0.2),
              a + (R() - 0.5) * 0.5,
              (R() - 0.5) * 0.08,
            );
          addLeafCards(near, m, crownTint(needles[(k + i) % 4]), { ...CEDAR_NEEDLES, seed: 180 + k * 12 + i * 3 + f * 2 });
          if (f === 1)
            addLeafCards(far, m.clone().scale(FAR_PLATE), crownTint(needles[(k + i) % 4]), {
              ...CEDAR_FAR,
              seed: 180 + k * 12 + i * 3 + f * 2,
            });
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + R(),
        w = 2.8 + R(),
        m = TRS(bole[0] + Math.cos(a) * 1.1, bole[1] + 0.2 + R() * 0.4, bole[2] + Math.sin(a) * 1.1, w, w * 0.3, w * 0.8, a);
      addLeafCards(near, m, crownTint(needles[i % 4]), { ...CEDAR_NEEDLES, seed: 230 + i });
      addLeafCards(far, m, crownTint(needles[i % 4]), { ...CEDAR_FAR, seed: 230 + i });
    }
    return { near, far };
  }
  // The far burnt tree: its bent bole and main charred forks without small side twigs, of its variant's form.
  function farBurntTree(variant = 0) {
    const parts = shapeParts(),
      { bend, snapped, farLimbs: limbs } = BURNT_FORMS[variant % BURNT_FORMS.length],
      rise = snapped / 4.7,
      R = mulberry32(seed + 611 + variant * 1013),
      char = barkTint(0x26211e);
    // its knots as the near tree's, the top standing for the near tree's break and splinter together
    const T = [
      [0, 0, 0, 0.44],
      [0.14, 1.7, 0.06, 0.33],
      [0.06, 3.3, -0.14, 0.25],
      [0.24, 5.0 * rise, 0.08, 0.16],
    ].map(([x, y, z, radius]) => [x * bend, y, z * bend, radius]);
    for (let i = 0; i < 3; i++) addShape(parts, LIMB_FAR, limbBetween(T[i], T[i + 1], T[i][3] * 1.1), char, 0);
    for (let i = 0; i < limbs; i++) {
      const y0 = (2.0 + i * 0.55) * rise,
        a = i * 2.39 + R() * 0.5,
        el = 0.5 + R() * 0.45,
        len = (1.35 + R() * 0.9) * (1 - i * 0.07),
        foot = [0.14 * bend, y0, 0],
        end = [foot[0] + Math.cos(a) * Math.cos(el) * len, y0 + Math.sin(el) * len, Math.sin(a) * Math.cos(el) * len];
      addShape(parts, LIMB_FAR, limbBetween(foot, end, 0.13 - i * 0.012), char, 0);
    }
    return parts;
  }
  const conifer = (variant = 0) => ({ near: nearConifer(variant), far: farConifer(variant) });
  const burntTree = (variant = 0) => ({ near: nearBurntTree(variant), far: farBurntTree(variant) });
  return { broadleaf, conifer, burntTree, thornTree, acacia, cedar };
}
