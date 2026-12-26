/**
 * Build static or skinned triangle geometry from coloured parts. Workers can produce attribute arrays for a renderer on the main thread.
 *
 * ```js
 * const b = new GeometryBuilder();
 * b.box(0, 0, 0, 4, 2.4, 3, [0.3, 0.24, 0.16]); // four metres by three, on the ground
 * b.box(0, 2.4, 0, 4.4, 0.2, 3.4, [0.16, 0.1, 0.07]);
 * const hut = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true }), scene);
 * ```
 *
 * @level matter
 * @need a model put together from coloured parts, as one mesh
 * @module
 */

import * as THREE from 'three';
import { stillMesh } from '../meshes/still-mesh.js';
import { box, TRS } from './primitives.js';
import { flatNormals, flattenInPlace, padParts, padded } from '../meshes/part-ops.js';
import { geometryOf, geometryView, releaseArray, sphereOf, viewSource } from '../meshes/geometry-view.js';
import { meshWithStones } from '../stones/loose-stones.js';
import { MASS_KIND, noteLooseStones, noteStones, stoneFamily, stoneIndexAt } from '../stones/stone-family.js';

const _n3 = new THREE.Matrix3(),
  scratchVertex = new THREE.Vector3(),
  _m5 = new THREE.Matrix4(),
  // Keyed by geometry identity rather than geometry.userData: Three.js BufferGeometry.clone() copies userData by reference,
  // so storing toNonIndexed() on userData would share one clone's cached shape with every other clone.
  nonIndexedCache = new WeakMap();
function nonIndexedOf(geometry) {
  if (!geometry.index) return geometry;
  let nonIndexed = nonIndexedCache.get(geometry);
  if (!nonIndexed) {
    nonIndexed = geometry.toNonIndexed();
    nonIndexedCache.set(geometry, nonIndexed);
  }
  return nonIndexed;
}
/**
 * A mesh of a builder's arrays (`parts`), as `mesh` makes one, in `parent`
 * @param {THREE.Material} material What it is drawn with.
 * @param {boolean} [shadow=true] Whether it casts a shadow.
 * @param {object} [options] As `stillMesh`'s.
 */
function meshOf(parts, material, parent, shadow = true, options) {
  const mesh = stillMesh(geometryOf(parts), material, shadow, options);
  if (parent) parent.add(mesh);
  return mesh;
}
const ROOM = 768, // initial capacity in scalar components
  GROWTH = 2, // geometric growth keeps the total copying cost linear
  NO_FLOATS = new Float32Array(0),
  NO_NORMAL_BYTES = new Int8Array(0),
  NO_COLOUR_BYTES = new Uint8Array(0);
// A typed array like `array` with room for `room` numbers, the first `used` of them carried over.
function withRoom(array, room, used) {
  const roomier = new array.constructor(room);
  roomier.set(array.subarray(0, used));
  return roomier;
}
// A normal's or a colour's number as the byte a compact geometry stores (the typed array it goes into wraps what is out of range).
const normalByte = component => Math.round(component * 127),
  colourByte = component => Math.min(255, Math.round(component * 255)),
  OPAQUE = 255; // a padded colour's fourth byte: an alpha of one
/**
 * Accumulate coloured primitives and triangles in one set of vertex buffers. Import this class as `GeometryBuilder` from the package root.
 * Use `parts` to transfer the result from a worker, or `mesh` to add it directly to a scene.
 */
class GeometryBuilder {
  constructor() {
    // Positions, normals and colours fill typed arrays that grow, three numbers to a vertex: four bytes a number where a plain
    // array of numbers takes eight. Normals and colours are kept twice, as floats and as the bytes a compact geometry stores
    // (build), each rounded from the number as it was worked out, so either geometry comes out as if the numbers had been kept whole.
    this.count = 0; // numbers filled so far
    this.apart = false; // true where every triangle keeps corners of its own: a block of houses, whose faces are paired later (quadParts)
    this.indexed = null; // ranges of shared vertices, with their triangles in draw order
    this.stones = null; // where each stone's numbers begin and end, two to a stone, once there is one
    this.loose = null; // the same with the pieces of a mass, for drawing them as rock (geometry/stones/loose-stones.js)
    this.settled = false; // true once they were let down into their ground (stone-rest.js)
    this.positions = this.normals = this.colours = NO_FLOATS;
    this.normalBytes = NO_NORMAL_BYTES;
    this.colourBytes = NO_COLOUR_BYTES;
    this.ox = this.oy = this.oz = 0;
    this.bone = 0;
    this.sk = null;
    this.M = null;
    this.tg = null;
    this.tv = 0;
    this.sk2 = null;
    this.sk3 = null; // a third bone for the few vertices that have one (third)
    this.sewn = null; // where its clothes are sewn, for the ranges of vertices that say so (stitch)
    this.paintOn = null; // how strongly which vertices are painted (painted)
    this.spent = false; // true once release has let the parts go
    this.wide = false; // true once a colour outside 0..1 or a normal's number outside -1..1 is put in: bytes cannot hold it
    this.skw = null;
    // Set pb to [] to record the start of each part. Its six bounding-box components
    // are measured before vertex positions are rounded to floats.
    this.bounds = [];
  }
  /**
   * What has been filled so far, for whoever looks at it: positions, normals and colours, three numbers to a vertex.
   * @returns {number[]} A copy: use the arrays themselves for many reads.
   */
  get p() {
    return this.positions.subarray(0, this.count);
  }
  /**
   * The normals so far, three numbers to a vertex.
   * @returns {number[]} A copy.
   */
  get n() {
    return this.normals.subarray(0, this.count);
  }
  /**
   * The colours so far, linear, three numbers to a vertex.
   * @returns {number[]} A copy.
   */
  get c() {
    return this.colours.subarray(0, this.count);
  }
  // Makes room for `more` numbers.
  reserve(more) {
    const needed = this.count + more;
    if (needed <= this.positions.length) return;
    const room = Math.max(needed, ROOM, Math.ceil(this.positions.length * GROWTH));
    for (const part of ['positions', 'normals', 'colours', 'normalBytes', 'colourBytes'])
      this[part] = withRoom(this[part], room, this.count);
  }
  // Notes that a part begins here, where parts are noted (pb): its start, and a box with nothing in it yet.
  startPart() {
    this.pb.push(this.count);
    this.bounds.push(1e9, -1e9, 1e9, -1e9, 1e9, -1e9);
  }
  /**
   * What `raw` puts in next is a part of its own, where parts are noted (`pb`). Vertices put in one after another are one part otherwise, and
   * two things in two streets would be left out of the picture only together.
   */
  endPart() {
    this._ra = false;
  }
  /**
   * Adds a whole shape in one colour: the usual way to build. The builder's own frame (`M`, `ox`, `oy`, `oz`) is laid over the transform.
   * @param {THREE.BufferGeometry} geometry The shape; it is not changed.
   * @param {number[]} color Linear colour, [r, g, b].
   * @param {THREE.Matrix4} transform Where it stands and how large it is (`TRS`, geometry/builder/primitives.js).
   * @returns {GeometryBuilder} The builder.
   */
  add(geometry, color, transform) {
    const { kin } = stoneFamily(geometry);
    return kin.length ? this.addStone(kin, color, transform) : this.addShape(geometry, color, transform);
  }
  /**
   * Adds the stone of a family that lies at a place, its own lighter breaks and darker foot laid over the colour, and notes where it
   * stands among the numbers (`stones`), so that it can be let down into its ground (`settleStones`, geometry/stones/stone-rest.js);
   * a piece of a mass is not noted, and stays.
   * @param {THREE.BufferGeometry[]} kin The family (geometry/stones/stone-family.js).
   * @param {number[]} color Linear colour, [r, g, b].
   * @param {THREE.Matrix4} transform Where it stands and how large it is.
   * @returns {GeometryBuilder} The builder.
   */
  addStone(kin, color, transform) {
    const at = this.M ? _m5.multiplyMatrices(this.M, transform).elements : transform.elements,
      stone = kin.length > 1 ? kin[stoneIndexAt(kin.length, at[12] + this.ox, at[14] + this.oz, at[13] + this.oy)] : kin[0],
      shade = stone.attributes.color?.array,
      first = this.count;
    this.addShape(stone, color, transform);
    (this.loose ||= []).push(first, this.count);
    if (stoneFamily(stone).kind !== MASS_KIND) (this.stones ||= []).push(first, this.count);
    if (shade?.length === this.count - first)
      for (let i = first; i < this.count; i++) this.colourBytes[i] = colourByte((this.colours[i] *= shade[i - first]));
    return this;
  }
  /**
   * Has what is built meanwhile drawn as natural rock is, where the material has one for it (`drawStonesWith`, geometry/stones/loose-stones.js): one
   * great stone, that a wall's courses are not to be laid over.
   * @param {() => void} build Adds its shapes to this builder.
   * @returns {GeometryBuilder} The builder.
   */
  addUncut(build) {
    const first = this.count,
      before = this.loose?.length ?? 0;
    build();
    if (this.count > first) (this.loose ||= []).splice(before, Infinity, first, this.count);
    return this;
  }
  /**
   * Adds a whole shape as it is, stone or not: what `add` does for every shape that is no stone.
   * @param {THREE.BufferGeometry} geometry The shape; it is not changed.
   * @param {number[]} color Linear colour, [r, g, b].
   * @param {THREE.Matrix4} transform Where it stands and how large it is.
   * @returns {GeometryBuilder} The builder.
   */
  addShape(geometry, color, transform) {
    const sourceGeometry = nonIndexedOf(geometry);
    const positionArray = sourceGeometry.attributes.position.array,
      normalArray = sourceGeometry.attributes.normal.array,
      numbers = positionArray.length,
      parts = !!this.pb;
    if (parts) {
      this.startPart();
      this._ra = false;
    }
    if (this.M) transform = _m5.multiplyMatrices(this.M, transform);
    _n3.getNormalMatrix(transform);
    this.reserve(numbers);
    // Three.js's Vector3.applyMatrix4, applyMatrix3 and normalize, written out with the matrices' numbers read once for the
    // part: the same sums in the same order, so every vertex is where Three.js would put it
    const [e0, e1, e2, e3, e4, e5, e6, e7, e8, e9, e10, e11, e12, e13, e14, e15] = transform.elements,
      [f0, f1, f2, f3, f4, f5, f6, f7, f8] = _n3.elements,
      flat = e3 === 0 && e7 === 0 && e11 === 0 && e15 === 1, // no perspective in the matrix: the division Three.js does is by one
      { ox, oy, oz, positions, normals, colours, normalBytes, colourBytes } = this,
      [red, green, blue] = color,
      rByte = colourByte(red),
      grByte = colourByte(green),
      bByte = colourByte(blue);
    if (!(Math.min(red, green, blue) >= 0 && Math.max(red, green, blue) <= 1)) this.wide = true;
    let writeOffset = this.count,
      x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < numbers; i += 3, writeOffset += 3) {
      let x = positionArray[i],
        y = positionArray[i + 1],
        z = positionArray[i + 2];
      const w = flat ? 1 : 1 / (e3 * x + e7 * y + e11 * z + e15),
        px = (e0 * x + e4 * y + e8 * z + e12) * w + ox,
        py = (e1 * x + e5 * y + e9 * z + e13) * w + oy,
        pz = (e2 * x + e6 * y + e10 * z + e14) * w + oz;
      positions[writeOffset] = px;
      positions[writeOffset + 1] = py;
      positions[writeOffset + 2] = pz;
      if (parts) {
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (py < y0) y0 = py;
        if (py > y1) y1 = py;
        if (pz < z0) z0 = pz;
        if (pz > z1) z1 = pz;
      }
      x = normalArray[i];
      y = normalArray[i + 1];
      z = normalArray[i + 2];
      let nx = f0 * x + f3 * y + f6 * z,
        ny = f1 * x + f4 * y + f7 * z,
        nz = f2 * x + f5 * y + f8 * z;
      const unit = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= unit;
      ny *= unit;
      nz *= unit;
      normals[writeOffset] = nx;
      normals[writeOffset + 1] = ny;
      normals[writeOffset + 2] = nz;
      normalBytes[writeOffset] = normalByte(nx);
      normalBytes[writeOffset + 1] = normalByte(ny);
      normalBytes[writeOffset + 2] = normalByte(nz);
      colours[writeOffset] = red;
      colours[writeOffset + 1] = green;
      colours[writeOffset + 2] = blue;
      colourBytes[writeOffset] = rByte;
      colourBytes[writeOffset + 1] = grByte;
      colourBytes[writeOffset + 2] = bByte;
    }
    this.count = writeOffset;
    if (parts) this.bounds.splice(-6, 6, x0, x1, y0, y1, z0, z1);
    const vertices = numbers / 3;
    if (this.tg) {
      const tag = this.tags?.get(color) ?? this.tv; // a builder may say what each of its colours is made of (a person's body: its metal, its leather)
      for (let i = 0; i < vertices; i++) this.tg.push(tag);
    }
    if (this.sk)
      for (let i = 0; i < vertices; i++) {
        this.sk.push(this.bone);
        if (this.sk2) {
          this.sk2.push(this.bone);
          this.skw.push(1);
        }
      }
    return this;
  }
  /**
   * Append a box with its base centred at (x, y, z). Dimensions are in world units and rotations are in radians.
   * @param {number} sx Its size along x, metres; `sy` and `sz` likewise.
   * @param {number} sy
   * @param {number} sz
   * @param {number[]} color Linear colour.
   * @param {number} [ry=0] Its turn about the upright, radians; `rx` and `rz` its tilts.
   * @param {number} [rx=0]
   * @param {number} [rz=0]
   * @returns {GeometryBuilder} The builder.
   */
  box(x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0) {
    return this.add(box, color, TRS(x, y, z, sx, sy, sz, ry, rx, rz));
  }
  /**
   * Adds one vertex: three calls make a triangle, counter-clockwise as it is seen.
   * @param {number} x Its place; `y` and `z` likewise.
   * @param {number} y
   * @param {number} z
   * @param {number} nx The way it faces, a unit vector; `ny` and `nz` likewise.
   * @param {number} ny
   * @param {number} nz
   * @param {number} red Linear colour; `green` and `blue` likewise.
   * @param {number} green
   * @param {number} blue
   * @param {number} [primaryBone=0] The bone it follows most.
   * @param {number} [secondaryBone=0] The one that has the rest of it.
   * @param {number} [primaryShare=1] The first one's share.
   */
  raw(x, y, z, nx, ny, nz, red, green, blue, primaryBone = 0, secondaryBone = 0, primaryShare = 1) {
    // one vertex, optionally weighted between two bones
    if (this.M) {
      scratchVertex.set(x, y, z).applyMatrix4(this.M);
      x = scratchVertex.x;
      y = scratchVertex.y;
      z = scratchVertex.z;
      scratchVertex.set(nx, ny, nz).transformDirection(this.M);
      nx = scratchVertex.x;
      ny = scratchVertex.y;
      nz = scratchVertex.z;
    }
    if (this.pb) {
      // vertices put in one after another are one part
      if (!this._ra) {
        this.startPart();
        this._ra = true;
      }
      const box = this.bounds,
        at = box.length - 6;
      if (x < box[at]) box[at] = x;
      if (x > box[at + 1]) box[at + 1] = x;
      if (y < box[at + 2]) box[at + 2] = y;
      if (y > box[at + 3]) box[at + 3] = y;
      if (z < box[at + 4]) box[at + 4] = z;
      if (z > box[at + 5]) box[at + 5] = z;
    }
    this.reserve(3);
    if (!(Math.min(red, green, blue) >= 0 && Math.max(red, green, blue) <= 1 && Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz)) <= 1))
      this.wide = true;
    const writeOffset = this.count,
      { positions, normals, colours, normalBytes, colourBytes } = this;
    positions[writeOffset] = x;
    positions[writeOffset + 1] = y;
    positions[writeOffset + 2] = z;
    normals[writeOffset] = nx;
    normals[writeOffset + 1] = ny;
    normals[writeOffset + 2] = nz;
    normalBytes[writeOffset] = normalByte(nx);
    normalBytes[writeOffset + 1] = normalByte(ny);
    normalBytes[writeOffset + 2] = normalByte(nz);
    colours[writeOffset] = red;
    colours[writeOffset + 1] = green;
    colours[writeOffset + 2] = blue;
    colourBytes[writeOffset] = colourByte(red);
    colourBytes[writeOffset + 1] = colourByte(green);
    colourBytes[writeOffset + 2] = colourByte(blue);
    this.count = writeOffset + 3;
    if (this.tg) this.tg.push(this.tv);
    if (this.sk) {
      this.sk.push(primaryBone);
      if (this.sk2) {
        this.sk2.push(secondaryBone);
        this.skw.push(primaryShare);
      }
    }
  }
  /**
   * Gives the vertex added last a third bone, whose share is taken from its second bone's (a face, where jaw, lips and skull meet), and
   * maybe a fourth (a skirt between two striding legs).
   * @param {number} weight Its share.
   * @param {number} [fourthWeight=0] The fourth's.
   */
  third(bone, weight, fourth = 0, fourthWeight = 0) {
    if (!this.sk) return; // a builder that keeps no bones leaves these out, as `raw` does the first two
    (this.sk3 ||= new Map()).set(this.sk.length - 1, [bone, weight, fourth, fourthWeight]);
  }
  /**
   * The vertices written since `first` form these triangles, numbered locally from zero. Ordinary parts stay implicit.
   * @param {ArrayLike<number>} corners Which vertices, three to a triangle, counted from `first`.
   * @param {number} [end] One past the last vertex they join.
   */
  triangles(first, corners, end = this.count / 3) {
    (this.indexed ||= []).push({ first, end, corners });
  }
  /**
   * Says how the cloth of the vertices written since `first` is sewn (geometry/people/sewn-lines.js): four whole numbers a vertex of where its
   * seams and edges run, and four bytes of what is sewn there. The parts then have them as `aSewn` and `aCut`, nought where nothing was said.
   * @param {number} first The first of the vertices.
   * @param {ArrayLike<number>} lines
   * @param {ArrayLike<number>} cut
   */
  stitch(first, lines, cut) {
    (this.sewn ||= []).push({ first, lines, cut });
  }
  /**
   * Says how strongly the last vertex written is painted, where the paint is laid on by whoever draws it and not mixed into the colour here
   * (a crowd, whose people's skins differ under one paint). The parts then have it as `aPaint`, of 255.
   * @param {number} share 0 to 1.
   */
  painted(share) {
    (this.paintOn ||= new Map()).set(this.count / 3 - 1, share);
  }
  /**
   * How many elements a mesh of what is filled so far draws.
   * @returns {number} Its vertices, or its corners where some are shared (`triangles`).
   */
  get drawn() {
    let count = this.count / 3;
    if (this.indexed) for (const { first, end, corners } of this.indexed) count += corners.length - (end - first);
    return count;
  }
  /**
   * Fill the element buffer once the final number of vertices (and hence the index width) is known.
   * @returns {Uint16Array | Uint32Array} The numbers.
   */
  elementArray() {
    const vertices = this.count / 3,
      count = this.drawn;
    // WebGL 2 reserves the largest unsigned index for primitive restart.
    const index = vertices <= 65535 ? new Uint16Array(count) : new Uint32Array(count);
    let v = 0,
      at = 0;
    for (const { first, end, corners } of this.indexed) {
      while (v < first) index[at++] = v++;
      for (let i = 0; i < corners.length; i++) index[at++] = first + corners[i];
      v = end;
    }
    while (v < vertices) index[at++] = v++;
    return index;
  }
  /**
   * Takes the numbers `from`..`to` of another builder's vertices as they are, with their tags where both keep tags.
   * @param {GeometryBuilder} other The builder to copy from.
   */
  take(other, from, to) {
    const first = this.count / 3;
    this.reserve(to - from);
    for (const part of ['positions', 'normals', 'colours', 'normalBytes', 'colourBytes'])
      this[part].set(other[part].subarray(from, to), this.count);
    this.count += to - from;
    if (other.indexed) {
      const start = from / 3,
        end = to / 3;
      for (const part of other.indexed) {
        const begins = Math.max(start, part.first),
          ends = Math.min(end, part.end);
        if (begins >= ends) continue;
        let corners = part.corners;
        if (begins !== part.first || ends !== part.end) {
          // A partial range can only draw triangles whose three vertices were taken.
          corners = [];
          const skip = begins - part.first,
            limit = ends - begins;
          for (let i = 0; i < part.corners.length; i += 3) {
            const firstCorner = part.corners[i] - skip,
              secondCorner = part.corners[i + 1] - skip,
              thirdCorner = part.corners[i + 2] - skip;
            if (
              firstCorner >= 0 &&
              firstCorner < limit &&
              secondCorner >= 0 &&
              secondCorner < limit &&
              thirdCorner >= 0 &&
              thirdCorner < limit
            )
              corners.push(firstCorner, secondCorner, thirdCorner);
          }
        }
        this.triangles(first + begins - start, corners, first + ends - start);
      }
    }
    if (other.wide) this.wide = true;
    if (this.tg && other.tg) for (let i = from / 3; i < to / 3; i++) this.tg.push(other.tg[i]);
  }
  /**
   * A sculptMesh, tinted between two colours by its first channel. cut(dir) leaves out what it is true for; the triangles its edge crosses
   * are clipped where the edge runs (found by halving along each crossed side), so a hairline, beard or hood ends in a smooth line instead
   * of the sphere's triangles.
   * @param {object} sculptedMesh The shape, as a sculptor gives it.
   * @param {number[]} color Linear colour.
   * @param {number[]} secondColor The one it runs into where the shape says so.
   * @param {number} [scale=1] Times as large.
   */
  sculpt(sculptedMesh, color, secondColor, cut, scale = 1) {
    const { P: positions, N: normals, A: tintWeights, B: shades, D: directions } = sculptedMesh,
      boneIndex = this.bone,
      ox = this.ox,
      oy = this.oy,
      oz = this.oz;
    const emit = vertex => {
      const tintWeight = vertex[9],
        shade = vertex[10];
      this.raw(
        vertex[0] * scale + ox,
        vertex[1] * scale + oy,
        vertex[2] * scale + oz,
        vertex[3],
        vertex[4],
        vertex[5],
        (color[0] + (secondColor[0] - color[0]) * tintWeight) * shade,
        (color[1] + (secondColor[1] - color[1]) * tintWeight) * shade,
        (color[2] + (secondColor[2] - color[2]) * tintWeight) * shade,
        boneIndex,
        boneIndex,
        1,
      );
    };
    const vert = i => [
      positions[i * 3],
      positions[i * 3 + 1],
      positions[i * 3 + 2],
      normals[i * 3],
      normals[i * 3 + 1],
      normals[i * 3 + 2],
      directions[i * 3],
      directions[i * 3 + 1],
      directions[i * 3 + 2],
      tintWeights[i],
      shades[i],
    ];
    const mix = (startVertex, endVertex, fraction) => {
      const interpolated = startVertex.map((x, j) => x + (endVertex[j] - x) * fraction),
        directionLength = Math.hypot(interpolated[6], interpolated[7], interpolated[8]) || 1,
        normalLength = Math.hypot(interpolated[3], interpolated[4], interpolated[5]) || 1;
      interpolated[6] /= directionLength;
      interpolated[7] /= directionLength;
      interpolated[8] /= directionLength;
      interpolated[3] /= normalLength;
      interpolated[4] /= normalLength;
      interpolated[5] /= normalLength;
      return interpolated;
    };
    const out = vertex => !!cut(vertex[6], vertex[7], vertex[8]);
    for (let triangleStart = 0; triangleStart < sculptedMesh.n; triangleStart += 3) {
      const directionOffset = triangleStart * 3,
        o0 = cut ? !!cut(directions[directionOffset], directions[directionOffset + 1], directions[directionOffset + 2]) : false,
        o1 = cut ? !!cut(directions[directionOffset + 3], directions[directionOffset + 4], directions[directionOffset + 5]) : false,
        o2 = cut ? !!cut(directions[directionOffset + 6], directions[directionOffset + 7], directions[directionOffset + 8]) : false;
      if (o0 && o1 && o2) continue;
      if (!o0 && !o1 && !o2) {
        for (let i = triangleStart; i < triangleStart + 3; i++) emit(vert(i));
        continue;
      }
      const tri = [vert(triangleStart), vert(triangleStart + 1), vert(triangleStart + 2)],
        outsideFlags = [o0, o1, o2],
        poly = [];
      for (let e = 0; e < 3; e++) {
        const edgeStart = tri[e],
          edgeEnd = tri[(e + 1) % 3],
          startOutside = outsideFlags[e];
        if (!startOutside) poly.push(edgeStart);
        if (startOutside !== outsideFlags[(e + 1) % 3]) {
          let lo = 0,
            hi = 1;
          for (let iteration = 0; iteration < 7; iteration++) {
            const mid = (lo + hi) / 2;
            if (out(mix(edgeStart, edgeEnd, mid)) === startOutside) lo = mid;
            else hi = mid;
          }
          poly.push(mix(edgeStart, edgeEnd, startOutside ? hi : lo));
        }
      }
      for (let i = 1; i < poly.length - 1; i++) {
        emit(poly[0]);
        emit(poly[i]);
        emit(poly[i + 1]);
      }
    }
  }
  /**
   * Gives a vertex another direction to face, in floats and in bytes.
   * @param {number} at Where its three numbers begin.
   * @param {THREE.Vector3} direction A unit vector.
   */
  turnNormal(at, direction) {
    direction.toArray(this.normals, at);
    for (let k = 0; k < 3; k++) this.normalBytes[at + k] = normalByte(this.normals[at + k]);
  }
  /**
   * Replace every non-indexed triangle's vertex normals with its unit face normal in place.
   * @returns {GeometryBuilder} The builder.
   */
  flatten() {
    flattenInPlace(this.positions, this.normals, this.normalBytes, this.count);
    return this;
  }
  /**
   * Copy the filled attributes into right-sized typed arrays for `geometryOf`. The arrays can be transferred to another thread. The builder
   * retains its own storage.
   * @param {boolean} [compact] - Store normals and colours as normalized bytes.
   * @param {boolean} [pad] - Pad compact normals and colours to four bytes per vertex for aligned GPU uploads.
   * @returns {object} The arrays by name (`position`, `normal`, `color` and those that were asked for), for `geometryOf`.
   */
  parts(compact, pad = false) {
    if (this.spent) throw new Error('GB: built again after its parts were let go (release)');
    const filled = array => array.slice(0, this.count),
      bytes = (array, fourth) => (pad ? padded(array, this.count, fourth) : filled(array)),
      parts = {
        position: filled(this.positions),
        normal: compact ? bytes(this.normalBytes, 0) : filled(this.normals),
        color: compact ? bytes(this.colourBytes, OPAQUE) : filled(this.colours),
      };
    if (this.indexed) parts.index = this.elementArray();
    if (this.stones && !this.settled) noteStones(parts.position, this.stones);
    if (this.loose) noteLooseStones(parts.position, this.loose);
    if (this.tg) parts.aTag = new Float32Array(this.tg);
    if (this.sewn) {
      parts.aSewn = new Int16Array((this.count / 3) * 4);
      parts.aCut = new Uint8Array(parts.aSewn.length);
      for (const { first, lines, cut } of this.sewn) {
        parts.aSewn.set(lines, first * 4);
        parts.aCut.set(cut, first * 4);
      }
    }
    if (this.paintOn) {
      parts.aPaint = new Uint8Array(this.count / 3);
      for (const [vertex, share] of this.paintOn) parts.aPaint[vertex] = Math.round(share * 255);
    }
    if (this.sk) {
      // rigid skinning: every vertex follows exactly one bone
      const vertexCount = this.sk.length,
        skinIndices = (parts.skinIndex = new Uint8Array(vertexCount * 4)),
        skinWeights = (parts.skinWeight = new Uint8Array(vertexCount * 4));
      for (let i = 0; i < vertexCount; i++) {
        const w = this.sk2 ? Math.round(this.skw[i] * 255) : 255;
        skinIndices[i * 4] = this.sk[i];
        skinWeights[i * 4] = w;
        if (this.sk2) {
          skinIndices[i * 4 + 1] = this.sk2[i];
          skinWeights[i * 4 + 1] = 255 - w;
        }
      }
      if (this.sk3)
        for (const [i, third] of this.sk3) {
          skinIndices[i * 4 + 2] = third[0];
          skinWeights[i * 4 + 2] = Math.min(255 - skinWeights[i * 4], Math.round(third[1] * 255));
          skinIndices[i * 4 + 3] = third[2];
          skinWeights[i * 4 + 3] = Math.min(255 - skinWeights[i * 4] - skinWeights[i * 4 + 2], Math.round(third[3] * 255));
          skinWeights[i * 4 + 1] = 255 - skinWeights[i * 4] - skinWeights[i * 4 + 2] - skinWeights[i * 4 + 3];
        }
    }
    return parts;
  }
  /**
   * A geometry of what has been filled: byte normals and colours (a quarter of the floats' memory, and the same numbers to within the
   * bytes' step, as the shaders read them) unless a number was put in that bytes cannot hold.
   * @param {boolean} [compact] Normals and colours in bytes, a third of the memory.
   */
  build(compact = !this.wide) {
    return geometryOf(this.parts(compact));
  }
  // Drop the backing arrays after the geometry has taken ownership of its buffers.
  release() {
    this.positions = this.normals = this.colours = NO_FLOATS;
    this.normalBytes = NO_NORMAL_BYTES;
    this.colourBytes = NO_COLOUR_BYTES;
    this.count = 0;
    this.indexed = this.stones = this.loose = this.sewn = null;
    this.bounds = [];
    if (this.tg) this.tg = [];
    if (this.sk) this.sk = [];
    if (this.sk2) this.sk2 = [];
    this.sk3 = null;
    if (this.skw) this.skw = [];
    this.spent = true;
  }
  /**
   * Build a mesh, release the builder’s backing arrays and attach the mesh to the optional parent. The stones in it are a mesh of
   * their own under that one where the material has rock beside it (`drawStonesWith`, geometry/stones/loose-stones.js).
   * @param {THREE.Material} material What it is drawn with.
   * @param {boolean} [shadow=true] Whether it casts a shadow.
   * @param {object} [options] As `stillMesh`'s.
   */
  mesh(material, parent, shadow = true, options) {
    const parts = this.parts(!this.wide);
    this.release();
    const mesh = meshWithStones(parts, material, (arrays, drawnWith) => stillMesh(geometryOf(arrays), drawnWith, shadow, options));
    if (parent) parent.add(mesh);
    return mesh;
  }
}

/** GB, short for geometry builder: {@link GeometryBuilder} by the name most of the package's own modules still call it. */
const GB = GeometryBuilder;
export { GeometryBuilder, GB, flatNormals, geometryOf, geometryView, meshOf, padParts, releaseArray, sphereOf, stillMesh, viewSource };
