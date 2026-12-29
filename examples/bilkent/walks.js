/** All that is walked on by a line: the paths of the map, and those from the doors of the staff's houses. @module */
import { PATHS } from './data/map.js';
import { HOUSE_PATHS } from './lojmans/house-paths.js';

/** Rows of `width`, metres, and `line`, as `readMapLine` reads it; `isDoors` where it leads to a door, and has steps where it is steep. */
export const WALKS = [...PATHS, ...HOUSE_PATHS.map(row => ({ ...row, isDoors: true }))];
