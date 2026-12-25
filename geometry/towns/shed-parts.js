/**
 * The roof of a shed, a smithy, a barn or a hall that is open to its rafters: two slopes of boards on their beams, seen from beneath as well as from
 * above. It runs along its joint's front, its springing at the joint's height, and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { beamRoof } from 'roamwright/geometry/towns/shed-parts.js';
 * import { post } from 'roamwright/geometry/towns/woodwork-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * post(into, { aside: 4, pair: true, row: 3, gap: 4, rowAlong: 'ahead', wide: 0.4, high: 3.6, sunk: 0.4 });
 * beamRoof(into, { up: 3.6, wide: 8, deep: 8, rise: 2.4, rafters: 5, ties: 3, boards: 7 });
 * ```
 *
 * @level part
 * @need a roof of boards over an open shed or a hall with no ceiling, its rafters seen from within
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/**
 * Two slopes on a ridge beam, wall plates, pairs of rafters and beams that tie them. Its joints: `ridge`, on its top; `front`, the foot of its
 * gable; and `ties`, the middle of each beam across.
 */
export const beamRoof = placedPart(
  'beamRoof',
  {
    wide: [null, 0.5, 200, 'm'], // from wall to wall; null, what it stands on
    deep: [null, 0.5, 400, 'm'],
    rise: [3, 0.1, 100, 'm'], // from the springing to the ridge
    over: [0.6, 0, 20, 'm'], // how far its eaves reach past the walls
    eave: [0.6, 0, 20, 'm'], // and its ends
    thick: [0.24, 0.01, 4, 'm'],
    beam: [0.34, 0.02, 4, 'm'], // its ridge beam and wall plates
    plates: [true], // whether it has wall plates
    rafters: [0, 0, 200], // pairs of them, the first and the last at its ends
    ties: [0, 0, 200], // beams from wall to wall
    boards: [0, 0, 60], // laid over each slope, from the ridge down
    gables: [0, 0, 400], // boards that close each end up to the roof; 0, it is open there
    roof: [null],
    board: [null], // the boards'; null, the roof's
    gable: [null], // the gable boards'; null, the beams'
    wood: [null], // the beams'
    vary: [0.15, 0, 1],
    stuff: ['roof'],
    beamStuff: ['wood'],
    boardStuff: ['wood'],
  },
  (into, own) => {
    const { fits, rise, over, eave, thick, beam } = own,
      wide = own.wide ?? fits?.wide ?? 8,
      deep = own.deep ?? fits?.deep ?? wide,
      half = wide / 2,
      long = deep + eave * 2,
      slope = Math.atan2(rise, half),
      reach = (half + over) / Math.cos(slope),
      chance = mulberry32(own.seed),
      wood = woodOf(into, own.wood),
      roof = own.roof === null ? (into.house.rc ?? wood) : paint(into, own.roof),
      board = own.board === null ? roof : paint(into, own.board),
      gable = own.gable === null ? wood : paint(into, own.gable),
      timbers = into[own.beamStuff],
      along = count => Array.from({ length: count }, (_, i) => (count > 1 ? i / (count - 1) - 0.5 : 0) * (deep - beam)),
      tied = along(own.ties),
      // on a slope, `d` metres down it from the ridge and `up` over its middle
      on = (side, d, up) => [side * (d * Math.cos(slope) + up * Math.sin(slope)), rise - d * Math.sin(slope) + up * Math.cos(slope)];
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        const [x, y] = on(side, reach / 2, 0);
        into[own.stuff].add(into.shapes.box, roof, TRS(x, y - (thick / 2) * Math.cos(slope), 0, reach, thick, long, 0, 0, -side * slope));
        for (let i = 0; i < own.boards; i++) {
          const each = reach / own.boards,
            [bx, by] = on(side, (i + 0.5) * each, thick / 2 + i * 0.004);
          into[own.boardStuff].box(bx, by, 0, each * 1.08, thick * 0.6, long + 0.06, shaded(board, own.vary, chance), 0, 0, -side * slope);
        }
        if (own.plates) timbers.box(side * half, -beam * 1.4, 0, beam * 1.2, beam * 1.5, long - 0.1, wood);
        for (const z of along(own.rafters))
          stick(timbers, [side * half, -thick, z], [0, rise - thick - beam * 0.4, z], beam * 0.9, wood, into.shapes.box);
      }
      timbers.box(0, rise + thick * 0.1, 0, beam, beam * 0.9, long + 0.16, wood);
      for (const z of tied) timbers.box(0, -beam, z, wide + beam, beam * 0.9, beam * 0.9, wood);
      const count = own.gables,
        each = wide / (count || 1);
      for (const end of count ? [-1, 1] : [])
        for (let i = 0; i < count; i++) {
          const x = (i + 0.5) * each - half,
            tall = rise * (1 - Math.max(0, Math.abs(x) - each / 2) / half);
          into[own.boardStuff].box(x, -0.05, (end * deep) / 2, each * 0.985, tall, 0.14, shaded(gable, own.vary, chance));
        }
    });
    return {
      ridge: uprightJoint(own, [0, rise + beam, 0], { wide: beam, deep: long }),
      front: uprightJoint(own, [0, 0, deep / 2], { wide, deep: rise }),
      ties: tied.map(z => uprightJoint(own, [0, 0, z], { wide })),
    };
  },
);
