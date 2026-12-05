/**
 * Buried-town mound (tell) ruins builder: weathered mud-brick wall stumps arranged on an eroded
 * street-and-room grid with domed broken-end caps and fallen brick clods, plus curved potsherds
 * and crumbled brick fragments strewn over the top and flanks. Pure geometry assembly, worker-safe.
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { mulberry32 } from '../math/random.js';
import { TAU, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { C as defaultColor, TRS as defaultTransform } from './primitives.js';

/**
 * Default layout, wall cross-section, end-cap, fallen-clod and potsherd parameters for mound ruins
 * built by {@link buildMoundWalls}, {@link buildMoundSherds} and {@link buildMoundRuins}.
 * Lengths (`lanes`, `rooms`, `segment`, `wallsReach`, `tallest`, `core`, `apron`, `sherdsRadius`,
 * `clod`, `uvScale`) are in metres; colours (`brickColor`, `potColor`) are sRGB hex.
 */
export const MOUND_RUINS = Object.freeze({
  lanes: Object.freeze([11, 24]),
  rooms: Object.freeze([3.5, 9]),
  segment: 0.8,
  standing: 0.66,
  wallsReach: 160,
  buried: 0.36,
  tallest: 0.95,
  crumble: 0.3,
  core: 0.55,
  apron: 1.5,
  farEvery: 4,
  shortest: 5,
  sherds: 900,
  sherdsRadius: 190,
  sherdsMost: 3000,
  brickColor: 0xc9ad88,
  potColor: 0xa4664a,
  sherdForms: Object.freeze([
    Object.freeze({ arc: 0.62, tall: 0.7 }),
    Object.freeze({ arc: 0.9, tall: 0.85 }),
    Object.freeze({ arc: 1.25, tall: 0.6 }),
    Object.freeze({ arc: 0.8, tall: 0.65, rim: true }),
  ]),
  sherdThick: 0.06,
  rimThick: 2.2,
  sherdRound: 3,
  sherdUp: 2,
  sherdBroken: 0.18,
  rimShare: 1 / 6,
  brickForms: 3,
  profile: Object.freeze([
    Object.freeze([-0.5, 0]),
    Object.freeze([-0.25, 0.26]),
    Object.freeze([-0.13, 0.82]),
    Object.freeze([0, 1]),
    Object.freeze([0.13, 0.82]),
    Object.freeze([0.25, 0.26]),
    Object.freeze([0.5, 0]),
  ]),
  farProfile: Object.freeze([Object.freeze([-0.5, 0]), Object.freeze([0, 1]), Object.freeze([0.5, 0])]),
  cap: Object.freeze([0.35, 0.65, 0.88, 1]),
  farCap: Object.freeze([1]),
  capReach: 0.55,
  stub: 0.6,
  ends: 2,
  fallen: Object.freeze([1, 5]),
  clod: Object.freeze([0.14, 0.42]),
  uvScale: 9,
});

let fallbackNoise = null;
const defaultNoise = () => (fallbackNoise ??= createNoise().vnoise);

// Unevenly spaced grid lines from `-reach` to `reach`.
function lines(random, reach, [least, most]) {
  const out = [];
  for (let at = -reach + random() * least; at < reach; at += least + random() * (most - least)) out.push(at);
  return out;
}

// Standing wall height in metres at `(x, z)`: zero under deep drift or below the mound plateau rim.
function standing(mound, reach, x, z, y, plateau, noise, cfg) {
  const d = Math.hypot(x - mound.x, z - mound.z);
  const drift = noise(x * 0.06, z * 0.06, 933) * 0.3 + noise(x * 0.018, z * 0.018, 934) * 0.7;
  if (d > reach * (0.8 + 0.35 * noise(x * 0.02, z * 0.02, 931)) || y < plateau) return 0;
  const middle = sstep(reach, reach * 0.3, d);
  return cfg.tallest * sstep(cfg.buried, 0.85, drift) * (0.35 + 0.65 * middle) * (0.75 + 0.5 * noise(x * 0.6, z * 0.6, 935));
}

function ridgeArrays(far) {
  return { position: [], normal: [], uv: [], index: [], ends: far ? null : [] };
}

// Domed end-cap rings tapering past one broken end of a wall stretch.
function capRings(rings, [x, , z], h, w, ax, az, ground, caps, noise, cfg) {
  const reach = w * cfg.capReach * (0.85 + 0.3 * noise(x * 1.3, z * 1.3, 939));
  for (const t of caps) {
    const cx = x + ax * t * reach;
    const cz = z + az * t * reach;
    const round = 1 - t * t;
    const broken = 0.8 + 0.4 * noise(cx * 3.1, cz * 3.1, 940);
    rings.push([cx, ground(cx, cz), cz, h * round ** 1.5 * broken, w * round ** 0.35]);
  }
}

// Extrude one unbroken wall stretch along `points` with smooth vertex normals and domed broken ends.
function ridge(out, points, sx, sz, profile, ground, caps, noise, cfg) {
  const first = out.position.length / 3;
  const firstTriangle = out.index.length;
  const n = profile.length;
  const last = points.length - 1;
  const ax = -sz;
  const az = sx;
  const rings = [];
  const body = points.map(([x, y, z, high], i) => {
    const end = Math.min(i, last - i);
    return [x, y, z, high * Math.min(1, cfg.stub + (end * (1 - cfg.stub)) / cfg.ends), cfg.core + high * cfg.apron];
  });
  const [, , , h0, w0] = body[0];
  const [, , , h1, w1] = body[last];
  capRings(rings, body[0], h0, w0, -ax, -az, ground, caps, noise, cfg);
  rings.reverse();
  rings.push(...body);
  capRings(rings, body[last], h1, w1, ax, az, ground, caps, noise, cfg);
  out.ends?.push([body[0][0], body[0][2], -ax, -az, h0, w0], [body[last][0], body[last][2], ax, az, h1, w1]);
  rings.forEach(([x, y, z, h, w], i) => {
    profile.forEach(([a, up], k) => {
      const slump = noise(x * 0.7 + k * 3.1, z * 0.7, 937) - 0.5 + 0.6 * (noise(x * 2.3, z * 2.3 + k * 1.7, 938) - 0.5);
      const across = (a + slump * cfg.crumble * (1 - up * 0.5)) * w;
      const rise = up * (1 + slump * cfg.crumble);
      out.position.push(x + sx * across, y - 0.12 + rise * (h + 0.12), z + sz * across);
      out.uv.push((x + sx * across) / cfg.uvScale, (z + sz * across) / cfg.uvScale);
      out.normal.push(0, 0, 0);
    });
    if (i)
      for (let k = 0; k + 1 < n; k++) {
        const p = first + (i - 1) * n + k;
        const q = first + i * n + k;
        out.index.push(p, q, p + 1, p + 1, q, q + 1);
      }
  });
  // Area-weighted upward-facing vertex normals so mud-brick ridges shade smoothly.
  const P = out.position;
  const N = out.normal;
  for (let t = firstTriangle; t < out.index.length; t += 3) {
    const [a, b, c] = [out.index[t] * 3, out.index[t + 1] * 3, out.index[t + 2] * 3];
    const ux = P[b] - P[a];
    const uy = P[b + 1] - P[a + 1];
    const uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a];
    const vy = P[c + 1] - P[a + 1];
    const vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      N[v] += nx;
      N[v + 1] += ny;
      N[v + 2] += nz;
    }
  }
  for (let v = first * 3; v < N.length; v += 3) {
    const unit = (N[v + 1] < 0 ? -1 : 1) / (Math.hypot(N[v], N[v + 1], N[v + 2]) || 1);
    N[v] *= unit;
    N[v + 1] *= unit;
    N[v + 2] *= unit;
  }
}

// Trace one wall run in the mound's rotated frame, splitting wherever drift buries it or a doorway breaks it.
function wall(out, random, mound, frame, u0, u1, v, across, ground, plateau, far, noise, cfg) {
  const { at, c, s, reach } = frame;
  const count = Math.max(2, Math.round((u1 - u0) / cfg.segment));
  const step = (u1 - u0) / count;
  const door = random() < 0.6 ? u0 + (u1 - u0) * (0.15 + 0.7 * random()) : -1e9;
  const [sx, sz] = across ? [c, s] : [s, -c];
  let run = [];
  const close = () => {
    if (run.length >= cfg.shortest) {
      const kept = far ? run.filter((_, i) => i % cfg.farEvery === 0 || i === run.length - 1) : run;
      ridge(out, kept, sx, sz, far ? cfg.farProfile : cfg.profile, ground, far ? cfg.farCap : cfg.cap, noise, cfg);
    }
    run = [];
  };
  for (let k = 0; k <= count; k++) {
    const u = u0 + k * step;
    const wobble = (noise(u * 0.3, v * 0.3, 936) - 0.5) * 0.3;
    const [x, z] = across ? at(v + wobble, u) : at(u, v + wobble);
    const y = ground(x, z);
    const high = Math.abs(u - door) < 0.7 ? 0 : standing(mound, reach, x, z, y, plateau, noise, cfg);
    if (high < 0.06) close();
    else run.push([x, y, z, high]);
  }
  close();
}

// Rounded six-vertex clod of melted mud brick lying half-sunk around a broken wall end.
function clod(out, x, y, z, a, up, b, turn, uvScale) {
  const first = out.position.length / 3;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const tips = [
    [a, 0, 0],
    [0, 0, b],
    [-a, 0, 0],
    [0, 0, -b],
    [0, up, 0],
    [0, -up, 0],
  ];
  for (const [u, v, w] of tips) {
    const px = x + (u * c - w * s) / 2;
    const pz = z + (u * s + w * c) / 2;
    const n = Math.hypot(u / a, v / up, w / b) || 1;
    out.position.push(px, y + v / 2, pz);
    out.normal.push(((u / a) * c) / n - ((w / b) * s) / n, v / up / n, ((u / a) * s) / n + ((w / b) * c) / n);
    out.uv.push(px / uvScale, pz / uvScale);
  }
  for (let k = 0; k < 4; k++) {
    const p = first + k;
    const q = first + ((k + 1) % 4);
    out.index.push(p, first + 4, q, q, first + 5, p);
  }
}

function fallenClods(out, random, ground, cfg) {
  for (const [x, z, ax, az, h, w] of out.ends) {
    const count = Math.round(cfg.fallen[0] + (cfg.fallen[1] - cfg.fallen[0]) * random() * Math.min(1, h / cfg.tallest));
    for (let n = 0; n < count; n++) {
      const along = w * cfg.capReach * (0.5 + 0.9 * random());
      const aside = w * 0.5 * (random() - 0.5) * 2;
      const cx = x + ax * along - az * aside;
      const cz = z + az * along + ax * aside;
      const size = cfg.clod[0] + (cfg.clod[1] - cfg.clod[0]) * random() ** 2;
      const turn = random() * TAU;
      clod(
        out,
        cx,
        ground(cx, cz) - size * 0.15,
        cz,
        size,
        size * (0.5 + 0.3 * random()),
        size * (0.6 + 0.4 * random()),
        turn,
        cfg.uvScale,
      );
    }
  }
}

/**
 * Build eroded mud-brick wall stumps and broken-end clods across the summit of a buried-town mound.
 * Pure typed-array arithmetic; safe on Web Workers and in Node.
 *
 * @param {{ x: number, z: number, r: number, h: number }} mound - Mound centre `(x, z)`, radius `r` and height `h` in metres.
 * @param {number} [seed=1] - Integer seed for the layout's deterministic RNG.
 * @param {boolean} [far=false] - When true, emits the lighter distant wall profile without clods.
 * @param {(x: number, z: number) => number} [ground] - Terrain height sampler `(x, z) => y` in metres.
 * @param {object} [options] - Optional noise and parameter overrides.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)` (defaults to `createNoise().vnoise`).
 * @param {Partial<typeof MOUND_RUINS>} [options.shape] - Overrides to {@link MOUND_RUINS}.
 * @returns {{ position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint16Array | Uint32Array }}
 */
export function buildMoundWalls(mound, seed = 1, far = false, ground = () => 0, options = {}) {
  const noise = options.noise ?? defaultNoise();
  const cfg = options.shape ? { ...MOUND_RUINS, ...options.shape } : MOUND_RUINS;
  const random = mulberry32(seed);
  const out = ridgeArrays(far);
  const plateau = ground(mound.x, mound.z) - mound.h * 0.22;
  const turn = random() * TAU;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const reach = Math.min(mound.r * cfg.standing, cfg.wallsReach);
  const frame = { c, s, reach, at: (u, v) => [mound.x + u * c - v * s, mound.z + u * s + v * c] };
  const us = lines(random, reach, cfg.lanes);
  const vs = lines(random, reach, cfg.lanes);
  for (let i = 0; i + 1 < us.length; i++)
    for (let j = 0; j + 1 < vs.length; j++) {
      const [u0, u1, v0, v1] = [us[i] + 1.5, us[i + 1] - 1.5, vs[j] + 1.5, vs[j + 1] - 1.5];
      if (random() < 0.12) continue; // open square
      wall(out, random, mound, frame, u0, u1, v0, false, ground, plateau, far, noise, cfg);
      wall(out, random, mound, frame, u0, u1, v1, false, ground, plateau, far, noise, cfg);
      wall(out, random, mound, frame, v0, v1, u0, true, ground, plateau, far, noise, cfg);
      wall(out, random, mound, frame, v0, v1, u1, true, ground, plateau, far, noise, cfg);
      for (const v of lines(random, (v1 - v0) / 2, cfg.rooms).slice(1)) {
        const mid = (v0 + v1) / 2 + v;
        const from = random() < 0.5 ? u0 : u0 + (u1 - u0) * random() * 0.5;
        wall(out, random, mound, frame, from, from + (u1 - from) * (0.5 + random() * 0.5), mid, false, ground, plateau, far, noise, cfg);
      }
    }
  if (out.ends) fallenClods(out, random, ground, cfg);
  const points = out.position.length / 3;
  return {
    position: new Float32Array(out.position),
    normal: new Float32Array(out.normal),
    uv: new Float32Array(out.uv),
    index: new (points < 65536 ? Uint16Array : Uint32Array)(out.index),
  };
}

// Curved potsherd geometry (unit chord width, outer/inner faces and broken edges, lowest point at origin).
function sherdShape({ arc, tall, rim }, seed, noise, cfg) {
  const R = 0.5 / Math.sin(arc / 2);
  const nu = cfg.sherdRound;
  const nv = cfg.sherdUp;
  const broken = (i, j, k) => cfg.sherdBroken * (noise(i * 3.7 + seed, j * 2.9 + k * 5.1, 951) - 0.5) * 2;
  const edge = (i, j) => i === 0 || i === nu || j === 0 || j === nv;
  const point = (i, j, side) => {
    const u = i + (edge(i, j) ? broken(i, j, 0) : 0);
    const v = j + (edge(i, j) ? broken(i, j, 1) : 0);
    const a = (u / nu - 0.5) * arc;
    const thick = cfg.sherdThick * (rim && j === nv ? cfg.rimThick : 1);
    const r = R - side * thick;
    return [r * Math.sin(a), R - r * Math.cos(a), (v / nv - 0.5) * tall];
  };
  const corners = [];
  const quad = (a, b, c, d) => corners.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      quad(point(i, j, 0), point(i + 1, j, 0), point(i + 1, j + 1, 0), point(i, j + 1, 0));
      quad(point(i, j + 1, 1), point(i + 1, j + 1, 1), point(i + 1, j, 1), point(i, j, 1));
    }
  const outline = [];
  for (let i = 0; i < nu; i++) outline.push([i, 0]);
  for (let j = 0; j < nv; j++) outline.push([nu, j]);
  for (let i = nu; i > 0; i--) outline.push([i, nv]);
  for (let j = nv; j > 0; j--) outline.push([0, j]);
  for (let k = 0; k < outline.length; k++) {
    const [i0, j0] = outline[k];
    const [i1, j1] = outline[(k + 1) % outline.length];
    quad(point(i1, j1, 0), point(i0, j0, 0), point(i0, j0, 1), point(i1, j1, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  return g;
}

// Crumbled mud-brick fragment (unit cube whose shared corners drift coherently).
function brickShape(seed, noise) {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const a = g.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) {
    const [x, y, z] = [a[i], a[i + 1], a[i + 2]];
    const k = x * 4 + y * 2 + z + seed;
    a[i] = x * (0.7 + 0.45 * noise(k, 1.3, 952));
    a[i + 1] = y * (0.6 + 0.5 * noise(k, 2.9, 952));
    a[i + 2] = z * (0.7 + 0.45 * noise(k, 4.1, 952));
  }
  g.computeVertexNormals();
  return g;
}

function makeSherdCache(noise, cfg) {
  return {
    pot: cfg.sherdForms.filter(f => !f.rim).map((f, k) => sherdShape(f, k * 7.3, noise, cfg)),
    rim: cfg.sherdForms.filter(f => f.rim).map((f, k) => sherdShape(f, 40 + k * 7.3, noise, cfg)),
    brick: Array.from({ length: cfg.brickForms }, (_, k) => brickShape(k * 5.9, noise)),
  };
}

const defaultSherdCache = new WeakMap();
function getSherdShapes(noise, cfg, customShape) {
  if (customShape) return makeSherdCache(noise, cfg);
  let cached = defaultSherdCache.get(noise);
  if (!cached) defaultSherdCache.set(noise, (cached = makeSherdCache(noise, cfg)));
  return cached;
}

const _slope = [0, 0];
function slopeAt(ground, x, z) {
  const STEP = 0.4;
  _slope[0] = (ground(x + STEP, z) - ground(x - STEP, z)) / (2 * STEP);
  _slope[1] = (ground(x, z + STEP) - ground(x, z - STEP)) / (2 * STEP);
  return _slope;
}

/**
 * Scatter curved potsherds and crumbled mud-brick fragments across a mound and down its flanks,
 * tilted to match the local terrain slope. Returns geometry builder parts (`GB.parts`). Worker-safe.
 *
 * @param {{ x: number, z: number, r: number, h: number }} mound - Mound centre `(x, z)` and radius `r` in metres.
 * @param {number} [seed=2] - Integer seed for the scatter RNG.
 * @param {(x: number, z: number) => number} [ground] - Terrain height sampler `(x, z) => y` in metres.
 * @param {object} [options] - Optional bindings and overrides.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)`.
 * @param {typeof GB} [options.Builder] - Geometry builder constructor (defaults to `GB`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Partial<typeof MOUND_RUINS>} [options.shape] - Overrides to {@link MOUND_RUINS}.
 * @param {object} [options.sherdCache] - Pre-built `{ pot, rim, brick }` prototype geometry cache.
 * @returns {object} Typed-array mesh parts from `GB.parts()`.
 */
export function buildMoundSherds(mound, seed = 2, ground = () => 0, options = {}) {
  const noise = options.noise ?? defaultNoise();
  const Builder = options.Builder ?? GB;
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const cfg = options.shape ? { ...MOUND_RUINS, ...options.shape } : MOUND_RUINS;
  const { pot: pots, rim: rims, brick: bricks } = options.sherdCache ?? getSherdShapes(noise, cfg, Boolean(options.shape));
  const random = mulberry32(seed);
  const b = new Builder();
  const count = Math.min(cfg.sherdsMost, Math.round(cfg.sherds * Math.max(1, (mound.r / cfg.sherdsRadius) ** 2)));
  for (let n = 0; n < count; n++) {
    const a = random() * TAU;
    const d = mound.r * 1.1 * Math.sqrt(random()) ** 0.8;
    const x = mound.x + Math.cos(a) * d;
    const z = mound.z + Math.sin(a) * d;
    const size = 0.08 + random() * 0.18;
    const pot = random() < 0.6;
    const col = color(pot ? cfg.potColor : cfg.brickColor, 0.1, random);
    const yaw = random() * TAU;
    const pick = random();
    const over = pot && random() < 0.35;
    const [gx, gz] = slopeAt(ground, x, z);
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const tiltX = -Math.atan(gx * sn + gz * c);
    const tiltZ = Math.atan(gx * c - gz * sn);
    const y = ground(x, z);
    if (pot) {
      const list = pick < cfg.rimShare ? rims : pots;
      const shape =
        list[Math.floor((pick < cfg.rimShare ? pick / cfg.rimShare : (pick - cfg.rimShare) / (1 - cfg.rimShare)) * list.length)];
      const lift = over ? shape.boundingBox.max.y : 0;
      b.add(shape, col, transform(x, y + (lift - 0.004) * size, z, size, size, size, yaw, tiltX, tiltZ + (over ? Math.PI : 0)));
    } else {
      const shape = bricks[Math.floor(pick * bricks.length)];
      b.add(shape, col, transform(x, y + size * 0.12, z, size * 1.3, size * 0.55, size * 0.9, yaw, tiltX, tiltZ));
    }
  }
  return b.parts(!b.wide);
}

/**
 * Build both the wall-stump arrays and (for near LOD) the strewn potsherds and brick fragments of a mound.
 *
 * @param {{ x: number, z: number, r: number, h: number }} mound - Mound descriptor in metres.
 * @param {number} [seed=1] - Integer seed; sherds use `seed + 1`.
 * @param {boolean} [far=false] - When true, returns the far wall mesh and `sherds: null`.
 * @param {(x: number, z: number) => number} [ground] - Terrain height sampler `(x, z) => y` in metres.
 * @param {object} [options] - Forwarded to {@link buildMoundWalls} and {@link buildMoundSherds}.
 * @returns {{ walls: ReturnType<typeof buildMoundWalls>, sherds: ReturnType<typeof buildMoundSherds> | null }}
 */
export function buildMoundRuins(mound, seed = 1, far = false, ground = () => 0, options = {}) {
  return {
    walls: buildMoundWalls(mound, seed, far, ground, options),
    sherds: far ? null : buildMoundSherds(mound, seed + 1, ground, options),
  };
}

/**
 * Create a mound-ruins builder bound to a world's noise function, default ground sampler, builder class
 * and optional shape overrides, with its own cached sherd prototype shapes (no cross-world state).
 *
 * @param {object} [options] - World bindings forwarded to {@link buildMoundWalls} and {@link buildMoundSherds}.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Seeded value noise.
 * @param {(x: number, z: number) => number} [options.ground] - Default terrain height sampler `(x, z) => y` in metres.
 * @param {typeof GB} [options.Builder] - Geometry builder class.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Partial<typeof MOUND_RUINS>} [options.shape] - Overrides to {@link MOUND_RUINS}.
 * @returns {{
 *   moundWalls: (mound: object, seed?: number, far?: boolean, ground?: (x: number, z: number) => number) => ReturnType<typeof buildMoundWalls>,
 *   moundSherds: (mound: object, seed?: number, ground?: (x: number, z: number) => number) => ReturnType<typeof buildMoundSherds>,
 *   moundRuins: (mound: object, seed?: number, far?: boolean, ground?: (x: number, z: number) => number) => ReturnType<typeof buildMoundRuins>,
 * }}
 */
export function createMoundRuins(options = {}) {
  const noise = options.noise ?? defaultNoise();
  const defaultGround = options.ground ?? (() => 0);
  const cfg = options.shape ? { ...MOUND_RUINS, ...options.shape } : MOUND_RUINS;
  let cache = null;
  const sherdCache = () => (cache ??= makeSherdCache(noise, cfg));
  const moundWalls = (mound, seed = 1, far = false, ground = defaultGround) => buildMoundWalls(mound, seed, far, ground, options);
  const moundSherds = (mound, seed = 2, ground = defaultGround) =>
    buildMoundSherds(mound, seed, ground, { ...options, sherdCache: sherdCache() });
  const moundRuins = (mound, seed = 1, far = false, ground = defaultGround) => ({
    walls: moundWalls(mound, seed, far, ground),
    sherds: far ? null : moundSherds(mound, seed + 1, ground),
  });
  return { moundWalls, moundSherds, moundRuins };
}
