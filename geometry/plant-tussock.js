// A tussock of bunch-grass as a shape to instance, near and far. Worker-safe.
import * as THREE from 'three';
import { TAU, lerp } from '../math/scalar.js';
import { partsGeometry } from './foliage.js';

// Tall bunch-grass of a dry plain as a shape to instance: a tussock is a mound of last year's thatch with this year's blades
// arching out of it, pale at their tips. From the air the mounds read as the grain of the tall-grass stands; on foot the blades do.
// The geometry carries what the foliage material reads: a colour a vertex and a leaf flag (nought here: nothing is cut away).
// `o` gives another grass its own: tones (the thatch, the blades from root through middle to tip), the blades near, the
// mound's detail near and its size (a share of the plain grass's), how tall its blades stand and how far they lean out
// ([least, most], in metres and in shares of their height), and how far its blades' shading faces out from the tuft
// (`outward`: 0.5, a blade on the tuft's far side from the sun shaded as turned from it; less for blades that let light through).
/** The plain bunch-grass: the default form of `tussockGeometry`. */
const PLAIN_GRASS = {
  thatch: [0.36, 0.31, 0.16],
  tones: [
    [0.27, 0.29, 0.12],
    [0.44, 0.41, 0.19],
    [0.63, 0.53, 0.27],
  ],
  blades: 34,
  wide: 0.026, // metres across a blade's foot
  mound: 1,
  cushion: 1,
  tall: [0.6, 1.2],
  lean: [0.2, 0.75],
};

/**
 * A tussock: a mound of thatch with blades arching out of it, about a metre across and up to 1.2 m tall in the default form.
 * @param {Function} rng - The stream it is grown from (`mulberry32`).
 * @param {boolean} far - The far version: a low four-sided mound and fewer, plainer blades.
 * @param {object} [o=PLAIN_GRASS] - The grass's form (described above).
 * @returns {THREE.BufferGeometry} position, normal, colour (linear) and leaf (nought) attributes for the foliage material.
 */
function tussockGeometry(rng, far, o = PLAIN_GRASS) {
  const [GREEN, MID, STRAW] = o.tones;
  const position = [],
    normal = [],
    color = [];
  const vertex = (x, y, z, nx, ny, nz, tone, light) => {
    const l = Math.hypot(nx, ny, nz) || 1;
    position.push(x, y, z);
    normal.push(nx / l, ny / l, nz / l);
    color.push(tone[0] * light, tone[1] * light, tone[2] * light);
  };
  // the mound (from afar a low four-sided cap, which is all that can be made out of it; omitted when mound is null)
  const mound =
    o.mound === null
      ? []
      : far
        ? new THREE.ConeGeometry(0.5, 0.5, 4).toNonIndexed().attributes.position.array
        : new THREE.IcosahedronGeometry(0.5, o.mound).attributes.position.array;
  for (let i = 0; i < mound.length; i += 3) {
    const x = mound[i],
      y = mound[i + 1],
      z = mound[i + 2];
    const c = o.cushion ?? 1;
    vertex(x * 0.7 * c, Math.max(-0.05, (y * 0.34 + 0.05) * c), z * 0.7 * c, x, Math.max(y, 0.2), z, o.thatch, 1 + y * 1.3);
  }
  // the blades: tapering strips, each standing for a spray of leaves, arching out and over
  const blades = far ? 6 : o.blades;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * TAU + rng() * 0.5,
      out = [Math.cos(a), Math.sin(a)],
      across = [-out[1], out[0]],
      root = rng() * 0.34,
      tall = lerp(o.tall[0], o.tall[1], rng()),
      lean = lerp((o.lean ?? PLAIN_GRASS.lean)[0], (o.lean ?? PLAIN_GRASS.lean)[1], rng()),
      wide = (far ? 0.15 : o.wide) * (0.7 + rng() * 0.6);
    const along = [
      [root, 0.04, wide, GREEN],
      [root + lean * 0.45, tall * 0.7, wide * 0.75, MID],
      [root + lean * 1.05, tall * 0.95, 0, STRAW],
    ]; // root, mid and drooping tip: [how far out, how high, half width, colour]
    const at = (step, side) => {
      const [r, y, w, tone] = along[step];
      vertex(
        out[0] * r + across[0] * w * side,
        y,
        out[1] * r + across[1] * w * side,
        out[0] * (o.outward ?? 0.5),
        0.85,
        out[1] * (o.outward ?? 0.5),
        tone,
        0.85 + step * 0.12,
      );
    };
    if (far) {
      // one long triangle a spray
      at(0, -1);
      at(0, 1);
      at(2, 1);
      continue;
    }
    for (let step = 0; step < 2; step++) {
      at(step, -1);
      at(step, 1);
      at(step + 1, 1);
      at(step, -1);
      at(step + 1, 1);
      at(step + 1, -1);
    }
  }
  return partsGeometry({ p: position, n: normal, c: color, l: new Float32Array(position.length / 3) });
}

export { PLAIN_GRASS, tussockGeometry };
