/**
 * What a plan sets down with its back to a wall stands before it and not in it: a plan tells the middle of a bench, and how far the bench reaches behind that middle is the bench's own.
 *
 * @level place
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';
import { roomOf } from '../props/spread.js';
import { THINGS } from '../props/thing-kinds.js';
import { stretchesOf } from './room-dressing.js';

const GAP = 0.02, // metres between the back of a thing and the wall
  DEEPEST = 0.45, // a thing that would have to come farther than this was not meant to stand at that wall
  STRAIGHT = 0.97, // how squarely it has to have its back to the wall, a cosine
  STANDS = 0.3; // metres over the floor above which a thing hangs

/**
 * Moves the places of a row of things out of the walls they have their backs to.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`.
 * @param {object} row As `furnishRows` takes it, in the plan's own metres. Read of it: its `thing` by name, its `places`, how high it stands over the floor (`y`), whether one
 *   walks against it (`bars: false` for what one walks through), and what the thing itself is told, for how deep it is.
 * @param {object} [list] The world's own kinds of things.
 * @returns {object} The row, or one like it whose `places` are moved. What hangs, what one walks through and what stands out of doors is left where it is.
 */
export function offWalls(building, room, row, list) {
  const { thing, places, y = 0, bars, ...told } = row,
    kind = kindOf('thing', thing, { builtIn: THINGS, list });
  if (!room.round || !places || y > STANDS || kind.hangs || (bars ?? kind.bars) === false) return row;
  const { wide, deep, back = deep / 2 } = roomOf(kind, told),
    walls = stretchesOf(building, room);
  return {
    ...row,
    places: places.map(place => {
      const [x, z, yaw = 0] = Array.isArray(place) ? place : [place.x, place.z, place.yaw];
      let [most, way] = [0, null];
      for (const { frame, offset, u0, u1 } of walls) {
        if (Math.sin(yaw) * frame.nx + Math.cos(yaw) * frame.nz < STRAIGHT) continue;
        const [px, pz] = [x - frame.x, z - frame.z],
          along = px * frame.ax + pz * frame.az,
          into = back + GAP - (px * frame.nx + pz * frame.nz - offset);
        if (along < u0 - wide / 4 || along > u1 + wide / 4 || into <= most || into > DEEPEST) continue;
        [most, way] = [into, frame];
      }
      if (!way) return place;
      const [mx, mz] = [x + way.nx * most, z + way.nz * most];
      return Array.isArray(place) ? [mx, mz, ...place.slice(2)] : { ...place, x: mx, z: mz };
    }),
  };
}
