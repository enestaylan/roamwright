/**
 * Which plants of a batch one kind of picture shows, and their draw: a list on the card, first where each kind's run of plants
 * begins, then the plants run by run, and the multi-draw that goes down it. The view and the shadows each have a list of their
 * own, so that what the view shows can be sent before its picture is begun and stays as it was through the shadows' draws.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';

const ROW = 4096, // words to a row of the list
  HEAD = 256, // the words the list begins with, one to a run: where its plants begin, and their level
  LEVEL_AT = 28; // the bit of such a word from which on it is the level

/** How a list lies on the card, for the shader that reads it. */
export const PLANT_LIST = Object.freeze({ ROW, HEAD, LEVEL_AT });

/**
 * A texture of whole numbers, four to a texel, on the card from its first draw.
 * @param {Uint32Array} words - What it holds, kept and read again at each change.
 * @param {number} across - Its texels to a row.
 * @param {number} rows - Its rows.
 * @returns {THREE.DataTexture} To be read by a `usampler2D`.
 */
export function integerTexture(words, across, rows) {
  const texture = new THREE.DataTexture(words, across, rows, THREE.RGBAIntegerFormat, THREE.UnsignedIntType);
  texture.internalFormat = 'RGBA32UI';
  texture.needsUpdate = true; // though no plant shows yet: its program is warmed by a draw
  return texture;
}

/**
 * @param {object} models - `mergePlantModels`' answer.
 * @param {number} capacity - How many plants it may list.
 * @returns {object} `texture`; `begin()`, then `run(kind, level, many)` for each kind that shows, then `add(kind, plant)` for each
 *   plant, then `close()`, which has what changed sent; `draw(renderer, material)`, with everything Three has bound for the mesh
 *   still in place; `chosen()`, the plants listed, in order.
 */
export function createPlantList(models, capacity) {
  const kinds = models.counts.length,
    rows = Math.ceil((HEAD + capacity) / ROW),
    list = new Uint32Array(rows * ROW),
    texture = integerTexture(list, ROW / 4, rows),
    changed = Array.from({ length: rows }, () => ({ start: 0, count: 0 })), // what each row has to send
    nexts = new Int32Array(kinds),
    starts = new Int32Array(kinds), // the multi-draw's own lists
    counts = new Int32Array(kinds),
    instances = new Int32Array(kinds),
    drawnKinds = new Uint8Array(kinds),
    { unit } = models; // bytes of one of the geometry's indices
  let drawn = 0,
    corners = 0,
    first = HEAD;

  function put(at, word) {
    if (list[at] === word) return;
    list[at] = word;
    const range = changed[Math.floor(at / ROW)];
    if (range.count) {
      const end = Math.max(range.start + range.count, at + 1);
      range.start = Math.min(range.start, at & -4); // by whole texels
      range.count = ((end + 3) & -4) - range.start;
    } else {
      range.start = at & -4;
      range.count = 4;
    }
  }
  return {
    texture,
    begin() {
      if (!texture.updateRanges.length) for (const range of changed) range.count = 0; // the card has the last changes
      drawn = corners = 0;
      first = HEAD;
    },
    run(kind, level, many) {
      put(drawn, (first | (level << LEVEL_AT)) >>> 0);
      starts[drawn] = models.starts[kind] * unit;
      counts[drawn] = models.counts[kind];
      instances[drawn] = many;
      drawnKinds[drawn++] = kind;
      corners += models.counts[kind] * many;
      nexts[kind] = first;
      first += many;
    },
    add: (kind, plant) => put(nexts[kind]++, plant),
    close() {
      let sent = false;
      for (const range of changed) {
        if (!range.count) continue;
        sent = true;
        if (!texture.updateRanges.includes(range)) texture.updateRanges.push(range);
      }
      if (sent) texture.needsUpdate = true;
    },
    draw(renderer, material) {
      if (!drawn) return;
      const gl = renderer.getContext(),
        type = unit === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
        { render } = renderer.info;
      if (renderer.extensions.has('WEBGL_multi_draw')) {
        const multi = renderer.extensions.get('WEBGL_multi_draw');
        multi.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, counts, 0, type, starts, 0, instances, 0, drawn);
        render.calls++;
      } else {
        const own = renderer.properties.get(material).currentProgram.getUniforms();
        for (let run = 0; run < drawn; run++) {
          own.setValue(gl, 'uRun', run);
          gl.drawElementsInstanced(gl.TRIANGLES, counts[run], type, starts[run], instances[run]);
        }
        render.calls += drawn;
      }
      render.triangles += corners / 3;
    },
    chosen() {
      const found = [];
      for (let run = 0; run < drawn; run++)
        for (let i = 0, from = list[run] % 2 ** LEVEL_AT; i < instances[run]; i++)
          found.push({ kind: drawnKinds[run], level: list[run] >>> LEVEL_AT, at: list[from + i] });
      return found;
    },
  };
}

// The batches that stand, by the scene they are drawn in.
const drawnIn = new WeakMap();
/**
 * From now on has `batch.prepare(renderer, scene, camera)` called before anything of a picture of `scene` is drawn. A texture sent
 * between two draws would have the card put the half-drawn picture away and take it up again.
 * @returns {() => void} Ends it.
 */
export function prepareBeforeDraws(scene, batch) {
  let batches = drawnIn.get(scene);
  if (!batches) {
    drawnIn.set(scene, (batches = new Set()));
    const before = scene.onBeforeRender;
    scene.onBeforeRender = function (renderer, drawnScene, camera, target) {
      before.call(this, renderer, drawnScene, camera, target);
      for (const one of batches) one.prepare(renderer, scene, camera);
    };
  }
  batches.add(batch);
  return () => batches.delete(batch);
}
