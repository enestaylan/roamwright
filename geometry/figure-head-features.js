/**
 * What a figure's head carries besides its skin (figure-head.js sculpts the skull and face): the balls of the eyes, brows and lashes,
 * ears, teeth, and the neck it turns on.
 * @module
 */
import { buildEar } from './ear.js';
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { lerp, sstep, TAU } from '../math/scalar.js';
import { pickR } from '../math/random.js';
import { C } from './primitives.js';
import { faceAt } from './figure-face-grids.js';
import { HEAD_BONES } from '../motion/figure-bones.js';
import { SEAM } from './head-shape.js';
import { loft, triangle } from './figure-sculpt.js';

const MM = 0.001,
  IRISES = [0x3a2414, 0x3a2414, 0x2a1a10, 0x4a3018, 0x5a4a2a, 0x3f5a6a, 0x4a5a48, 0x56636e],
  IVORY = [0.74, 0.7, 0.6],
  LASH = [0.035, 0.028, 0.024];

const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();

// The balls of the eyes, each on a bone of its own so that it can turn: pupil, iris and white in rings about the line of sight,
// darker under the upper lid, with a point of light on each that stays with the head.
function eyeballs(fig, head) {
  const { body, L, skin, HY } = fig,
    eye = head.fn.eye,
    iris = dim(C(L.eye ?? (skin[0] > 0.3 ? pickR(fig.rand, IRISES) : IRISES[(fig.rand() * 4) | 0])), 1.5),
    white = C(0xcfc6b8),
    slit = L.pupil === 'slit',
    pupil = C(0x050505),
    BANDS = [
      [0, slit ? dim(iris, 1.25) : pupil],
      [0.17, dim(iris, 1.25)],
      [0.31, iris],
      [0.44, dim(iris, 0.35)],
      [0.5, white],
      [0.95, C(0xa8928a)],
      [1.5],
    ],
    SEG = 14,
    r = eye.r;
  body.M = head.HM;
  body.tv = 2;
  for (const s of [-1, 1]) {
    const cx = s * eye.x,
      cy = HY + eye.y,
      bone = HEAD_BONES.eye[s < 0 ? 0 : 1],
      at = (i, j) => {
        const polar = BANDS[i][0],
          a = (j / SEG) * TAU,
          nx = Math.sin(polar) * Math.cos(a),
          ny = Math.sin(polar) * Math.sin(a),
          nz = Math.cos(polar);
        return [cx + nx * r, cy + ny * r, eye.z + nz * r, nx, ny, nz];
      };
    for (let i = 0; i < BANDS.length - 1; i++)
      for (let j = 0; j < SEG; j++) {
        const a = at(i, j),
          b = at(i, j + 1),
          c = at(i + 1, j + 1),
          d = at(i + 1, j),
          shadow = 1 - 0.32 * sstep(0.05, 0.55, (a[4] + c[4]) / 2),
          colour = dim(BANDS[i][1], i >= 4 ? shadow : 1);
        if (i) triangle(body, a, b, c, colour, bone);
        triangle(body, a, c, d, colour, bone);
      }
    if (slit) {
      // Vertical elliptical slit pupil proud of the iris, bound to the eyeball bone so it turns with the gaze.
      const slitR = r * 1.005,
        slitHalfW = 0.068,
        slitHalfH = 0.34,
        slitCenter = [cx, cy, eye.z + slitR, 0, 0, 1],
        slitAt = k => {
          const a = (k / 10) * TAU,
            nx = Math.cos(a) * slitHalfW,
            ny = Math.sin(a) * slitHalfH,
            nz = Math.sqrt(Math.max(1e-6, 1 - nx * nx - ny * ny));
          return [cx + nx * slitR, cy + ny * slitR, eye.z + nz * slitR, nx, ny, nz];
        };
      for (let k = 0; k < 10; k++) triangle(body, slitCenter, slitAt(k), slitAt(k + 1), pupil, bone);
    }
    // Place the catchlight on the upper iris-pupil margin just below the resting upper-lid drape so eyes gleam in calm close-ups
    // while still tucking behind closed lids during blinks and sleep.
    const glint = [-0.19, 0.11, 0.976],
      R = r * 1.012,
      ring = k => {
        const a = (k / 6) * TAU,
          x = glint[0] + Math.cos(a) * 0.062,
          y = glint[1] + Math.sin(a) * 0.062;
        return [cx + x * R, cy + y * R, eye.z + glint[2] * R, glint[0], glint[1], glint[2]];
      };
    for (let k = 0; k < 6; k++)
      triangle(
        body,
        [cx + glint[0] * R, cy + glint[1] * R, eye.z + glint[2] * R, ...glint],
        ring(k),
        ring(k + 1),
        [1, 1, 1],
        HEAD_BONES.head,
      );
  }
  body.M = null;
  body.tv = 0;
}

// One large eye in the middle of the brow (a half-demon's, say): a ball of small flat facets in staggered
// rings, each catching the light at its own angle and a little lighter or darker than its neighbours, wet and dark, with a point
// of light. It does not turn: it is on the head's bone.
const FACETS = [10, 20, 1.2], // rings of facets out from its middle, facets round each ring, and the angle (radians) they cover
  FACET_TONE = [0.7, 0.6]; // the darkest facet's shade and how much lighter the lightest is
function oneEye(fig, head) {
  const { body, L, HY } = fig,
    one = head.fn.one,
    colour = C(L.eye ?? 0x23262b),
    [rings, round, cover] = FACETS,
    // a point of the ball at an angle out from its middle and round it, with the facet's own normal
    at = (polar, a, n) => [
      Math.sin(polar) * Math.cos(a) * one.r,
      HY + one.y + Math.sin(polar) * Math.sin(a) * one.r,
      one.z + Math.cos(polar) * one.r,
      ...n,
    ];
  body.M = head.HM;
  body.tv = 2;
  for (let i = 0; i < rings; i++) {
    const p0 = (i / rings) * cover,
      p1 = ((i + 1) / rings) * cover,
      pm = (p0 + p1) / 2,
      stagger = (i % 2) * 0.5;
    for (let j = 0; j < round; j++) {
      const a0 = ((j + stagger) / round) * TAU,
        a1 = ((j + 1 + stagger) / round) * TAU,
        am = (a0 + a1) / 2,
        n = [Math.sin(pm) * Math.cos(am), Math.sin(pm) * Math.sin(am), Math.cos(pm)],
        tone = FACET_TONE[0] + FACET_TONE[1] * (0.5 + 0.5 * Math.sin(i * 2.3 + j * 1.7) * Math.cos(j * 0.9 - i)),
        c = dim(colour, tone);
      if (i) triangle(body, at(p0, a0, n), at(p0, a1, n), at(p1, a1, n), c, HEAD_BONES.head);
      triangle(body, at(p0, a0, n), at(p1, a1, n), at(p1, a0, n), c, HEAD_BONES.head);
    }
  }
  const glint = [-0.3, 0.36, 0.883],
    R = one.r * 1.01,
    spot = k => {
      const a = (k / 6) * TAU;
      return [(glint[0] + Math.cos(a) * 0.06) * R, HY + one.y + (glint[1] + Math.sin(a) * 0.06) * R, one.z + glint[2] * R, ...glint];
    };
  for (let k = 0; k < 6; k++)
    triangle(
      body,
      [glint[0] * R, HY + one.y + glint[1] * R, one.z + glint[2] * R, ...glint],
      spot(k),
      spot(k + 1),
      [1, 1, 1],
      HEAD_BONES.head,
    );
  body.M = null;
  body.tv = 0;
}

// Brows of hair: short blades laid along the ridge, rising at the nose and sweeping out and down toward the temple. Lashes on
// the upper lids, which shut with them.
function browsAndLashes(fig, head) {
  const { body, hair, fem, age, rv } = fig,
    { fn } = head,
    eye = fn.eye,
    thick = (fem ? 0.6 : 1) * rv(0.8, 1.25) * (1 + 0.3 * age),
    BLADES = 22,
    lidR = eye.r + 1.3 * MM;
  // a tapering blade of hair from a root on the skin; flat: laid along the skin instead of standing out of it
  const blade = (root, dir, length, half, flat) => {
    const n = [root[3], root[4], root[5]],
      along = flat ? dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2] : 0;
    _a.set(dir[0] - n[0] * along, dir[1] - n[1] * along, dir[2] - n[2] * along).normalize();
    _b.set(n[0], n[1], n[2]).cross(_a);
    const lift = flat ? length * 0.09 : 0;
    return [
      [root[0] - _b.x * half, root[1] - _b.y * half, root[2] - _b.z * half, ...n],
      [root[0] + _b.x * half, root[1] + _b.y * half, root[2] + _b.z * half, ...n],
      [root[0] + _a.x * length + n[0] * lift, root[1] + _a.y * length + n[1] * lift, root[2] + _a.z * length + n[2] * lift, ...n],
    ];
  };
  for (const s of [-1, 1]) {
    const side = s < 0 ? 0 : 1;
    for (let k = 0; k < BLADES; k++) {
      const u = (k + 0.5) / BLADES,
        x = lerp(9.5, 50.5, u) * MM;
      if (fn.scar(s * x, fn.browLine(x)) > 0.45) continue; // a scar across the brow leaves a gap in it
      const wide = thick * (1 - 0.55 * u * u) * (0.55 + 0.45 * sstep(0, 0.14, u)),
        mid = faceAt(fn, s * x, fn.browLine(x) - 1.5 * MM, 0.25 * MM); // one point of the face serves the three blades above one another
      for (let row = -1; row <= 1; row++) {
        const step = row * 1.7 * MM * wide,
          root = [mid[0] + s * 0.33 * row * MM, mid[1] + step, mid[2] - (step * mid[4]) / Math.max(0.3, mid[5]), mid[3], mid[4], mid[5]],
          lean = lerp(1.2, -0.5, u) + 0.22 * row,
          tone = 0.72 + 0.08 * ((k * 7 + row * 3 + 11) % 5),
          hairs = blade(root, [s * Math.cos(lean), Math.sin(lean), 0], (5.5 + 2.5 * wide) * MM, 1.25 * MM * wide, true).map(head.place);
        triangle(body, hairs[0], hairs[1], hairs[2], dim(hair, tone), HEAD_BONES.brow[side]);
      }
    }
    for (let k = 0; k < 11; k++) {
      const t = 0.14 + 0.08 * k,
        x = lerp(eye.inner, eye.outer, t) - eye.x,
        y = eye.upper(t) - eye.y,
        z = Math.sqrt(Math.max(1e-9, lidR * lidR - x * x - y * y)),
        root = [s * (eye.x + x), eye.upper(t), eye.z + z, (s * x) / lidR, y / lidR, z / lidR],
        shut = eye.shut(t),
        lash = blade(
          root,
          [s * (t - 0.35) * 0.9, 0.55, 0.8],
          (fem ? 4.6 : 3.2) * MM * (0.7 + 0.6 * Math.sin(Math.PI * t)),
          0.75 * MM,
          false,
        ).map(v => head.shutLid(head.place(v), shut));
      triangle(body, lash[0], lash[1], lash[2], LASH, HEAD_BONES.lid, HEAD_BONES.head, shut);
    }
  }
}

// An ear: a shell that stands off the side of the head, with its rolled rim, the ridge inside it, the bowl and the lobe.
function ear(fig, head, side) {
  const { body, skin, HY } = fig;
  body.M = head.HM;
  body.tv = 1;
  buildEar(body, head.fn, side, HY, skin, HEAD_BONES.head);
  body.M = null;
  body.tv = 0;
}

// The teeth behind the lips: the upper row stays with the skull, the lower goes with the jaw. Some peoples file theirs to points
// (createFigureBuilder, filedTeeth); a look may cap or dye them (teeth: a colour).
function teeth(fig, head) {
  const { body, L, HY } = fig,
    { fn } = head,
    tooth = L.teeth ? C(L.teeth) : IVORY,
    reach = fn.mouth.x * 0.82,
    filed = !!fig.kit.filedTeeth?.(L),
    COUNT = filed ? 10 : 8,
    middle = faceAt(fn, 0, (SEAM + 3.5) * MM, 0)[2],
    side = faceAt(fn, reach, (SEAM + 3.5) * MM, 0)[2],
    lipZ = x => middle + (side - middle) * (x / reach) * (x / reach); // the lips' arch, from its middle and one end
  body.M = head.HM;
  for (const [top, bottom, bone, sink] of [
    [SEAM + 4, SEAM - 1.6, HEAD_BONES.head, 4.2],
    [SEAM - 8, SEAM - 0.9, HEAD_BONES.jaw, 5.4],
  ]) {
    if (bone === HEAD_BONES.jaw && L.head?.jawless) continue;
    const at = (k, y) => {
      const x = lerp(-reach, reach, k / COUNT);
      return [x, y * MM + HY, lipZ(x) - sink * MM - Math.abs(x) * 0.12, 0, 0, 1, dim(tooth, Math.floor(k) % 2 ? 0.9 : 1)];
    };
    for (let k = 0; k < COUNT; k++) {
      if (filed) triangle(body, at(k, top), at(k + 1, top), at(k + 0.5, bottom), null, bone);
      else {
        triangle(body, at(k, top), at(k + 1, top), at(k + 1, bottom), null, bone);
        triangle(body, at(k, top), at(k + 1, bottom), at(k, bottom), null, bone);
      }
    }
  }
  body.M = null;
}

const BANDAGE_LINEN = 0xd8cdb4; // an unbleached linen bandage

// The neck: a column from the collar up into the skull that turns with the head, with the two muscles that run from behind the
// ears to the pit of the throat, and the throat between them; darker under the jaw, and corded with age. A look's `bandage`
// winds a band of cloth round it.
function neck(fig) {
  const { body, skin, fem, w, age, L } = fig,
    k = (fem ? 0.85 : 1) * (0.8 + 0.2 * w),
    ring = (y, rx, rz, cz, shade, bone, other, weight) => [y, rx * k, rz * k, 0, cz, dim(skin, shade), bone, other, weight],
    soft = (v, at, wide) => Math.exp(-((v - at) * (v - at)) / (wide * wide)),
    tagged = body.tagCol;
  body.tagCol = null; // the rings are shaded, so the builder cannot tell them for skin by their colour
  body.tv = 1;
  loft(
    body,
    0,
    0,
    0,
    [
      ring(1.498, 0.071, 0.066, -0.012, 1, 0),
      ring(1.532, 0.0625, 0.062, -0.012, 1, 0),
      ring(1.562, 0.058, 0.0605, -0.014, 0.94, 0, HEAD_BONES.head, 0.7),
      ring(1.594, 0.0565, 0.061, -0.017, 0.82, HEAD_BONES.head, 0, 0.65),
      ring(1.626, 0.058, 0.062, -0.02, 0.7, HEAD_BONES.head),
      ring(1.662, 0.056, 0.058, -0.022, 0.62, HEAD_BONES.head),
    ],
    20,
    {
      fold: (v, a) => {
        const round = Math.abs(Math.atan2(Math.cos(a), Math.sin(a))), // the angle round from the front of the throat
          cord = lerp(0.24, 1.8, Math.pow(v, 1.15));
        return (
          1 +
          0.06 * soft(round, cord, 0.28) * sstep(0.02, 0.2, v) * sstep(1, 0.72, v) +
          (fem ? 0.012 : 0.05) * soft(round, 0, 0.3) * soft(v, 0.5, 0.2) -
          0.035 * soft(round, 0, 0.26) * soft(v, 0.1, 0.16) +
          0.035 * age * soft(round, 0.2, 0.1) * sstep(0.15, 0.4, v)
        );
      },
    },
  );
  body.tv = 0;
  body.tagCol = tagged;
  if (L.bandage) {
    // a bandage wound round the throat (the look's `bandage`: true for linen, or its colour), a little proud of the neck
    const cloth = C(L.bandage === true ? BANDAGE_LINEN : L.bandage),
      band = (y, rx, rz, bone, other, weight) => [y, rx * k, rz * k, 0, -0.013, cloth, bone, other, weight];
    loft(
      body,
      0,
      0,
      0,
      [
        band(1.52, 0.066, 0.063, 0),
        band(1.527, 0.0715, 0.0685, 0),
        band(1.562, 0.068, 0.0675, 0, HEAD_BONES.head, 0.7),
        band(1.586, 0.0665, 0.0675, HEAD_BONES.head, 0, 0.65),
        band(1.593, 0.0605, 0.064, HEAD_BONES.head, 0, 0.65),
      ],
      16,
    );
  }
}

export { browsAndLashes, ear, eyeballs, neck, oneEye, teeth };
