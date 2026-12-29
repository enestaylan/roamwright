/**
 * The recipes of ruins: a length of broken wall, a hole through one, a corner of a house, the shell of one with its floor, or burnt out, the footings that are left of it, a
 * column snapped off or fallen.
 *
 * @level whole
 * @module
 */
import { beamHeap, brokenWall, houseShell } from './ruin-parts.js';
import { brokenColumn, fallenDrums } from './column-ruins.js';
import { stones } from './rock-parts.js';
import { holeThrough } from './wall-hole.js';

// Broken charred stuff, a pale stone among it.
const CINDERS = { least: 0.14, most: 0.7, tall: 0.24, made: 'broken', stone: [0x453d38, 0x3a332f, 0x817870], mottled: 0.28, sunk: 0.2 };

/**
 * What is left of buildings, by name.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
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
  // the roof has come down inside and burnt out: black walls, charred timbers across the floor, cinders within and before the door
  burntHouse: {
    title: 'House burnt out',
    usual: { stone: 0x675044, charred: 0.75, fallen: 0.95, windows: 0, high: 3 },
    recipe: {
      walls: { part: houseShell },
      cinders: { ...CINDERS, part: stones, on: 'walls.floor', wide: 5.6, deep: 4.8, count: 150 },
      ash: { ...CINDERS, part: stones, wide: 11, deep: 9, count: 110 },
      blocks: {
        ...CINDERS,
        part: stones,
        wide: 10,
        deep: 8.5,
        count: 22,
        least: 0.4,
        most: 0.95,
        tall: 0.5,
        made: 'block',
        stone: [0x2e2420, 0x241c19],
      },
      beams: { part: beamHeap, on: 'walls.floor', count: 6, long: 4.4, wide: 2.8, thick: 0.2, charred: 0.8 },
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
