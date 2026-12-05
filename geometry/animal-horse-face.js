import { sstep } from '../math/scalar.js';
import { almondEye } from './animal-eye.js';
import { EYE_TAG, facet } from './animal-skin.js';
import { EYE, EYE_SLOPE } from './animal-horse-head.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's ears and eyes, on the skin of its head (animal-horse-head.js). An ear is a funnel of skin rolled from a closed root
//  and opening forwards to a point, its outside the coat, its inside dark skin with pale hair; the exposed cornea spans the opening
//  between the lids. Lengths are in withers heights times the head size k.
// ════════════════════════════════════════════════════════════════════════
const EAR_ROWS = [3, 5, 7], // each level of detail (0 far, 1 between, 2 near): rows up an ear, points round it,
  EAR_ROUND = [4, 6, 8],
  EYE_ROUND = [6, 10, 16], // points around the opening at each mesh detail
  EAR_ROOT = [0.82, 0.012], // where an ear rises: its angle round the head (a right ear's) and its place forward
  EAR_SUNK = 0.008, // how far the root is set into the head
  EAR_WIDE = 0.021, // the ear's half width at its broadest, for an ear of size 1
  IRIS = [
    [0.035, 0.021, 0.013],
    [0.081, 0.048, 0.024],
  ],
  PUPIL = [0.009, 0.007, 0.006],
  HAIR = [0.42, 0.38, 0.33]; // the pale hair inside an ear

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const unit = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

// An ear on the side s of the head (skin: headSkin), of size `size` (1 a riding horse's), on its bone, tagged `tag`. coat: the
// colour of the head at its root; dark: the bare skin's. Its outside and inside are both drawn, so it shows on a one-sided
// material.
function ear(b, skin, k, s, size, coat, dark, tag, bone, q) {
  const root = skin.at(EAR_ROOT[1] * k, s > 0 ? EAR_ROOT[0] : Math.PI - EAR_ROOT[0], -EAR_SUNK * k),
    up = unit([s * 0.18, 0.83, -0.53]),
    // the way the opening faces: forwards and a little out, square to `up`
    front = (() => {
      const f = [s * 0.32, 0.5, 0.81],
        d = f[0] * up[0] + f[1] * up[1] + f[2] * up[2];
      return unit([f[0] - up[0] * d, f[1] - up[1] * d, f[2] - up[2] * d]);
    })(),
    across = [up[1] * front[2] - up[2] * front[1], up[2] * front[0] - up[0] * front[2], up[0] * front[1] - up[1] * front[0]],
    len = (0.09 * size + EAR_SUNK) * k,
    wide = EAR_WIDE * Math.sqrt(size) * k,
    rows = EAR_ROWS[q],
    round = EAR_ROUND[q],
    // the point of row i, j of the way round, on the outside (side 1) or the inside (-1), with its normal and colour
    point = (i, j, side) => {
      const t = i / rows,
        r = wide * Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.85 * (1 - 0.66 * t * t),
        open = Math.PI - (0.3 + 1.12 * sstep(0.12, 0.45, t) - 0.15 * sstep(0.6, 1, t)), // half the shell's arc, from its back
        th = (j / round) * 2 * open - open,
        thick = side > 0 ? 0 : wide * (0.16 * (1 - t) + 0.03) * (1 - t),
        // the tip leans a little forwards and in
        lean = len * t * t,
        c = [0, 1, 2].map(n => root[n] + up[n] * len * t + front[n] * lean * 0.11 - (n === 0 ? s * lean * 0.05 : 0)),
        out = [0, 1, 2].map(n => -front[n] * Math.cos(th) + across[n] * Math.sin(th)),
        colour =
          side > 0
            ? mix(coat, dark, 0.35 * sstep(0.7, 1, t))
            : mix(mix(dark, HAIR, 0.32 * sstep(0.2, 0.55, t)), dark, sstep(0.75, 1, Math.abs(th) / open) * 0.5);
      return [0, 1, 2]
        .map(n => c[n] + out[n] * (r - thick))
        .concat(
          out.map(v => v * side),
          colour,
        );
    },
    // where the outside meets the inside along an edge of the shell: its normal faces along the edge, outwards
    rim = (i, j) => {
      const P = point(i, j, 1),
        Q = point(i + 1, j, 1),
        A = point(i, j === 0 ? 1 : round - 1, 1),
        n = unit([P[0] - A[0], P[1] - A[1], P[2] - A[2]]),
        dim = v => [v[0], v[1], v[2], n[0], n[1], n[2], coat[0] * 0.8, coat[1] * 0.8, coat[2] * 0.8];
      return [dim(P), dim(point(i, j, -1)), dim(point(i + 1, j, -1)), dim(Q)];
    };
  b.tv = tag;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < round; j++) {
      facet(b, point(i, j, 1), point(i + 1, j, 1), point(i + 1, j + 1, 1), point(i, j + 1, 1), bone);
      facet(b, point(i, j, -1), point(i, j + 1, -1), point(i + 1, j + 1, -1), point(i + 1, j, -1), bone);
    }
    for (const j of [0, round]) {
      const [A, B, C, D] = rim(i, j);
      facet(b, A, B, C, D, bone);
    }
  }
}

/** The visible eye on the head's bone at middle and far mesh detail. */
function eyeWithLids(b, skin, k, s, lid, tag, bone, q) {
  const corner = offset => skin.side((EYE[2] + offset) * k, (EYE[1] + offset * EYE_SLOPE) * k, s),
    back = corner(-0.022),
    front = corner(0.022),
    // Span the actual corners of the socket. A tangent at its hollow centre can cut through the brow.
    across = unit([0, 1, 2].map(i => s * (back[i] - front[i]))),
    normal = [0, 1, 2].map(i => front[i + 3] + back[i + 3]),
    tilt = across[0] * normal[0] + across[1] * normal[1] + across[2] * normal[2],
    face = unit(normal.map((v, i) => v - across[i] * tilt)),
    up = [face[1] * across[2] - face[2] * across[1], face[2] * across[0] - face[0] * across[2], face[0] * across[1] - face[1] * across[0]];
  almondEye(b, {
    at: [0, 1, 2].map(i => (front[i] + back[i]) / 2),
    face,
    up,
    turn: 0,
    wide: 0.033 * k,
    high: 0.013 * k,
    dome: 0.0055 * k,
    iris: 0.021 * k,
    irisColours: IRIS,
    rim: lid,
    pupil: PUPIL,
    pupilSize: [0.012 * k, 0.0025 * k],
    glint: 0, // the wet eye catches the scene light
    segments: EYE_ROUND[q],
    tag: EYE_TAG,
    lidTag: tag,
    bone,
  });
}

const CORNEA_WIDTH = 0.024,
  CORNEA_HEIGHT = 0.014,
  CORNEA_DOME = 0.009,
  CORNEA_EDGE = 0.068,
  SCLERA = [0.23, 0.18, 0.13];

/**
 * Both near eyes of a head of size k. The cornea ends at the dark inner edge of the lids, which roll over and meet the
 * skull below its brow. Skin and cornea share their boundary, with separate normals and material tags.
 */
function closeHorseEyes(b, cheek, k, lid, tag, bone, paintSkin) {
  const segments = EYE_ROUND[2],
    pupil = [],
    iris = [],
    edge = [],
    roll = [],
    outer = [],
    colour = [0, 0, 0, 0];
  const cornea = (forward, height, rgb) => {
    const x =
      CORNEA_EDGE -
      0.19 * forward -
      0.09 * (height + EYE_SLOPE * forward) +
      CORNEA_DOME * (1 - (forward / CORNEA_WIDTH) ** 2 - (height / CORNEA_HEIGHT) ** 2);
    const dy = -0.09 - (2 * CORNEA_DOME * height) / CORNEA_HEIGHT ** 2,
      dz = -0.19 - (2 * CORNEA_DOME * forward) / CORNEA_WIDTH ** 2 - dy * EYE_SLOPE;
    return [x * k, (EYE[1] + height + EYE_SLOPE * forward) * k, (EYE[2] + forward) * k, ...unit([1, -dy, -dz]), ...rgb];
  };
  const centre = cornea(0, 0, PUPIL);
  for (let i = 0; i < segments; i++) {
    const angle = (i * 2 * Math.PI) / segments,
      forward = Math.cos(angle),
      up = Math.sin(angle),
      height = up * (1 - 0.18 * Math.abs(forward)) * (up > 0 ? 1 : 0.79),
      along = forward * CORNEA_WIDTH,
      rise = height * CORNEA_HEIGHT;
    const corner = sstep(0.81, 1, forward);
    pupil.push(cornea(0.013 * forward, 0.0026 * up, PUPIL));
    iris.push(cornea(along * 0.84, rise * 0.84, mix([0.026, 0.014, 0.009], SCLERA, 0.22 * corner)));
    const rim = cornea(along, rise, mix([0.013, 0.009, 0.007], SCLERA, 0.54 * corner));
    edge.push(rim);

    const z = (EYE[2] + along * 1.5) * k,
      y = (EYE[1] + rise * (up > 0 ? 1.58 : 1.43) + EYE_SLOPE * along * 1.5) * k;
    const heel = cheek(z, y);
    paintSkin(colour, ...heel, 0, 0);
    outer.push(heel.concat(colour.slice(0, 3)));
    const raised = (0.0005 + 0.0018 * Math.max(0, up)) * k;
    roll.push([
      rim[0] + 0.25 * (heel[0] - rim[0]) + raised,
      (rim[1] * 2 + heel[1]) / 3,
      (rim[2] * 2 + heel[2]) / 3,
      ...unit([1, -0.12 * up, -0.1 * forward]),
      ...mix(lid, colour, 0.5),
    ]);
  }
  const lidEdge = edge.map((v, i) => v.slice(0, 3).concat(roll[i].slice(3, 6), lid));
  // Reflect the finished right eye across the skull, including its normals. The fan reverses winding on the left.
  for (const side of [-1, 1]) {
    const reflect = v => (side === 1 ? v : [-v[0], v[1], v[2], -v[3], v[4], v[5], v[6], v[7], v[8]]);
    const strip = (inner, outer, i, next) =>
      facet(b, reflect(inner[i]), reflect(outer[i]), reflect(outer[next]), reflect(inner[next]), bone);
    const put = v => b.raw(side * v[0], v[1], v[2], side * v[3], v[4], v[5], v[6], v[7], v[8], bone, bone, 1);
    b.tv = EYE_TAG;
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      put(centre);
      put(pupil[side === 1 ? next : i]);
      put(pupil[side === 1 ? i : next]);
      strip(pupil, iris, i, next);
      strip(iris, edge, i, next);
    }
    b.tv = tag;
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      strip(lidEdge, roll, i, next);
      strip(roll, outer, i, next);
    }
  }
}

export { closeHorseEyes, ear, eyeWithLids };
