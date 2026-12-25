// Samples a live Roamwright page's scene geometry, bodies and shot targets for lens-clear.cjs.
// Runs inside the page (injected beside lens-clear.cjs by lens-scan.cjs) on the generic page contract:
// `scene`, `camera`, `renderer`, `space`, `director`, `actors`/`actorList`, `crowds`. Changes nothing in the world.
'use strict';

const LENS_SAMPLE = Object.freeze({
  cutMove: 1.5, // metres camera jump counted as a cut
  cutTurn: 0.26, // radians view jump counted as a cut
  maxReach: 60, // metres beyond which background obstacles are ignored
  speakerMinFacePx: 14, // pixels tall for a speaking actor's head to be checked
  cutFacePx: 60, // pixels tall for a head that is cut off by the edge of the picture to be missed, whoever it is
  subjectMinFacePx: 18, // pixels tall for a shot-named actor's head to be checked
  pieceCacheLimit: 96, // bounded LRU entries for PieceBatch GPU readbacks
  instanceLimit: 256, // cap nearby instances scanned per frame
});

function isFramedRow(row) {
  const flag = row?.[9];
  return flag === 'framed' || Boolean(flag?.framed);
}

function isShotFramedAt(keys, t) {
  if (!keys?.length) return false;
  if (keys.length === 1) return isFramedRow(keys[0]);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const cur = keys[i],
    next = keys[i + 1],
    cutNext = Boolean(next[7]);
  const src = cutNext && t >= next[0] ? next : cur;
  const dst = cutNext ? src : next;
  return isFramedRow(src) || (dst !== src && isFramedRow(dst));
}

/** Inverts a column-major 4x4 affine matrix `m` (16 floats). Returns a 16-element Float64Array or null if singular. */
function invertMatrix4(m) {
  const n11 = m[0],
    n21 = m[1],
    n31 = m[2],
    n41 = m[3];
  const n12 = m[4],
    n22 = m[5],
    n32 = m[6],
    n42 = m[7];
  const n13 = m[8],
    n23 = m[9],
    n33 = m[10],
    n43 = m[11];
  const n14 = m[12],
    n24 = m[13],
    n34 = m[14],
    n44 = m[15];
  const t11 = n23 * n34 * n42 - n24 * n33 * n42 + n24 * n32 * n43 - n22 * n34 * n43 - n23 * n32 * n44 + n22 * n33 * n44;
  const t12 = n14 * n33 * n42 - n13 * n34 * n42 - n14 * n32 * n43 + n12 * n34 * n43 + n13 * n32 * n44 - n12 * n33 * n44;
  const t13 = n13 * n24 * n42 - n14 * n23 * n42 + n14 * n22 * n43 - n12 * n24 * n43 - n13 * n22 * n44 + n12 * n23 * n44;
  const t14 = n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34;
  const det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;
  if (Math.abs(det) < 1e-12) return null;
  const inv = 1 / det;
  const out = new Float64Array(16);
  out[0] = t11 * inv;
  out[1] = (n24 * n33 * n41 - n23 * n34 * n41 - n24 * n31 * n43 + n21 * n34 * n43 + n23 * n31 * n44 - n21 * n33 * n44) * inv;
  out[2] = (n22 * n34 * n41 - n24 * n32 * n41 + n24 * n31 * n42 - n21 * n34 * n42 - n22 * n31 * n44 + n21 * n32 * n44) * inv;
  out[3] = (n23 * n32 * n41 - n22 * n33 * n41 - n23 * n31 * n42 + n21 * n33 * n42 + n22 * n31 * n43 - n21 * n32 * n43) * inv;
  out[4] = t12 * inv;
  out[5] = (n13 * n34 * n41 - n14 * n33 * n41 + n14 * n31 * n43 - n11 * n34 * n43 - n13 * n31 * n44 + n11 * n33 * n44) * inv;
  out[6] = (n14 * n32 * n41 - n12 * n34 * n41 - n14 * n31 * n42 + n11 * n34 * n42 + n12 * n31 * n44 - n11 * n32 * n44) * inv;
  out[7] = (n12 * n33 * n41 - n13 * n32 * n41 + n13 * n31 * n42 - n11 * n33 * n42 - n12 * n31 * n43 + n11 * n32 * n43) * inv;
  out[8] = t13 * inv;
  out[9] = (n14 * n23 * n41 - n13 * n24 * n41 - n14 * n21 * n43 + n11 * n24 * n43 + n13 * n21 * n44 - n11 * n23 * n44) * inv;
  out[10] = (n12 * n24 * n41 - n14 * n22 * n41 + n14 * n21 * n42 - n11 * n24 * n42 - n12 * n21 * n44 + n11 * n22 * n44) * inv;
  out[11] = (n13 * n22 * n41 - n12 * n23 * n41 - n13 * n21 * n42 + n11 * n23 * n42 + n12 * n21 * n43 - n11 * n22 * n43) * inv;
  out[12] = t14 * inv;
  out[13] = (n13 * n24 * n31 - n14 * n23 * n31 + n14 * n21 * n33 - n11 * n24 * n33 - n13 * n21 * n34 + n11 * n23 * n34) * inv;
  out[14] = (n14 * n22 * n31 - n12 * n24 * n31 - n14 * n21 * n32 + n11 * n24 * n32 + n12 * n21 * n34 - n11 * n22 * n34) * inv;
  out[15] = (n12 * n23 * n31 - n13 * n22 * n31 + n13 * n21 * n32 - n11 * n23 * n32 - n12 * n21 * n33 + n11 * n22 * n33) * inv;
  return out;
}

/** Multiplies two column-major 4x4 matrices `a * b` into a new 16-element Float64Array. */
function multiplyMatrix4(a, b) {
  const out = new Float64Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4],
      b1 = b[c * 4 + 1],
      b2 = b[c * 4 + 2],
      b3 = b[c * 4 + 3];
    out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

/** Computes world AABB of a local AABB `[minX..maxZ]` transformed by column-major 4x4 matrix `m`. */
function transformBox(b, m, out) {
  const cx = (b[0] + b[3]) * 0.5,
    cy = (b[1] + b[4]) * 0.5,
    cz = (b[2] + b[5]) * 0.5;
  const ex = (b[3] - b[0]) * 0.5,
    ey = (b[4] - b[1]) * 0.5,
    ez = (b[5] - b[2]) * 0.5;
  const wcx = m[0] * cx + m[4] * cy + m[8] * cz + m[12];
  const wcy = m[1] * cx + m[5] * cy + m[9] * cz + m[13];
  const wcz = m[2] * cx + m[6] * cy + m[10] * cz + m[14];
  const wex = Math.abs(m[0]) * ex + Math.abs(m[4]) * ey + Math.abs(m[8]) * ez;
  const wey = Math.abs(m[1]) * ex + Math.abs(m[5]) * ey + Math.abs(m[9]) * ez;
  const wez = Math.abs(m[2]) * ex + Math.abs(m[6]) * ey + Math.abs(m[10]) * ez;
  out[0] = wcx - wex;
  out[1] = wcy - wey;
  out[2] = wcz - wez;
  out[3] = wcx + wex;
  out[4] = wcy + wey;
  out[5] = wcz + wez;
  return out;
}

const boxesOverlap = (a, b) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];

/** Collects readable ancestor names on a Three.js object. */
function ancestorName(obj) {
  const names = [];
  for (let cur = obj; cur; cur = cur.parent) {
    if (cur.name && cur.name !== 'world' && cur.name !== 'Scene') names.unshift(cur.name);
  }
  return names.join(' / ');
}

/** Classifies a Three.js material into a broad generic obstacle category. */
function materialKindOf(mesh) {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!mat) return 'set piece';
  if (mat.alphaTest > 0) return 'foliage';
  if (mat.side === 2 && !mesh.isPieceBatch) return 'cloth/sail';
  if (mesh.isPieceBatch) return 'wall';
  if (mat.uniforms?.uGround || mat.defines?.GROUND_FIELDS !== undefined || mat.defines?.GROUND_PLAIN !== undefined) return 'ground';
  return 'set piece';
}

/** True for sky domes, water planes, rain, particles, decals, additive glows, or GPU-pressed grass tufts. */
function isIgnoredMesh(obj, camera) {
  if (!obj.isMesh || !obj.visible) return true;
  if (obj.isSkinnedMesh) return true; // actors and creatures are checked via simple body shapes
  if (obj.isInstancedMesh && (obj.name?.startsWith('Crowd ') || obj.geometry?.attributes?.aBone || obj.geometry?.attributes?.aJoint)) {
    return true; // GPU-skinned crowd batches are checked via live crowd body capsules, not un-posed instance geometry
  }
  if (camera?.layers && obj.layers && !obj.layers.test(camera.layers)) return true;
  const geo = obj.geometry;
  if (!geo) return true;
  if (geo.attributes?.aPlant) return true; // small plants, which the shader presses out of a lens's way
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  if (!mat || mat.visible === false) return true;
  if (mat.depthWrite === false || mat.depthTest === false) return true;
  if (mat.blending === 2) return true; // THREE.AdditiveBlending
  if (mat.transparent && (mat.opacity ?? 1) < 0.45 && !(mat.alphaTest > 0)) return true;
  // Sky domes and water surfaces carry uZenith / uDeep uniforms and are not solid obstructions.
  if (mat.uniforms && (mat.uniforms.uZenith || mat.uniforms.uDeep || mat.uniforms.uCloud)) return true;
  return false;
}

/** Reads a slice of a WebGL 2 buffer into a typed array (using ELEMENT_ARRAY_BUFFER for index buffers, leaving any active VAO intact). */
function readGlSlice(gl, buffer, byteOffset, byteLength, TypedArray, isIndex = false) {
  const prevVao = isIndex ? gl.getParameter(gl.VERTEX_ARRAY_BINDING) : null;
  if (isIndex && prevVao) gl.bindVertexArray(null);
  const target = isIndex ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
  const binding = isIndex ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING;
  const prev = gl.getParameter(binding);
  try {
    gl.bindBuffer(target, buffer);
    const total = gl.getBufferParameter(target, gl.BUFFER_SIZE);
    if (!total || byteOffset < 0 || byteOffset + byteLength > total) return null;
    const out = new TypedArray(byteLength / TypedArray.BYTES_PER_ELEMENT);
    gl.getBufferSubData(target, byteOffset, out);
    return out;
  } finally {
    gl.bindBuffer(target, prev);
    if (isIndex && prevVao) gl.bindVertexArray(prevVao);
  }
}

/**
 * The corners of a mesh's own geometry, read from the page or, where only the card still has them, from the card.
 * @param {object} geo A BufferGeometry.
 * @param {WebGL2RenderingContext | null} gl
 * @returns {{ positions: ArrayLike<number>, indices: ArrayLike<number> | null, start: number, count: number } | null} Null when
 *   nobody holds them: a page lets go of them on their first draw unless `__roamwrightRetainPositions` is set before it starts.
 */
function geometryArrays(geo, gl) {
  const pos = geo.attributes?.position;
  if (!pos) return null;
  let positions = null;
  if (pos.array && pos.itemSize >= 3) {
    if (pos.isInterleavedBufferAttribute) {
      const stride = pos.data.stride,
        offset = pos.offset;
      positions = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) for (let k = 0; k < 3; k++) positions[i * 3 + k] = pos.array[i * stride + offset + k];
    } else positions = pos.array;
  } else if (pos.isGLBufferAttribute && gl && pos.type === gl.FLOAT && pos.itemSize === 3) {
    positions = readGlSlice(gl, pos.buffer, 0, pos.count * 12, Float32Array);
  }
  if (!positions) return null;
  const { index } = geo;
  let indices = index?.array ?? null;
  if (!indices && index?.isGLBufferAttribute && gl) {
    const Typed = index.type === gl.UNSIGNED_SHORT ? Uint16Array : Uint32Array;
    indices = readGlSlice(gl, index.buffer, 0, index.count * Typed.BYTES_PER_ELEMENT, Typed, true);
  }
  if (index && !indices) return null;
  const range = geo.drawRange || { start: 0, count: Infinity },
    total = indices ? indices.length : Math.floor(positions.length / 3),
    start = Math.max(0, range.start || 0);
  return { positions, indices, start, count: Math.min(total - start, range.count ?? total) };
}

/**
 * The corners of one piece of a batch (rendering/batches/piece-batch.js), read from the card; null when they cannot be read.
 * @param {object} batch
 * @param {object} piece One of its `pieces`.
 * @param {WebGL2RenderingContext | null} gl
 * @returns {{ positions: Float32Array, indices: Uint32Array | null, start: number, count: number } | null}
 */
function pieceArrays(batch, piece, gl) {
  const pos = batch.geometry?.attributes?.position;
  if (!pos?.isGLBufferAttribute || !gl || pos.type !== gl.FLOAT || pos.itemSize !== 3) return null;
  if (!piece.vertexCount || !piece.count) return null;
  const positions = readGlSlice(gl, pos.buffer, piece.vertexStart * 12, piece.vertexCount * 12, Float32Array, false);
  if (!positions) return null;
  let indices = null;
  if (batch.indexed && batch.geometry.index?.isGLBufferAttribute) {
    indices = readGlSlice(gl, batch.geometry.index.buffer, piece.start * 4, piece.count * 4, Uint32Array, true);
    if (!indices) return null;
    // Batch indices are offset by vertexStart; rebase to 0..vertexCount-1 for our local slice.
    for (let i = 0; i < indices.length; i++) indices[i] -= piece.vertexStart;
  } else if (batch.quadFaces) {
    const quads = Math.floor(piece.vertexCount / 4);
    indices = new Uint32Array(quads * 6);
    for (let q = 0; q < quads; q++) indices.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2], q * 6);
  }
  return { positions, indices, start: 0, count: indices ? indices.length : piece.vertexCount };
}

/** Returns Three.js face culling mode (0 FrontSide, 1 BackSide, 2 DoubleSide), flipped for negative-determinant transforms. */
function meshSideOf(mesh, matrix) {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const side = mat?.side ?? 0;
  if (side === 2 || !matrix) return side;
  const det =
    matrix[0] * (matrix[5] * matrix[10] - matrix[6] * matrix[9]) -
    matrix[4] * (matrix[1] * matrix[10] - matrix[2] * matrix[9]) +
    matrix[8] * (matrix[1] * matrix[6] - matrix[2] * matrix[5]);
  return det < 0 ? (side === 0 ? 1 : 0) : side;
}

/**
 * Makes a live scene sampler for `lens-clear.cjs` bound to a running Roamwright page contract.
 *
 * @param {object} app Page contract (`scene`, `camera`, `renderer`, `space`, `director`, `actors`, `actorList`, `crowds`).
 * @param {object} lensClear Exports of `lens-clear.cjs` (`buildMeshBvh`, `checkShotLens`).
 * @param {{ screen?: { width: number, height: number } }} [options]
 * @returns {(t: number, dt: number, film?: string) => object} Frame object ready for `createLensJudge` / `createMovementJudge`.
 */
function createLensSampler(app, lensClear, { screen = { width: 1280, height: 720 } } = {}) {
  const { buildMeshBvh, checkShotLens } = lensClear;
  const bvhCache = new WeakMap(); // BufferGeometry -> BVH | false
  const pieceCache = new Map(); // LRU key -> BVH | false
  const eyePrev = [0, 0, 0],
    viewPrev = [0, 0, 0];
  let started = false;
  const _box = new Float64Array(6);

  function rememberPiece(key, bvh) {
    if (pieceCache.size >= LENS_SAMPLE.pieceCacheLimit) {
      const oldest = pieceCache.keys().next().value;
      pieceCache.delete(oldest);
    }
    pieceCache.set(key, bvh);
    return bvh;
  }

  const card = () => app.renderer?.getContext() ?? null;

  function geometryBvh(geo) {
    if (bvhCache.has(geo)) return bvhCache.get(geo);
    const read = geometryArrays(geo, card()),
      bvh = (read && read.count >= 3 && buildMeshBvh(read.positions, read.indices, read.start, read.count)) || false;
    bvhCache.set(geo, bvh);
    return bvh;
  }

  function pieceBvh(batch, piece, pieceIndex) {
    const key = `${batch.id}:${pieceIndex}:${batch.changes ?? 0}`;
    if (pieceCache.has(key)) return pieceCache.get(key);
    const read = pieceArrays(batch, piece, card());
    return rememberPiece(key, (read && buildMeshBvh(read.positions, read.indices, 0, read.count)) || false);
  }

  function projectPoint(camera, p) {
    const v = camera.matrixWorldInverse.elements,
      pr = camera.projectionMatrix.elements;
    const cx = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12];
    const cy = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13];
    const cz = v[2] * p[0] + v[6] * p[1] + v[10] * p[2] + v[14];
    const ahead = -cz;
    if (ahead <= 0.1) return [0, 0, ahead];
    const ndcX = (pr[0] * cx + pr[8] * cz) / ahead;
    const ndcY = (pr[5] * cy + pr[9] * cz) / ahead;
    return [ndcX, ndcY, ahead];
  }

  function cutTo(camera, dt) {
    const e = camera.matrixWorld.elements;
    const went = Math.hypot(e[12] - eyePrev[0], e[13] - eyePrev[1], e[14] - eyePrev[2]);
    const along = -(e[8] * viewPrev[0] + e[9] * viewPrev[1] + e[10] * viewPrev[2]);
    const frames = Math.max(1, dt * 30);
    eyePrev[0] = e[12];
    eyePrev[1] = e[13];
    eyePrev[2] = e[14];
    viewPrev[0] = -e[8];
    viewPrev[1] = -e[9];
    viewPrev[2] = -e[10];
    const cut =
      started && (went > LENS_SAMPLE.cutMove * frames || Math.acos(Math.min(1, Math.max(-1, along))) > LENS_SAMPLE.cutTurn * frames);
    started = true;
    return cut;
  }

  function placeOf(bone) {
    const e = bone.matrixWorld.elements;
    return [e[12], e[13], e[14]];
  }

  // how large somebody's head is: their look says how large it is for their body
  const headOf = a => (a.group?.scale?.y ?? (a.height || 1.75) / 1.75) * (a.headSize ?? 1);

  // Whether the edge of the picture cuts somebody's head off: their chest is well within it and they are large in it, and the face is not in it.
  function isCut(a, headPoint, large, { camera, aim, projY }) {
    if (!a.chest?.matrixWorld || a.unconscious || a.pose === 'dead' || a.pose === 'lie' || a.pose === 'prone') return false;
    const chest = placeOf(a.chest),
      [x, y, ahead] = projectPoint(camera, chest);
    if (ahead <= 0.35 || Math.abs(x) > 0.72 || Math.abs(y) > 0.9) return false;
    const tall = (0.23 * large * projY * screen.height) / (2 * ahead);
    if (tall < LENS_SAMPLE.cutFacePx) {
      const speaking = a.pose === 'talk' || a.pose === 'sittalk' || (a.speech ?? 0) > 0.25,
        off = Math.hypot(chest[0] - aim[0], chest[1] - aim[1], chest[2] - aim[2]);
      if (tall < LENS_SAMPLE.subjectMinFacePx || !(speaking || app.director?.ev?.camOn === a.id || off <= 2.6)) return false;
    }
    const [faceX, faceY, faceAhead] = projectPoint(camera, headPoint);
    return faceAhead <= 0.1 || Math.abs(faceX) > 1 || Math.abs(faceY) > 1;
  }

  function buildBodyObstacle(actor, headPoint) {
    const parts = [];
    const scale = Math.max(0.6, (actor.height || 1.75) / 1.75);
    const pelvis = actor.pelvis?.matrixWorld ? placeOf(actor.pelvis) : [actor.x, actor.y + 0.92 * scale, actor.z];
    const chest = actor.chest?.matrixWorld ? placeOf(actor.chest) : [actor.x, actor.y + 1.36 * scale, actor.z];
    const root = actor.root?.matrixWorld ? placeOf(actor.root) : [actor.x, actor.y, actor.z];
    parts.push({ part: 'head', a: headPoint, b: headPoint, radius: 0.11 * headOf(actor) });
    if (actor.armL?.matrixWorld && actor.armR?.matrixWorld) {
      parts.push({ part: 'shoulder', a: placeOf(actor.armL), b: placeOf(actor.armR), radius: 0.11 * scale });
    } else {
      const cy = Math.cos(actor.yaw || 0),
        sy = Math.sin(actor.yaw || 0),
        hw = 0.2 * scale;
      parts.push({
        part: 'shoulder',
        a: [chest[0] - cy * hw, chest[1] + 0.04, chest[2] + sy * hw],
        b: [chest[0] + cy * hw, chest[1] + 0.04, chest[2] - sy * hw],
        radius: 0.11 * scale,
      });
    }
    parts.push({ part: 'torso', a: pelvis, b: chest, radius: 0.16 * scale });
    parts.push({ part: 'legs', a: [root[0], root[1] + 0.18, root[2]], b: pelvis, radius: 0.13 * scale });
    const mount = actor.mount?.mesh || actor.beside?.H?.mesh || actor.loose?.H?.mesh;
    if (mount?.visible) {
      const mp = mount.position;
      const my = mount.rotation?.y ?? actor.yaw ?? 0;
      const dx = Math.sin(my) * 0.75,
        dz = Math.cos(my) * 0.75;
      parts.push({
        part: 'mount',
        a: [mp.x - dx, mp.y + 1.05, mp.z - dz],
        b: [mp.x + dx, mp.y + 1.05, mp.z + dz],
        radius: 0.34,
      });
    }
    return { kind: 'body', name: actor.id, actorId: actor.id, parts };
  }

  return function sample(t, dt, film = '') {
    const { camera, scene, director, space } = app;
    camera.updateMatrixWorld();
    const cut = cutTo(camera, dt);
    const ce = camera.matrixWorld.elements;
    const eye = [ce[12], ce[13], ce[14]];
    const flen = Math.hypot(ce[8], ce[9], ce[10]) || 1;
    const rlen = Math.hypot(ce[0], ce[1], ce[2]) || 1;
    const ulen = Math.hypot(ce[4], ce[5], ce[6]) || 1;
    const forward = [-ce[8] / flen, -ce[9] / flen, -ce[10] / flen];
    const right = [ce[0] / rlen, ce[1] / rlen, ce[2] / rlen];
    const up = [ce[4] / ulen, ce[5] / ulen, ce[6] / ulen];
    const aim = director?.l
      ? [director.l.x, director.l.y, director.l.z]
      : [eye[0] + forward[0] * 6, eye[1] + forward[1] * 6, eye[2] + forward[2] * 6];
    const aimDist = Math.hypot(aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]);
    const cam = {
      eye,
      aim,
      forward,
      right,
      up,
      fov: camera.fov || 50,
      aspect: camera.aspect || screen.width / screen.height,
      near: Math.max(0.08, camera.near || 0.1),
    };

    // 1. Collect actor subtrees to skip raw skinned meshes, and identify speaking/shot-named head targets + body shapes.
    const skipSubtrees = new Set();
    const actors = app.actorList ?? Object.values(app.actors ?? {});
    const targets = [];
    const faces = []; // everybody whose face is large enough in the picture, whether the shot is about them or not
    const activeActors = [];
    const cuts = []; // whose heads the edge of the picture cuts off
    const projY = camera.projectionMatrix.elements[5];
    const ev = director?.ev;
    // Shots explicitly marked `'framed'` in the script (e.g. framed through a doorway or over a shoulder) are intentional.
    if (ev?.cam && isShotFramedAt(ev.cam, t)) {
      return { t, dt, cut, film: film || ev?.id || '', lens: { hits: [], film: film || ev?.id || '' } };
    }

    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a) continue;
      if (a.group) skipSubtrees.add(a.group);
      if (a.mount?.group) skipSubtrees.add(a.mount.group);
      if (a.mount?.mesh) skipSubtrees.add(a.mount.mesh);
      if (a.beside?.H?.mesh) skipSubtrees.add(a.beside.H.mesh);
      if (a.loose?.H?.mesh) skipSubtrees.add(a.loose.H.mesh);
      if (!a.active || !a.group?.visible) continue;
      if ((a.space ?? space?.id) !== space?.id) continue;
      if (ev && !a.inScene) continue;
      a.group.updateWorldMatrix(true, true);
      const headBone = a.head?.matrixWorld ? placeOf(a.head) : [a.x, a.y + (a.height || 1.7) * 0.88, a.z];
      const large = headOf(a),
        headPoint = [headBone[0], headBone[1] + 0.08 * large, headBone[2]];
      const dist = Math.hypot(headPoint[0] - eye[0], headPoint[1] - eye[1], headPoint[2] - eye[2]);
      if (dist > LENS_SAMPLE.maxReach) continue;
      activeActors.push({ actor: a, headPoint, dist });

      const [ndcX, ndcY, ahead] = projectPoint(camera, headPoint);
      if (isCut(a, headPoint, large, { camera, aim, projY })) cuts.push({ id: a.id, dist });
      if (ahead <= 0.35 || Math.abs(ndcX) > 0.92 || Math.abs(ndcY) > 0.92) continue;
      const faceTall = (0.23 * large * projY * screen.height) / (2 * ahead);
      const speaking = a.pose === 'talk' || a.pose === 'sittalk' || (a.speech ?? 0) > 0.25;
      const alive = !a.unconscious && a.pose !== 'dead' && a.pose !== 'lie';
      const humanSized = Boolean(a.head?.matrixWorld) || (a.height || 1.7) >= 0.7;
      if (!speaking && (!alive || !humanSized)) continue;
      const he = a.head?.matrixWorld?.elements;
      const towards = he ? he[8] * (eye[0] - he[12]) + he[9] * (eye[1] - he[13]) + he[10] * (eye[2] - he[14]) : 0,
        turned = towards > 0;
      if (faceTall >= LENS_SAMPLE.subjectMinFacePx) {
        const cosine = he ? towards / (dist * Math.hypot(he[8], he[9], he[10]) || 1) : 0;
        const front = Math.min(1, Math.max(0, 0.5 + cosine / 0.7)); // 1 from before, 0.5 from the side, 0 from well behind
        faces.push({ kind: 'head', id: a.id, actorId: a.id, point: headPoint, radius: 0.1 * large, front });
      }
      const distToAim = Math.hypot(headPoint[0] - aim[0], headPoint[1] - aim[1], headPoint[2] - aim[2]);
      const aimRadius = Math.max(2.6, 0.2 * Math.min(aimDist, 25));
      const nearAim = distToAim <= aimRadius && Math.abs(ndcX) <= 0.72 && Math.abs(ndcY) <= 0.72;
      const framedFront = alive && turned && faceTall >= 34 && Math.abs(ndcX) <= 0.58 && Math.abs(ndcY) <= 0.58;
      const named = Boolean(ev?.camOn === a.id && faceTall >= LENS_SAMPLE.subjectMinFacePx);
      if (
        (speaking && faceTall >= LENS_SAMPLE.speakerMinFacePx) ||
        ((nearAim || named || framedFront) && faceTall >= LENS_SAMPLE.subjectMinFacePx)
      ) {
        const ignoreActorIds = [];
        for (const lnk of [a.link, a.hosting]) {
          if (!lnk) continue;
          if (lnk.host?.id && lnk.host.id !== a.id) ignoreActorIds.push(lnk.host.id);
          if (lnk.subject?.id && lnk.subject.id !== a.id) ignoreActorIds.push(lnk.subject.id);
          if (lnk.partner?.id && lnk.partner.id !== a.id) ignoreActorIds.push(lnk.partner.id);
        }
        targets.push({
          kind: 'head',
          id: a.id,
          actorId: a.id,
          point: headPoint,
          radius: 0.1 * large,
          speaking,
          primary: Boolean(speaking || named),
          ignoreActorIds: ignoreActorIds.length ? ignoreActorIds : undefined,
        });
      }
    }

    // Add shot aim target (clamped to maxReach so distant sky targets like moons only test foreground blockers).
    if (aimDist >= 0.8) {
      const clamped =
        aimDist <= LENS_SAMPLE.maxReach
          ? aim
          : [
              eye[0] + ((aim[0] - eye[0]) / aimDist) * LENS_SAMPLE.maxReach,
              eye[1] + ((aim[1] - eye[1]) / aimDist) * LENS_SAMPLE.maxReach,
              eye[2] + ((aim[2] - eye[2]) / aimDist) * LENS_SAMPLE.maxReach,
            ];
      targets.push({ kind: 'aim', id: 'aim', point: clamped });
    }

    for (const crowd of app.crowds ?? []) {
      if (crowd.mesh) skipSubtrees.add(crowd.mesh);
      if (crowd.group) skipSubtrees.add(crowd.group);
    }

    // 2. Build tight query AABB enclosing camera eye and every target.
    const qBox = [eye[0], eye[1], eye[2], eye[0], eye[1], eye[2]];
    for (const { point: p } of [...targets, ...faces]) {
      if (p[0] < qBox[0]) qBox[0] = p[0];
      if (p[1] < qBox[1]) qBox[1] = p[1];
      if (p[2] < qBox[2]) qBox[2] = p[2];
      if (p[0] > qBox[3]) qBox[3] = p[0];
      if (p[1] > qBox[4]) qBox[4] = p[1];
      if (p[2] > qBox[5]) qBox[5] = p[2];
    }
    qBox[0] -= 0.6;
    qBox[1] -= 0.6;
    qBox[2] -= 0.6;
    qBox[3] += 0.6;
    qBox[4] += 0.6;
    qBox[5] += 0.6;

    // 3. Collect obstacles intersecting qBox.
    const obstacles = [];
    for (let i = 0; i < activeActors.length; i++) {
      const { actor, headPoint } = activeActors[i];
      if (actor.pose === 'dead' || actor.pose === 'lie') continue;
      const ab = [actor.x - 1, actor.y - 0.2, actor.z - 1, actor.x + 1, actor.y + (actor.height || 1.8) + 0.5, actor.z + 1];
      if (boxesOverlap(ab, qBox)) obstacles.push(buildBodyObstacle(actor, headPoint));
    }
    for (const crowd of app.crowds ?? []) {
      if (crowd.near === false || crowd.beasts) continue;
      if (crowd.space !== undefined && crowd.space !== space?.id && crowd.space !== space) continue;
      const list = crowd.list ?? [];
      for (let i = 0; i < list.length; i++) {
        const one = list[i];
        if (Math.abs(one.fall || 0) > 0.35) continue; // fallen/dead crowd bodies lie flat on the ground
        const x = Number.isFinite(one.gx) ? one.gx : one.ax,
          z = Number.isFinite(one.gz) ? one.gz : one.az;
        if (!Number.isFinite(x) || !Number.isFinite(z) || (one.out !== undefined && one.out <= 0) || one.home < 0) continue;
        if (x + 0.5 < qBox[0] || x - 0.5 > qBox[3] || z + 0.5 < qBox[2] || z - 0.5 > qBox[5]) continue;
        const y = Number.isFinite(one.gy) ? one.gy : space?.ground ? space.ground(x, z) : 0;
        if (y + 2 < qBox[1] || y - 0.2 > qBox[4]) continue;
        obstacles.push({
          kind: 'body',
          name: `${crowd.kind ?? 'crowd'} ${i}`,
          actorId: `crowd:${crowd.kind ?? ''}:${i}`,
          parts: [
            { part: 'torso', a: [x, y + 0.35, z], b: [x, y + 1.48, z], radius: 0.18 },
            { part: 'head', a: [x, y + 1.64, z], b: [x, y + 1.64, z], radius: 0.11 },
          ],
        });
      }
    }

    // Walk visible scene meshes whose world bounds intersect qBox.
    function visit(obj) {
      if (!obj || !obj.visible || skipSubtrees.has(obj)) return;
      obj.userData?.fitToCamera?.(camera); // its trees are chosen as a frame is drawn, and here none is
      if (obj.isMesh && !isIgnoredMesh(obj, camera)) {
        if (obj.isPieceBatch) {
          const pieces = obj.pieces || [];
          const name = ancestorName(obj);
          for (let i = 0; i < pieces.length; i++) {
            const p = pieces[i];
            if (!p || p.shown === false) continue;
            if (p.box) {
              _box[0] = p.box.min.x;
              _box[1] = p.box.min.y;
              _box[2] = p.box.min.z;
              _box[3] = p.box.max.x;
              _box[4] = p.box.max.y;
              _box[5] = p.box.max.z;
            } else if (p.sphere) {
              const r = p.sphere.radius,
                c = p.sphere.center;
              _box[0] = c.x - r;
              _box[1] = c.y - r;
              _box[2] = c.z - r;
              _box[3] = c.x + r;
              _box[4] = c.y + r;
              _box[5] = c.z + r;
            } else continue;
            if (!boxesOverlap(_box, qBox)) continue;
            const bvh = pieceBvh(obj, p, i);
            if (bvh)
              obstacles.push({
                kind: 'mesh',
                objectId: obj.id,
                name,
                autoClassify: true,
                materialKind: 'wall',
                side: meshSideOf(obj, null),
                bvh,
              });
          }
        } else if (obj.isInstancedMesh) {
          if (obj.count > 0 && obj.instanceMatrix?.array) {
            const bvh = geometryBvh(obj.geometry);
            if (bvh) {
              const localB = bvh.bounds;
              const arr = obj.instanceMatrix.array;
              const wm = obj.matrixWorld.elements;
              const identityWorld =
                wm[0] === 1 &&
                wm[5] === 1 &&
                wm[10] === 1 &&
                wm[15] === 1 &&
                wm[12] === 0 &&
                wm[13] === 0 &&
                wm[14] === 0 &&
                wm[1] === 0 &&
                wm[4] === 0;
              const name = ancestorName(obj);
              const materialKind = materialKindOf(obj);
              let added = 0;
              for (let i = 0; i < obj.count && added < LENS_SAMPLE.instanceLimit; i++) {
                const off = i * 16;
                // Skip zero-scale placeholder instances.
                const sx2 = arr[off] * arr[off] + arr[off + 1] * arr[off + 1] + arr[off + 2] * arr[off + 2];
                if (sx2 < 1e-8) continue;
                const im = identityWorld ? arr.subarray(off, off + 16) : multiplyMatrix4(wm, arr.subarray(off, off + 16));
                transformBox(localB, im, _box);
                if (!boxesOverlap(_box, qBox)) continue;
                const inv = invertMatrix4(im);
                if (inv) {
                  obstacles.push({
                    kind: 'mesh',
                    objectId: obj.id,
                    name,
                    autoClassify: true,
                    materialKind,
                    side: meshSideOf(obj, im),
                    bvh,
                    matrix: im,
                    invMatrix: inv,
                  });
                  added++;
                }
              }
            }
          }
        } else {
          // Regular static or moving Mesh: quick world AABB check before building BVH.
          const geo = obj.geometry;
          if (!geo.boundingBox && geo.attributes?.position?.array) geo.computeBoundingBox();
          let hitBox = true;
          if (geo.boundingBox) {
            const bb = geo.boundingBox;
            transformBox([bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z], obj.matrixWorld.elements, _box);
            hitBox = boxesOverlap(_box, qBox);
          } else if (geo.boundingSphere) {
            const bs = geo.boundingSphere,
              c = bs.center,
              r = bs.radius;
            transformBox([c.x - r, c.y - r, c.z - r, c.x + r, c.y + r, c.z + r], obj.matrixWorld.elements, _box);
            hitBox = boxesOverlap(_box, qBox);
          }
          if (hitBox) {
            const bvh = geometryBvh(geo);
            if (bvh) {
              const wm = obj.matrixWorld.elements;
              const inv = invertMatrix4(wm);
              if (inv) {
                obstacles.push({
                  kind: 'mesh',
                  objectId: obj.id,
                  name: ancestorName(obj),
                  autoClassify: true,
                  materialKind: materialKindOf(obj),
                  side: meshSideOf(obj, wm),
                  bvh,
                  matrix: wm,
                  invMatrix: inv,
                });
              }
            }
          }
        }
      }
      const children = obj.children;
      if (children) for (let i = 0; i < children.length; i++) visit(children[i]);
    }
    if (scene) {
      scene.updateMatrixWorld(false);
      visit(scene);
    }

    const hits = [
        ...checkShotLens({ camera: cam, targets, obstacles }),
        ...cuts.map(({ id, dist }) => ({
          targetKind: 'head',
          targetId: id,
          speaking: false,
          blocker: 'edge of the picture',
          blockerKind: 'edge',
          faceCover: 1,
          pictureCover: 0,
          widthShare: 1,
          dist,
        })),
      ],
      hidden = new Set(checkShotLens({ camera: cam, targets: faces, obstacles }).map(hit => hit.targetId)),
      free = faces.filter(face => !hidden.has(face.id));
    return {
      t,
      dt,
      cut,
      faces: { shown: faces.length, seen: free.length, front: free.reduce((sum, face) => sum + face.front, 0) },
      film: film || ev?.id || '',
      lens: { hits, film: film || ev?.id || '' },
      live: { eye, targets, obstacles },
    };
  };
}

module.exports = {
  LENS_SAMPLE,
  createLensSampler,
  geometryArrays,
  invertMatrix4,
  isIgnoredMesh,
  materialKindOf,
  multiplyMatrix4,
  pieceArrays,
  transformBox,
};
