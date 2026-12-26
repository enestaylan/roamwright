/**
 * Curved roofs: the round roof of a barn or a boathouse with its ribs, closed at both ends; and a net of gilt strands with a stone at each crossing,
 * hung under a vault. Each runs along its joint's front, its springing at the joint's height, and is built into a house's site (`houseKit.site`).
 * Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { hollowWalls } from 'roamwright/geometry/towns/stonework-parts.js';
 * import { barrelRoof, vaultNet } from 'roamwright/geometry/towns/vault-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { top } = hollowWalls(into, { wide: 14, deep: 20, high: 5, doorWide: 4, doorHigh: 3.6 });
 * barrelRoof(into, { at: top.at, fits: top, rise: 5, ribs: 6 });
 * vaultNet(into, { ahead: 30, wide: 10, rise: 3, long: 24 });
 * ```
 *
 * @level part
 * @need a round roof for a barn or a boathouse, a net of strands and stones under a vault
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/**
 * A roof that is half a round, or flatter or steeper as it is told, over the walls it stands on; closed by a wall at each end unless it is told open.
 * Its joints: `front`, the foot of its front end wall, and `ties`, the middle of each rib's span at the springing, where a tie beam or a perch goes.
 */
export const barrelRoof = placedPart(
  'barrelRoof',
  {
    wide: [null, 0.5, 200, 'm'], // the walls under it, across; null, what it stands on
    deep: [null, 0.5, 400, 'm'],
    rise: [4, 0.2, 100, 'm'],
    over: [0.7, 0, 20, 'm'], // how far it reaches past the walls at its sides
    eave: [1.2, 0, 20, 'm'], // and at its ends
    sides: [24, 4, 96], // facets of its curve
    ribs: [0, 0, 100], // how many bear it within, the first and the last at its ends; 0, none are seen
    rib: [0.31, 0.02, 3, 'm'],
    open: [false], // no walls at its ends
    roof: [null],
    wall: [null], // of its ends; null, the timber's
    inside: [null], // its underside
    wood: [null], // the ribs'
    vary: [0.17, 0, 1],
    stuff: ['roof'],
    ribStuff: ['wood'],
  },
  (into, own) => {
    const { fits, rise, over, eave, sides, ribs, rib } = own,
      wide = own.wide ?? fits?.wide ?? 8,
      deep = own.deep ?? fits?.deep ?? wide,
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      roof = own.roof === null ? (into.house.rc ?? wood) : paint(into, own.roof),
      wall = own.wall === null ? wood : paint(into, own.wall),
      inside = own.inside === null ? wood : paint(into, own.inside),
      half = wide / 2 + over,
      arc = share => [-half * Math.cos(Math.PI * share), rise * Math.sin(Math.PI * share)],
      ribsAt = Array.from({ length: ribs }, (_, i) => (ribs > 1 ? i / (ribs - 1) - 0.5 : 0) * deep);
    inFrame(into, own, () => {
      sampleSurface(
        into[own.stuff],
        sides,
        1,
        (s, t) => [...arc(s), (0.5 - t) * (deep + eave * 2)],
        () => shaded(roof, own.vary, chance),
        { back: inside, flip: true },
      );
      if (!own.open)
        for (const end of [1, -1])
          sampleSurface(
            into[own.stuff],
            sides,
            1,
            (s, t) => {
              const [x, y] = arc(s);
              return [x, y * t, (end * deep) / 2];
            },
            wall,
            { back: inside, flip: end > 0 },
          );
      for (const z of ribsAt)
        for (let j = 0; j < sides / 2; j++)
          stick(into[own.ribStuff], [...arc((j * 2) / sides), z], [...arc((j * 2 + 2) / sides), z], rib, wood, into.shapes.box);
    });
    return {
      front: uprightJoint(own, [0, 0, deep / 2], { wide, deep: rise }),
      ties: ribsAt.map(z => uprightJoint(own, [0, 0, z], { wide })),
    };
  },
);

/** A net under a barrel vault: strands across it and along it, each length hanging a little between its knots, and a clear stone under every knot. */
export const vaultNet = placedPart(
  'vaultNet',
  {
    wide: [12, 0.5, 200, 'm'], // across, at its springing
    rise: [3.5, 0.1, 100, 'm'],
    long: [30, 0.5, 400, 'm'],
    along: [15, 1, 400], // meshes from one end to the other
    across: [16, 2, 200], // and from side to side
    sag: [0.19, 0, 4, 'm'],
    strand: [0.035, 0.002, 1, 'm'],
    drop: [0.16, 0, 4, 'm'], // how long a stone is, 0 for none
    iron: [0xba9254], // the strands'
    glow: [0xf2ecd2], // the stones'
    stuff: ['trim'],
    glowStuff: [null], // the builder its stones go into, a room's `flame` for one; null, the strands'
  },
  (into, own) => {
    const { wide, rise, long, along, across, sag, strand, drop, stuff } = own,
      iron = paint(into, own.iron),
      glow = paint(into, own.glow),
      { box, pyr } = into.shapes,
      knot = (i, j) => {
        const a = (j * Math.PI) / across;
        return [(wide / 2) * Math.cos(a), rise * Math.sin(a), (i / along - 0.5) * long];
      };
    inFrame(into, own, () => {
      for (let i = 0; i <= along; i++)
        for (let j = 0; j <= across; j++) {
          const at = knot(i, j);
          if (j < across) stick(into[stuff], at, knot(i, j + 1), strand, iron, box);
          if (i < along) {
            const next = knot(i + 1, j),
              low = [at[0], at[1] - sag, (at[2] + next[2]) / 2];
            stick(into[stuff], at, low, strand * 0.7, iron, box);
            stick(into[stuff], low, next, strand * 0.7, iron, box);
          }
          if (drop) into[own.glowStuff ?? stuff].add(pyr, glow, TRS(...at, drop * 0.62, -drop, drop * 0.62));
        }
    });
    return {};
  },
);
