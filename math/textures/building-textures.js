/**
 * The tiles of what is built, as fills by name: cut stone, rubble, plaster, planks, roof tiles, a timber's grain and woven cloth. A worker paints
 * them (`fillPixels`), or the page itself where there is none.
 *
 * ```js
 * import { buildingTextureFills } from 'roamwright/math/textures/building-textures.js';
 * import { fillPixels } from 'roamwright/math/textures/surface-textures.js';
 *
 * const fills = buildingTextureFills({ seed: 4 }),
 *   pixels = fillPixels(fills.rubble); // four bytes a texel, 512 a side
 * ```
 *
 * @level matter
 * @need stone, plaster, planks and tiles for buildings, painted off the page
 * @module
 */
import { createHash } from '../numbers/random.js';
import { createNoise } from '../numbers/noise.js';
import { createClothTextures } from './cloth-textures.js';
import { createSurfaceTextures } from './surface-textures.js';

/**
 * @param {object} [options]
 * @param {number} [options.seed=0] Another seed, other stones and other boards.
 * @param {number} [options.threads=64] Threads of the cloth on a side of its tile.
 * @returns {Record<'stone' | 'rubble' | 'limed rubble' | 'coursed rubble' | 'brick' | 'plaster' | 'wood' | 'roof' | 'timber' | 'weave' | 'crumple', { size: number, make: () => Function, cost?: number }>}
 *   Each with its `size` in texels, what `make`s it, and its `cost` beside an ordinary job's, as `createTextureFills` takes them.
 */
export function buildingTextureFills({ seed = 0, threads = 64 } = {}) {
  const surfaces = createSurfaceTextures({ noise: createNoise(seed), hash2: createHash(seed) }),
    cloth = createClothTextures({ seed, foldSeed: seed + 4127, threads });
  return {
    stone: { size: 512, make: surfaces.ashlar, cost: 3 },
    rubble: { size: 512, make: () => surfaces.rubble({ mortar: 112 }), cost: 4 },
    'limed rubble': { size: 512, make: () => surfaces.rubble({ big: 7, small: 13, mortar: 158, joint: 0.0065, rim: 0.012 }), cost: 4 }, // laid in fresh white lime, full to the stones' faces
    'coursed rubble': { size: 512, make: () => surfaces.coursedRubble({ seed: 911 + seed }), cost: 4 }, // rough stones in wavering rows, as a town's wall was built
    brick: { size: 256, make: () => surfaces.brick({ seed: 733 + seed, courses: 16, perCourse: 4 }), cost: 2 },
    plaster: { size: 256, make: () => surfaces.plaster({ courseDepth: 0, trowelled: true }) }, // laid on by hand: no courses show through it
    wood: { size: 256, make: surfaces.planks },
    roof: { size: 256, make: surfaces.roofTiles },
    timber: { size: 256, make: surfaces.timberGrain, cost: 2 },
    weave: { size: 256, make: cloth.weave },
    crumple: { size: 256, make: cloth.crumple },
  };
}
