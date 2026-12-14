/**
 * The room kit: interiors built as spaces of their own from a description in code (a room's size, its walls and their
 * openings, its floors and ceilings, beams, hearths, lamps, stairs, arcades and furniture placed by name) and a seed. A room
 * is started with `startRoom`, laid out with the kit's builders in its own frame, and finished with `finishRoom`
 * (rendering/room-space.js), which meshes it with its light baked in. The kit holds no world: a world makes one with its unit
 * shapes, its seeded hash and a hook for the light sites its flames and hearths make.
 * @module
 */

import { createHash } from '../math/random.js';
import { createUnitShapes } from './primitives.js';
import { createRoomArcade } from './room-arcade.js';
import { createRoomDome } from './room-dome.js';
import { createRoomFlames } from './room-flames.js';
import { bar, barRound, occludeRoom, onWall, panel, put, shape, startRoom, wallBox, wallFrame } from './room-frame.js';
import { createRoomFurniture } from './room-furniture.js';
import { createRoomHangings } from './room-hangings.js';
import { createRoomHearth } from './room-hearth.js';
import { createRoomHewn } from './room-hewn.js';
import { createRoomOpenings } from './room-openings.js';
import { createRoomStairs } from './room-stairs.js';
import { createRoomSurfaces } from './room-surfaces.js';

/**
 * Makes a room kit.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`; the world's own keep its rocks as they were).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1) of two whole numbers and a salt
 * (`createHash`), which gives each board, tile, pane, plank, book and step its tone: the world's seeded hash keeps its rooms.
 * @param {(site: object) => void} [options.addSite] - Takes each light site a flame makes and each fire site a hearth makes, in
 * world coordinates with the room's id as its `space` (as `createFlameSources` reads them).
 * @returns {object} Every builder of a room, flat: the frame (`startRoom`, `put`, `shape`, `panel`, `bar`, `barRound`,
 * `occludeRoom`, `wallFrame`, `onWall`, `wallBox`), its surfaces (`boards`, `tiles`, `wallRun`, `wainscot`, `posts`,
 * `beamedCeiling`, `plainCeiling`, `slabFacing`, `slabWall`, `wallLedge`, `wallTiles`), its openings' fills (`glazed`,
 * `doorLeaf`), its lights (`flame`, `candle`, `chain`, `hangingLamp`, `hangingLantern`, `brazier`, `censer`, `wallTorch`,
 * `wallCresset`, `wallSconce`, `candleLedge`, `hearth`), its hangings (`wallHanging`, `curtain`, `poleBanner`, `wallBanner`,
 * `wallPegs`), its dome (`dome`, `ceilingRound`), stairs (`stairFlight`, `stairBalustrade`, `flightHeight`, `spiralStair`),
 * passages cut through rock (`hewnPassage`, `passageAt`), an arcade (`arcade`, `pointedArch`, `lattice`) and furniture (`table`, `bench`, `stool`, `chair`, `barrel`, `tankard`,
 * `jug`, `bottle`, `books`, `shelves`, `cards`, `rug`, `turn`).
 */
export function createRoomKit({ shapes = createUnitShapes(), hash = createHash(), addSite = () => {} } = {}) {
  const surfaces = createRoomSurfaces({ hash });
  return {
    startRoom,
    put,
    shape,
    panel,
    bar,
    barRound,
    occludeRoom,
    wallFrame,
    onWall,
    wallBox,
    ...surfaces,
    ...createRoomOpenings({ shapes, hash }),
    ...createRoomFlames({ shapes, hash, addSite }),
    ...createRoomHangings({ shapes, hash }),
    ...createRoomHearth({ shapes, addSite }),
    ...createRoomDome({ shapes, hash, tiles: surfaces.tiles }),
    ...createRoomStairs({ shapes, hash }),
    ...createRoomHewn({ hash }),
    ...createRoomArcade({ shapes }),
    ...createRoomFurniture({ shapes, hash }),
  };
}
