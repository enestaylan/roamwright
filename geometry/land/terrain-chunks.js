/**
 * Render a heightfield in chunks and change each chunk’s mesh resolution as the camera moves.
 *
 * ```js
 * const land = createLandSheet({ x0: -640, z0: -640, spacing: 10, stride: 129, cells: 32, channels: LAND_CHANNELS }); // baked before
 * const update = terrainChunks(scene, land, material, { camera, createBatch: with_ => new THREE.BatchedMesh(64, 1e6, 2e6, with_) });
 * // each frame
 * update();
 * ```
 *
 * @level place
 * @need ground many kilometres wide, fine underfoot and coarse far off
 * @module
 */

import * as THREE from 'three';
import { buildChunkArrays, buildFineChunkArrays, chunkShapeError } from './terrain-chunk-arrays.js';

// Bind arrays made on either the page or a worker. Their bounds are needed by the batches' view culling.
function chunkGeometry({ positions, normals, colors, uv, horizon0, horizon1, indices, groups }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (horizon0 && horizon1) {
    geometry.setAttribute('aHorizon0', new THREE.BufferAttribute(horizon0, 4, true));
    geometry.setAttribute('aHorizon1', new THREE.BufferAttribute(horizon1, 4, true));
  }
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  for (const [start, count, materialIndex] of groups) geometry.addGroup(start, count, materialIndex);
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Builds the ground at its coarsest or, with `initialPosition` {x, y, z}, at the levels seen from that position, and returns
 * the updater that follows `camera.position` as the viewer moves (`update(force)`).
 *
 * `materials` is the pair every chunk is drawn with (ground, deep bed), or a function giving the pair (or the one material)
 * for the chunk that covers (x0, z0) to (x1, z1). All chunks of one material are one batch of geometry pieces: those in view
 * are drawn together, and a chunk's vertices are on the card only, at the one level it is shown at.
 *
 * `createBatch(material)` makes the batch a material's chunks are drawn from, and may give it a place in the frame's order
 * (`renderOrder`): Three draws opaque things by program and material, oldest first, not from the near to the far, so a ground
 * whose shader is dear and was compiled first is shaded in full under everything that then covers it. Where pixels are what a
 * frame costs (a phone), a later place has it drawn after what covers it, with the same picture.
 * @param {THREE.Object3D} parent - Where the batches are added.
 * @param {object} land - The heightfield: `cells` a chunk's side, `stride`, `spacing` (metres), `x0`, `z0`, `heights`,
 *   `colors` (sRGB bytes), `normals` or `normalAt(k, out)`, `bedY` (below which triangles are the deep bed's), and optionally
 *   `horizon`, `sunkAt`, and `relief(x, z)` with `groundAt(x, z)` for a finer level near the eye.
 * @param {*} materials
 * @param {object} options
 * @param {{ position: THREE.Vector3 }} options.camera
 * @param {(material: *) => THREE.Object3D} options.createBatch
 * @param {() => number} [options.lodScale] - Multiplies every distance (detail quality).
 * @param {[number, number, number]} [options.distances] - Metres from the eye within which a chunk is drawn at level 0, 1
 *   and 2 (each level halves the points a side); beyond the last, level 3.
 * @param {number} [options.shapeError] - Metres to a metre from the eye that a chunk's triangles may miss the ground by beyond the
 *   first two distances: one that misses it by more is drawn at a finer level, down to level 1, so a summit or a crest on the
 *   skyline keeps its shape where a plain at the same distance is drawn with a few triangles.
 * @param {Array<{ box: number[], range: number, level: number, lowers?: boolean }>} [options.held] - Ground over which something finer is laid
 *   on the mesh at a level of detail or finer, a list that may fill later: within `range` metres of its `box` [x0, z0, x1,
 *   z1] the chunks under it are kept at `level` (0 the finest) or finer, and the updater sets its `fine` once they all stand so.
 *   With `lowers`, the land's `sunkAt` draws the ground lower under it from when it joins the list: that ground is drawn again, and
 *   the piece is held a chunk and a half further, so that it covers the ground wherever it is drawn lower.
 * @param {{ x: number, y: number, z: number }} [options.initialPosition]
 * @param {number} [options.fineRange] - Metres from the eye, across the ground, within which a land with `relief` is drawn at
 *   its finest level.
 * @param {number} [options.fineHeight] - Metres above the ground under which the eye must be for the finest level.
 * @param {number} [options.fineParts] - Parts each cell of the grid is split into each way at the finest level.
 * @param {number} [options.textureMetres] - Metres of ground one unit of the texture coordinates spans.
 * @param {number} [options.altitudeStart] - Metres of height above which the eye's height counts towards its distance.
 * @param {number} [options.altitudeWeight] - How much of the height above `altitudeStart` counts.
 * @param {number} [options.checksPerFrame] - Chunks looked at in a frame (one at most is rebuilt).
 * @param {(job: string, input: object, fallback: () => object) => Promise<object>} [options.runFine] - Build a fine chunk
 *   off the page. Input is `{ ci, cj, parts, textureMetres, bedY }`; `fallback` builds the same arrays here if the worker
 *   cannot answer. One request is outstanding at a time, and the old level stays visible until its replacement is ready.
 * @param {string} [options.fineJob='terrain chunk'] - Job name passed to `runFine`.
 * @returns {(force?: boolean) => void}
 */
export function terrainChunks(
  parent,
  land,
  materials,
  {
    camera,
    createBatch,
    lodScale = () => 1,
    distances = [330, 680, 1250],
    shapeError = 0.002,
    held = [],
    initialPosition,
    fineRange = 70,
    fineHeight = 90,
    fineParts = 3,
    textureMetres = 9,
    altitudeStart = 120,
    altitudeWeight = 0.6,
    checksPerFrame = 8,
    runFine = null,
    fineJob = 'terrain chunk',
  },
) {
  const width = land.cells * land.spacing,
    count = (land.stride - 1) / land.cells;
  const batches = new Map(); // material -> the batch of every chunk drawn in it
  let createdBatches = null; // collects newly created batches during `prepareAt` so their programs can be warmed behind the veil
  const batchOf = material => {
    if (!batches.has(material)) {
      const batch = createBatch(material);
      parent.add(batch);
      batches.set(material, batch);
      if (createdBatches) createdBatches.push(batch);
    }
    return batches.get(material);
  };
  // Put a completed chunk on the card at a level of detail, in place of the level it was at.
  const install = (chunk, lod, arrays) => {
    for (const [batch, id] of chunk.pieces) batch.remove(id);
    const geometry = chunkGeometry(arrays),
      whole = [{ start: 0, count: geometry.index.count, materialIndex: 0 }],
      paired = Array.isArray(chunk.materials) && geometry.groups.length > 0, // ground and deep bed, each in its own material
      own = [].concat(chunk.materials);
    chunk.pieces = (paired ? geometry.groups : whole).map(part => {
      const batch = batchOf(own[part.materialIndex]);
      return [batch, batch.add(geometry, part.start, part.count)];
    });
    chunk.lod = lod;
  };
  const show = (chunk, lod) =>
    install(
      chunk,
      lod,
      lod < 0
        ? buildFineChunkArrays(land, chunk.ci, chunk.cj, fineParts, textureMetres)
        : buildChunkArrays(land, chunk.ci, chunk.cj, lod, textureMetres),
    );
  let fineBusy = false;
  const requestFine = chunk => {
    if (chunk.lod === null) show(chunk, 0); // a first view stands on the nearest coarse level until the fine one arrives
    chunk.queued = true;
    fineBusy = true;
    const fallback = () => buildFineChunkArrays(land, chunk.ci, chunk.cj, fineParts, textureMetres);
    const finish = arrays => {
      fineBusy = false;
      chunk.queued = false;
      if (chunk.wanted !== -1) return; // the camera asked for another level while this was built
      install(chunk, -1, arrays);
    };
    let result;
    try {
      result = runFine(fineJob, { ci: chunk.ci, cj: chunk.cj, parts: fineParts, textureMetres, bedY: land.bedY }, fallback);
    } catch {
      result = fallback();
    }
    Promise.resolve(result).then(finish, () => finish(fallback()));
  };
  const chunks = [];
  for (let cj = 0; cj < count; cj++)
    for (let ci = 0; ci < count; ci++) {
      const x0 = land.x0 + ci * width,
        z0 = land.z0 + cj * width,
        chunk = {
          ci,
          cj,
          cx: land.x0 + (ci + 0.5) * width,
          cz: land.z0 + (cj + 0.5) * width,
          materials: typeof materials === 'function' ? materials(x0, z0, x0 + width, z0 + width) : materials,
          pieces: [],
          lod: null,
          wanted: null,
          queued: false,
          errors: null, // how far it misses the ground at each level, once a coarse one is asked for (`shapedLevel`)
          holds: null, // the ground held over this chunk (`held`), once seen
        };
      if (!initialPosition) show(chunk, 3);
      chunks.push(chunk);
    }
  const boxOf = chunk => [chunk.cx - width / 2, chunk.cz - width / 2, chunk.cx + width / 2, chunk.cz + width / 2],
    overlaps = (firstBounds, secondBounds) =>
      firstBounds[0] < secondBounds[2] &&
      secondBounds[0] < firstBounds[2] &&
      firstBounds[1] < secondBounds[3] &&
      secondBounds[1] < firstBounds[3],
    // ground that is drawn lower under what is held must be covered as long as it is: its piece is held a chunk further
    nearBox = ({ box, range, lowers }, position) =>
      Math.hypot(Math.max(box[0] - position.x, 0, position.x - box[2]), Math.max(box[1] - position.z, 0, position.z - box[3])) <
      range * lodScale() + (lowers ? 1.5 * width : 0);
  // the chunks under ground held at a level, found when it is first seen (the list may fill later)
  const holdUnder = h => {
    h.chunks = chunks.filter(chunk => overlaps(boxOf(chunk), h.box));
    h.fine = false;
    for (const chunk of h.chunks) {
      (chunk.holds ??= []).push(h);
      if (h.lowers && chunk.lod !== null) chunk.lod = Infinity; // drawn before its ground was lowered: to be built again
    }
  };
  // the level a chunk wants, `want` by its distance, or finer where ground over it is held within range
  const heldLevel = (chunk, want, position) => {
    if (chunk.holds)
      for (let i = 0; i < chunk.holds.length; i++) if (nearBox(chunk.holds[i], position)) want = Math.min(want, chunk.holds[i].level);
    return want;
  };
  // the level by distance, or finer where the ground's shape would be lost at it
  const shapedLevel = (chunk, level, viewDistance) => {
    if (level < 2) return level;
    chunk.errors ??= [2, 3].map(lod => chunkShapeError(land, chunk.ci, chunk.cj, lod));
    while (level > 1 && chunk.errors[level - 2] > shapeError * viewDistance) level--;
    return level;
  };
  // whether every chunk under held ground stands at its level or finer
  const standsAt = h => {
    for (let i = 0; i < h.chunks.length; i++) if (h.chunks[i].lod > h.level) return false;
    return true;
  };
  const groundUnder = position => {
    if (land.groundAt) return Math.max(0, land.groundAt(position.x, position.z));
    const { heights, stride, spacing, x0, z0 } = land;
    if (!heights || !stride || !spacing) return 0;
    const gx = Math.max(0, Math.min(stride - 1, Math.round((position.x - x0) / spacing))),
      gz = Math.max(0, Math.min(stride - 1, Math.round((position.z - z0) / spacing)));
    return Math.max(0, heights[gz * stride + gx]);
  };
  const desiredLod = (chunk, position, low, eyeGround) => {
    const dx = Math.max(Math.abs(position.x - chunk.cx) - width * 0.5, 0),
      dz = Math.max(Math.abs(position.z - chunk.cz) - width * 0.5, 0);
    // Measure altitude above the ground under the viewer (at least sea level) so standing on a high plateau keeps LOD 0 underfoot.
    const viewDistance = Math.hypot(dx, dz, Math.max(0, position.y - eyeGround - altitudeStart) * altitudeWeight) / lodScale();
    if (low && Math.hypot(dx, dz) < fineRange) return -1;
    let level = 0;
    while (level < 3 && viewDistance >= distances[level]) level++;
    return heldLevel(chunk, shapedLevel(chunk, level, viewDistance), position);
  };
  const TEND_BYTES = 1.5e6; // cap per-frame background growth of terrain batches so chunk LOD refinement never triggers a full-batch grow() spike
  let chunkCursor = 0;
  const update = (force, position) => {
    for (let i = 0; i < held.length; i++) if (!held[i].chunks) holdUnder(held[i]);
    // Grow nearly-full terrain batches ahead of need on live frames so adding a refined chunk does not synchronously copy the whole batch.
    if (!force) {
      let tended = false;
      for (const batch of batches.values()) {
        if (!batch.ahead) continue;
        batch.tend?.(TEND_BYTES);
        tended = true;
        break;
      }
      if (!tended) {
        for (const batch of batches.values()) {
          if (!batch.nearlyFull?.()) continue;
          batch.tend?.(TEND_BYTES);
          break;
        }
      }
    }
    // Re-evaluate a few chunks per frame; put at most one at another level per frame. The fine level is drawn only near the eye.
    const eyeGround = groundUnder(position),
      low = !!land.relief && position.y < land.groundAt(position.x, position.z) + fineHeight;
    let built = false;
    const count = force ? chunks.length : checksPerFrame;
    for (let n = 0; n < count; n++) {
      const chunk = chunks[chunkCursor];
      chunkCursor = (chunkCursor + 1) % chunks.length;
      const want = desiredLod(chunk, position, low, eyeGround);
      chunk.wanted = want;
      if (want === chunk.lod || (built && !force)) continue;
      if (want < 0 && runFine) {
        if (!fineBusy && !chunk.queued) requestFine(chunk);
        else if (chunk.lod === null) show(chunk, 0); // only one fine build is outstanding: the others' ground must not be missing meanwhile
        built = true;
        continue;
      }
      show(chunk, want);
      built = true;
    }
    for (let i = 0; i < held.length; i++) held[i].fine = nearBox(held[i], position) && standsAt(held[i]);
  };
  const defaultYield = () =>
    typeof requestAnimationFrame === 'function' ? new Promise(resolve => requestAnimationFrame(() => resolve())) : Promise.resolve();
  /**
   * Brings every chunk to the LOD required at `position` across multiple frames, nearest chunks first,
   * yielding whenever `budgetMs` of work has run in a frame (at least one chunk per frame).
   * Intended for dark-curtain arrivals so the first revealed frame has final ground detail with no single-frame spike.
   *
   * @param {{ x: number, y: number, z: number }} position Target viewer position in world metres.
   * @param {object} [options]
   * @param {number} [options.budgetMs=4] Per-frame rebuild budget in milliseconds.
   * @param {() => Promise<void>} [options.yieldFrame] Waits for the next animation frame.
   * @param {() => number} [options.now] Monotonic clock in milliseconds.
   * @param {(batches: Array<object>) => (void | Promise<void>)} [options.warm] Warms shaders for any newly created chunk batches.
   * @returns {Promise<number>} Number of chunks rebuilt.
   */
  const prepareAt = async (position, { budgetMs = 4, yieldFrame = defaultYield, now = () => performance.now(), warm = null } = {}) => {
    for (let i = 0; i < held.length; i++) if (!held[i].chunks) holdUnder(held[i]);
    const eyeGround = groundUnder(position),
      low = !!land.relief && position.y < land.groundAt(position.x, position.z) + fineHeight;
    const due = [];
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const want = desiredLod(chunk, position, low, eyeGround);
      chunk.wanted = want;
      if (want !== chunk.lod) {
        const dx = position.x - chunk.cx,
          dz = position.z - chunk.cz;
        due.push({ chunk, want, distSq: dx * dx + dz * dz });
      }
    }
    due.sort((a, b) => a.distSq - b.distSq);
    const fresh = [];
    const previousCreated = createdBatches;
    createdBatches = fresh;
    let rebuilt = 0,
      sliceStart = now(),
      sliceCount = 0;
    try {
      for (let i = 0; i < due.length; i++) {
        const { chunk, want } = due[i];
        if (want < 0 && runFine) {
          if (!fineBusy && !chunk.queued) requestFine(chunk);
          else if (chunk.lod === null) show(chunk, 0);
        } else {
          show(chunk, want);
        }
        rebuilt++;
        sliceCount++;
        if (i + 1 < due.length && sliceCount > 0 && now() - sliceStart >= budgetMs) {
          await yieldFrame();
          sliceStart = now();
          sliceCount = 0;
        }
      }
    } finally {
      createdBatches = previousCreated;
    }
    if (warm && fresh.length) await warm(fresh);
    for (let i = 0; i < held.length; i++) held[i].fine = nearBox(held[i], position) && standsAt(held[i]);
    return rebuilt;
  };
  if (initialPosition) update(true, initialPosition);
  const updater = force => update(force, camera.position);
  updater.prepareAt = prepareAt;
  return updater;
}
