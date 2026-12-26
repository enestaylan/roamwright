/**
 * The ways that people and beasts leave through grass: it lies down where they walk and stand, and rises again behind them.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';

/**
 * Defaults of {@link createTroddenCover}: metres to a side of the square round the eye in which anything is trodden (from farther a way
 * through grass is not made out), the cells to that side, and the seconds in which what was trodden stands again, slowly at first.
 */
export const TRODDEN_COVER = Object.freeze({ metres: 40, cells: 160, rise: 7 });

const MAP = 'uTrodden',
  AT = 'uTroddenAt',
  WHOLE = 0.55, // the share of a tread's radius within which the cover lies quite flat
  SAME = 1e-3; // a tread this much weaker than what lies there keeps it down, but does not turn it

/**
 * A picture of the ground round the eye that says how far its cover is trodden down and which way: whoever walks there is written into
 * it, any number of them, and a plant's vertex shader reads it once. Each cell keeps to its own ground: the square moves with the eye
 * over a picture that comes round (`RepeatWrapping`). A world whose plants are not being drawn spends nothing on it.
 * @param {Partial<typeof TRODDEN_COVER>} [options]
 * @returns {{ uniforms: Record<string, { value: unknown }>, wanted: () => void, begin: (eyeX: number, eyeZ: number, dt: number) =>
 *   void, tread: (x: number, z: number, radius: number) => void, clear: () => void }} Each frame `begin`, then `tread` for everyone
 *   whose feet are on the ground. `wanted` is called by what reads it, as it is drawn. `clear`: all stands again at once.
 */
export function createTroddenCover(options = {}) {
  const { metres, cells, rise } = { ...TRODDEN_COVER, ...options },
    cell = metres / cells,
    half = Math.floor(cells / 2) - 1,
    uniforms = { [MAP]: { value: null }, [AT]: { value: new THREE.Vector4(0, 0, metres, 0) } },
    at = uniforms[AT].value;
  let kept = null, // what each cell holds, made when somebody first treads
    drawn = false,
    count = 0,
    eyeColumn = 0,
    eyeRow = 0;

  function make() {
    const all = cells * cells,
      bytes = new Uint8Array(all * 4),
      map = new THREE.DataTexture(bytes, cells, cells, THREE.RGBAFormat);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    kept = {
      map,
      bytes,
      column: new Int32Array(all),
      row: new Int32Array(all),
      hard: new Float32Array(all), // how far down it was trodden, 0 to 1; 0 for a cell where all stands
      age: new Float32Array(all), // seconds ago
      wayX: new Float32Array(all),
      wayZ: new Float32Array(all),
      list: new Int32Array(all), // the cells where something is trodden, `count` of them
    };
    uniforms[MAP].value = map;
  }
  const downNow = one => kept.hard[one] * (1 - sstep(0, rise, kept.age[one]));
  function write(one, down) {
    const { bytes, wayX, wayZ } = kept,
      to = one * 4;
    bytes[to] = 128 + 127 * wayX[one] * down;
    bytes[to + 1] = 128 + 127 * wayZ[one] * down;
    bytes[to + 2] = 255 * down;
    // the picture goes to the graphics card whole, once a frame in which it changed: 100 KB, where an update range of Three's
    // textures may not run over the end of a row, and one that does is dropped with a warning
    kept.map.needsUpdate = true;
  }

  function begin(eyeX, eyeZ, dt) {
    const wanted = drawn;
    drawn = false;
    if (!wanted) {
      clear();
      return;
    }
    if (!kept) make();
    eyeColumn = Math.floor(eyeX / cell);
    eyeRow = Math.floor(eyeZ / cell);
    at.set(eyeX, eyeZ, metres, 1);
    const { age, hard, column, row, list } = kept;
    let left = 0;
    for (let k = 0; k < count; k++) {
      const one = list[k];
      age[one] += dt;
      const gone = age[one] >= rise || Math.abs(column[one] - eyeColumn) > half || Math.abs(row[one] - eyeRow) > half;
      if (gone) hard[one] = 0;
      else list[left++] = one;
      write(one, gone ? 0 : downNow(one));
    }
    count = left;
  }

  function tread(x, z, radius) {
    if (!at.w) return;
    const { column, row, hard, age, wayX, wayZ, list } = kept,
      fromColumn = Math.max(Math.ceil((x - radius) / cell - 0.5), eyeColumn - half),
      toColumn = Math.min(Math.floor((x + radius) / cell - 0.5), eyeColumn + half),
      fromRow = Math.max(Math.ceil((z - radius) / cell - 0.5), eyeRow - half),
      toRow = Math.min(Math.floor((z + radius) / cell - 0.5), eyeRow + half);
    for (let j = fromRow; j <= toRow; j++)
      for (let i = fromColumn; i <= toColumn; i++) {
        const offX = (i + 0.5) * cell - x,
          offZ = (j + 0.5) * cell - z,
          far = Math.hypot(offX, offZ),
          down = 1 - sstep(radius * WHOLE, radius, far);
        if (down <= 0) continue;
        const one = (((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells),
          before = hard[one] ? downNow(one) : 0;
        if (down < before - SAME) continue;
        if (!hard[one]) list[count++] = one;
        // it falls away from who steps on it, and keeps the way it fell for as long as they stand there
        if (down > before + SAME) {
          wayX[one] = offX / Math.max(far, 0.01);
          wayZ[one] = offZ / Math.max(far, 0.01);
        }
        column[one] = i;
        row[one] = j;
        hard[one] = clamp(down, 0, 1);
        age[one] = 0;
        write(one, down);
      }
  }

  function clear() {
    at.w = 0;
    if (!count) return;
    for (let k = 0; k < count; k++) {
      kept.hard[kept.list[k]] = 0;
      write(kept.list[k], 0);
    }
    count = 0;
  }
  return { uniforms, wanted: () => void (drawn = true), begin, tread, clear };
}

/** The uniform declarations of a shader that reads a trodden cover. */
export const TRODDEN_COVER_PARS = `uniform sampler2D ${MAP}; uniform vec4 ${AT};`;

/** A GLSL condition: whether anything is trodden at all. */
export const TRODDEN_COVER_ANY = `${AT}.w > 0.5`;

/**
 * GLSL statements that raise `vec3 <into>` (xy the way a plant falls, z how far over it goes, 0 to 1) to what was trodden where it is
 * rooted.
 * @param {string} rootXZ - The expression for where the plant is rooted.
 * @param {string} into - The name of the variable.
 * @returns {string} Shader statements.
 */
export function troddenCoverGLSL(rootXZ, into) {
  return /* glsl */ `if (${TRODDEN_COVER_ANY}) {
          vec2 fromEye = abs(${rootXZ} - ${AT}.xy) / (0.5 * ${AT}.z);
          float inside = 1.0 - smoothstep(0.8, 0.95, max(fromEye.x, fromEye.y));
          if (inside > 0.0) {
            vec4 trod = textureLod(${MAP}, ${rootXZ} / ${AT}.z, 0.0);
            vec2 way = trod.xy * 2.0 - 1.0;
            if (trod.z * inside > ${into}.z) ${into} = vec3(way / max(length(way), 0.01), trod.z * inside);
          }
        }`;
}
