/**
 * A land as the page reads it once it is baked: the height feet meet (the finest mesh's triangles, the finer ground beside a ditched
 * road, a cliff's rock, the face of a mound), what covers the ground, its colour and the water over it, each read off the land's sheet.
 *
 * ```js
 * import { createLand } from 'roamwright/geometry/land/land.js';
 * import { createLandReaders } from 'roamwright/geometry/land/land-readers.js';
 * import { LAND_CHANNELS } from 'roamwright/geometry/land/land-sheet.js';
 *
 * const land = createLand({ point: (sheet, k, x) => (sheet.heights[k] = x / 100) });
 * land.layOut({ frame: { cells: 32, stride: 65, spacing: 4, x0: 0, z0: 0, size: 256, channels: LAND_CHANNELS } });
 * land.bakeRows(land.sheet, 0, 65);
 *
 * const readers = createLandReaders({ land });
 * readers.heightAt(100, 60); // 1
 * ```
 *
 * @level part
 * @need the ground a visitor stands on, its cover, colour and water, asked of a baked land
 * @module
 */
import { readWaterDepth } from './land-sheet.js';

const NO_DITCHES = Object.freeze({ layOver: () => {}, sunkAt: () => 0, relief: () => 0, strips: () => [] }),
  NO_CLIFFS = Object.freeze({ groundAt: () => -Infinity, sunkAt: () => 0 }),
  NO_MOUNDS = Object.freeze({ faces: [], heightAt: () => -Infinity, cliffMounds: () => [], layFaces: () => [] });

/**
 * Makes the readers of a land's baked sheet.
 * @param {object} options
 * @param {ReturnType<import('./land.js').createLand>} options.land - The land; its `sheet` has the channels of `LAND_CHANNELS`, and an `id`
 *   of its own while it is laid out with earthworks of its own (a worker stood on its heights alone has none).
 * @param {() => void} [options.ready] - Lays out the land's earthworks, once, before what is laid over them is read.
 * @param {ReturnType<import('./land-ditches.js').createDitchedGround>} [options.ditched] - The finer ground beside its ditched roads.
 * @param {ReturnType<import('./land-mound-faces.js').createMoundFaces>} [options.mounds] - The faces of its mounds' cliffs.
 * @param {ReturnType<import('./cliff-faces.js').createCliffFaces>} [options.cliffs] - The rock of its cliffs.
 * @returns {{ heightAt: (x: number, z: number) => number, meshHeightAt: (x: number, z: number) => number, sunkAt: (k: number, lod?: number) => number,
 *   ditchStrips: () => object[], cliffMounds: () => object[], layMoundFaces: (mounds: object[]) => object[], coverAt: (x: number, z: number, out: number[]) => number[],
 *   moundAt: (x: number, z: number) => number, waterDepthAt: (x: number, z: number) => number, colourAt: (x: number, z: number, out: number[]) => number[] }}
 *   `heightAt` is the ground feet meet, `meshHeightAt` the triangles of its finest mesh alone. `sunkAt` says how many metres that mesh is
 *   drawn lower at point k, under finer ground or a cliff's face, at a level of detail. `ditchStrips` is the finer ground in pieces, for its
 *   meshes. `cliffMounds` lists the mounds that have a cliff side, and `layMoundFaces` lays their faces, on the page or in a worker.
 *   `coverAt` writes what covers a place (sand, scrub, hardpan, town), 0 to 1 each, `moundAt` how far it is a dead city's heap,
 *   `waterDepthAt` the metres of water over it, down to -2 where it stands clear, and `colourAt` its colour in sRGB bytes.
 */
export function createLandReaders({ land, ready = () => {}, ditched = NO_DITCHES, mounds = NO_MOUNDS, cliffs = NO_CLIFFS }) {
  const { sheet, heightAt: meshHeightAt, pointAt } = land;
  // The finer ground is laid over the sheet on the first question asked of the land, in whichever thread asks it.
  let ditchedFor = null; // the land it is laid over
  function ditchesLaid() {
    if (!sheet.id) return false;
    if (ditchedFor !== sheet.id) {
      ready();
      ditched.layOver(sheet);
      ditchedFor = sheet.id;
    }
    return true;
  }
  function heightAt(x, z) {
    const rock = cliffs.groundAt(x, z);
    if (rock > -Infinity) return rock;
    const height = meshHeightAt(x, z) + (ditchesLaid() ? ditched.relief(x, z) : 0);
    return mounds.faces.length ? Math.max(height, mounds.heightAt(x, z)) : height;
  }
  return {
    heightAt,
    meshHeightAt,
    sunkAt: (k, lod) => Math.max(ditchesLaid() ? ditched.sunkAt(k) : 0, cliffs.sunkAt(k, lod)),
    ditchStrips: () => (ditchesLaid() ? ditched.strips() : []),
    cliffMounds() {
      ready();
      return mounds.cliffMounds();
    },
    layMoundFaces: list => mounds.layFaces(list, sheet),
    coverAt(x, z, out) {
      const k = pointAt(x, z) * 4;
      for (let c = 0; c < 4; c++) out[c] = sheet.cover[k + c] / 255;
      return out;
    },
    moundAt: (x, z) => sheet.tel[pointAt(x, z)] / 255,
    waterDepthAt: (x, z) => readWaterDepth(sheet.depth, pointAt(x, z)),
    colourAt(x, z, out) {
      const k = pointAt(x, z) * 3;
      for (let c = 0; c < 3; c++) out[c] = sheet.colors[k + c];
      return out;
    },
  };
}
