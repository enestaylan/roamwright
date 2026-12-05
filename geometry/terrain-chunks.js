/**
 * Render a heightfield in chunks and change each chunk’s mesh resolution as the camera moves.
 * @module
 */

import * as THREE from 'three';
import { buildChunkArrays, buildFineChunkArrays } from './terrain-chunk-arrays.js';

// Bind arrays made on either the page or a worker. Their bounds are needed by the batches' view culling.
function chunkGeometry({ positions, normals, colors, uv, horizon0, horizon1, indices, groups }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (horizon0 && horizon1) {
    g.setAttribute('aHorizon0', new THREE.BufferAttribute(horizon0, 4, true));
    g.setAttribute('aHorizon1', new THREE.BufferAttribute(horizon1, 4, true));
  }
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  for (const [start, count, materialIndex] of groups) g.addGroup(start, count, materialIndex);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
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
 * @param {Array<{ box: number[], range: number, level: number }>} [options.held] - Ground over which something finer is laid
 *   on the mesh at a level of detail or finer, a list that may fill later: within `range` metres of its `box` [x0, z0, x1,
 *   z1] the chunks under it are kept at `level` (0 the finest) or finer, and the updater sets its `fine` once they all stand so.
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
  const batchOf = material => {
    if (!batches.has(material)) {
      const batch = createBatch(material);
      parent.add(batch);
      batches.set(material, batch);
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
    nearBox = (box, range, position) =>
      Math.hypot(Math.max(box[0] - position.x, 0, position.x - box[2]), Math.max(box[1] - position.z, 0, position.z - box[3])) <
      range * lodScale();
  // the chunks under ground held at a level, found when it is first seen (the list may fill later)
  const holdUnder = h => {
    h.chunks = chunks.filter(chunk => overlaps(boxOf(chunk), h.box));
    h.fine = false;
    for (const chunk of h.chunks) (chunk.holds ??= []).push(h);
  };
  // the level a chunk wants, `want` by its distance, or finer where ground over it is held within range
  const heldLevel = (chunk, want, position) => {
    if (chunk.holds)
      for (let i = 0; i < chunk.holds.length; i++)
        if (nearBox(chunk.holds[i].box, chunk.holds[i].range, position)) want = Math.min(want, chunk.holds[i].level);
    return want;
  };
  // whether every chunk under held ground stands at its level or finer
  const standsAt = h => {
    for (let i = 0; i < h.chunks.length; i++) if (h.chunks[i].lod > h.level) return false;
    return true;
  };
  let chunkCursor = 0;
  const update = (force, position) => {
    for (let i = 0; i < held.length; i++) if (!held[i].chunks) holdUnder(held[i]);
    // Re-evaluate a few chunks per frame; put at most one at another level per frame. The fine level is drawn only near the eye.
    const low = !!land.relief && position.y < land.groundAt(position.x, position.z) + fineHeight;
    let built = false;
    const count = force ? chunks.length : checksPerFrame;
    for (let n = 0; n < count; n++) {
      const chunk = chunks[chunkCursor];
      chunkCursor = (chunkCursor + 1) % chunks.length;
      const dx = Math.max(Math.abs(position.x - chunk.cx) - width * 0.5, 0),
        dz = Math.max(Math.abs(position.z - chunk.cz) - width * 0.5, 0);
      const viewDistance = Math.hypot(dx, dz, Math.max(0, position.y - altitudeStart) * altitudeWeight);
      const fine = low && Math.hypot(dx, dz) < fineRange;
      const want = fine
        ? -1
        : heldLevel(
            chunk,
            viewDistance < distances[0] * lodScale()
              ? 0
              : viewDistance < distances[1] * lodScale()
                ? 1
                : viewDistance < distances[2] * lodScale()
                  ? 2
                  : 3,
            position,
          );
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
    for (let i = 0; i < held.length; i++) held[i].fine = nearBox(held[i].box, held[i].range, position) && standsAt(held[i]);
  };
  if (initialPosition) update(true, initialPosition);
  return force => update(force, camera.position);
}
