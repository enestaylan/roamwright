/**
 * What a large kitchen is put together from: a worktop on legs, a stove with its burners, a hood that draws off the steam, a sink with its
 * tap, a rack of wire shelves and a cold cabinet. Each stands upright at its joint, x across and its front, where the cook stands, to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { burners, stoveBody } from 'roamwright/geometry/props/kitchen-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { top } = stoveBody(into, { wide: 1.6, ovens: 2 });
 * burners(into, { at: top.at, fits: top, across: 4 }); // where pots stand: its `rings`
 * ```
 *
 * @level part
 * @need a stove, a steel worktop, a hood, a sink, wire shelves or a refrigerator, for a kitchen, a laundry or a laboratory
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, OVER, standAt, UNDER, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { turned } from './turned.js';

const IRON = 0x25262a, // cast iron
  WORN = 0x4a4640, // iron burnt pale
  FLAME = 0x7fb0ff, // of gas
  DARK_GLASS = 0x17191b,
  ENDS = [...OVER, ...UNDER];

/**
 * A worktop of sheet metal on four or more pipes for legs, with an upstand along its back and shelves under it. Joints: `top`, `shelves`,
 * `front`.
 */
export const legTable = definePart(
  'legTable',
  {
    wide: [1.6, 0.2, 12, 'm'],
    deep: [0.7, 0.2, 3, 'm'],
    high: [0.9, 0.2, 2, 'm'],
    slab: [0.04, 0.004, 0.2, 'm'],
    leg: [0.04, 0.008, 0.3, 'm'],
    every: [1.8, 0.3, 6, 'm'], // from one pair of legs to the next, at most
    topped: [true], // false: its legs and shelves alone, for a sink or a stone to lie on
    upstand: [0.08, 0, 1, 'm'], // how high its back edge is turned up
    shelves: [1, 0, 5],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, slab, leg, every, topped, upstand, shelves, color } = own,
      bays = Math.max(1, Math.ceil(wide / every)),
      [x, z] = [wide / 2, deep / 2],
      under = high - slab,
      heights = Array.from({ length: shelves }, (_, i) => 0.18 + (i * (under - 0.3)) / Math.max(1, shelves));
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      if (topped) {
        casing([-x, under, -z], [x, high, z]);
        if (upstand) casing([-x, high, -z], [x, high + upstand, -z + 0.012], { against: UNDER });
      }
      for (let i = 0; i <= bays; i++)
        for (const s of [-1, 1]) {
          const px = -x + leg + (i / bays) * (wide - leg * 2);
          tube([[px, 0.02, s * (z - leg)], [px, under, s * (z - leg)]], { thick: leg, sunk: true }); // prettier-ignore
          tube([[px, 0, s * (z - leg)], [px, 0.03, s * (z - leg)]], { thick: leg * 0.7, tone: 0.5 }); // prettier-ignore
        }
      for (const y of heights) casing([-x + leg, y - 0.02, -z + leg], [x - leg, y, z - leg], { tone: 0.92 });
    });
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      front: standAt(own, [0, 0, z], wide, deep, { high }),
      shelves: heights.map((y, i) =>
        standAt(own, [0, y, 0], wide - leg * 3, deep - leg * 2, { high: (heights[i + 1] ?? under) - y - 0.03 }),
      ),
    };
  },
);

/**
 * The body of a stove: a case with oven doors under a band of knobs. Joints: `top` (where burners, a griddle or a fryer lie), `knobs`,
 * `doors`.
 */
export const stoveBody = definePart(
  'stoveBody',
  {
    wide: [1.6, 0.3, 12, 'm'],
    deep: [0.85, 0.3, 2, 'm'],
    high: [0.88, 0.3, 1.6, 'm'],
    ovens: [2, 0, 12],
    knobs: [null, 0, 40], // three to a metre of oven and more, if not said
    upstand: [0.12, 0, 1.2, 'm'],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, ovens, upstand, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      foot = 0.13,
      band = high - 0.17, // where the band of knobs begins
      each = wide / Math.max(1, ovens),
      knobs = own.knobs ?? Math.round(wide * 4),
      doors = [];
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      casing([-x, foot, -z], [x, high, z - 0.02]);
      casing([-x, band, z - 0.02], [x, high - 0.015, z], { tone: 1.05 });
      if (upstand) casing([-x, high, -z], [x, high + upstand, -z + 0.03], { against: UNDER });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) tube([[sx * (x - 0.06), 0, sz * (z - 0.09)], [sx * (x - 0.06), foot, sz * (z - 0.09)]], { thick: 0.045, sunk: true }); // prettier-ignore
      for (let i = 0; i < ovens; i++) {
        const middle = -x + (i + 0.5) * each,
          half = each / 2 - 0.012;
        casing([middle - half, foot + 0.02, z - 0.02], [middle + half, band - 0.02, z + 0.012], { tone: 0.96 });
        tube([[middle - half * 0.8, band - 0.08, z + 0.012], [middle - half * 0.8, band - 0.08, z + 0.055], [middle + half * 0.8, band - 0.08, z + 0.055], [middle + half * 0.8, band - 0.08, z + 0.012]], { thick: 0.02, bend: 0.02, sunk: true }); // prettier-ignore
        doors.push(standAt(own, [middle, foot + 0.02, z + 0.012], half * 2, 0.03, { high: band - foot - 0.04 }));
      }
    });
    const places = Array.from({ length: knobs }, (_, i) => standAt(own, [-x + ((i + 0.5) / knobs) * wide, (band + high) / 2 - 0.008, z]));
    if (detail < 2)
      within(into, 'iron', own, builder => {
        const { tube } = metalBench(builder, own, RUBBER);
        for (let i = 0; i < knobs; i++) {
          const kx = -x + ((i + 0.5) / knobs) * wide,
            y = (band + high) / 2 - 0.008;
          tube([[kx, y, z], [kx, y, z + 0.028]], { thick: 0.042, tone: 1 }); // prettier-ignore
        }
      });
    return { top: standAt(own, [0, high, 0.01], wide, deep - 0.06), knobs: places, doors };
  },
);

/** Rings of cast iron over burners, in rows, some of them lit. They lie on a stove's `top`. Joint: `rings`, where a pot stands. */
export const burners = definePart(
  'burners',
  {
    wide: [null, 0.2, 12, 'm'],
    deep: [null, 0.2, 2, 'm'],
    across: [null, 1, 24], // one to each 0.4 m, if not said
    rows: [2, 1, 4],
    lit: [[0, 3]], // which burn, from the left at the back
    color: [IRON],
  },
  (into, own) => {
    const { fits, rows, lit, color, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.6,
      deep = own.deep ?? fits?.deep ?? 0.8,
      across = own.across ?? Math.max(1, Math.round(wide / 0.4)),
      [stepX, stepZ] = [wide / across, deep / rows],
      grate = Math.min(stepX, stepZ) * 0.86,
      over = 0.035,
      places = Array.from({ length: across * rows }, (_, i) => [
        ((i % across) + 0.5) * stepX - wide / 2,
        (Math.floor(i / across) + 0.5) * stepZ - deep / 2,
      ]);
    within(into, 'iron', own, builder => {
      const { casing, plate } = metalBench(builder, own, color);
      for (const [x, z] of places) {
        const half = grate / 2;
        casing([x - half, 0, z - half], [x + half, 0.004, z + half], { tone: 0.7, against: UNDER });
        for (const s of [-1, 1]) {
          plate([x - half, over - 0.007, z + s * half * 0.94], [x + half, over - 0.007, z + s * half * 0.94], 0.014, 0.014);
          plate([x + s * half * 0.94, over - 0.007, z - half], [x + s * half * 0.94, over - 0.007, z + half], 0.014, 0.014, {
            against: FACES,
          });
          if (detail) continue;
          plate([x + s * half, over - 0.006, z], [x + s * half * 0.28, over - 0.006, z], 0.012, 0.012);
          plate([x, over - 0.006, z + s * half], [x, over - 0.006, z + s * half * 0.28], 0.012, 0.012);
          for (const t of [-1, 1]) casing([x + s * half * 0.94 - 0.007, 0, z + t * half * 0.94 - 0.007], [x + s * half * 0.94 + 0.007, over - 0.012, z + t * half * 0.94 + 0.007], { against: ENDS }); // prettier-ignore
        }
      }
    });
    for (const [i, [x, z]] of places.entries())
      within(
        into,
        'iron',
        { at: standAt(own, [x, 0.004, z]).at, bone: own.bone },
        builder =>
        turned(builder, [[grate * 0.2, 0], [grate * 0.2, 0.012], [grate * 0.13, 0.018], [0, 0.018]], { sides: detail ? 6 : 14 }, C(i % 2 ? color : WORN)), // prettier-ignore
      );
    for (const i of lit)
      if (places[i])
        within(
          into,
          'glow',
          { at: standAt(own, [places[i][0], 0.014, places[i][1]]).at, bone: own.bone },
          builder =>
          turned(builder, [[grate * 0.2, 0], [grate * 0.26, 0.012], [grate * 0.22, 0.02]], { sides: detail ? 6 : 14 }, C(FLAME)), // prettier-ignore
        );
    return { rings: places.map(([x, z]) => standAt(own, [x, over, z], grate, grate)) };
  },
);

/**
 * A hood over a stove: a sloping skirt round a box of filters, its lamps in it, and the duct that goes up from it. It hangs over its joint,
 * `under` metres up. Joints: `under` (its mouth), `duct` (the duct's head).
 */
export const extractHood = definePart(
  'extractHood',
  {
    wide: [2, 0.3, 20, 'm'],
    deep: [1.1, 0.3, 4, 'm'],
    under: [2, 0, 6, 'm'],
    high: [0.5, 0.1, 2, 'm'],
    lip: [0.12, 0.01, 1, 'm'], // its upright edge
    head: [0.45, 0.1, 1, 'times'], // how deep and wide it still is at its top
    duct: [0.6, 0, 8, 'm'], // how far up the duct goes; 0 for none
    lit: [true],
    glow: [0xfff1d8],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, under, high, lip, head, duct, lit, glow, color } = own,
      [x, z] = [wide / 2, deep / 2],
      [hx, hz] = [Math.max(x - (deep * (1 - head)) / 2, x * head), z * head],
      rings = [
        [x, under, z],
        [x, under + lip, z],
        [hx, under + high, hz],
      ];
    within(into, 'polished', own, builder => {
      const corners = [],
        triangles = [],
        skin = (inward, tone) => {
          for (let i = 0; i < 2; i++) {
            const [[x0, y0, z0], [x1, y1, z1]] = [rings[i], rings[i + 1]];
            for (const [ax, az, bx, bz] of [
              [-1, 1, 1, 1],
              [1, 1, 1, -1],
              [1, -1, -1, -1],
              [-1, -1, -1, 1],
            ]) {
              const [nx, nz] = [(ax + bx) / 2, (az + bz) / 2],
                rise = y1 - y0,
                back = nx ? x0 - x1 : z0 - z1,
                long = Math.hypot(rise, back) || 1,
                normal = [(nx * rise) / long, back / long, (nz * rise) / long].map(value => (inward ? -value : value)),
                first = corners.length,
                pull = inward ? 0.01 : 0,
                place = (sx, y, sz, px, pz) => [sx * (px - pull), y, sz * (pz - pull), ...normal, tone];
              corners.push(place(ax, y0, az, x0, z0), place(bx, y0, bz, x0, z0), place(bx, y1, bz, x1, z1), place(ax, y1, az, x1, z1));
              if (inward) triangles.push(first, first + 2, first + 1, first, first + 3, first + 2);
              else triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
            }
          }
        };
      skin(false, 1);
      skin(true, 0.55);
      writeShared(builder, corners, triangles, C(color));
      const { casing, plate } = metalBench(builder, own, color);
      casing([-hx, under + high - 0.02, -hz], [hx, under + high, hz]);
      // the filters: slats across its mouth, sloping to the back
      const slats = own.detail ? 3 : Math.round(wide / 0.12);
      for (let i = 0; i < slats; i++) {
        const sx = ((i + 0.5) / slats - 0.5) * 2 * hx;
        plate([sx, under + lip * 0.7, -z + 0.03], [sx, under + lip + high * 0.35, hz * 0.4], ((hx * 2) / slats) * 0.7, 0.008, {
          tone: 0.6,
        });
      }
      if (duct) casing([-hx * 0.4, under + high, -hz * 0.7], [hx * 0.4, under + high + duct, hz * 0.7], { against: UNDER, tone: 0.9 });
    });
    if (lit)
      within(into, 'glow', own, builder => {
        const { casing } = metalBench(builder, own, glow);
        for (const s of wide > 1.4 ? [-1, 1] : [0])
          casing([s * x * 0.5 - 0.16, under + lip * 0.55, z * 0.55], [s * x * 0.5 + 0.16, under + lip * 0.62, z * 0.75]);
      });
    return {
      under: standAt(own, [0, under, 0], wide, deep),
      duct: standAt(own, [0, under + high + duct, 0], hx * 0.8, hz * 1.4),
      flame: lit ? standAt(own, [0, under - 0.05, z * 0.4]) : undefined,
    };
  },
);

/**
 * Basins let into a worktop, with a swan-necked tap behind each. It replaces the top it stands on: `wide` and `deep` are the worktop's, its
 * joint the height that lies at. Joints: `basins` (each one's floor), `taps` (each mouth, where water falls from).
 */
export const sinkTop = definePart(
  'sinkTop',
  {
    wide: [null, 0.3, 12, 'm'],
    deep: [null, 0.25, 3, 'm'],
    thick: [0.04, 0.004, 0.2, 'm'],
    basins: [2, 1, 12],
    sunk: [0.28, 0.05, 1, 'm'],
    drain: [0.3, 0, 0.8], // the share of its breadth beside the basins where dishes drip
    tap: [0.34, 0.05, 1.2, 'm'], // how high that rises
    upstand: [0.1, 0, 1, 'm'],
    color: [STEEL],
    metal: [null], // of its taps, where the top is no steel
  },
  (into, own) => {
    const { fits, thick, basins, sunk, drain, tap, upstand, color, metal, detail } = own,
      wide = own.wide ?? fits?.wide ?? 1.4,
      deep = own.deep ?? fits?.deep ?? 0.7,
      [x, z] = [wide / 2, deep / 2],
      room = wide * (1 - drain),
      each = room / basins,
      rim = 0.05,
      [front, back] = [z - rim, -z + rim * 2.2],
      middles = Array.from({ length: basins }, (_, i) => -x + (i + 0.5) * each),
      half = each / 2 - rim / 2;
    within(into, 'polished', own, builder => {
      const { casing, plate, tube: pipe } = metalBench(builder, own, color),
        tube = metal === null ? pipe : metalBench(builder, own, metal).tube;
      casing([-x, -thick, front], [x, 0, z]);
      casing([-x, -thick, -z], [x, 0, back]);
      let from = -x;
      for (const middle of middles) {
        casing([from, -thick, back], [middle - half, 0, front], { against: FACES });
        from = middle + half;
        for (const [low, high] of [
          // a hair within the edge of the hole, not in one plane with it
          [
            [middle - half - 0.004, -sunk, back],
            [middle - half + 0.0015, -0.001, front],
          ],
          [
            [middle + half - 0.0015, -sunk, back],
            [middle + half + 0.004, -0.001, front],
          ],
          [
            [middle - half, -sunk, front - 0.0015],
            [middle + half, -0.001, front + 0.004],
          ],
          [
            [middle - half, -sunk, back - 0.004],
            [middle + half, -0.001, back + 0.0015],
          ],
          [
            [middle - half, -sunk - 0.004, back],
            [middle + half, -sunk, front],
          ],
        ])
          // prettier-ignore
          casing(low, high, { tone: 0.8 });
        const at = -z + rim;
        tube([[middle, 0, at], [middle, tap, at], [middle, tap, at + deep * 0.36], [middle, tap - 0.09, at + deep * 0.36]], { thick: 0.024, bend: deep * 0.17 }); // prettier-ignore
        for (const s of [-1, 1]) if (!detail) tube([[middle + s * 0.06, 0, at], [middle + s * 0.06, 0.05, at], [middle + s * 0.12, 0.06, at]], { thick: 0.016, bend: 0.015 }); // prettier-ignore
      }
      casing([from, -thick, back], [x, 0, front], { against: FACES });
      if (!detail)
        for (let i = 1; i < 9 && drain; i++)
          plate([from + (i / 9) * (x - from), 0.002, back], [from + (i / 9) * (x - from), 0.002, front], 0.012, 0.005, { tone: 1.1 });
      if (upstand) casing([-x, 0, -z], [x, upstand, -z + 0.012], { against: UNDER });
    });
    return {
      top: standAt(own, [x - (wide * drain) / 2, 0.005, 0], wide * drain, deep - 0.1),
      basins: middles.map(middle => standAt(own, [middle, -sunk, (front + back) / 2], half * 2, front - back)),
      taps: middles.map(middle => standAt(own, [middle, tap - 0.09, -z + rim + deep * 0.36])),
    };
  },
);

/** Shelves of wire between four posts, as in a cold store or a scullery. Joint: `boards`, each shelf from the lowest. */
export const wireShelving = definePart(
  'wireShelving',
  {
    wide: [1.2, 0.3, 6, 'm'],
    deep: [0.5, 0.15, 2, 'm'],
    high: [1.8, 0.3, 4, 'm'],
    shelves: [4, 1, 12],
    post: [0.025, 0.005, 0.2, 'm'],
    wire: [0.05, 0.01, 0.5, 'm'], // from one wire to the next
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, shelves, post, wire, color, detail } = own,
      [x, z] = [wide / 2 - post / 2, deep / 2 - post / 2],
      heights = Array.from({ length: shelves }, (_, i) => 0.15 + (i * (high - 0.2)) / Math.max(1, shelves - 1 + 0.15));
    within(into, 'polished', own, builder => {
      const { casing, plate, tube } = metalBench(builder, own, color);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) tube([[sx * x, 0, sz * z], [sx * x, high, sz * z]], { thick: post }); // prettier-ignore
      for (const y of heights) {
        for (const s of [-1, 1]) {
          plate([-x, y - 0.012, s * z], [x, y - 0.012, s * z], 0.006, 0.024);
          plate([s * x, y - 0.012, -z], [s * x, y - 0.012, z], 0.006, 0.024);
        }
        if (detail) casing([-x, y - 0.004, -z], [x, y, z], { tone: 0.75 });
        else
          for (let at = -x + wire; at < x; at += wire)
            plate([at, y - 0.002, -z], [at, y - 0.002, z], 0.004, 0.004, { ease: 0, against: FACES });
      }
    });
    return {
      boards: heights.map((y, i) =>
        standAt(own, [0, y, 0], wide - post * 2, deep - post, { high: (heights[i + 1] ?? y + 0.4) - y - 0.03 }),
      ),
    };
  },
);

/**
 * An upright cabinet with doors of steel or of glass: a refrigerator, a store for glasses, an incubator. With `glazed` doors its shelves are
 * lit and seen. Joints: `boards`, `doors`, `top`.
 */
export const uprightCabinet = definePart(
  'uprightCabinet',
  {
    wide: [0.75, 0.2, 6, 'm'],
    deep: [0.75, 0.2, 2, 'm'],
    high: [2, 0.3, 3, 'm'],
    doors: [1, 1, 8],
    shelves: [4, 0, 12],
    glazed: [false],
    foot: [0.12, 0, 0.5, 'm'],
    head: [0.16, 0, 0.6, 'm'], // the band over its doors
    lit: [true],
    glow: [0xf2f6f4],
    glass: [0xb9cbcb],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, doors, shelves, glazed, foot, head, lit, glow, glass, color } = own,
      [x, z] = [wide / 2, deep / 2],
      wall = 0.045,
      top = high - head,
      each = wide / doors,
      heights = Array.from({ length: shelves }, (_, i) => foot + wall + ((top - foot - wall) * (i + 0.02)) / Math.max(1, shelves));
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      casing([-x + 0.03, 0, -z + 0.03], [x - 0.03, foot, z - 0.07], { tone: 0.4, against: OVER });
      casing([-x, top, -z], [x, high, z]);
      if (glazed) {
        for (const s of [-1, 1])
          casing([Math.min(s * x, s * (x - wall)), foot, -z], [Math.max(s * x, s * (x - wall)), top, z - 0.05], { against: ENDS });
        casing([-x + wall, foot, -z], [x - wall, top, -z + wall], { against: ENDS, tone: 0.9 });
        casing([-x + wall, foot, -z + wall], [x - wall, foot + wall, z - 0.05], { tone: 0.8 });
        for (const y of heights.slice(1)) casing([-x + wall, y - 0.012, -z + wall], [x - wall, y, z - 0.09], { tone: 0.85 });
      } else casing([-x, foot, -z], [x, top, z - 0.05], { against: ENDS });
      for (let i = 0; i < doors; i++) {
        const [from, to] = [-x + i * each + 0.003, -x + (i + 1) * each - 0.003],
          left = doors > 1 && i % 2 === 0, // where two meet, both are gripped at the middle
          grip = left ? to - 0.05 : from + 0.05,
          edge = 0.05;
        if (glazed) {
          casing([from, foot, z - 0.05], [from + edge, top - 0.004, z], { tone: 0.95 });
          casing([to - edge, foot, z - 0.05], [to, top - 0.004, z], { tone: 0.95 });
          casing([from + edge, foot, z - 0.05], [to - edge, foot + edge, z], { tone: 0.95 });
          casing([from + edge, top - 0.004 - edge, z - 0.05], [to - edge, top - 0.004, z], { tone: 0.95 });
        } else casing([from, foot, z - 0.05], [to, top - 0.004, z]);
        const [low, up] = [foot + (top - foot) * 0.42, foot + (top - foot) * 0.68];
        tube([[grip, low, z], [grip, low, z + 0.045], [grip, up, z + 0.045], [grip, up, z]], { thick: 0.02, bend: 0.015, sunk: true }); // prettier-ignore
      }
    });
    if (glazed)
      within(into, 'clear', own, builder => {
        const { casing } = metalBench(builder, own, glass);
        for (let i = 0; i < doors; i++)
          casing([-x + i * each + 0.053, foot + 0.05, z - 0.03], [-x + (i + 1) * each - 0.053, top - 0.054, z - 0.022]);
      });
    if (glazed && lit)
      within(into, 'glow', own, builder =>
        metalBench(builder, own, glow).casing([-x + wall, top - 0.03, z - 0.12], [x - wall, top - 0.005, z - 0.09]),
      );
    if (!glazed)
      within(into, 'iron', own, builder =>
        metalBench(builder, own, DARK_GLASS).casing([-0.07, top + head * 0.3, z], [0.07, top + head * 0.7, z + 0.004]),
      );
    return {
      boards: (glazed ? heights : []).map((y, i) =>
        standAt(own, [0, y, -0.02], wide - wall * 2, deep - wall - 0.12, { high: (heights[i + 1] ?? top) - y - 0.02 }),
      ),
      doors: Array.from({ length: doors }, (_, i) => standAt(own, [-x + (i + 0.5) * each, foot, z], each, 0.05, { high: top - foot })),
      top: standAt(own, [0, high, 0], wide, deep),
    };
  },
);
