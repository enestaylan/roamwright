/**
 * One column of a cliff's face: the points from the land's top, over the worn brow, down the rock and out over the scree at its foot.
 * What the rock does there is `geometry/land/cliff-rock.js`'s; where the column stands, `geometry/land/cliff-rim.js`'s. For
 * `geometry/land/cliff-faces.js`. Plain arithmetic, the same on a page and in a worker.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { rolledWall } from './kept-wall.js';

/** Laid so far, a face stands in the land's place: under it the land is drawn lower, and one laid less is the land's own surface. */
export const STANDS = 0.3;

const SCREE_REACH = 34, // the furthest a cliff's scree runs out from its foot
  FALLS_AWAY = 2, // metres under the foot at which the ground before it has fallen away: the lip of another cliff, which no scree spans
  LEDGE = 12, // over how many metres more than the points that bear on a kept wall a face leaves it, and how many times its height
  BEARS = 2.5, // over its foot those points stay
  SUNK = 0.6, // metres in the land a face lies where it has given way to it
  LUMPS = 825,
  WORN = 823,
  FANS = 824,
  ROLLS = 833;

/**
 * @typedef {object} CliffColumn
 * @property {number} x - Its place on the rim.
 * @property {number} z - The other way.
 * @property {number} nx - The way out of the rock there.
 * @property {number} nz - The other way.
 * @property {number} laid - How far a face is laid there, 0 to 1.
 * @property {number} wall - The first of its rows that is on the wall; those before lie on the top.
 * @property {number} kept - The height under which no point of the land is lowered there, for the wall that is kept, or -Infinity.
 * @property {Float32Array} out - Metres out from the rim of each row, from the top's inmost to the scree's last.
 * @property {Float32Array} height - And the height of each.
 */

/**
 * @typedef {object} ColumnEnds
 * @property {import('./cliff-rock.js').CliffPlace} place - The wall there, as the rock is read.
 * @property {number} round - Metres down the brow is worn round.
 * @property {number} base - The height its scree lies against the wall, or the height up to which the wall is kept.
 * @property {number} baseOut - How far out the wall stands there.
 * @property {number} run - Metres the scree runs out from there.
 * @property {number} most - And the most it may, where the ground before it falls away.
 * @property {number} kept - The height under which no point of the land is lowered, for the wall that is kept, or -Infinity.
 * @property {(y: number) => number} landOut - Metres out from the rim at which the land's own wall stands at a height.
 * @property {(y: number) => number} [keptOut] - And that wall's face where it is kept, rolled smooth (`geometry/land/kept-wall.js`).
 */

/**
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {import('./cliff-rock.js').CliffRock} options.rock - The rock, its beds laid.
 * @param {object} options.form - The shape of the faces, `CLIFF_FACE_SHAPE` of `geometry/land/cliff-faces.js` with any changes.
 * @returns {{ endsOf: (point: object, land: (x: number, z: number) => number, bare: number, whole?: number) => ColumnEnds,
 *   layColumn: (point: object, ends: ColumnEnds, levels: number[], screeRows: number, land: (x: number, z: number) => number) => CliffColumn }}
 *   How a column at a surveyed point of a rim ends at its brow and its foot, `bare` metres of the wall being kept and a wall
 *   `whole` metres high being worn wholly, and the column
 *   itself, a row to each of `levels`.
 */
export function createCliffColumns({ vnoise, rock, form }) {
  // Metres out from the rim at a point of it at which the wall of the ground `land` stands at a height. Read once it is asked for.
  function wallOf({ x, z, nx, nz, inner, outer }, land) {
    const walls = []; // how far out it stands, by height from the foot up
    return y => {
      if (!walls.length) {
        for (let at = outer + 2; at > -inner - 6; at -= 0.5) walls.push([land(x + nx * at, z + nz * at), at]);
        // from the lowest place up: beyond it another cliff's wall may rise already
        const lowest = walls.reduce((low, [height], i) => (height <= walls[low][0] ? i : low), 0);
        walls.splice(0, lowest);
      }
      return (walls.find(([height]) => height >= y) ?? walls.at(-1))[1];
    };
  }

  function endsOf(point, land, bare, whole = form.whole) {
    const { x, z, nx, nz, along, top, foot, apron, reachOut } = point,
      warp = rock.warpAt(x, z),
      worked = clamp((top - foot) / whole, 0.2, 1),
      gully = rock.gullyAt(along),
      cap = rock.capAt(along),
      drop = worked * (gully.drop + cap.thick) + form.notch * worked * sstep(1.2, 4.5, rock.jointAt(along, 0)),
      round = worked * lerp(form.round[0], form.round[1], 1.6 * vnoise(along * 0.043, 5, WORN) ** 2),
      brow = Math.max(foot + 1, top - round - drop),
      tall = Math.max(1, brow - foot),
      place = { along, inner: point.inner, outer: point.outer, brow, foot, warp, worked },
      fan =
        1.5 * vnoise(along * 0.024, 9, FANS) ** 2 +
        0.35 * sstep(1.5, 4.5, rock.jointAt(along, 0.9)) +
        0.12 * rock.fallenAt(along, 0.75) +
        0.045 * gully.back,
      heaped = Math.min(worked * lerp(form.scree[0], form.scree[1], Math.min(1, fan)), tall * 0.42),
      footOut = Math.min(rock.standsOut(place, foot), reachOut);
    let room = point.outer - footOut + 1; // metres of level ground before the wall: its scree lies on that and heaps no higher than it bears
    while (room < SCREE_REACH && land(x + nx * (footOut + room), z + nz * (footOut + room)) > foot - FALLS_AWAY) room += 1.5;
    const heap = room < SCREE_REACH ? Math.min(heaped, Math.max(0, room) * form.repose) : heaped,
      base = Math.min(brow, foot + Math.max(heap, apron));
    const landOut = wallOf(point, land);
    if (bare > 0) {
      const ledge = Math.min(brow, foot + bare),
        kept = Math.min(brow, foot + BEARS * bare),
        keptOut = wallOf(point, rolledWall(land, nx, nz));
      return { place, round, base: ledge, baseOut: keptOut(ledge), run: 1, most: 1, kept, landOut, keptOut };
    }
    const baseOut = Math.min(rock.standsOut(place, base), reachOut),
      lies = metres => land(x + nx * (baseOut + metres), z + nz * (baseOut + metres));
    const most = room < SCREE_REACH ? Math.max(1.5, footOut + room - baseOut - 4.5) : SCREE_REACH; // it is laid 1.5 m further than it runs
    let run = Math.min(3, most);
    while (run < most && lies(run) < base - run * form.repose) run += 1.5;
    while (run < most && lies(run) > base - run * 0.12) run += 1.5; // the land's own wall, where it stands higher, is under the face
    return { place, round, base, baseOut, run, most, kept: -Infinity, landOut };
  }

  function layColumn(point, ends, levels, screeRows, land) {
    const { x, z, nx, nz, laid, inner, top, along, half, reachIn, reachOut } = point,
      { place, round, base, baseOut, run, kept, landOut, keptOut } = ends,
      { brow, foot, warp, worked } = place,
      rows = form.onTop.length + levels.length + screeRows,
      out = new Float32Array(rows),
      height = new Float32Array(rows),
      stays = kept > -Infinity,
      lowest = stays ? foot : base, // before a wall that is kept the rock goes on down to its foot, and is no thicker than a skin
      gully = rock.gullyAt(along),
      cap = rock.capAt(along),
      notch = form.notch * worked * sstep(1.2, 4.5, rock.jointAt(along, 0)),
      share = sstep(STANDS, 1, laid);
    let row = 0;
    const lay = (metres, y, ground) => {
      const at = clamp(metres, -reachIn, reachOut);
      // where a face gives way it goes over into the land's own surface: its wall draws to the land's wall, the rest to its height
      if (share < 1 && ground === undefined) out[row] = lerp(landOut(y) - SUNK, at, share);
      else out[row] = at;
      height[row++] = share < 1 && ground !== undefined ? lerp(ground - SUNK, y, share) : y;
    };
    const stands = y => {
      const at = rock.standsOut(place, y);
      // where the wall under it is kept, the rock stands before it, and is free only over the points of the land that bear on it
      return stays ? lerp(keptOut(Math.max(y, foot + 0.5)), at, sstep(base, kept + LEDGE, y)) : at;
    };
    // the wall's own top as it is laid: where the face gives way its brow draws back with it, or it would hang out before the wall
    const browOut = share < 1 ? lerp(landOut(brow) - SUNK, stands(brow), share) : stands(brow),
      narrow = Math.min(1, Math.max(16, half + browOut) / form.onTop[0]); // its rows draw together on a narrow top
    for (const apart of form.onTop) {
      const metres = apart * narrow,
        at = browOut - metres,
        whole = Math.min(at, -inner - 3), // the land's top is read where it is whole
        lies = land(x + nx * whole, z + nz * whole),
        level = lerp(top, lies, sstep(-inner - 3, -inner - 9, at)),
        rolls = 1.4 * worked * (vnoise((x + nx * at) * 0.13, (z + nz * at) * 0.13, ROLLS) - 0.5) * sstep(30, 9, metres),
        worn =
          worked * form.shoulder * vnoise(along * 0.012, 11, WORN) * sstep(form.onTop[0], 0, metres) +
          round * Math.exp(-metres / (0.8 + round * 0.7)) +
          worked * cap.thick * sstep(cap.wide + 3, cap.wide - 1, metres) +
          worked * gully.drop * Math.exp(-((metres / (6 + 0.9 * gully.back)) ** 2)) +
          notch * Math.exp(-((metres / 8) ** 2));
      // behind the brow of a hill that is cut by its cliff the land goes down again, and the rock with it
      lay(at, Math.min(Math.max(brow, level - worn + rolls), lies + 1) + 0.06, land(x + nx * at, z + nz * at));
    }
    for (const level of levels) {
      const y = clamp(level + warp, lowest, brow);
      lay(stands(y), y);
    }
    for (let k = 1; k <= screeRows; k++) {
      if (stays) {
        lay(stands(foot), foot - 0.4 * k); // into the ground before it
        continue;
      }
      const part = k / screeRows,
        metres = part * (run + 1.5),
        at = Math.min(baseOut + metres, reachOut),
        px = x + nx * at,
        pz = z + nz * at,
        ground = land(px, pz),
        lumps = 0.9 * (vnoise(px * 0.31, pz * 0.31, LUMPS) - 0.4) * sstep(1, 0.6, part),
        heap = Math.max(Math.min(foot, ground), base - metres * form.repose * (1.12 - 0.12 * part)) + lumps;
      lay(at, k === screeRows ? ground - 0.4 : Math.max(heap, Math.min(ground + 0.05, base - metres * 0.12)), ground);
    }
    return { x, z, nx, nz, laid, wall: form.onTop.length, kept, out, height };
  }
  return { endsOf, layColumn };
}
