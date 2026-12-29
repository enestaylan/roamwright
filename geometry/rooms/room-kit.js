/**
 * The room kit: interiors built as spaces of their own from a description in code (a room's size, its walls and their
 * openings, its floors and ceilings, beams, hearths, lamps, stairs and arcades, placed by name) and a seed. A room
 * is started with `startRoom`, laid out with the kit's builders in its own frame, and finished with `finishRoom`
 * (rendering/rooms/room-space.js), which meshes it with its light baked in. The kit holds no world: a world makes one with its unit
 * shapes, its seeded hash and a hook for the light sites its flames and hearths make.
 *
 * ```js
 * const { startRoom, shell } = createRoomKit(),
 *   cellar = startRoom('cellar', { x: 0, z: 0 });
 * shell(cellar, {
 *   high: 2.4,
 *   walls: [
 *     { from: [-3, -2], to: [3, -2] },
 *     { from: [3, -2], to: [3, 2] },
 *     { from: [3, 2], to: [-3, 2], gaps: [{ at: 1.5, wide: 1, high: 2, door: { open: 0.4 } }] },
 *     { from: [-3, 2], to: [-3, -2] },
 *   ],
 *   floors: [{ x: [-3, 3], z: [-2, 2] }],
 *   ceilings: [{ x: [-3, 3], z: [-2, 2] }],
 * });
 * ```
 *
 * @level place
 * @need a room indoors with walls, a floor, a ceiling, lamps and furniture
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { createUnitShapes } from '../builder/primitives.js';
import { createRoomArcade } from './room-arcade.js';
import { createRoomBelongings } from './room-belongings.js';
import { createRoomDome } from './room-dome.js';
import { createRoomFlames } from './room-flames.js';
import { bar, barRound, occludeRoom, onWall, panel, put, shape, startRoom, topRoom, turn, wallBox, wallFrame } from './room-frame.js';
import { createRoomHearth } from './room-hearth.js';
import { createRoomHewn } from './room-hewn.js';
import { createRoomOpenings } from './room-openings.js';
import { createRoomShell } from './room-shell.js';
import { createRoomStairs } from './room-stairs.js';
import { createRoomSurfaces } from './room-surfaces.js';

/**
 * Makes a room kit.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`; the world's own keep its rocks as they were).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1) of two whole numbers and a salt
 * (`createHash`), which gives each board, tile, pane, plank, card and step its tone: the world's seeded hash keeps its rooms.
 * @param {(site: object) => void} [options.addSite] - Takes each light site a flame makes and each fire site a hearth makes, in
 * world coordinates with the room's id as its `space` (as `createFlameSources` reads them).
 * @returns {object} Every builder of a room, flat: the frame (`startRoom`, `put`, `shape`, `panel`, `bar`, `barRound`,
 * `occludeRoom`, `topRoom`, `wallFrame`, `onWall`, `wallBox`, `turn`), its surfaces (`boards`, `tiles`, `wallRun`, `wainscot`, `posts`,
 * `beamedCeiling`, `plainCeiling`, `cofferedCeiling`, `slabFacing`, `slabWall`, `wallLedge`, `wallTiles`), its openings' fills (`glazed`,
 * `doorLeaf`), all of these at once from rows of data (`shell`), its lights (`lamp`, `flame`, `candleLedge`, `hearth`, `plainHearth`), its
 * dome (`dome`, `ceilingRound`), stairs (`stairFlight`, `stairBalustrade`, `stairSkirt`, `levelRail`, `flightHeight`, `spiralStair`),
 * passages cut through rock (`hewnPassage`, `passageAt`), an arcade (`arcade`, `pointedArch`, `lattice`), and what people leave about them (`coverlet`, `cards`, `laidCrossbow`). Its
 * furniture is the engine's things by name: `furnish` of `furnish.js`.
 */
export function createRoomKit({ shapes = createUnitShapes(), hash = createHash(), addSite = () => {} } = {}) {
  const surfaces = createRoomSurfaces({ hash }),
    flames = createRoomFlames({ shapes, addSite }),
    openings = createRoomOpenings({ shapes, hash }),
    hearths = createRoomHearth({ shapes, addSite, flame: flames.flame });
  return {
    startRoom,
    put,
    shape,
    panel,
    bar,
    barRound,
    occludeRoom,
    topRoom,
    wallFrame,
    onWall,
    wallBox,
    turn,
    ...surfaces,
    ...openings,
    ...flames,
    ...hearths,
    ...createRoomShell({ ...surfaces, ...openings, ...hearths, ...flames }),
    ...createRoomDome({ shapes, hash, tiles: surfaces.tiles }),
    ...createRoomStairs({ shapes, hash }),
    ...createRoomHewn({ hash }),
    ...createRoomArcade({ shapes }),
    ...createRoomBelongings({ shapes, hash }),
  };
}
