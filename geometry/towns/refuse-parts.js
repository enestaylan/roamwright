/**
 * What a street throws out: a heap of household rubbish under a wall, with what is still to be known in it. Boards off broken crates, rags, pots
 * in pieces and the peelings of a kitchen lie over one another on a bed of trodden muck. A part of a recipe, as those of rough-parts.js, where
 * `spoil` is earth and stones dug out of the ground. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { refuseHeap } from 'roamwright/geometry/towns/refuse-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * refuseHeap(into, { ahead: 2, wide: 3.4, deep: 2, high: 0.6, rags: 9, cloths: [0x6b5a48, 0x7d4a38] });
 * ```
 *
 * @level part
 * @need a heap of rubbish in an alley, behind a kitchen or under a window
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { heapedCloth } from '../props/cloth-parts.js';
import { timber } from '../props/timber.js';
import { sherds } from '../props/ware-parts.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

const GOLDEN = 2.4, // radians from one thing thrown down to the next, so that no side of the heap stays bare
  UP = new Vector3(0, 1, 0);

// A stretch of a broken crate: boards side by side, some snapped short, on the two battens they were nailed to. It lies on its back, along x.
function crateSide(builder, { long, thick, colors, chance }) {
  const broad = long * 0.17,
    count = 3 + Math.floor(chance() * 2),
    reach = (count * broad * 1.12) / 2;
  for (const end of [-1, 1])
    timber(builder, [end * long * 0.3, 0, -reach], [end * long * 0.3, 0, reach], { wide: thick * 2.2, thick, across: [1, 0, 0] }, colors());
  for (let i = 0; i < count; i++) {
    const z = (i - (count - 1) / 2) * broad * 1.12,
      snapped = chance() < 0.45 ? 0.45 + 0.4 * chance() : 1;
    timber(
      builder,
      [-long / 2, thick, z],
      [-long / 2 + long * snapped, thick * (snapped < 1 ? 0.6 : 1), z + (chance() - 0.5) * 0.03],
      { wide: broad, thick, across: [0, 0, 1] },
      colors(),
    );
  }
}

// A peeling or an outer leaf: a strip that has curled along its length as it dried.
function peeling(builder, long, curl, color) {
  const round = curl / 2;
  sampleSurface(
    builder,
    1,
    5,
    (u, v) => {
      const angle = (v - 0.5) * curl,
        broad = Math.sin(Math.PI * (0.12 + 0.76 * v)) * long * 0.21;
      return [(u - 0.5) * broad * 2, ((1 - Math.cos(angle)) * long) / curl, (Math.sin(angle) * long) / (2 * Math.max(round, 0.3))];
    },
    color,
    { back: color.map(value => value * 0.7) },
  );
}

/**
 * A heap of rubbish, round or longer than it is deep, its foot run out over the ground. Its joints: `top`, at the height of its middle,
 * and `back`, its whole bed, for what is strewn over it: that joint `rises(x, z)`.
 */
export const refuseHeap = placedPart(
  'refuseHeap',
  {
    wide: [4, 0.4, 60, 'm'],
    deep: [null, 0.4, 60, 'm'], // null, as `wide`
    high: [0.6, 0.02, 12, 'm'],
    full: [2.4, 1, 12], // how it falls to its edge: 1 is a cone, 2.4 a low dome, more is level on top
    boards: [30, 0, 2000],
    board: [1, 0.1, 6, 'm'], // the longest
    crates: [5, 0, 400], // sides of broken crates
    rags: [14, 0, 1000],
    rag: [0.7, 0.1, 6, 'm'], // the largest
    pots: [6, 0, 400], // broken ones, each with its pieces about it
    pot: [0.34, 0.05, 3, 'm'], // how wide the largest was
    peelings: [160, 0, 6000],
    peel: [0.16, 0.02, 1, 'm'], // the longest
    muck: [0x6b5638],
    wood: [null],
    cloths: [[0x6f604c, 0x5a4a45, 0x7a4b3a, 0x4d5358]],
    clays: [[0x8f5a40, 0xa08a6a, 0x5f4a3c]],
    peels: [[0x8a7a3e, 0x6d6b35, 0xa4824a, 0x7a4a33]],
    vary: [0.22, 0, 1],
    stuff: ['rubble'], // the kit's builder its bed goes into, drawn as earth and not as a wall
    solid: [false],
  },
  (into, own) => {
    const { wide, high, full, vary, seed } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(seed),
      wood = woodOf(into, own.wood),
      muck = paint(into, own.muck),
      peels = own.peels.map(color => paint(into, color)),
      // what was tipped here lies in lumps
      lumps = (x, z) => 0.09 * Math.sin(x * 4.3 + seed) * Math.cos(z * 3.7 + seed * 1.3) + 0.045 * Math.sin(x * 9.7 + z * 7.9),
      rises = (x, z) => {
        const off = Math.min(1, Math.hypot((2 * x) / wide, (2 * z) / deep));
        return high * (1 - off ** full) + lumps(x, z) * Math.min(1, 4 * (1 - off)) * Math.min(1, high * 2);
      };
    // the frame of a thing that lies on the heap as it slopes there, turned and a little tipped, `sunk` into what is under it
    function lying(i, spreadTo, sunk, askew) {
      const angle = i * GOLDEN + 0.7 * chance(),
        off = Math.sqrt((i % 11) / 11 + chance() / 11) * spreadTo,
        [x, z] = [(Math.sin(angle) * off * wide) / 2, (Math.cos(angle) * off * deep) / 2],
        slope = new Vector3(rises(x - 0.15, z) - rises(x + 0.15, z), 0.3, rises(x, z - 0.15) - rises(x, z + 0.15)).normalize();
      slope.x += (chance() - 0.5) * askew;
      slope.z += (chance() - 0.5) * askew;
      const turned = new Matrix4().makeRotationY(chance() * TAU),
        up = slope.normalize(),
        right = new Vector3().crossVectors(UP, up);
      const lean =
        right.lengthSq() > 1e-8 ? new Matrix4().makeRotationAxis(right.normalize(), Math.acos(Math.min(1, up.y))) : new Matrix4();
      return new Matrix4()
        .makeTranslation(x, rises(x, z) - sunk, z)
        .multiply(lean)
        .multiply(turned);
    }
    // each written in its own frame, within the heap's
    const laid = (frame, write) => {
      const at = own.at ? own.at.clone().multiply(frame) : frame;
      inFrame(into, { at, bone: own.bone }, write);
    };
    inFrame(into, own, () =>
      into[own.stuff].addUncut(() =>
        sampleSurface(
          into[own.stuff],
          36,
          10,
          (u, v) => {
            const angle = -u * TAU,
              off = Math.max(0.004, 1 - v),
              ragged =
                1 + 0.08 * Math.sin(angle * 3 + seed) + 0.06 * Math.sin(angle * 7 + seed * 2) + 0.04 * Math.sin(angle * 13 + seed * 3),
              [x, z] = [(Math.sin(angle) * off * wide) / 2, (Math.cos(angle) * off * deep) / 2];
            return [x * ragged, rises(x, z) - (v ? 0 : 0.12), z * ragged];
          },
          (u, v) => {
            const tone = 0.86 + 0.16 * Math.sin(u * 41 + v * 13 + seed) + 0.1 * Math.sin(u * 97 - v * 31);
            return muck.map(value => value * tone);
          },
        ),
      ),
    );
    const boardTone = () => shaded(wood, vary, chance);
    for (let i = 0; i < own.crates; i++)
      laid(lying(i, 0.72, 0.02, 0.5), () =>
        crateSide(into.wood, { long: own.board * (0.5 + 0.3 * chance()), thick: 0.018, colors: boardTone, chance }),
      );
    for (let i = 0; i < own.boards; i++)
      laid(lying(i, 0.9, 0.01, 0.75), () => {
        const long = own.board * (0.3 + 0.7 * chance());
        timber(
          into.wood,
          [-long / 2, 0, 0],
          [long / 2, 0, 0],
          { wide: 0.05 + 0.1 * chance(), thick: 0.016 + 0.02 * chance(), across: [0, 0, 1] },
          boardTone(),
        );
      });
    for (let i = 0; i < own.rags; i++) {
      const across = own.rag * (0.4 + 0.6 * chance()),
        frame = lying(i, 0.82, 0.03, 0.3);
      heapedCloth(into, {
        at: own.at ? own.at.clone().multiply(frame) : frame,
        ...{ bone: own.bone, seed: seed + i, detail: Math.max(1, own.detail) },
        ...{ wide: across, deep: across * (0.45 + 0.4 * chance()), high: 0.05 + 0.09 * chance() },
        cloth: own.cloths[Math.floor(chance() * own.cloths.length)],
      });
    }
    for (let i = 0; i < own.pots; i++) {
      const frame = lying(i + 3, 0.78, 0.03, 0.4);
      sherds(into, {
        at: own.at ? own.at.clone().multiply(frame) : frame,
        ...{ bone: own.bone, seed: seed + i, stain: 0, left: 0.25 + 0.4 * chance(), count: 4 },
        ...{ wide: own.pot * (0.55 + 0.45 * chance()), flung: own.pot * 1.7, color: own.clays[i % own.clays.length] },
      });
    }
    for (let i = 0; i < own.peelings; i++)
      laid(lying(i, 0.95, -0.004, 0.8), () =>
        peeling(into.cloth, own.peel * (0.35 + 0.65 * chance()), 0.6 + 2 * chance(), shaded(peels[i % peels.length], vary, chance)),
      );
    return {
      top: uprightJoint(own, [0, high, 0], { wide: wide * 0.5, deep: deep * 0.5 }),
      back: { ...uprightJoint(own, [0, 0, 0], { wide: wide * 0.85, deep: deep * 0.85 }), rises },
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide: wide * 0.7, deep: deep * 0.7 })] : [],
    };
  },
);
