/**
 * A town cut into rock, as parts: the rock itself, standing as a steep hill round what is hollowed out of it, and the floors of galleries that climb
 * its inner face, each with its ledge, its parapet, its doors and its windows. They stand among a house's other parts in one recipe, and are built
 * into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { galleryRows, rockWalls } from 'roamwright/geometry/towns/cliff-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 6 });
 * rockWalls(into, { wide: 40, deep: 30, high: 24, gate: [5, 6] }); // a way in through its front, 5 m wide and 6 m high
 * galleryRows(into, { ahead: -9, wide: 20, high: 22, floors: 7 });
 * ```
 *
 * The rock goes into the kit's `stone`; to draw it in a rock of the world's own, build it into a kit of its own and mesh that with the material.
 *
 * @level part
 * @need a cliff town, a keep inside a hill of rock, galleries with doors one over another
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf, wallOf } from './stonework-parts.js';
import { woodOf } from './front-parts.js';

const { vnoise, fbm } = createNoise();

// Places round a rectangle with round corners, from the middle of its front towards -x: `[x, z, out in x, out in z]` so many metres along.
function outlineOf(wide, deep, corner) {
  const across = wide / 2 - corner,
    along = deep / 2 - corner,
    bend = (Math.PI / 2) * corner,
    straight = (x, z, dx, dz, nx, nz, long) => ({ long, at: t => [x + dx * t, z + dz * t, nx, nz] }),
    round = (x, z, from) => ({
      long: bend,
      at(t) {
        const angle = from + (corner ? t / corner : 0),
          nx = -Math.sin(angle),
          nz = Math.cos(angle);
        return [x + nx * corner, z + nz * corner, nx, nz];
      },
    }),
    quarter = Math.PI / 2,
    pieces = [
      straight(0, deep / 2, -1, 0, 0, 1, across),
      round(-across, along, 0),
      straight(-wide / 2, along, 0, -1, -1, 0, along * 2),
      round(-across, -along, quarter),
      straight(-across, -deep / 2, 1, 0, 0, -1, across * 2),
      round(across, -along, quarter * 2),
      straight(wide / 2, -along, 0, 1, 1, 0, along * 2),
      round(across, along, quarter * 3),
      straight(across, deep / 2, -1, 0, 0, 1, across),
    ],
    long = pieces.reduce((sum, piece) => sum + piece.long, 0);
  return {
    long,
    at(place) {
      let left = ((place % long) + long) % long;
      for (const piece of pieces) {
        if (left <= piece.long) return piece.at(left);
        left -= piece.long;
      }
      return pieces[0].at(0);
    },
  };
}

/**
 * The steep sides of a hill of layered rock, all round: the hard layers stand out and the soft ones are worn back, and it spreads at its foot. It is
 * a shell: what is hollowed out of it stands inside. Its joints: `top`, and `front`, the middle of the foot of its front.
 */
export const rockWalls = placedPart(
  'rockWalls',
  {
    wide: [40, 2, 2000, 'm'],
    deep: [30, 2, 2000, 'm'],
    high: [24, 1, 400, 'm'],
    sunk: [1, 0, 200, 'm'],
    corner: [6, 0, 400, 'm'], // how round its corners are
    out: [1.4, 0, 20, 'm'], // how far the hardest layer stands out
    layer: [4.5, 0.2, 60, 'm'], // how thick a layer is, about
    foot: [4, 0, 100, 'm'], // how far it spreads at its foot
    footHigh: [7, 0.1, 100, 'm'], // and how high up that goes
    gate: [null], // `[wide, high]`: a way in through the middle of its front, its sides cut flat
    clear: [4, 0, 60, 'm'], // how far beside the way in the rock is cut back
    cell: [2.2, 0.2, 40, 'm'], // how fine it is
    stone: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, deep, high, sunk, out, layer, foot, footHigh, gate, clear, cell } = own,
      stone = stoneOf(into, own.stone),
      ring = outlineOf(wide, deep, Math.min(own.corner, wide / 2, deep / 2)),
      phase = own.seed % 97,
      [gateWide, gateHigh] = gate ?? [0, 0],
      harder = (x, z, h) => {
        const bed = (h + 3 * fbm(x * 0.021 + phase, z * 0.021, 2, 5)) / layer,
          which = Math.floor(bed),
          hard = i => vnoise(i * 0.73 + phase, 0.5, 11);
        return lerp(hard(which), hard(which + 1), sstep(0.72, 1, bed - which));
      },
      cut = (place, h) => {
        if (!gate) return 1;
        const beside = Math.min(place, ring.long - place) - gateWide / 2;
        return Math.max(sstep(0, Math.max(0.01, clear), beside), sstep(gateHigh, gateHigh + clear, h));
      },
      pointAt = (place, h) => {
        const [x, z, nx, nz] = ring.at(place),
          rough = fbm(x * 0.12 + h * 0.09, z * 0.12 - h * 0.07 + phase, 3, 23),
          spread = foot * clamp((footHigh - h) / (footHigh + sunk), 0, 1) ** 1.6 * (0.45 + 1.1 * fbm(x * 0.07, z * 0.07 + phase, 2, 41)),
          off = 0.05 + (out * (0.6 * harder(x, z, h) + 0.4 * rough) + spread) * cut(((place % ring.long) + ring.long) % ring.long, h);
        return [x + nx * off, h, z + nz * off];
      },
      tint = (place, h) => {
        const [x, z] = ring.at(place);
        return dim(stone, 0.8 + 0.26 * harder(x, z, h) + 0.16 * (fbm(x * 0.3, z * 0.3 + h * 0.4, 2, 61) - 0.5));
      },
      split = gate ? gateHigh : high / 2,
      lower = Math.max(1, Math.round((split + sunk) / cell)),
      upper = Math.max(1, Math.round((high - split) / cell)),
      heights = [
        ...Array.from({ length: lower }, (_, i) => lerp(-sunk, split, i / lower)),
        ...Array.from({ length: upper + 1 }, (_, i) => lerp(split, high, i / upper)),
      ],
      sheet = (from, to, first) => {
        const rows = heights.length - 1 - first,
          place = u => lerp(from, to, u),
          up = v => heights[first + Math.round(v * rows)];
        sampleSurface(
          into[own.stuff],
          Math.max(1, Math.round((to - from) / cell)),
          rows,
          (u, v) => pointAt(place(u), up(v)),
          (u, v) => tint(place(u), up(v)),
        );
      };
    inFrame(into, own, () => {
      sheet(gateWide / 2, ring.long - gateWide / 2, 0);
      if (gate) sheet(-gateWide / 2, gateWide / 2, lower);
    });
    return { top: uprightJoint(own, [0, high, 0], { wide, deep }), front: uprightJoint(own, [0, 0, deep / 2], { wide, deep: high }) };
  },
);

/**
 * Floors of galleries one over another on the face of a wall: each a ledge on brackets with a parapet and its merlons, and behind it a door or a
 * window in every bay, by chance. Its joint: `top`.
 */
export const galleryRows = placedPart(
  'galleryRows',
  {
    wide: [20, 1, 400, 'm'],
    high: [30, 2, 400, 'm'], // from the first floor's to over the last
    floors: [9, 1, 200],
    bay: [4, 0.8, 40, 'm'], // from one door to the next, about: a wall is filled evenly
    deep: [1.5, 0.2, 20, 'm'], // how far the ledges stand out
    thick: [0.3, 0.03, 4, 'm'],
    parapet: [0.6, 0, 4, 'm'],
    merlon: [0.47, 0, 4, 'm'], // how high they stand on it, 0 for none
    doors: [0.42, 0, 1], // the share of the bays with a door
    door: [[1.25, 2.2]], // `[wide, high]`
    window: [[0.66, 1.12]],
    sill: [1.1, 0, 10, 'm'],
    shut: [0.4, 0, 1], // the share of the doors that are shut
    dark: [0x372d27],
    wood: [null],
    wall: [null], // the parapet's
    stone: [null], // the ledges', the merlons' and the lintels'
    vary: [0.07, 0, 1],
  },
  (into, own) => {
    const { wide, high, floors, deep, thick, parapet, merlon, door, sill } = own,
      stone = stoneOf(into, own.stone),
      wall = wallOf(into, own.wall),
      dark = paint(into, own.dark),
      wood = woodOf(into, own.wood),
      chance = mulberry32(own.seed),
      bays = Math.max(1, Math.round(wide / own.bay)),
      bay = wide / bays,
      { stone: masonry, wood: boards } = into;
    inFrame(into, own, () => {
      for (let floor = 0; floor < floors; floor++) {
        const up = (floor * high) / floors;
        masonry.box(0, up - thick, deep / 2, wide, thick, deep, shaded(stone, own.vary, chance));
        if (parapet) into.wall.box(0, up, deep - 0.12, wide, parapet, 0.24, wall);
        for (let i = 0; i < bays; i++) {
          const x = (i + 0.5) * bay - wide / 2,
            open = chance() < own.doors,
            [across, tall] = open ? door : own.window,
            foot = open ? 0 : sill;
          if (merlon) masonry.box(x, up + parapet, deep - 0.12, bay * 0.4, merlon, 0.24, stone);
          masonry.box(x, up - thick - 0.5, deep * 0.36, 0.4, 0.5, deep * 0.72, wall);
          boards.add(into.shapes.boxF, open && chance() < own.shut ? wood : dark, TRS(x, up + foot, 0.03, across, tall, 0.06));
          masonry.box(x, up + foot + tall, 0.08, across + 0.34, 0.15, 0.32, stone);
        }
      }
    });
    return { top: uprightJoint(own, [0, high, 0], { wide, deep }) };
  },
);
