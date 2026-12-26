/**
 * An arcade down a hall: columns of stone (a base, a polished shaft, a carved capital) carrying pointed arches of voussoirs,
 * piers over the capitals up to the floor of a gallery behind, and over each arch the gallery's wall with an opening screened
 * by a lattice of turned wood. Built into a room started with `startRoom`, along a line of constant x in its frame (lay a room
 * out turned to have one along x).
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C, createUnitShapes } from '../builder/primitives.js';
import { barRound, put, shape } from './room-frame.js';

const STONE = 0xd0bea0,
  SHAFT = 0xc8b8a0,
  PLASTER = 0xd8c8a8,
  LATTICE = 0x5a3a20,
  LATTICE_STEP = 0.14, // metres between a lattice's rails and stiles
  ARCH_STONES = 8, // voussoirs up each side of an arch
  GALLERY_FLOOR = 0.2; // metres: the gallery's floor over the aisle, which the spandrels fill up to

/**
 * Makes a room's arcade builders.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`): columns are lathed cylinders and cones.
 * @returns {{ arcade: Function, pointedArch: Function, lattice: Function }}
 */
export function createRoomArcade({ shapes: unitShapes = createUnitShapes() } = {}) {
  /**
   * A lattice screen of wood in an opening: rails and stiles crossing on a small square, w wide (along z) and h high, its foot at
   * y and its middle at (x, z), on a sill.
   * @param {{ tone?: number, step?: number }} [o] - The wood's sRGB hex, and the square's side in metres (0.14).
   */
  function lattice(R, x, y, z, w, h, o = {}) {
    const wood = C(o.tone ?? LATTICE),
      step = o.step ?? LATTICE_STEP;
    put(R.B.wood, R, x, y - 0.06, z, 0.12, 0.06, w, dim(wood, 0.9));
    for (let s = -w / 2 + step / 2; s < w / 2; s += step) put(R.B.wood, R, x, y, z + s, 0.06, h, 0.025, wood);
    for (let t = step / 2; t < h; t += step) put(R.B.wood, R, x, y + t, z, 0.06, 0.025, w, dim(wood, 1.1));
  }

  /**
   * A pointed arch over the bay from z0 to z1 at x, springing at y: two arcs of voussoirs (pale and dark by turns) meeting at the
   * crown, each the arc of a circle centred on the other's foot, and the spandrels over them filled with plaster up to `top`.
   * @param {number[]} stone - The voussoirs' linear colour. `plaster` the spandrels' sRGB hex.
   */
  function pointedArch(room, x, z0, z1, y, top, stone, plaster = PLASTER) {
    const span = z1 - z0 - 0.34,
      rise = span * 0.62,
      a = z0 + 0.17;
    const point = t => {
      // t from 0 (the left foot) to 1 (the right foot)
      const half = t < 0.5,
        u = half ? t * 2 : (1 - t) * 2, // 0 at a foot, 1 at the crown
        th = u * Math.acos(0.5), // up the arc from the foot
        dz = span - span * Math.cos(th),
        dy = span * Math.sin(th) * (rise / (span * Math.sin(Math.acos(0.5))));
      return [half ? a + dz : a + span - dz, y + dy];
    };
    for (let k = 0; k < 2 * ARCH_STONES; k++) {
      const [fromZ, fromY] = point(k / (2 * ARCH_STONES)),
        [toZ, toY] = point((k + 1) / (2 * ARCH_STONES)),
        len = Math.hypot(toZ - fromZ, toY - fromY),
        tilt = Math.atan2(toZ - fromZ, toY - fromY);
      put(room.B.stone, room, x, fromY, fromZ, 0.42, len + 0.02, 0.2, dim(stone, k % 2 ? 1.0 : 0.88), 0, tilt); // a voussoir
      put(
        room.B.plaster,
        room,
        x,
        Math.max(fromY, toY) + 0.08,
        (fromZ + toZ) / 2,
        0.36,
        top - Math.max(fromY, toY) - 0.08,
        Math.abs(toZ - fromZ) + 0.02,
        C(plaster),
      ); // the spandrel over it
    }
  }

  /**
   * An arcade along x = `x`: `bays` bays `bay` metres long from the first column at `from` (along z, increasing), arches
   * springing at `spring`, a gallery's floor at `gallery` behind them, and the wall over them up to `ceiling`, screened with a
   * lattice in each bay. The end bays are walled from the last arch's spring to the ceiling as far as `ends` ([z, z]: the room's
   * end walls), so the aisle behind does not show through. Each column bars the way.
   * @param {object} room - The room.
   * @param {object} o - `x`, `from`, `bay`, `bays`, `ends`, `spring`, `gallery`, `ceiling` (metres); `stone`, `shaft`, `plaster`
   * and `lattice` (sRGB hex).
   */
  function arcade(
    room,
    {
      x,
      from,
      bay,
      bays,
      ends,
      spring,
      gallery,
      ceiling,
      stone: stoneHex = STONE,
      shaft = SHAFT,
      plaster = PLASTER,
      lattice: latticeHex = LATTICE,
    },
  ) {
    const stone = C(stoneHex),
      top = gallery + GALLERY_FLOOR;
    for (let bayIndex = 0; bayIndex <= bays; bayIndex++) {
      const z = from + bayIndex * bay;
      // the column: a base, a shaft, a capital of carved stone
      shape(room.B.stone, room, unitShapes.cyl16, dim(stone, 0.9), x, 0, z, 0.52, 0.3, 0.52);
      shape(room.B.polished, room, unitShapes.cyl16, C(shaft), x, 0.3, z, 0.34, spring - 0.6, 0.34);
      shape(room.B.stone, room, unitShapes.cone16, dim(stone, 1.05), x, spring - 0.05, z, 0.62, -0.3, 0.62);
      put(room.B.stone, room, x, spring - 0.05, z, 0.62, 0.1, 0.62, dim(stone, 0.95));
      barRound(room, x, z, 0.28);
      // the pier over the capital, up to the gallery's floor, that the arches on either side lean on
      put(room.B.plaster, room, x, spring + 0.05, z, 0.4, top - spring - 0.05, 0.56, C(plaster));
      if (ends && (bayIndex === 0 || bayIndex === bays)) {
        // the wall over the end bay, from the last arch's spring to the ceiling: the aisle behind showed black through it
        const end = bayIndex === 0 ? ends[0] : ends[1],
          wallFrom = z + (bayIndex === 0 ? -0.28 : 0.28);
        put(
          room.B.plaster,
          room,
          x,
          spring - 0.05,
          (end + wallFrom) / 2,
          0.4,
          ceiling - spring + 0.05,
          Math.abs(end - wallFrom),
          C(plaster),
        );
      }
      if (bayIndex === bays) break;
      pointedArch(room, x, z, z + bay, spring, top, stone, plaster);
      // over the arch, the gallery's wall with its screened opening
      put(room.B.plaster, room, x, top, z + 0.05, 0.4, ceiling - gallery - GALLERY_FLOOR, 0.3, C(plaster));
      put(room.B.plaster, room, x, top, z + bay / 2, 0.4, 0.5, bay - 0.4, C(plaster));
      put(room.B.plaster, room, x, ceiling - 0.7, z + bay / 2, 0.4, 0.7, bay - 0.4, C(plaster));
      lattice(room, x, gallery + 0.7, z + bay / 2, bay - 0.4, ceiling - gallery - 1.4, { tone: latticeHex });
    }
  }

  return { arcade, pointedArch, lattice };
}
