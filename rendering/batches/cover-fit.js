/**
 * Fits a land's trees and scrub (`createCellLod`) to where the camera is: now and then as the visitor moves, at once when he turns or changes his lens, and
 * held as they are while a scene's shot lasts, so that no tree changes in the middle of it.
 *
 * ```js
 * import { createCellLod } from 'roamwright/rendering/batches/cell-lod.js';
 * import { createCoverFit } from 'roamwright/rendering/batches/cover-fit.js';
 *
 * const cells = [], // each square of ground's trees, as `createCellLod` takes them
 *   lod = createCellLod(),
 *   cover = createCoverFit({ lod, cells, camera, reach: () => ({ mid: 400, high: 120, density: 1, scale: 1, far: 380 }) });
 * await cover.batch(scene);
 * cover.fit(); // every so often
 * cover.fitOnTurn(); // each frame
 * ```
 *
 * @level part
 * @need trees that change to their far versions as the visitor moves, turns or looks through a long lens
 * @module
 */
import { Vector3 } from 'three';
import { detailLens } from '../../runtime/frames/detail-range.js';

const TURNED = Math.cos((3 * Math.PI) / 180), // a turn, and degrees of the lens, after which the cells outside the view are chosen anew
  ZOOMED = 2,
  SHADOW_PAD = 20; // metres past the shadows' own range kept for cells that cast them into the view

/**
 * What `createCoverFit` is told of a page's view, from what the page has: how far each version is drawn, its shadows' range and its watch for cuts.
 *
 * @param {object} page
 * @param {import('three').PerspectiveCamera} page.camera
 * @param {() => object} page.reach As `createCoverFit` takes it, but for the shadows' range.
 * @param {() => number} page.shadows How far the page's shadows reach now, metres; 0 without any. Cells a little further are kept, whose shadows fall in.
 * @param {{ poll: () => boolean, inScene: boolean }} page.cuts Its watch for cuts (`createShotCuts`), one of its own.
 * @param {() => boolean} [page.isPreparing] Whether a scene is being prepared: its first picture is a cut.
 * @returns {{ camera: import('three').PerspectiveCamera, reach: () => object, shot: () => { inShot: boolean, isCut: boolean } }}
 */
export const coverViewOf = ({ camera, reach, shadows, cuts, isPreparing = () => false }) => ({
  camera,
  reach: () => {
    const range = shadows();
    return { shadowRange: range > 0 ? range + SHADOW_PAD : 0, ...reach() };
  },
  // the poll comes first, as it is what tells whether a scene's shot has changed
  shot: () => ({ isCut: cuts.poll() || isPreparing(), inShot: cuts.inScene }),
});

/**
 * Gathers the models whose pictures an atlas is to hold: each cell's `impostor`, where it is a model still (`{ geometry, ... }`), becomes its number.
 *
 * @param {object[]} cells The cells of `createCellLod`.
 * @returns {object[]} The models, each once.
 */
export function impostorModels(cells) {
  const models = [],
    numbers = new Map();
  for (const cell of cells) {
    const { impostor } = cell;
    if (!impostor?.geometry) continue;
    if (!numbers.has(impostor.geometry)) numbers.set(impostor.geometry, models.push(impostor) - 1);
    cell.impostor = numbers.get(impostor.geometry);
  }
  return models;
}

/**
 * Binds the cells to a camera.
 *
 * @param {object} told
 * @param {object} told.lod `createCellLod`'s own.
 * @param {object[]} told.cells
 * @param {import('three').PerspectiveCamera} told.camera
 * @param {() => object} told.reach How far each version is drawn now, metres: `mid`, `high` and `density`, `scale`, as `lod.update` takes them, and what
 *   its options take besides (`farDistance`, `impostorDistance`, `shadowRange`, `shadowMiddle`).
 * @param {number} [told.lens=68] The lens the distances are reckoned at, degrees upright: a longer one reaches further.
 * @param {() => { inShot: boolean, isCut: boolean }} [told.shot] Whether a scene's shot is held, and whether the picture has just been cut.
 * @param {(models: object[]) => Promise<object | null>} [told.atlas] Bakes the atlas of the models' pictures.
 * @param {boolean} [told.isBatched=false] Whether the far copies stand already, so that it is fitted without `batch`.
 * @returns {{ batch: (group: import('three').Object3D) => Promise<object[]>, fit: Function, refit: Function, fitOnTurn: Function, flush: Function }} `batch`
 *   makes the far copies, and until then nothing is fitted; `refit` fits all of them whatever the shot; `flush` draws the pictures asked for so far.
 */
export function createCoverFit({
  lod,
  cells,
  camera,
  reach,
  lens = 68,
  shot = () => ({ inShot: false, isCut: false }),
  atlas = async () => null,
  isBatched = false,
}) {
  const ahead = new Vector3(),
    was = new Vector3(0, 0, 1),
    options = { camera };
  let wasFov = 0;
  function refit(holdHandover = false) {
    if (!isBatched) return;
    was.set(0, 0, -1).applyQuaternion(camera.quaternion);
    wasFov = camera.fov;
    const { mid, high, density, scale, ...own } = reach(),
      { x, y, z } = camera.position;
    Object.assign(options, own, { lensScale: detailLens(camera, lens), holdHandover });
    lod.update(cells, x, z, mid, high, density, y, scale, options);
  }
  function fit() {
    const { inShot, isCut } = shot();
    refit(inShot && !isCut);
  }
  return {
    fit,
    refit: () => refit(),
    async batch(group) {
      const models = impostorModels(cells),
        impostorAtlas = models.length ? await atlas(models) : null,
        batches = lod.batch(cells, group, { impostorAtlas });
      isBatched = true;
      return batches;
    },
    fitOnTurn() {
      if (!isBatched) return;
      ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
      if (ahead.dot(was) < TURNED || Math.abs(camera.fov - wasFov) > ZOOMED) fit();
    },
    flush: () => isBatched && lod.flushImpostors(),
  };
}
