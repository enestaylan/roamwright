/**
 * What is cut, scratched or painted on a wall: rows of signs that nobody can read any more, a drawing told as its strokes, the print of a hand; and
 * the moss that grows there, the soot over an opening that smoke came out of and the runoff under a ledge or out of a joint.
 * Each lies on a wall's face, its front to +z, and is a thin layer of flat strokes. It is built into a house's site (`houseKit.site`).
 * Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 * import { handPrint, mossPatches, signRows, wallDrawing, wallSoot, wallStains } from 'roamwright/geometry/towns/wall-marks.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { front } = wallMass(into, { wide: 3, deep: 0.6, high: 2 });
 * signRows(into, { at: front.at, up: 1.1, columns: 9, rows: 3 });
 * const boat = [[[-0.5, 0.2], [-0.3, 0], [0.3, 0], [0.5, 0.2]], [[0, 0], [0, 0.7]]]; // a hull and its mast
 * wallDrawing(into, { at: front.at, up: 0.2, lines: boat, color: 0x7a2c1e });
 * handPrint(into, { at: front.at, aside: 1.2, up: 0.9 });
 * mossPatches(into, { at: front.at, fits: front, high: 2, count: 5 });
 * mossPatches(into, { aside: 6, ahead: 2, round: 2, wide: 12.5, high: 7, count: 20 }); // all round a tower of 2 m
 * wallSoot(into, { at: front.at, up: 1, high: 1, coats: 3 }); // over a window that burned
 * wallStains(into, { at: front.at, up: 1.8, columns: [-0.8, 0.8], wide: 1, strips: 5, ragged: 0.2 }); // out of a joint that weeps
 * ```
 *
 * @level part
 * @need carved writing, a painted sign, a scrawl, moss, soot or runoff on a wall
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, defaultUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { facePut } from './house-kit-frame.js';
import { kitSmudge, kitSoot, kitStain } from './house-kit-marks.js';
import { shaded } from './stonework-parts.js';

const ON_FACE = facePut(0, 0, 0);
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // from one cushion of moss to the next, so that they lie all round
const shapesOf = into => into.shapes ?? defaultUnitShapes(); // a bare table of builders has none of its own

const MARK = {
  thick: [0.03, 0.002, 2, 'm'], // how broad a stroke is
  out: [0.01, 0.001, 0.5, 'm'], // how far it stands out of the wall: just clear of it
  color: [0x4a382b],
  vary: [0, 0, 1],
  stuff: ['stone'],
  flat: [false], // paint or chalk: the face alone, a fifth of a cut one's triangles
};

// One stroke on a face, from one point to another; a face of a box that has none at its back, for nobody sees that.
function stroke(builder, { boxF, quad }, [ax, ay], [bx, by], { thick, out, flat }, color) {
  const long = Math.hypot(bx - ax, by - ay),
    lean = Math.atan2(ax - bx, by - ay);
  if (flat) builder.add(quad, color, TRS(ax, ay, out, thick, long, 1, 0, 0, lean));
  else builder.add(boxF, color, TRS(ax, ay, out / 2, thick, long, out, 0, 0, lean));
}

/** Rows of carved signs, `columns` by `rows`, their middle over the joint and the lowest at it: each an upright and a bar, none quite as the next. */
export const signRows = placedPart(
  'signRows',
  {
    columns: [11, 1, 400],
    rows: [5, 1, 200],
    apart: [0.22, 0.01, 10, 'm'], // from one sign to the next
    line: [0.25, 0.01, 10, 'm'], // from one row to the next
    tall: [0.14, 0.005, 8, 'm'], // one sign
    slant: [0.6, 0, 1.5, 'rad'], // how far a stroke may lean
    worn: [0, 0, 1], // the share that is gone
    narrows: [0, 0, 1], // how much shorter the topmost row is than the lowest, a share: on a gable or an obelisk
    ...MARK,
  },
  (into, own) => {
    const { columns, rows, apart, line, tall, slant, worn, narrows, stuff } = own,
      chance = mulberry32(own.seed),
      color = paint(into, own.color),
      lean = () => (chance() - 0.5) * 2 * slant;
    inFrame(into, own, () => {
      for (let row = 0; row < rows; row++) {
        const signs = Math.max(1, Math.round(columns * (1 - (narrows * row) / Math.max(1, rows - 1))));
        for (let i = 0; i < signs; i++) {
          const x = (i - (signs - 1) / 2) * apart,
            y = row * line,
            gone = chance() < worn,
            up = lean(),
            across = lean() * 0.8,
            tone = shaded(color, own.vary, chance),
            half = tall * 0.43;
          if (gone) continue;
          stroke(into[stuff], shapesOf(into), [x, y], [x - Math.sin(up) * tall, y + Math.cos(up) * tall], own, tone);
          stroke(
            into[stuff],
            shapesOf(into),
            [x - Math.cos(across) * half, y + tall * 0.6 - Math.sin(across) * half],
            [x + Math.cos(across) * half, y + tall * 0.6 + Math.sin(across) * half],
            own,
            tone,
          );
        }
      }
    });
    return {};
  },
);

/** A drawing told as its `lines`, each a list of points `[across, up]` in metres from the joint, joined by strokes; `round` adds circles `[across, up, radius]`. */
export const wallDrawing = placedPart(
  'wallDrawing',
  {
    lines: [
      [
        [
          [-0.2, 0],
          [0.2, 0.4],
        ],
      ],
    ],
    round: [[]],
    sides: [12, 3, 64], // of a circle
    size: [1, 0.01, 100, 'times'],
    ...MARK,
  },
  (into, own) => {
    const { lines, round, sides, size, side, stuff } = own,
      chance = mulberry32(own.seed),
      color = paint(into, own.color),
      circles = round.map(([x, y, radius]) =>
        Array.from({ length: sides + 1 }, (_, i) => [
          x + Math.sin((i / sides) * Math.PI * 2) * radius,
          y + Math.cos((i / sides) * Math.PI * 2) * radius,
        ]),
      ),
      placed = ([x, y]) => [x * size * side, y * size];
    inFrame(into, own, () => {
      for (const line of [...lines, ...circles])
        for (let i = 1; i < line.length; i++)
          stroke(into[stuff], shapesOf(into), placed(line[i - 1]), placed(line[i]), own, shaded(color, own.vary, chance));
    });
    return {};
  },
);

/** The print of an open hand, its wrist at the joint: a palm and five fingers. The other of a pair is the other hand. */
export const handPrint = placedPart('handPrint', { ...MARK, tall: [0.2, 0.02, 10, 'm'], color: [0x7a2c1e] }, (into, own) => {
  const { tall, side, out, stuff } = own,
    color = shaded(paint(into, own.color), own.vary, mulberry32(own.seed)),
    finger = { thick: tall * 0.09, out, flat: own.flat };
  inFrame(into, own, () => {
    stroke(into[stuff], shapesOf(into), [0, 0], [0, tall * 0.48], { ...finger, thick: tall * 0.42 }, color);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * tall * 0.115 * side,
        long = tall * [0.36, 0.46, 0.5, 0.42][i];
      stroke(into[stuff], shapesOf(into), [x, tall * 0.48], [x * 1.35, tall * 0.48 + long], finger, color);
    }
    stroke(into[stuff], shapesOf(into), [-tall * 0.18 * side, tall * 0.18], [-tall * 0.42 * side, tall * 0.44], finger, color);
  });
  return {};
});

// One cushion of moss, a metre across and one thick: a low cap whose edge is in the wall, no two of its nine points as far out. Its light is that of a
// rounded thing, though it has nine faces.
let cushion = null;
function cushionShape() {
  if (cushion) return cushion;
  const points = [],
    normals = [],
    rim = Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2,
        far = 0.42 + 0.08 * Math.sin(i * 2.4);
      return [Math.cos(angle) * far, Math.sin(angle) * far];
    });
  for (const [i, [x, y]] of rim.entries()) {
    const [nextX, nextY] = rim[(i + 1) % rim.length];
    points.push(0, 0, 1, x, y, -0.4, nextX, nextY, -0.4);
    normals.push(0, 0, 1, x, y, 0.75, nextX, nextY, 0.75);
  }
  cushion = new THREE.BufferGeometry();
  cushion.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  cushion.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  cushion.normalizeNormals();
  return cushion;
}

/**
 * Moss on a wall: cushions of it in patches, thick at the foot where the damp is and ever fewer on the way up. It lies on a wall's front, its foot at
 * the joint, or all round a round one (`round` its radius, `wide` how far round it goes).
 */
export const mossPatches = placedPart(
  'mossPatches',
  {
    wide: [null, 0.1, 400, 'm'], // null, as the wall it lies on
    high: [6, 0.1, 200, 'm'], // the highest patch
    count: [9, 0, 2000], // patches
    size: [0.9, 0.05, 20, 'm'], // the broadest
    cushions: [7, 1, 60], // in each
    round: [null, 0.1, 400, 'm'], // the radius of the round wall it lies on, the joint on its face; null, a flat one
    foot: [0.6, 0, 1], // the share of them in the lowest fifth
    out: [0.05, 0.004, 1, 'm'], // how thick
    colors: [[0x3c4a30, 0x46523a, 0x34402c]],
    vary: [0.12, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { high, count, size, cushions, out, fits } = own,
      wide = own.wide ?? fits?.wide ?? 4,
      chance = mulberry32(own.seed),
      tones = own.colors.map(color => paint(into, color)),
      // out from the joint along the wall, bent round it where it is round
      onWall = (x, y, across, tall, roll) => {
        const bend = own.round ? x / own.round : 0;
        return own.round
          ? TRS(Math.sin(bend) * own.round, y, (Math.cos(bend) - 1) * own.round, across, tall, out, bend, 0, roll)
          : TRS(x, y, 0, across, tall, out, 0, 0, roll);
      };
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const broad = size * (0.45 + 0.55 * chance()),
          x = (chance() - 0.5) * Math.max(0, wide - broad),
          y = high * (chance() < own.foot ? 0.2 * chance() : chance()),
          tone = tones[Math.floor(chance() * tones.length)];
        for (let k = 0; k < cushions; k++) {
          // most of them about its middle, the last far down the wall, as moss follows the wet
          const from = Math.sqrt(k / cushions),
            turn = k * GOLDEN,
            across = broad * (0.5 - 0.3 * from) * (0.7 + 0.6 * chance());
          into[own.stuff].add(
            cushionShape(),
            shaded(tone, own.vary, chance),
            onWall(
              x + Math.cos(turn) * from * broad * 0.36,
              y + Math.sin(turn) * from * broad * 0.6,
              across,
              across * (0.8 + 0.6 * chance()),
              chance() * 6,
            ),
          );
        }
      }
    });
    return {};
  },
);

/**
 * The black that smoke has left on a wall over its openings: `columns` of soot from a height up, each its own height and pattern, dark over the
 * opening and gone at its head. The kit's stain material draws it over whatever the wall is made of.
 */
export const wallSoot = placedPart(
  'wallSoot',
  {
    columns: [[0]],
    wide: [1.6, 0.05, 40, 'm'],
    high: [3, 0.05, 60, 'm'], // how far it climbs
    uneven: [0.4, 0, 1],
    smudge: [0.5, 0, 1], // how much of its height is black all over, before it parts into streaks
    coats: [1, 1, 8], // how often the smoke has lain on it: 1 a small fire's, 4 a room's that burned out
  },
  (into, own) => {
    const { columns, wide, smudge } = own,
      chance = mulberry32(own.seed);
    inFrame(into, own, () => {
      for (const u of columns) {
        const height = own.high * (1 - own.uneven * chance());
        for (let coat = 0; coat < own.coats; coat++) {
          kitSoot(into.kit, ON_FACE, { u, bottom: 0, width: wide * (0.85 + 0.3 * chance()), height, seed: chance() });
          if (smudge) kitSmudge(into.kit, ON_FACE, { u, bottom: 0, width: wide * 0.8, height: height * smudge });
        }
      }
    });
    return {};
  },
);

/** Runoff down a wall from its ledges: `columns` of stains under a height, each its own length and pattern. */
export const wallStains = placedPart(
  'wallStains',
  {
    columns: [[0]],
    wide: [0.7, 0.05, 40, 'm'],
    long: [1.4, 0.05, 60, 'm'],
    uneven: [0.5, 0, 1],
    strips: [1, 1, 12], // side by side in each stain: more, for what weeps out of a joint here and there and not from the length of a ledge
    ragged: [0, 0, 1], // how far down some of them begin, a share of its length
  },
  (into, own) => {
    const chance = mulberry32(own.seed);
    inFrame(into, own, () => {
      const { wide, long, strips, ragged, uneven } = own,
        run = (u, top, width, height) => kitStain(into.kit, ON_FACE, { u, top, width, height, seed: chance() });
      for (const u of own.columns) {
        if (strips === 1) run(u, 0, wide, long * (1 - uneven * chance()));
        else
          for (let i = 0; i < strips; i++) {
            const outer = Math.abs((2 * i) / (strips - 1) - 1), // the middle of it begins highest and runs furthest
              top = ragged * long * 0.25 * (outer + chance());
            run(
              u + ((i + 0.5) / strips - 0.5) * wide,
              -top,
              (wide / strips) * (0.7 + 0.9 * chance()),
              (long - top) * (1 - uneven * 0.5 * (outer + chance())),
            );
          }
      }
    });
    return {};
  },
);
