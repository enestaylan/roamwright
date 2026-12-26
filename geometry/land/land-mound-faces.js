/**
 * The faces of the cliffs of flat-topped mounds (tels, `land-earthworks.js`). A land's mesh, a point every few metres,
 * rounds a mound's brow off over a cell or two and cannot hold the runnels rain cuts down its face, so each mound with a
 * cliff side is given a finer mesh over that side: rows across the face from a little way in on its top to a little way out
 * on the plain, a column every metre or so along it, standing as high as the mound's own shape where the land's mesh lies
 * under it and a little over it elsewhere, and sinking under it at its edges, so that no seam shows. The face is ribbed
 * between runnels; clods and fallen courses stand out from it, and here and there a stretch of it has slumped.
 *
 * Further off, where the land's mesh is drawn at its first coarser level, a lighter copy of the face is laid over whichever
 * of the two meshes stands higher, so that the land need not be held at its finest there. What walks on the mound stands
 * on the face ({@link MoundFaces.heightAt}). Typed arrays only, the same on a page and in a worker.
 *
 * ```js
 * const { fbm, vnoise } = createNoise(7),
 *   faces = createMoundFaces({ vnoise, hash2: createHash(7), earthworks: createEarthworks({ fbm, vnoise }) });
 * ```
 *
 * @level part
 * @need the runnelled cliff face of a mound, finer than the land's mesh can hold it
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { gridTriangleHeight, triangleHeightOf } from './grid-sample.js';

/**
 * The shape of the faces, in metres unless said. Pass any of these to {@link createMoundFaces} to change it.
 */
export const MOUND_FACE_SHAPE = {
  /** The face is laid where the mound's side is at least this much its cliff, 0 to 1. */
  leastCliff: 0.3,
  /**
   * The near face's points: metres along the brow from one column to the next; rows on the mound's top, this many metres in
   * from its brow; rows down the face, evenly spaced in height; and rows on the plain, this many metres out from its foot.
   */
  near: { column: 1.2, onTop: [12, 5, 2], faceRows: 24, onPlain: [2, 6, 12] },
  /** The same for the lighter copy drawn further off. */
  lighter: { column: 1.8, onTop: [12, 4], faceRows: 12, onPlain: [4, 12] },
  /** A rib between two runnels stands out from the face by this much at most. */
  rib: 2.8,
  /** Each rib strays this far to the side on its way down. */
  meander: 5,
  /** The clods and fallen courses on the face stand out by this much at most. */
  lump: 2.4,
  /** Metres along the brow in which one slump may lie, where a stretch of the face has slid. */
  slumpEvery: 46,
  /** The share of those stretches that have one, 0 to 1. */
  slumpShare: 0.55,
  /** Half a slump's width, least and most. */
  slumpWide: [8, 19],
  /** A slump's lobe of debris stands out by up to this much, */
  slumpOut: 4.5,
  /** and its scar under the brow is cut back by up to this much. */
  scar: 2.2,
  /** The face keeps this far over the land's mesh where it lies on it, */
  lift: 0.04,
  /** and sinks this far under it at its edges. */
  sink: 0.1,
  /** Metres of ground to one unit of the faces' texture coordinates, as the land's own mesh has them. */
  grain: 9,
};

/**
 * @typedef {object} MoundFaces
 * @property {() => object[]} cliffMounds - The mounds of the earthworks laid out that have a cliff side.
 * @property {(mounds: object[], sheet: { x0: number, z0: number, spacing: number, stride: number, heights: Float32Array }) => object[]} layFaces -
 * The faces of those mounds over a land's baked sheet. Each has its rows (`columns`, `a0`, `step`, `n`, `near`, `far`, and
 * its mound `m`) and the arrays of its mesh (`arrays`) and of its lighter copy (`lighter`): `{ position, normal, uv, index, box }`,
 * `box` the ground it covers as [x0, z0, x1, z1]. Everything survives structured cloning.
 * @property {(faces: object[]) => void} adopt - Has `heightAt` read these faces from now on.
 * @property {(adopted: Promise<void>) => void} layingFaces - Notes that faces are being laid: `adopted` settles once they are adopted.
 * @property {(mound: { x: number, z: number }) => Promise<object[]>} facesOf - The faces laid on a mound, once the land's are.
 * @property {(x: number, z: number) => number} heightAt - The height of a face at a place, or -Infinity where none is laid.
 * @property {object[]} faces - The faces adopted.
 * @property {() => void} forget - Forgets the faces (a land is let go).
 */

/**
 * Make the cliff faces of a land's mounds.
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {(i: number, j: number, channel: number) => number} options.hash2 - Seeded hash of two integers, 0 to 1 (`createHash(seed)`).
 * @param {import('./land-earthworks.js').Earthworks} options.earthworks - The land's earthworks, whose mounds these are.
 * @param {Partial<typeof MOUND_FACE_SHAPE>} [options.shape] - Changes to {@link MOUND_FACE_SHAPE}.
 * @returns {MoundFaces}
 */
export function createMoundFaces({ vnoise, hash2, earthworks, shape = {} }) {
  const {
    leastCliff: LEAST_CLIFF,
    near: NEAR,
    lighter: LIGHTER,
    rib: RIB,
    meander: MEANDER,
    lump: LUMP,
    slumpEvery: SLUMP_EVERY,
    slumpShare: SLUMP_SHARE,
    slumpWide: SLUMP_WIDE,
    slumpOut: SLUMP_OUT,
    scar: SCAR,
    lift: LIFT,
    sink: SINK,
    grain: GRAIN,
  } = { ...MOUND_FACE_SHAPE, ...shape };
  const { heap, onCliff, telHeight } = earthworks,
    { face: FACE, faceCurve: FACE_CURVE } = earthworks.shape; // where a mound's top ends on its cliff side, and the power its face rises by
  let ground = null; // the sheet the faces are being laid over
  const faces = []; // { m, a0, step, n, rows: [{ d: Float32Array, y: Float32Array }] for each column }, and the box it lies in
  let laying = Promise.resolve(); // settles once the faces being laid for the land are adopted (layingFaces)

  // A rib's height across it, 0 to 1, at q ribs along: a sharp crest between broad runnels.
  function crestAt(q) {
    return (1 - Math.abs(2 * (q - Math.floor(q)) - 1)) ** 1.3;
  }
  // Metres a tel's face stands out from its shape `along` metres round its brow and `down` of the way from its brow to its foot
  // (0 to 1, more on the plain): a rib between runnels, or nothing in one.
  function ribOut(along, down) {
    const at = along + MEANDER * (vnoise(along * 0.04, down * 1.7, 396) - 0.5),
      great = crestAt(at / 11 + 1.6 * vnoise(at * 0.017, 0.5, 391)) * (0.3 + 0.7 * vnoise(at * 0.05, 1.5, 392)),
      small = crestAt(at / 3.6 + 0.8 * vnoise(at * 0.06, 2.5, 394)) * vnoise(at * 0.13, 3.5, 395);
    return RIB * (0.75 * great + 0.25 * small) * (1 - sstep(0.35, 1, down));
  }
  // Metres a slump moves a tel's face out (or, in its scar, in) `along` metres round its brow and `down` of the way from its brow to
  // its foot: the debris of a stretch that slid lies lower down, bulging over the face's lower half, and its scar is cut back
  // under the brow.
  function slumpOut(along, down) {
    const cell = Math.floor(along / SLUMP_EVERY);
    let out = 0;
    for (let k = cell - 1; k <= cell + 1; k++) {
      if (hash2(k, 0, 397) > SLUMP_SHARE) continue;
      const middle = (k + 0.2 + 0.6 * hash2(k, 1, 397)) * SLUMP_EVERY,
        half = SLUMP_WIDE[0] + (SLUMP_WIDE[1] - SLUMP_WIDE[0]) * hash2(k, 2, 397),
        q = (along - middle) / half;
      if (Math.abs(q) >= 1) continue;
      const bell = (1 - q * q) ** 2,
        reach = 0.85 + 0.3 * hash2(k, 3, 397), // how far down its lobe ran out
        lobe = sstep(0.28, 0.62, down) * sstep(reach + 0.2, reach - 0.15, down),
        scar = sstep(0.04, 0.12, down) * sstep(0.34, 0.2, down);
      out += bell * (SLUMP_OUT * (0.6 + 0.4 * hash2(k, 4, 397)) * lobe - SCAR * scar);
    }
    return out;
  }
  // Metres the clods and fallen courses on a tel's face stand out at `along` metres round its brow, `y` metres high, `share` of
  // the way up its heap (telShare): on the face, not on its brow nor where it has spread out at its foot.
  function lumpsAt(along, y, share) {
    const great = vnoise(along * 0.16, y * 0.19, 393),
      small = vnoise(along * 0.42, y * 0.47, 398);
    return LUMP * sstep(0.02, 0.18, share) * sstep(1, 0.88, share) * sstep(0.45, 0.95, 0.68 * great + 0.32 * small);
  }
  // The distance from the middle of tel m, along the bearing (c, s), at which its ragged reach (land-earthworks.js) is `target`:
  // the reach strays with the place, so it is found in a few steps.
  function reachAlong(m, c, s, target, cliff) {
    let d = target;
    for (let k = 0; k < 5; k++) {
      const x = m.x + c * d,
        z = m.z + s * d;
      d = (target - 9 * cliff * (vnoise(x * 0.03, z * 0.03, 372) - 0.5)) / (0.9 + 0.2 * vnoise(x * 0.011, z * 0.011, 371));
    }
    return d;
  }
  // The height at (x, z) of the triangles of the ground's mesh drawn with a point every `stride` points of the sheet (1 at its finest,
  // 2 at its first coarser level), its points raised to `at(x, z)`, each looked up once into `cache` (by its place on the sheet).
  function asMeshed(at, x, z, cache, stride = 1) {
    const spacing = ground.spacing * stride,
      { x0, z0 } = ground,
      u = (x - x0) / spacing,
      v = (z - z0) / spacing,
      i = Math.floor(u),
      j = Math.floor(v),
      node = (di, dj) => {
        const k = (j + dj) * stride * ground.stride + (i + di) * stride;
        let y = cache.get(k);
        if (y === undefined) cache.set(k, (y = at(x0 + (i + di) * spacing, z0 + (j + dj) * spacing)));
        return y;
      };
    return triangleHeightOf(node, u - i, v - j);
  }
  // The height of the ground's own mesh at (x, z), at its finest.
  const meshHeight = (x, z) => gridTriangleHeight(ground, ground.heights, x, z);
  // The height of the ground's own mesh at its first coarser level, a point every second point of the sheet, at (x, z).
  function coarseMeshHeight(x, z, cache) {
    return asMeshed(meshHeight, x, z, cache, 2);
  }

  // The face of tel m's cliff side: its columns' rows, the ground under the plain beside it read off the ground's mesh. `lighter`:
  // the lighter copy (LIGHTER), laid over the ground's mesh at its finest and at its first coarser level alike.
  function layFace(mound, lighter = false) {
    const { column, onTop, faceRows, onPlain } = lighter ? LIGHTER : NEAR;
    let reach = 0;
    while (reach < Math.PI && onCliff(mound, Math.cos(mound.cliff + reach), Math.sin(mound.cliff + reach)) >= LEAST_CLIFF) reach += 0.002;
    const brow = mound.r * FACE,
      step = column / brow,
      n = Math.ceil((2 * reach) / step) + 1,
      fromAngle = mound.cliff - ((n - 1) * step) / 2,
      plain = meshHeight, // the ground beyond the tel's foot is its own base
      cache = new Map(), // the tel's shape at the ground's points
      coarse = new Map(), // and the ground's own height at its coarser level's points
      columns = [];
    for (let i = 0; i < n; i++) {
      const a = fromAngle + i * step,
        cos = Math.cos(a),
        sin = Math.sin(a),
        cliff = onCliff(mound, cos, sin),
        out = ribOut(a * brow, 0) * cliff, // where the rows are placed: the brow's own
        // the ground the tel stands on, taken as level along this column at its height out on the plain
        base = plain(
          mound.x + cos * reachAlong(mound, cos, sin, mound.r * 1.3, cliff),
          mound.z + sin * reachAlong(mound, cos, sin, mound.r * 1.3, cliff),
        ),
        shape = (x, z, shift) => telHeight(mound, x, z, Math.hypot(x - mound.x, z - mound.z), base, shift),
        targets = [
          ...onTop.map(t => brow - t),
          ...Array.from({ length: faceRows + 1 }, (_, k) => mound.r - (mound.r - brow) * (1 - k / faceRows) ** (1 / FACE_CURVE)),
          ...onPlain.map(t => mound.r + t),
        ],
        rows = targets.length,
        distances = new Float32Array(rows),
        y = new Float32Array(rows);
      for (let j = 0; j < rows; j++) {
        const radius = reachAlong(mound, cos, sin, targets[j] + out, cliff),
          x = mound.x + cos * radius,
          z = mound.z + sin * radius,
          mesh = meshHeight(x, z),
          down = (j - onTop.length) / faceRows, // how far down the face the row lies: below 0 on the top, past 1 on the plain
          ribbed = shape(x, z, (ribOut(a * brow, down) + slumpOut(a * brow, down)) * cliff),
          lumps = lumpsAt(a * brow, ribbed, heap.share) * cliff, // fallen courses and clods
          heaped = ribbed + lumps,
          bare = (px, pz) => shape(px, pz, 0),
          // how far the tel's shape, ribbed and lumpy, stands over the shape the ground's mesh draws of it, at its finest
          laid = mesh + Math.max(heaped - asMeshed(bare, x, z, cache), 0),
          edge = i === 0 || i === n - 1 || j === 0 || j === rows - 1;
        distances[j] = radius;
        if (!lighter) y[j] = edge ? mesh - SINK : laid + LIFT;
        else {
          // and at its coarser level, which stands over the tel's own shape where the face is hollow and under it on the brow
          const coarseMesh = coarseMeshHeight(x, z, coarse),
            coarseLaid = coarseMesh + Math.max(heaped - asMeshed(bare, x, z, cache, 2), 0);
          y[j] = edge ? Math.min(mesh, coarseMesh) - SINK : Math.max(laid, coarseLaid) + LIFT;
        }
      }
      columns.push({ d: distances, y, c: cos, s: sin });
      cache.clear();
      coarse.clear();
    }
    const near = Math.min(...columns.map(col => col.d[0])),
      far = Math.max(...columns.map(col => col.d[col.d.length - 1]));
    return { m: mound, a0: fromAngle, step, n, columns, near, far };
  }
  // The face's points, normals (worked out from its own points), the ground's grain coordinates (as the ground's mesh has them) and
  // triangles, as arrays for a mesh; and the box of ground it covers, [x0, z0, x1, z1].
  function faceArrays(face) {
    const { columns, n } = face,
      rows = columns[0].d.length,
      position = new Float32Array(n * rows * 3),
      uv = new Float32Array(n * rows * 2),
      normal = new Float32Array(n * rows * 3),
      index = new (n * rows < 65536 ? Uint16Array : Uint32Array)((n - 1) * (rows - 1) * 6),
      box = [Infinity, Infinity, -Infinity, -Infinity];
    columns.forEach(({ d, y, c, s }, i) => {
      for (let j = 0; j < rows; j++) {
        const k = i * rows + j,
          x = face.m.x + c * d[j],
          z = face.m.z + s * d[j];
        position.set([x, y[j], z], k * 3);
        uv.set([x / GRAIN, z / GRAIN], k * 2);
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], z);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], z);
      }
    });
    const at = (i, j, axis) => position[(clamp(i, 0, n - 1) * rows + clamp(j, 0, rows - 1)) * 3 + axis];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        // along the brow, and down the face: the face's normal is square to both, turned up
        const ax = at(i + 1, j, 0) - at(i - 1, j, 0),
          ay = at(i + 1, j, 1) - at(i - 1, j, 1),
          az = at(i + 1, j, 2) - at(i - 1, j, 2),
          bx = at(i, j + 1, 0) - at(i, j - 1, 0),
          by = at(i, j + 1, 1) - at(i, j - 1, 1),
          bz = at(i, j + 1, 2) - at(i, j - 1, 2),
          nx = ay * bz - az * by,
          ny = az * bx - ax * bz,
          nz = ax * by - ay * bx,
          unit = (ny < 0 ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1);
        normal.set([nx * unit, ny * unit, nz * unit], (i * rows + j) * 3);
      }
    let t = 0;
    for (let i = 0; i + 1 < n; i++)
      for (let j = 0; j + 1 < rows; j++, t += 6) {
        const k = i * rows + j;
        index.set([k, k + rows, k + 1, k + 1, k + rows, k + rows + 1], t);
      }
    return { position, normal, uv, index, box };
  }
  // The tels of the earthworks laid out that have a cliff side, each with the level of its top.
  const cliffMounds = () => earthworks.mounds().filter(m => m.kind === 'tel' && m.cliff !== undefined);
  // The faces of `tels` (cliffMounds) over a land's sheet: plain arithmetic, on a worker or on the page. Each has its rows, for
  // what stands on it (adopt), and the arrays for its mesh (as `arrays`) and for its lighter copy's (as `lighter`).
  function layFaces(tels, sheet) {
    ground = sheet;
    const laid = tels.map(m => {
      const face = layFace(m);
      face.arrays = faceArrays(face);
      face.lighter = faceArrays(layFace(m, true));
      return face;
    });
    ground = null;
    return laid;
  }
  // Has the walker stand on the faces laid (layFaces) from now on.
  function adopt(list) {
    faces.length = 0;
    faces.push(...list);
  }
  // Notes that the land's faces are being laid: `adopted` settles once they are adopted (adopt).
  function layingFaces(adopted) {
    laying = adopted;
  }
  // The faces laid on tel m, once the land's are (none on a tel without a cliff): a worker that builds on the tel stands on them
  // too, or what it strews over the brow lies under the face the page draws.
  function facesOf(m) {
    return laying.then(() => faces.filter(f => f.m.x === m.x && f.m.z === m.z));
  }
  // The height of a tel's face at (x, z), or -Infinity where none is laid: the rows of the two columns either side, read at the
  // place's distance from the tel's middle. A place that is not a number lies on no face: the bounds are asked so that NaN fails
  // them, or its column (columns[NaN]) would be read as if it were laid.
  function heightAt(x, z) {
    for (let f = 0; f < faces.length; f++) {
      const face = faces[f],
        dx = x - face.m.x,
        dz = z - face.m.z,
        dd = dx * dx + dz * dz;
      if (!(dd >= face.near * face.near && dd <= face.far * face.far)) continue;
      let a = Math.atan2(dz, dx) - face.a0;
      a -= TAU * Math.floor(a / TAU);
      const u = a / face.step,
        i = Math.floor(u);
      if (i < 0 || i + 1 >= face.n) continue;
      const d = Math.sqrt(dd),
        y0 = alongColumn(face.columns[i], d),
        y1 = alongColumn(face.columns[i + 1], d);
      if (y0 === -Infinity || y1 === -Infinity) continue;
      return lerp(y0, y1, u - i);
    }
    return -Infinity;
  }
  // A column's height at d metres from its tel's middle, or -Infinity off its ends.
  function alongColumn({ d: ds, y }, d) {
    if (d < ds[0] || d > ds[ds.length - 1]) return -Infinity;
    let j = 0;
    while (ds[j + 1] < d) j++;
    return y[j] + ((y[j + 1] - y[j]) * (d - ds[j])) / (ds[j + 1] - ds[j]);
  }
  // Forgets the faces (a land is let go).
  function forget() {
    faces.length = 0;
    laying = Promise.resolve();
  }

  return { cliffMounds, layFaces, adopt, layingFaces, facesOf, heightAt, faces, forget };
}
