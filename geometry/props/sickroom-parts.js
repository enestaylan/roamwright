/**
 * What a doctor's room and a ward are furnished with: an upholstered top whose head end can be raised, the rail a curtain runs on round a bed, scales with a rod to
 * measure how tall somebody is, and a stand for a drip.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hanging } from 'roamwright/geometry/props/hanging-parts.js';
 * import { curtainRail, paddedTop } from 'roamwright/geometry/props/sickroom-parts.js';
 *
 * paddedTop(new GeometryBuilder(), { wide: 0.9, deep: 2, raised: 0.7 }); // somebody sits up in it
 * const { spans } = curtainRail(new GeometryBuilder(), { runs: [[0, 0], [0, 2.2], [1.8, 2.2]] }); // round a corner
 * hanging(new GeometryBuilder(), { at: spans[0].at, fits: spans[0], long: 1.8 });
 * ```
 *
 * @level part
 * @need a couch to be examined on, a hospital bed, a curtain round it, scales, a drip stand
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { BEHIND, standAt, standing, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { flatPiece } from './timber.js';
import { softRectangle } from './tube-parts.js';
import { turned, turnedAt } from './turned.js';

const COVER = 0x3b5f7a, // coated cloth
  PAPER = 0xf1f2ee,
  WHITE = 0xe4e6e3;

/**
 * An upholstered top in two pieces on a board, the one at its head (-z) hinged; a strip of paper or a sheet may lie on it. Of a couch, a bed, a barber's or a
 * dentist's seat. Its joint is under its middle. Joints: `top`, on the flat piece, `head`, on the other,
 * and `sides`, the lower edges of the flat piece, as wide as it is long.
 */
export const paddedTop = definePart(
  'paddedTop',
  {
    wide: [null, 0.15, 6, 'm'],
    deep: [null, 0.2, 6, 'm'], // from head to foot
    thick: [0.08, 0.01, 0.6, 'm'],
    head: [0.32, 0, 0.9], // the share of its length that can be raised; 0 for a top in one piece
    raised: [0, 0, 1.5, 'radians'],
    corner: [0.05, 0, 1, 'm'], // the radius of its corners
    sheet: [0.8, 0, 1.2], // how much of its breadth a sheet covers, 0 for none
    cover: [COVER],
    paper: [PAPER], // the sheet
    board: [0x8b8f92],
    of: ['polished'], // its cover: 'cloth' for a mattress
  },
  (into, own) => {
    const { fits, thick, head, raised, corner, sheet, cover, paper, board, of, detail } = own,
      wide = own.wide ?? fits?.wide ?? 0.65,
      deep = own.deep ?? fits?.deep ?? 1.9,
      slab = Math.min(0.018, thick * 0.3),
      hinge = -deep / 2 + deep * head,
      pieces = [{ from: hinge, long: deep * (1 - head), frame: standing(0, 0, hinge) }];
    if (head) pieces.push({ from: hinge, long: deep * head, frame: standing(0, 0, hinge, Math.PI, -raised), turned: true });
    for (const piece of pieces) {
      const told = { ...own, at: own.at ? own.at.clone().multiply(piece.frame) : piece.frame },
        shape = (breadth, long, radius) => softRectangle(breadth, long, detail ? 0 : radius).map(([x, z]) => [x, z + piece.long / 2]); // prettier-ignore
      within(into, 'iron', told, builder => flatPiece(builder, shape(wide - 0.03, piece.long - 0.02, 0.01), { low: 0, high: slab, ease: 0 }, C(board))); // prettier-ignore
      within(into, of, told, builder => flatPiece(builder, shape(wide, piece.long - 0.006, corner), { low: slab, high: thick, ease: detail ? 0.012 : Math.min(0.022, thick * 0.3), round: 1 }, C(cover))); // prettier-ignore
      if (sheet) within(into, 'cloth', told, builder => flatPiece(builder, shape(wide * Math.min(sheet, 1) - (sheet > 1 ? 0 : 0.01), piece.long - 0.05, 0), { low: thick - 0.004, high: thick + 0.003, ease: 0 }, C(paper))); // prettier-ignore
    }
    const sides = [-1, 1].map(s => standAt(own, [(s * wide) / 2, 0, hinge + (deep - deep * head) / 2], deep * (1 - head), undefined, { turn: (s * Math.PI) / 2 })), // prettier-ignore
      up = standAt(own, [0, thick, hinge + (deep - deep * head) / 2], wide, deep * (1 - head));
    if (!head) return { top: up, sides, head: standAt(own, [0, thick, -deep / 2 + 0.2], wide, 0.4) };
    const lying = standing(0, thick * Math.cos(raised) + Math.sin(raised) * deep * head * 0.55, hinge - Math.cos(raised) * deep * head * 0.55 + thick * Math.sin(raised), 0, raised); // prettier-ignore
    return { top: up, sides, head: { at: own.at ? own.at.clone().multiply(lying) : lying, bone: own.bone, wide, deep: deep * head } };
  },
);

/**
 * A rail hung from the ceiling, bent round its corners, for a curtain round a bed, a bath, a stage or a place to change in. Its joint is on the floor under the first
 * of its `runs`' own middle. Joints: `spans`, the middle of each straight run, as wide as that is, for a `hanging`.
 */
export const curtainRail = definePart(
  'curtainRail',
  {
    runs: [[[-1.1, 0], [-1.1, 2.3], [1.1, 2.3]]], // the corners it goes by, `[x, z]` metres
    high: [2.1, 0.3, 12, 'm'],
    ceiling: [2.7, 0, 20, 'm'], // how high that is over the floor: rods go up to it; no more than `high` for none
    bend: [0.18, 0, 2, 'm'],
    tube: [0.022, 0.006, 0.2, 'm'],
    color: [STEEL],
  }, // prettier-ignore
  (into, own) => {
    const { runs, high, ceiling, bend, tube: thick, color, detail } = own,
      ends = [runs[0], runs.at(-1)];
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, color);
      tube(runs.map(([x, z]) => [x, high, z]), { thick, bend }); // prettier-ignore
      if (ceiling <= high) return;
      for (const [x, z] of runs.length > 2 ? [...ends, ...runs.slice(1, -1).map(([px, pz], i) => inward([px, pz], runs[i], bend))] : ends) {
        tube([[x, high, z], [x, ceiling, z]], { thick: thick * 0.7, sunk: true }); // prettier-ignore
        if (!detail) turnedAt(builder, [x, ceiling - 0.012, z], [[0, 0], [thick, 0], [thick * 1.4, 0.012]], { sides: 10 }, C(color)); // prettier-ignore
      }
    });
    return {
      spans: runs.slice(1).map(([bx, bz], i) => {
        const [ax, az] = runs[i],
          long = Math.hypot(bx - ax, bz - az),
          trim = bend * 0.7;
        return standAt(own, [(ax + bx) / 2, high - thick, (az + bz) / 2], long - trim * (runs.length > 2 ? 1 : 0), undefined, { turn: Math.atan2(az - bz, bx - ax) }); // prettier-ignore
      }),
    };
  },
);

// A place on a run just before its corner, clear of the bend.
function inward([x, z], [fromX, fromZ], bend) {
  const long = Math.hypot(x - fromX, z - fromZ) || 1;
  return [x + ((fromX - x) / long) * bend, z + ((fromZ - z) / long) * bend];
}

/**
 * Scales to stand on: a plate on the floor, a column with a dial or a lit figure at its head, and a rod with a slide to say how tall one is. Joints: `plate` and `dial`.
 */
export const standingScales = definePart(
  'standingScales',
  {
    wide: [0.34, 0.1, 3, 'm'],
    deep: [0.42, 0.1, 3, 'm'],
    high: [1.05, 0, 3, 'm'], // its column; 0 for the plate alone
    rod: [2, 0, 4, 'm'], // how high the rod goes, 0 for none
    slide: [1.72, 0.1, 4, 'm'], // where its slide stands
    dial: [0.2, 0.03, 1, 'm'], // across its face
    color: [WHITE],
    tread: [RUBBER],
    ink: [0x2a2c2e],
    hand: [0xb23a2e], // the dial's pointer
    metal: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, rod, slide, dial, color, tread, ink, hand, metal, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      back = -z + 0.03,
      plate = 0.06;
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x, 0.008, -z], [x, plate, z]);
      if (!high) return;
      casing([-0.025, plate, back - 0.02], [0.025, high, back + 0.02]);
      const face = standing(0, high + dial * 0.35, back + 0.025, 0, -0.3),
        round = { sides: detail ? 10 : 24 };
      turnedAt(builder, face.clone().multiply(LYING), [[0, -0.05], [dial / 2, -0.05], [dial * 0.55, 0], [dial / 2, 0.012], [dial * 0.47, 0.004], [0, 0.004]], round, C(color)); // prettier-ignore
      if (!detail)
        for (let i = 0; i < 24; i++) {
          const turn = (i / 24) * Math.PI * 2,
            [a, b] = [dial * (i % 6 ? 0.4 : 0.35), dial * 0.44];
          metalBench(builder, { ...own, detail: 2 }, ink).plate(
            ...[a, b].map(r => spot(face, Math.sin(turn) * r, Math.cos(turn) * r, 0.0055)),
            0.003,
            0.0015,
          );
        }
      metalBench(builder, { ...own, detail: 2 }, hand).plate(spot(face, 0, 0, 0.008), spot(face, dial * 0.24, dial * 0.27, 0.008), 0.004, 0.002); // prettier-ignore
    });
    within(into, 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, tread);
      casing([-x + 0.02, plate, -z + 0.09], [x - 0.02, plate + 0.004, z - 0.02]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) casing([sx * (x - 0.03) - 0.015, 0, sz * (z - 0.03) - 0.015], [sx * (x - 0.03) + 0.015, 0.008, sz * (z - 0.03) + 0.015]); // prettier-ignore
    });
    if (rod)
      within(into, 'iron', own, builder => {
        const { casing } = metalBench(builder, own, metal);
        casing([-0.008, plate, back - 0.034], [0.008, rod, back - 0.022], { against: BEHIND });
        casing([-0.02, slide, back - 0.04], [0.02, slide + 0.03, back - 0.012]);
        casing([-0.012, slide, back - 0.012], [0.012, slide + 0.006, back + 0.2]);
      });
    return {
      plate: standAt(own, [0, plate + 0.004, 0.03], wide, deep - 0.1),
      dial: high ? standAt(own, [0, high + dial * 0.35, back + 0.04]) : undefined,
    };
  },
);

const LYING = standing(0, 0, 0, 0, Math.PI / 2), // what is turned about the upright, its axis to the front
  // a point of a leaning face, by how far across, up and out it is
  spot = (face, x, y, out) =>
    face
      .clone()
      .multiply(standing(x, y, out))
      .elements.slice(12, 15);

/** A pole on a star of feet with hooks at its head, and a bag of clear stuff on one of them. Joints: `hooks`; `bag`, the foot of the bag, where its line begins. */
export const dripStand = definePart(
  'dripStand',
  {
    high: [1.9, 0.4, 4, 'm'],
    reach: [0.28, 0.08, 1, 'm'], // of each foot
    feet: [5, 3, 8],
    tube: [0.022, 0.006, 0.1, 'm'],
    hooks: [2, 1, 8],
    bags: [1, 0, 8],
    fluid: [0xdde6e2],
    color: [STEEL],
    foot: [RUBBER],
  },
  (into, own) => {
    const { high, reach, feet, tube: thick, hooks, bags, fluid, color, foot, detail } = own,
      hub = 0.11,
      ways = Array.from({ length: feet }, (_, i) => [Math.sin((i / feet) * Math.PI * 2), Math.cos((i / feet) * Math.PI * 2)]),
      ends = Array.from({ length: hooks }, (_, i) => (hooks === 1 ? [0, 0.12] : [Math.cos((i / hooks) * Math.PI * 2) * 0.12, Math.sin((i / hooks) * Math.PI * 2) * 0.12])); // prettier-ignore
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, color);
      tube([[0, hub - 0.03, 0], [0, high, 0]], { thick }); // prettier-ignore
      turned(builder, [[thick * 0.6, high * 0.55], [thick, high * 0.55 + 0.005], [thick, high * 0.55 + 0.05], [thick * 0.6, high * 0.55 + 0.055]], { sides: detail ? 6 : 12 }, C(color)); // prettier-ignore
      for (const [sx, sz] of ways) tube([[0, hub, 0], [sx * reach * 0.8, hub * 0.75, sz * reach * 0.8], [sx * reach, 0.03, sz * reach]], { thick, bend: 0.05 }); // prettier-ignore
      for (const [ex, ez] of ends) tube([[0, high - 0.01, 0], [ex, high - 0.01, ez], [ex * 1.15, high + 0.03, ez * 1.15]], { thick: 0.007, bend: 0.02 }); // prettier-ignore
    });
    if (detail < 2)
      within(into, 'cloth', own, builder => {
        for (const [sx, sz] of ways) turnedAt(builder, [sx * reach, 0, sz * reach], [[0, 0], [0.016, 0.004], [0.018, 0.02], [0.014, 0.036], [0, 0.036]], { sides: 7 }, C(foot)); // prettier-ignore
      });
    const drop = high - 0.27;
    if (bags)
      within(into, 'clear', own, builder => {
        for (const [ex, ez] of ends.slice(0, bags))
          turnedAt(builder, [ex, drop, ez], [[0, 0], [0.012, 0.004], [0.05, 0.03], [0.055, 0.13], [0.045, 0.2], [0.012, 0.235], [0.006, 0.25]], { sides: detail ? 6 : 12, flat: 0.4 }, C(fluid)); // prettier-ignore
      });
    return {
      hooks: ends.map(([ex, ez]) => standAt(own, [ex, high - 0.01, ez])),
      bag: bags ? standAt(own, [ends[0][0], drop, ends[0][1]]) : undefined,
    };
  },
);
