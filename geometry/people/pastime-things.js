/**
 * What people have in their hands and laps as they rest (motion/people/pastimes.js), as small light bodies of which a crowd has many: a book that lies open, a notebook and
 * a pen, a laptop, a ring of bread, a paper cup, a meal on its tray, a bag set down on the ground, a tin, a basket, a trolley and the instruments of a string section. Each lies with its middle in the origin, its reader at -z.
 *
 * ```js
 * const [red, blue] = pastimeThing('book'); // one geometry for each cover
 * new THREE.InstancedMesh(red, new THREE.MeshStandardMaterial({ vertexColors: true }), 40);
 * ```
 *
 * @level part
 * @need a book, a laptop, a sandwich or a tray for whoever sits there
 * @module
 */
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { GB } from '../builder/builder.js';
import { fiddle, fiddleBow } from '../props/fiddle-parts.js';
import { cross } from '../../math/numbers/vectors.js';
import { TAU } from '../../math/numbers/scalar.js';
import { HELD_OPEN, SHAFT_LEAN } from '../../motion/people/pastime-grasps.js';

/** What their other parts are made of, whatever a thing's own colours, sRGB hex. */
export const THING_PARTS = Object.freeze({
  ...{ paper: 0xe9e4d6, print: 0x8b8880, ruled: 0xb9c6d4 },
  ...{ ink: 0x24262b, steel: 0xa9adb2, strap: 0x17181b }, // keys, pens and lids; what is of metal; a bag's straps and zips
  ...{ screen: 0xb8cbe0, page: 0xf4f4f0, phoneScreen: 0x9fb4cc },
  ...{ sesame: 0xd9b479, crumb: 0xe6d3ac },
  ...{ china: 0xeeece6, glass: 0xcfe0e6, foods: [0xa84f22, 0xc9973c, 0x6f8b3a] }, // the three bowls, the largest first
});

const COVERS = [[0x8c2f2a], [0x1f4a6b], [0x3c6b4a], [0xd0a02c]];
/** What each kind is told to be made of, a row of colours for each of its forms: covers, cases, cloth. */
export const THING_COLOURS = Object.freeze({
  ...{ book: COVERS, bookInHand: COVERS }, // that lies open, and that is held open in two hands
  notes: [[0x23262e], [0x2f6fa8], [0xb8483c]],
  pen: [[0x24262b], [0x2b4a8c], [0xb03a32]],
  brush: [
    [0xc08a4a, 0x2b4a8c],
    [0x24262b, 0xa84f22],
    [0x8c2f2a, 0xe0b040],
  ], // its handle, and the paint on it
  fiddle: [[0x995024]],
  fiddleBow: [[0x643922]],
  baton: [[0xece6d9, 0x805c3c]],
  fork: [[0xa9adb2]],
  laptop: [[0xb9bcc0], [0x35373c]],
  phone: [[0x17181b], [0x2b3a55]],
  bread: [[0xa9642a]],
  cup: [
    [0xe9e6de, 0x8a5a36],
    [0xf2f0ea, 0x2f5a46],
  ],
  meal: [[0x7a4c2c], [0x4d5a63]],
  guitar: [
    [0xc98d4a, 0x6b3a1e],
    [0xa95f2c, 0x3a1f14],
  ], // its top, and its back and sides
  broom: [[0xb08a55, 0x7a5c34]], // the shaft, and its bristles or teeth
  rake: [[0xa07b4a, 0x3f7a45]],
  ladle: [[0xa9adb2]],
  bag: [[0x23262e], [0x27405e], [0x6a2b2e], [0x55603f]],
  // its paper, its lids
  tin: [
    [0xb3392e, 0xc9ccce],
    [0x2f6fa0, 0xe9e6de],
    [0xd9a62b, 0xb3261e],
    [0x4c7a3d, 0xe9e6de],
  ],
  basket: [[0xb3262b, 0x34383a]], // and its handle
  carrier: [[0xf1efe8], [0x2f6f55], [0xc9a24a]],
  // its wires, its bar, and what lies in it
  trolley: [
    [0xb9bfc1, 0xb3262b],
    [0xb9bfc1, 0xb3262b, 0xd9a62b, 0x2f6fa0],
    [0xb9bfc1, 0xb3262b, 0x4c7a3d, 0xe9e6de, 0xb3392e, 0x8a5a36],
  ],
});

function sink() {
  const position = [],
    normal = [],
    color = [],
    own = new Color();
  return {
    // four corners against the clock as they are seen
    face(corners, colour) {
      const [a, b, c] = corners,
        u = b.map((v, k) => v - a[k]),
        w = c.map((v, k) => v - a[k]),
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        long = Math.hypot(...n) || 1;
      own.setHex(colour);
      const fan = corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
      for (const i of fan) {
        position.push(...corners[i]);
        normal.push(n[0] / long, n[1] / long, n[2] / long);
        color.push(own.r, own.g, own.b);
      }
    },
    // from its middle, half its sizes; `turned` moves each corner
    box([x, y, z], [w, h, d], colour, turned = p => p) {
      const at = (i, j, k) => turned([x + i * w, y + j * h, z + k * d]);
      this.face([at(-1, 1, -1), at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1)], colour);
      this.face([at(-1, -1, 1), at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1)], colour);
      this.face([at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], colour);
      this.face([at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)], colour);
      this.face([at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)], colour);
      this.face([at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)], colour);
    },
    // rings `[radius, y]` about the upright through x, z, from below upward; the last may close
    round([x, z], rings, colour, sides = 10) {
      const at = ([r, y], i) => [x + r * Math.cos((i / sides) * TAU), y, z - r * Math.sin((i / sides) * TAU)];
      for (let k = 1; k < rings.length; k++)
        for (let i = 0; i < sides; i++)
          this.face([at(rings[k - 1], i), at(rings[k - 1], i + 1), at(rings[k], i + 1), at(rings[k], i)], colour);
    },
    geometry() {
      const made = new BufferGeometry();
      for (const [name, values] of Object.entries({ position, normal, color }))
        made.setAttribute(name, new BufferAttribute(new Float32Array(values), 3));
      made.computeBoundingSphere();
      return made;
    },
  };
}

// Two halves of pages, each risen towards the fold, with lines of print; the covers under them lie open a little.
// `fold`: how far each half is raised, radians.
function openPages(flat, cover, of, { wide, long, thick, lines, colour, fold = 0 }) {
  const [c, s] = [Math.cos(fold), Math.sin(fold)];
  for (const side of [-1, 1]) {
    const raised = ([x, y, z]) => [x * c - side * y * s, y * c + side * x * s, z],
      into = { face: (corners, of) => flat.face(corners.map(raised), of), box: (at, half, of) => flat.box(at, half, of, raised) };

    const from = Math.min(0, side),
      to = Math.max(0, side),
      at = (u, y, z) => [u * wide, y, z],
      rise = u => thick * (0.55 + 0.9 * Math.sin(Math.min(1, Math.abs(u) * 1.6 + 0.18) * Math.PI) * 0.5 + 0.25 * (1 - Math.abs(u)));
    into.box([side * (wide / 2 + 0.003), -0.0015, 0], [wide / 2 + 0.004, 0.0015, long / 2 + 0.005], cover);
    const cuts = [0, 0.12, 0.35, 0.7, 1].map(u => side * u).sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const [a, b] = [cuts[i - 1], cuts[i]];
      into.face([at(a, rise(a), -long / 2), at(a, rise(a), long / 2), at(b, rise(b), long / 2), at(b, rise(b), -long / 2)], of.paper);
      into.face([at(a, 0, -long / 2), at(a, rise(a), -long / 2), at(b, rise(b), -long / 2), at(b, 0, -long / 2)], of.paper);
      into.face([at(b, 0, long / 2), at(b, rise(b), long / 2), at(a, rise(a), long / 2), at(a, 0, long / 2)], of.paper);
    }
    const edge = side < 0 ? from : to;
    into.box([edge * wide, rise(1) / 2, 0], [0.0008, rise(1) / 2, long / 2], of.paper);
    // (a paragraph is a grey band at the distance at which books in others' hands are seen)
    for (let n = 0; n < lines; n++) {
      const z = long * (0.38 - (0.76 * n) / (lines - 1)),
        [u0, u1] = [side * 0.16, side * (n % 4 === 3 ? 0.6 : 0.88)].sort((a, b) => a - b),
        y = Math.max(rise(u0), rise(u1), rise((u0 + u1) / 2)) + 0.0012,
        half = (long / lines) * 0.17;
      into.face([at(u0, y, z - half), at(u0, y, z + half), at(u1, y, z + half), at(u1, y, z - half)], colour);
    }
  }
}

// From a frame with the shaft along y into that of whoever holds it: down to the left and ahead.
const UP = [-0.24, 0.86, -0.45].map(v => v / Math.hypot(0.24, 0.86, 0.45)),
  ASIDE = [UP[1], -UP[0], 0].map(v => v / Math.hypot(UP[0], UP[1])),
  AHEAD = cross(ASIDE, UP),
  onShaft = ([x, y, z]) => UP.map((up, k) => ASIDE[k] * x + up * y + AHEAD[k] * z);
// How what hangs from a hand that hangs lies in it, from its own frame: the handle over the origin, its length ahead.
const hung = ([x, y, z]) => [x, z, -y];

const BOOK = { wide: 0.142, long: 0.215, thick: 0.011, lines: 13 };
const MAKERS = {
  book: (into, [cover], of) => openPages(into, cover, of, { ...BOOK, colour: of.print }),
  bookInHand: (into, [cover], of) => openPages(into, cover, of, { ...BOOK, colour: of.print, fold: HELD_OPEN }),
  notes: (into, [cover], of) => openPages(into, cover, of, { wide: 0.15, long: 0.21, thick: 0.004, lines: 12, colour: of.ruled }),
  // both stand on their end, as a hand has them
  baton(into, [stick, cork]) {
    into.round(
      [0, 0],
      [
        [0, -0.053],
        [0.008, -0.05],
        [0.01, -0.03],
        [0.008, 0.043],
        [0.004, 0.05],
      ],
      cork,
    );
    into.round(
      [0, 0],
      [
        [0.004, 0.05],
        [0.0014, 0.337],
        [0, 0.338],
      ],
      stick,
    );
  },
  pen(into, [barrel], of) {
    into.round([0, 0], [[0.0004, 0], [0.0036, 0.013]], of.steel, 6); // prettier-ignore
    into.round([0, 0], [[0.0036, 0.013], [0.0042, 0.05], [0.0042, 0.142], [0, 0.142]], barrel, 6); // prettier-ignore
  },
  // held like a pen, but far back: the hand is a span from the hairs
  brush(into, [handle, paint], of) {
    into.round([0, 0], [[0, -0.075], [0.0042, -0.062], [0.0036, -0.046]], paint, 6); // prettier-ignore
    into.round([0, 0], [[0.0037, -0.046], [0.0037, -0.022]], of.steel, 6); // prettier-ignore
    into.round([0, 0], [[0.0037, -0.022], [0.0052, 0.02], [0.003, 0.17], [0, 0.17]], handle, 6); // prettier-ignore
  },
  fork(into, [steel]) {
    for (const x of [-0.009, -0.003, 0.003, 0.009]) into.box([x, 0.018, 0.004], [0.0011, 0.018, 0.0008], steel);
    into.box([0, 0.044, 0.003], [0.0105, 0.01, 0.0009], steel);
    into.box([0, 0.115, 0], [0.0035, 0.065, 0.0012], steel);
  },
  laptop(into, [shell], of) {
    const HALF = [0.158, 0.112],
      BACK = 0.32, // radians the lid leans away
      lid = ([x, y, z]) => [x, 0.014 + y * Math.cos(BACK) - z * Math.sin(BACK), HALF[1] + y * Math.sin(BACK) + z * Math.cos(BACK)];
    into.box([0, 0.0065, 0], [HALF[0], 0.0065, HALF[1]], shell);
    into.box([0, 0.0133, 0.035], [0.137, 0.0008, 0.05], of.ink);
    into.box([0, 0.0133, -0.062], [0.05, 0.0006, 0.032], of.steel);
    into.box([0, 0.108, 0.003], [HALF[0], 0.108, 0.003], shell, lid);
    into.box([0, 0.112, -0.0008], [0.148, 0.094, 0.0008], of.screen, lid);
    into.box([-0.02, 0.12, -0.002], [0.11, 0.07, 0.0006], of.page, lid);
  },
  phone(into, [shell], of) {
    into.box([0, 0, 0], [0.036, 0.004, 0.075], shell);
    into.box([0, 0.0043, 0], [0.033, 0.0004, 0.071], of.phoneScreen);
  },
  // of paper, with a sleeve and a lid
  cup(into, [paper, sleeve], of) {
    into.round([0, 0], [[0, -0.06], [0.027, -0.06], [0.037, 0.045]], paper, 12); // prettier-ignore
    into.round([0, 0], [[0.0305, -0.035], [0.0362, 0.015]], sleeve, 12); // prettier-ignore
    into.round([0, 0], [[0.0395, 0.045], [0.0395, 0.052], [0.035, 0.06], [0, 0.06]], of.ink, 12); // prettier-ignore
  },
  bread(into, [crust], of) {
    const RINGS = 14,
      SIDES = 6,
      [far, thick] = [0.052, 0.0135],
      at = (i, k) => {
        const a = (i / RINGS) * TAU,
          b = (k / SIDES) * TAU,
          r = far + thick * Math.cos(b);
        return [r * Math.cos(a), thick * Math.sin(b), r * Math.sin(a)];
      };
    // a bite is gone from it
    for (let i = 1; i < RINGS; i++)
      for (let k = 0; k < SIDES; k++)
        into.face([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], (i * 3 + k * 5) % 4 ? crust : of.sesame);
    for (const [i, turned] of [[1, 0], [RINGS, 1]]) {
      const ends = Array.from({ length: SIDES }, (_, k) => at(i, k)),
        middle = [far * Math.cos((i / RINGS) * TAU), 0, far * Math.sin((i / RINGS) * TAU)];
      for (let k = 0; k < SIDES; k++) {
        const pair = [ends[k], ends[(k + 1) % SIDES]];
        into.face([middle, ...(turned ? pair : pair.reverse())], of.crumb);
      }
    } // prettier-ignore
  },
  meal(into, [tray], of) {
    into.box([0, 0.004, 0], [0.2, 0.004, 0.14], tray);
    for (const [x, z, wide, food, high] of [
      [-0.06, -0.03, 0.095, of.foods[0], 0.02],
      [0.1, 0.055, 0.062, of.foods[1], 0.03],
      [0.115, -0.07, 0.055, of.foods[2], 0.026],
    ]) {
      into.round([x, z], [[wide * 0.55, 0.008], [wide, 0.008 + high], [wide * 0.86, 0.008 + high * 0.8]], of.china, 12); // prettier-ignore
      into.round([x, z], [[wide * 0.87, 0.006 + high * 0.75], [wide * 0.4, 0.01 + high * 1.05], [0, 0.01 + high * 1.1]], food, 12); // prettier-ignore
    }
    into.round([-0.15, 0.09], [[0.026, 0.008], [0.032, 0.1], [0.028, 0.1], [0.024, 0.05]], of.glass, 8); // prettier-ignore
    into.box([-0.175, 0.0095, -0.03], [0.007, 0.0015, 0.075], of.steel);
  },
  // as it is held: its face ahead, its neck up to the left
  guitar(into, [top, back], of) {
    const [HALF, NECK] = [0.043, [0.93, 0.34, 0.12]],
      long = Math.hypot(...NECK),
      n = NECK.map(v => v / long),
      across = [-n[1] / Math.hypot(n[0], n[1]), n[0] / Math.hypot(n[0], n[1]), 0],
      out = [n[1] * across[2] - n[2] * across[1], n[2] * across[0] - n[0] * across[2], n[0] * across[1] - n[1] * across[0]],
      at = (u, v, w) => [0, 1, 2].map(k => (k ? 0 : -0.06) + n[k] * u + across[k] * v + out[k] * w),
      turned = ([u, v, w]) => at(u, v, w),
      // half its breadth from the end block to the neck
      OUTLINE = [[-0.235, 0], [-0.232, 0.08], [-0.2, 0.15], [-0.13, 0.187], [-0.06, 0.172], [0.02, 0.122], [0.07, 0.117], [0.14, 0.137], [0.2, 0.125], [0.243, 0.07], [0.25, 0]],
      hole = Array.from({ length: 10 }, (_, i) => [0.075 + 0.047 * Math.cos((i / 10) * TAU), 0.047 * Math.sin((i / 10) * TAU)]);
    for (let i = 1; i < OUTLINE.length; i++) {
      const [[a, p], [b, q]] = [OUTLINE[i - 1], OUTLINE[i]];
      into.face([at(a, -p, HALF), at(b, -q, HALF), at(b, q, HALF), at(a, p, HALF)], top);
      into.face([at(a, p, -HALF), at(b, q, -HALF), at(b, -q, -HALF), at(a, -p, -HALF)], back);
      into.face([at(a, p, HALF), at(b, q, HALF), at(b, q, -HALF), at(a, p, -HALF)], back);
      into.face([at(a, -p, -HALF), at(b, -q, -HALF), at(b, -q, HALF), at(a, -p, HALF)], back);
    }
    for (let i = 1; i < 9; i++) into.face([hole[0], hole[i], hole[i + 1]].map(([u, v]) => at(u, v, HALF + 0.0008)), of.ink);
    into.box([-0.115, 0, HALF + 0.005], [0.012, 0.09, 0.005], back, turned); // the bridge
    into.box([0.365, 0, HALF + 0.001], [0.24, 0.027, 0.005], of.ink, turned); // the fingerboard
    into.box([0.4, 0, HALF - 0.011], [0.16, 0.022, 0.009], back, turned);
    into.box([0.655, 0, HALF - 0.012], [0.095, 0.034, 0.008], back, turned);
    for (const v of [-1, 1]) for (const u of [0.6, 0.65, 0.7]) into.box([u, v * 0.043, HALF - 0.012], [0.007, 0.011, 0.005], of.steel, turned);
    for (let s = 0; s < 6; s++) into.box([0.245, (s - 2.5) * 0.009, HALF + 0.0105], [0.36, 0.0006, 0.0006], of.paper, turned);
  }, // prettier-ignore
  // in two hands, its end on the ground before whoever holds it (`withShaft`, pastime-places.js)
  broom(into, [shaft, bristles]) {
    into.box([0, -0.27, 0], [0.012, 0.71, 0.012], shaft, onShaft);
    // Across the boards, square to the sweeper's lean. A head square to the slanting shaft buries one end.
    const [u, v, w] = onShaft([0, -0.99, 0]),
      c = Math.cos(SHAFT_LEAN),
      s = Math.sin(SHAFT_LEAN),
      brush = ([x, y, z]) => [u + x, v + c * y + s * z, w - s * y + c * z];
    into.box([0, 0, 0], [0.13, 0.025, 0.02], shaft, brush);
    into.box([0, -0.05, 0], [0.145, 0.04, 0.026], bristles, brush);
  },
  rake(into, [shaft, teeth]) {
    into.box([0, -0.27, 0], [0.012, 0.73, 0.012], shaft, onShaft);
    // a fan of long teeth
    for (let i = -4; i <= 4; i++) {
      const spread = ([x, y, z]) => onShaft([x + (i * 0.045 * (-0.93 - y)) / 0.16, y, z + (y < -1.05 ? 0.03 : 0)]);
      into.box([0, -1.01, 0], [0.005, 0.075, 0.003], teeth, spread);
    }
  },
  ladle(into, [steel]) {
    into.box([0, -0.06, 0], [0.006, 0.17, 0.003], steel);
    into.round([0, 0.035], [[0.012, -0.27], [0.036, -0.255], [0.043, -0.228], [0.037, -0.23], [0, -0.262]], steel, 10); // prettier-ignore
  },
  bag(into, [cloth], of) {
    // a backpack let down on the ground, slumped a little to its back
    const slump = ([x, y, z]) => [x * (1 - 0.35 * Math.max(0, y - 0.22)), y, z + 0.16 * y];
    into.box([0, 0.2, 0], [0.145, 0.2, 0.075], cloth, slump);
    into.box([0, 0.415, 0.0], [0.105, 0.02, 0.05], cloth, slump);
    into.box([0, 0.13, -0.092], [0.115, 0.1, 0.02], cloth, slump);
    into.box([0, 0.232, -0.0935], [0.112, 0.004, 0.0205], of.strap, slump);
    into.box([0, 0.452, 0.0], [0.03, 0.018, 0.008], of.strap, slump);
    for (const side of [-1, 1]) into.box([side * 0.07, 0.23, 0.082], [0.022, 0.17, 0.008], of.strap, slump);
  },
  tin(into, [paper, lids]) {
    into.round([0, 0], [[0, -0.055], [0.0335, -0.055], [0.0335, -0.05]], lids, 12); // prettier-ignore
    into.round([0, 0], [[0.0325, -0.05], [0.0325, 0.05]], paper, 12); // prettier-ignore
    into.round([0, 0], [[0.0335, 0.05], [0.0335, 0.055], [0, 0.055]], lids, 12); // prettier-ignore
  },
  // by its handle, in a hand that hangs
  basket(into, [plastic, handle]) {
    const [wide, long, wall] = [0.15, 0.225, 0.004],
      flares = ([x, y, z]) => hung([x * (1 + 0.35 * (y + 0.36)), y, z * (1 + 0.25 * (y + 0.36))]);
    into.box([0, -0.356, 0], [wide, wall, long], plastic, flares);
    for (const side of [-1, 1]) {
      into.box([side * wide, -0.25, 0], [wall, 0.108, long], plastic, flares);
      into.box([0, -0.25, side * long], [wide, 0.108, wall], plastic, flares);
      into.box([side * (wide + 0.008), -0.142, 0], [0.008, 0.01, long + 0.012], plastic, flares);
      into.box([0, -0.142, side * (long + 0.008)], [wide + 0.012, 0.01, 0.008], plastic, flares);
      // two bows that lean together
      into.box([0, -0.071, side * 0.17], [0.007, 0.071, 0.007], handle, ([x, y, z]) => hung([x, y, z - side * (y + 0.071) * 0.775]));
    }
    into.box([0, 0, 0], [0.012, 0.012, 0.115], handle, hung);
  },
  // of paper or cloth, filled, by both its loops
  carrier(into, [cloth]) {
    const full = ([x, y, z]) => hung([x * (1 - 0.45 * Math.max(0, y + 0.3)), y, z]);
    into.box([0, -0.38, 0], [0.075, 0.19, 0.15], cloth, full);
    for (const side of [-1, 1])
      into.box([0, -0.095, side * 0.05], [0.012, 0.097, 0.009], cloth, ([x, y, z]) =>
        hung([x * (1 - y * 3), y, z - side * (y + 0.19) * 0.2]),
      );
    into.box([0, 0, 0], [0.012, 0.006, 0.04], cloth, hung);
  },
  // on the ground before whoever pushes it, its bar over the origin, its nose to +z
  trolley(into, [wire, bar, ...goods], of) {
    const [LOW, HIGH] = [0.52, 0.93],
      [NEAR, FAR] = [0.1, 0.92],
      // it narrows to its nose and its foot
      half = (y, z) => (0.27 - 0.07 * ((z - NEAR) / (FAR - NEAR))) * (0.8 + (0.2 * (y - LOW)) / (HIGH - LOW)),
      slants = ([x, y, z]) => [x * half(y, z), y - 0.05 * z, z + 0.06 * (y - LOW) * (z > 0.5 ? 1 : -1)],
      rod = 0.004,
      along = (y, thick) => {
        for (const side of [-1, 1]) into.box([side, y, (NEAR + FAR) / 2], [thick * 4, thick, (FAR - NEAR) / 2], wire, slants);
        for (const z of [NEAR, FAR]) into.box([0, y, z], [1, thick, thick], wire, slants);
      };
    along(HIGH, 0.007);
    for (const y of [LOW, 0.62, 0.72, 0.82]) along(y, rod);
    for (let i = 0; i <= 6; i++)
      for (const side of [-1, 1])
        into.box([side, (LOW + HIGH) / 2, NEAR + ((FAR - NEAR) * i) / 6], [rod * 4, (HIGH - LOW) / 2, rod], wire, slants);
    for (let i = -2; i <= 2; i++) {
      for (const z of [NEAR, FAR]) into.box([i / 3, (LOW + HIGH) / 2, z], [rod * 4, (HIGH - LOW) / 2, rod], wire, slants);
      into.box([i / 3, LOW, (NEAR + FAR) / 2], [rod * 4, rod, (FAR - NEAR) / 2], wire, slants);
    }
    for (const side of [-1, 1]) {
      into.box([side * 0.24, 0.98, 0.05], [0.009, 0.04, 0.05], wire); // up to the bar
      into.box([side * 0.24, 0.33, 0.1], [0.011, 0.2, 0.011], wire, ([x, y, z]) => [x, y, z + (0.53 - y) * 0.12]);
      into.box([side * 0.215, 0.14, 0.48], [0.011, 0.011, 0.36], wire);
      for (const z of [0.16, 0.8]) into.box([side * 0.215, 0.06, z], [0.012, 0.06, 0.055], of.strap);
    }
    into.box([0, 1.02, 0], [0.265, 0.014, 0.014], bar);
    goods.forEach((colour, i) =>
      into.box([(i % 2 ? 1 : -1) * 0.08, 0.57 + 0.03 * i, 0.3 + 0.14 * i], [0.07, 0.07 + 0.02 * (i % 3), 0.055], colour),
    );
  },
};

const INSTRUMENTS = { fiddle, fiddleBow };

/** The kinds there are. */
export const PASTIME_THINGS = Object.freeze([...Object.keys(MAKERS), ...Object.keys(INSTRUMENTS)]);

/**
 * @param {string} kind One of `PASTIME_THINGS`. @param {number[][]} [colours] One form for each row, in place of `THING_COLOURS`.
 * @param {Partial<typeof THING_PARTS>} [parts] Other colours for its paper, screen, straps, food.
 * @returns {BufferGeometry[]} With `position`, `normal` and `color`; about 40 to 600 triangles for everyday objects, 1204 for a violin.
 */
export function pastimeThing(kind, colours = THING_COLOURS[kind], parts = {}) {
  const instrument = INSTRUMENTS[kind];
  if (instrument)
    return colours.map(([wood]) => {
      const into = new GB();
      instrument(into, { wood, detail: 1 });
      return into.build(false);
    });
  const make = MAKERS[kind];
  if (!make) throw new RangeError(`There is no thing "${kind}"; there are ${PASTIME_THINGS.join(', ')}`);
  const of = { ...THING_PARTS, ...parts };
  return colours.map(row => {
    const into = sink();
    make(into, row, of);
    return into.geometry();
  });
}
