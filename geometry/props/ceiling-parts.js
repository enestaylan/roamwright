/**
 * Ceilings hung under a roof or a floor: of tiles in a grid with places left for lamps, and of boards or slats, level or rising to one side,
 * with openings for roof lights. Each hangs at its joint, x across, its underside at y 0 and the room below it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { boardCeiling, tileCeiling } from 'roamwright/geometry/props/ceiling-parts.js';
 *
 * const into = new GeometryBuilder(),
 *   { lights } = tileCeiling(into, { wide: 8, deep: 6, lamps: 3 }); // where lamps are let in
 * boardCeiling(into, { wide: 12, deep: 9, slope: 0.18, gap: 0.02, openings: [[0, 0, 1.2, 3]] }); // rising to the back
 * ```
 *
 * @level part
 * @need a ceiling of tiles, boards or slats, level or sloping, with places for its lamps and roof lights
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { FACES, OVER, standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

const DARK = 0.25, // of a board's colour: what is seen between two of them
  FAR_BOARDS = 1.2; // metres: how broad a board is drawn from afar

/** Tiles in a grid of rails. Joints: `lights` (the places left for lamps, each as large as its opening), `under` (the middle of it). */
export const tileCeiling = definePart(
  'tileCeiling',
  {
    wide: [null, 0.4, 100, 'm'],
    deep: [null, 0.4, 100, 'm'],
    tile: [0.6, 0.2, 3, 'm'],
    rail: [0.024, 0.004, 0.2, 'm'],
    drop: [0.006, 0, 0.1, 'm'], // how far the rails hang under the tiles
    lamps: [2, 0, 40], // rows of places left for lamps, along z
    every: [4, 1, 30], // tiles from one of a row's lamps to the next
    long: [2, 1, 6], // how many tiles a lamp takes, along z
    of: ['cloth'],
    color: [0xe2e0d8],
    railColor: [0xeeede7],
  },
  (into, own) => {
    const { fits, tile, rail, drop, lamps, every, long, of, color, railColor, detail } = own,
      wide = own.wide ?? fits?.wide ?? 6,
      deep = own.deep ?? fits?.deep ?? 5,
      [across, down] = [Math.max(1, Math.round(wide / tile)), Math.max(1, Math.round(deep / tile))],
      [stepX, stepZ] = [wide / across, deep / down],
      begins = Math.max(0, Math.floor(((down % every) + every - long) / 2) % every),
      left = Array.from({ length: across }, () => []), // by column: where a lamp begins
      atX = i => -wide / 2 + i * stepX,
      atZ = j => -deep / 2 + j * stepZ;
    for (let row = 0; row < lamps; row++)
      for (let j = begins; j + long <= down; j += every + Math.max(0, long - every))
        left[Math.floor(((row + 0.5) / lamps) * across)].push(j);
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color),
        lay = (i, from, to) =>
          to > from && casing([atX(i), drop, atZ(from)], [atX(i + 1), drop + 0.012, atZ(to)], { ease: 0, against: OVER });
      for (const [i, lampsAt] of left.entries()) {
        let from = 0;
        for (const j of [...lampsAt, down]) {
          if (detail) lay(i, from, j);
          else for (let k = from; k < j; k++) lay(i, k, k + 1);
          from = j + long;
        }
      }
    });
    if (detail < 2)
      within(into, 'polished', own, builder => {
        const { casing } = metalBench(builder, own, railColor),
          more = { ease: 0, against: OVER };
        for (let i = 0; i <= across; i++) casing([atX(i) - rail / 2, 0, -deep / 2], [atX(i) + rail / 2, drop + 0.004, deep / 2], more);
        // the cross rails stand back where a lamp is let in
        for (let j = 0; j <= down; j++)
          for (let i = 0, from = 0; i <= across; i++) {
            const open = i < across && left[i].some(begin => j > begin && j < begin + long);
            if (i < across && !open) continue;
            if (i > from) casing([atX(from), 0.0006, atZ(j) - rail / 2], [atX(i), drop + 0.004, atZ(j) + rail / 2], more);
            from = i + 1;
          }
      });
    return {
      lights: left.flatMap((lampsAt, i) =>
        lampsAt.map(j => standAt(own, [atX(i + 0.5), drop, atZ(j + long / 2)], stepX - rail, stepZ * long - rail)),
      ),
      under: standAt(own, [0, 0, 0], wide, deep),
    };
  },
);

/**
 * Boards or slats side by side, level or rising to the back, with openings in them. Joints: `openings` (each as large as it is, its frame
 * leaning as the ceiling does), `hooks` (places along its length where lamps hang, plumb), `under` (its middle).
 */
export const boardCeiling = definePart(
  'boardCeiling',
  {
    wide: [null, 0.4, 100, 'm'],
    deep: [null, 0.4, 100, 'm'], // on the flat, however it slopes
    slope: [0, -1.2, 1.2, 'radians'], // how steeply it rises to the back
    board: [0.2, 0.01, 2, 'm'],
    gap: [0.008, 0, 1, 'm'],
    thick: [0.018, 0.002, 0.5, 'm'], // of a slat that stands on edge, more than it is broad
    across: [false], // boards along x in place of along z
    pierced: [0, 0, 1, 'm'], // from one dark slot in a board to the next; 0 for whole boards
    openings: [[]], // `[x, z, wide, deep]` each, metres on the ceiling from its middle
    shaft: [0.35, 0, 4, 'm'], // how far up an opening's sides go
    pane: [0xe8f0f4], // what shines at its head, 0xrrggbb, or false for an open one
    hooks: [0, 0, 60], // how many lamps hang along it
    of: ['wood'],
    color: [0xa87f55],
    lining: [0xe7e3d8], // of the openings' sides
  },
  (into, own) => {
    const { fits, slope, gap, thick, across, pierced, openings, shaft, pane, hooks, of, color, lining, detail } = own,
      wide = own.wide ?? fits?.wide ?? 6,
      deep = own.deep ?? fits?.deep ?? 5,
      long = deep / Math.cos(slope), // along the slope
      leans = new Matrix4().makeRotationX(slope),
      leaning = { ...own, at: own.at ? own.at.clone().multiply(leans) : leans },
      board = detail > 1 ? Math.max(own.board, FAR_BOARDS) : own.board,
      [run, breadth] = across ? [wide, long] : [long, wide],
      count = Math.max(1, Math.round(breadth / (board + gap))),
      each = breadth / count,
      // an opening as the boards lie: from and to along them, from and to across them
      holes = openings.map(([x, z, w, d]) =>
        across ? [x - w / 2, x + w / 2, z - d / 2, z + d / 2] : [z - d / 2, z + d / 2, x - w / 2, x + w / 2],
      ),
      corner = (along, aside, y) => (across ? [along, y, aside] : [aside, y, along]),
      box = (casing, [a0, a1], [b0, b1], [y0, y1], more) => casing(corner(a0, b0, y0), corner(a1, b1, y1), more);
    within(into, of, leaning, builder => {
      const { casing, chance } = metalBench(builder, own, color);
      for (let i = 0; i < count; i++) {
        const aside = [-breadth / 2 + i * each + gap / 2, -breadth / 2 + (i + 1) * each - gap / 2],
          cuts = holes.filter(([, , b0, b1]) => b0 < aside[1] && b1 > aside[0]).sort((a, b) => a[0] - b[0]),
          tone = 0.9 + 0.2 * chance();
        let from = -run / 2;
        for (const [a0, a1] of [...cuts, [run / 2, run / 2]]) {
          if (a0 > from) box(casing, [from, a0], aside, [0, thick], { ease: 0, tone, against: OVER });
          from = Math.max(from, a1);
        }
      }
      // the dark over the gaps, and in the slots
      if (gap && detail < 2) {
        const over = metalBench(builder, own, color).casing;
        for (let i = 0; i <= count; i++) {
          const middle = -breadth / 2 + i * each,
            cuts = holes.filter(([, , b0, b1]) => b0 < middle && b1 > middle).sort((a, b) => a[0] - b[0]);
          let from = -run / 2;
          for (const [a0, a1] of [...cuts, [run / 2, run / 2]]) {
            if (a0 > from) box(over, [from, a0], [Math.max(-breadth / 2, middle - gap / 2), Math.min(breadth / 2, middle + gap / 2)], [thick, thick + 0.002], { ease: 0, tone: DARK, against: OVER }); // prettier-ignore
            from = Math.max(from, a1);
          }
        }
      }
      if (pierced && !detail) {
        const slots = Math.floor(run / pierced),
          half = Math.min(each * 0.14, pierced * 0.2);
        for (let i = 0; i < count; i++)
          for (let k = 0; k < slots; k++) {
            const along = -run / 2 + (k + 0.5 + (i % 2) * 0.25) * pierced,
              aside = -breadth / 2 + (i + 0.5) * each;
            if (along + pierced / 2 > run / 2 || holes.some(([a0, a1, b0, b1]) => along + pierced / 2 > a0 && along - pierced / 2 < a1 && aside + half > b0 && aside - half < b1)) continue; // prettier-ignore
            const sides = across ? [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] : FACES.concat([[1, 0, 0], [-1, 0, 0]]); // prettier-ignore
            box(casing, [along - pierced * 0.3, along + pierced * 0.3], [aside - half, aside + half], [-0.0008, 0], { ease: 0, tone: DARK, against: [...OVER, ...sides] }); // prettier-ignore
          }
      }
    });
    const seen = 0.012;
    within(into, 'cloth', leaning, builder => {
      const { casing } = metalBench(builder, own, lining);
      for (const [x, z, w, d] of openings) {
        for (const s of [-1, 1]) {
          casing([Math.min(x + (s * w) / 2, x + s * (w / 2 - seen)), -0.004, z - d / 2], [Math.max(x + (s * w) / 2, x + s * (w / 2 - seen)), shaft, z + d / 2], { ease: 0 }); // prettier-ignore
          casing([x - w / 2 + seen, -0.004, Math.min(z + (s * d) / 2, z + s * (d / 2 - seen))], [x + w / 2 - seen, shaft, Math.max(z + (s * d) / 2, z + s * (d / 2 - seen))], { ease: 0 }); // prettier-ignore
        }
      }
    });
    if (pane !== false && openings.length)
      within(into, 'glow', leaning, builder => {
        const { casing } = metalBench(builder, own, pane);
        for (const [x, z, w, d] of openings) casing([x - w / 2 + seen, shaft - 0.01, z - d / 2 + seen], [x + w / 2 - seen, shaft, z + d / 2 - seen], { ease: 0, against: OVER }); // prettier-ignore
      });
    return {
      openings: openings.map(([x, z, w, d]) => standAt(leaning, [x, shaft - 0.01, z], w - seen * 2, d - seen * 2)),
      hooks: Array.from({ length: hooks }, (_, i) => standAt(own, [((i + 0.5) / hooks - 0.5) * wide, 0, 0])),
      under: standAt(leaning, [0, 0, 0], wide, long),
    };
  },
);
