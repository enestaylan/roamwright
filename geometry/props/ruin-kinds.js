/**
 * The recipes of ruins: a length of broken wall, a hole through one, a corner of a house, the shell of one with its floor, the footings that are left of it, a
 * column snapped off or fallen.
 *
 * @level whole
 * @module
 */
import { beamHeap, brokenColumn, brokenWall, fallenDrums, houseShell } from './ruin-parts.js';
import { stones } from './rock-parts.js';
import { holeThrough } from './wall-hole.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} What is left of buildings, by name. */
export const RUINS = {
  holeThrough: { title: 'Hole broken through a wall', recipe: { hole: { part: holeThrough } } },
  brokenWall: { title: 'Broken wall', recipe: { wall: { part: brokenWall } } },
  // two walls that hold each other up
  brokenCorner: {
    title: 'Corner of a ruined house',
    usual: { high: 3, fallen: 0.6 },
    recipe: { wall: { part: brokenWall, long: 4.5 }, other: { part: brokenWall, on: 'wall.ends.0', long: 3.6 } },
  },
  houseShell: {
    title: 'Ruined house',
    recipe: {
      walls: { part: houseShell },
      rubble: {
        part: stones,
        on: 'walls.floor',
        lay: 'heaped',
        wide: 3.4,
        deep: 2.6,
        high: 0.6,
        least: 0.18,
        most: 0.75,
        count: 60,
        made: 'block',
      },
      beams: { part: beamHeap, on: 'walls.floor' },
    },
  },
  footings: {
    title: 'Footings of a house',
    usual: { high: 0.7, fallen: 0.75, course: 0.28, litter: 1.5, windows: 0 },
    recipe: { walls: { part: houseShell } },
  },
  brokenColumn: { title: 'Broken column', recipe: { column: { part: brokenColumn } } },
  column: { title: 'Column', usual: { high: 4.6 }, recipe: { column: { part: brokenColumn, snapped: 0, capital: 0.42 } } },
  fallenColumn: { title: 'Fallen column', recipe: { drums: { part: fallenDrums } } },
};
