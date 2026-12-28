/**
 * A crag of bedded rock that stands by itself: a tor, a sea stack, a stretch of cliff with ground all round it. The kinds `crag` and `rockFace`
 * (rock-kinds.js) are made with it.
 *
 * ```js
 * const { front, top } = crag(into, { wide: 14, high: 7, beds: 6, dip: 0.2, stone: 0x8f8a80 });
 * splitCrag(into, { wide: 18, high: 8, cracks: 10, cut: 1.2 }); // a steep face with long fissures
 * ```
 *
 * @level part
 * @need a tor, a stack or a stretch of cliff that stands by itself
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { carvedOutcrop } from '../land/carved-outcrop.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { beddedCrag } from '../stones/bedded-crag.js';
import { C } from '../builder/primitives.js';
import { standAt, underOf, within, withinRock } from './craft.js';
import { stone as looseStone } from './rock-parts.js';
import { writeShared } from './shared-corners.js';

const FRONT = Math.PI / 2, // the bearing of +z
  PLACES = 8, // round its foot, where something may lean on it
  REACH = 0.94; // how far out of half its breadth its foot stands, about

// How high its skin reaches over one place, in its own frame.
function topOf({ corners, triangles }, x, z) {
  let top = -Infinity;
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [corners[triangles[i]], corners[triangles[i + 1]], corners[triangles[i + 2]]],
      [ax, az] = [a[0] - x, a[2] - z],
      [bx, bz] = [b[0] - x, b[2] - z],
      [cx, cz] = [c[0] - x, c[2] - z],
      [ofA, ofB, ofC] = [bx * cz - cx * bz, cx * az - ax * cz, ax * bz - bx * az], // each corner's share of that place
      all = ofA + ofB + ofC;
    if (all === 0 || ofA * all < 0 || ofB * all < 0 || ofC * all < 0) continue;
    top = Math.max(top, (a[1] * ofA + b[1] * ofB + c[1] * ofC) / all);
  }
  return top;
}

/** A crag, its long side along x. Joints: `front`, before its foot, looking out; `foot`, places round it, each looking out; `top`. */
export const crag = definePart(
  'crag',
  {
    wide: [10, 0.5, 400, 'm'],
    deep: [null, 0.5, 400, 'm'], // three quarters of that, if not said
    high: [4, 0.2, 200, 'm'],
    beds: [8, 2, 20],
    uneven: [0.7, 0, 1], // how unlike one another its beds are in thickness
    banded: [0.12, 0, 0.6], // and in brightness
    step: [0.02, 0, 0.3], // how far each bed stands back from the one under it, a share of its breadth
    dip: [0.1, -0.6, 0.6], // how steeply its beds lie, metres for a metre along it
    undercut: [0.6, 0, 1], // how likely a thin bed of it has worn back under a hard one
    rubble: [24, 0, 200], // stones that lie on its ledges, where it has any
    sunk: [0.5, 0, 40, 'm'], // how far it goes on under the ground
    stone: [0x8a8173],
    mottled: [0.04, 0, 0.5],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it. Level if not said
  },
  (into, own) => {
    const { wide, high, step, rubble, stone, mottled, groundAt, detail, seed } = own,
      deep = own.deep ?? wide * 0.75,
      chance = mulberry32(seed ^ 0x51),
      rock = beddedCrag({ ...own, deep }),
      frame = own.at ?? new Matrix4(),
      { y } = new Vector3().setFromMatrixPosition(frame),
      ground = groundAt ?? (() => y);
    within(into, 'rock', own, builder => writeShared(builder, rock.corners, rock.triangles, C(stone, mottled, chance)));
    if (!detail && rock.ledges.length)
      for (let i = 0; i < rubble; i++) {
        const { x, z, room, out } = rock.ledges[i % rock.ledges.length],
          along = (chance() - 0.5) * room * 1.6,
          far = Math.hypot(...out) || 1,
          [px, pz] = [x + (out[1] / far) * along, z - (out[0] / far) * along],
          up = topOf(rock, px, pz);
        if (up > high * 0.12)
          looseStone(into, {
            at: standAt(own, [px, up, pz]).at,
            bone: own.bone,
            wide: lerp(0.12, 0.6, chance() ** 2.4),
            made: 'broken',
            stone,
            detail: 1,
            seed: seed + i,
          });
      }
    // on the ground beside the crag, looking away from it
    const beside = bearing => {
      const spot = new Vector3((Math.cos(bearing) * REACH * wide) / 2, 0, (Math.sin(bearing) * REACH * deep) / 2).applyMatrix4(frame),
        turned = new Matrix4().extractRotation(frame).setPosition(spot.x, ground(spot.x, spot.z), spot.z);
      return standAt({ at: turned, bone: own.bone }, [0, 0, 0], (wide / PLACES) * 2, 1, { turn: Math.PI / 2 - bearing });
    };
    return {
      front: beside(FRONT),
      foot: Array.from({ length: PLACES }, (_, i) => beside((i / PLACES) * TAU)),
      top: {
        ...standAt(own, [0, high * 0.93, 0], wide * lerp(0.42, 0.25, step / 0.3), deep * lerp(0.42, 0.25, step / 0.3)),
        rises: (x, z) => topOf(rock, x, z) - high * 0.93, // its beds dip, and are not level there
      },
    };
  },
);

/**
 * A cliff with vertical fissures in its face, toward +z. The foot follows the ground even on a steep slope.
 * Joint: `foot`, in front of the middle of the face at ground level.
 */
export const splitCrag = definePart(
  'splitCrag',
  {
    wide: [18, 1, 400, 'm'],
    deep: [7, 1, 400, 'm'],
    high: [9, 1, 200, 'm'],
    cracks: [10, 0, 100],
    breadth: [0.018, 0.001, 0.5], // radius of a crack, as a share of half the cliff's width
    cut: [1, 0, 8, 'm'],
    stone: [0x807d76],
    columns: [140, 8, 512],
    rows: [52, 4, 256],
    groundAt: [null],
    random: [null], // a shared stream if several faces belong together
    noise: [null], // smooth noise (x, y, grain) in [0,1]
    grain: [null], // seed for the grain alone
  },
  (into, own) => {
    const { wide, deep, high, cracks, breadth, cut, columns, rows, seed, grain } = own,
      ground = underOf(own),
      noise = own.noise ?? createNoise(seed).vnoise,
      random = own.random ?? mulberry32(seed),
      spacing = 1.82 / Math.max(1, cracks),
      marks = Array.from({ length: cracks }, (_, i) => [
        -0.9 + i * spacing + (random() - 0.5) * Math.min(0.06, spacing * 0.5),
        (random() - 0.5) * 0.4,
        breadth,
        0.5 + random() * 0.4,
        -1,
        (random() - 0.5) * 0.3,
      ]);
    withinRock(into, own, builder =>
      carvedOutcrop(builder, {
        width: wide,
        depth: deep,
        height: high,
        columns,
        rows,
        ground,
        colour: C(own.stone),
        noise: (x, y) => noise(x, y, grain ?? seed),
        reliefs: [{ x: 0, y: high / 2, width: wide / 2, height: high * 0.55, depth: cut, marks }],
      }),
    );
    return { foot: standAt(own, [0, ground(0, deep / 2), deep / 2], wide, deep) };
  },
);
