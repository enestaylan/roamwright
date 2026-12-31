/**
 * Turn builder arrays into BufferGeometry, and share a source geometry's buffers under a view's own identity.
 * Kept apart from the larger coloured-part builder so disposal can also find a view's source.
 *
 * ```js
 * const crate = new THREE.BoxGeometry(1, 1, 1),
 *   shared = geometryView(crate); // its own identity, the same buffers on the card
 * ```
 *
 * @level matter
 * @need one geometry's buffers shared by several meshes, or arrays made on a worker turned into a geometry
 * @module
 */
import * as THREE from 'three';
import { letGo } from '../../math/numbers/array-room.js';
import { watchDropped } from './dropped-arrays.js';

// An opt-in draw-merge probe needs the source arrays after their first upload. Ordinary visits never create this set, and the
// probe releases every retained attribute afterwards, so production keeps no second CPU copy.
let retainedArrays = null;

/** Retain uploaded static attribute arrays until {@link releaseRetainedArrays}; used only by the opt-in draw-work probe. */
function retainUploadedArrays() {
  retainedArrays ??= new Set();
}

/** Release every attribute held by {@link retainUploadedArrays}, restoring the ordinary post-upload memory behaviour. */
function releaseRetainedArrays() {
  if (!retainedArrays) return;
  for (const attribute of retainedArrays) if (attribute.array) attribute.array = null;
  retainedArrays = null;
}

/**
 * Three.js calls this upload callback with the attribute as its receiver. Static geometry can release its CPU copy once the GPU owns the buffer.
 */
function releaseArray() {
  if (!this.array) return;
  if (kept.has(this)) return;
  watchDropped();
  dropArray(this);
}

// The attributes whose array nobody else holds, and those that keep theirs. Lists beside them and no fields of theirs: three.js reads corners one at a time, and the
// browser does that eight times slower once it meets attributes of more than four different sets of fields (docs/architecture.md, "How a frame runs").
const alone = new WeakSet(),
  kept = new WeakSet();

/**
 * Says of attributes whether they keep their arrays after the first draw, though the callback that lets go of them is theirs: for what is written anew, or read later.
 *
 * @param {(THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null | undefined)[]} attributes
 * @param {boolean} [isKept=true]
 */
function keepOnPage(attributes, isKept = true) {
  for (const each of attributes) if (each) kept[isKept ? 'add' : 'delete'](attributeStore(each).store);
}

/**
 * @param {THREE.BufferAttribute | THREE.InterleavedBuffer} store What an attribute keeps its numbers in ({@link attributeStore}).
 * @returns {boolean} Whether {@link keepOnPage} said that it keeps its array.
 */
const isKeptOnPage = store => kept.has(store);

/**
 * Says of attributes whether nobody else holds their arrays: the memory of those is given back as soon as the card has them, and whoever did hold one would find it empty.
 *
 * @param {(THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null | undefined)[]} attributes
 * @param {boolean} [isAlone=true]
 */
function holdAlone(attributes, isAlone = true) {
  for (const each of attributes) if (each) alone[isAlone ? 'add' : 'delete'](attributeStore(each).store);
}

function dropArray(attribute) {
  attribute.bytes = attribute.array.byteLength; // what stands on the card, for the reckoning of memory; nobody reads its corners from now on
  if (retainedArrays) {
    retainedArrays.add(attribute);
    return;
  }
  const { array } = attribute;
  attribute.array = null;
  if (alone.has(attribute)) letGo(array);
}

// Weak registry mapping uploaded static position/index attributes to their GPU WebGLBuffer metadata (no CPU vertex copy retained)
// so on-demand sight-line checks can inspect local meshes without retaining arrays across the whole world.
const uploadedBuffers = new WeakMap();
let uploadGl = null;

/**
 * Registers the page's WebGL2 context, so that static positions and indices let go of remember the card's buffer they are in.
 * @param {WebGL2RenderingContext | null} gl - Null to remember nothing more.
 */
function setUploadContext(gl) {
  uploadGl = gl || null;
}

/**
 * Remembers which of the card's buffers an uploaded attribute stands in; none of its numbers are kept.
 * @param {THREE.BufferAttribute | THREE.InterleavedBuffer} owner - What was uploaded.
 * @param {WebGLBuffer} buffer - The card's buffer.
 * @param {ArrayLike<number>} array - The numbers uploaded: their type and count are remembered.
 * @param {boolean} isIndex - Whether it is a geometry's index, not its points.
 */
function rememberUploadedBuffer(owner, buffer, array, isIndex) {
  if (!owner || !buffer || !array) return;
  uploadedBuffers.set(owner, {
    buffer,
    isIndex: Boolean(isIndex),
    TypedArray: array.constructor,
    count: array.length,
    itemSize: owner.itemSize || 1,
    stride: owner.isInterleavedBuffer ? owner.stride : 0,
  });
}

/**
 * The card's buffer an attribute was uploaded to, for reading back what the page no longer holds.
 * @param {THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null} attribute
 * @returns {{ buffer: WebGLBuffer, isIndex: boolean, TypedArray: Function, count: number, itemSize: number, stride: number } | null}
 *   Null when it is not known.
 */
function uploadedBufferOf(attribute) {
  if (!attribute) return null;
  const owner = attribute.isInterleavedBufferAttribute ? attribute.data : attribute;
  return uploadedBuffers.get(owner) ?? null;
}

// Position and index buffers can also be retained alone by opt-in headless raycast tools (`__roamwrightRetainPositions`).
// Ordinary visits leave that flag unset and follow the exact same post-upload release path.
function releaseUploadedGeometryBuffer(attr, isIndex) {
  if (!attr.array) return;
  if (kept.has(attr)) return;
  watchDropped();
  if (uploadGl && !uploadedBuffers.has(attr)) {
    const binding = isIndex ? uploadGl.ELEMENT_ARRAY_BUFFER_BINDING : uploadGl.ARRAY_BUFFER_BINDING;
    const buffer = uploadGl.getParameter(binding);
    if (buffer) rememberUploadedBuffer(attr, buffer, attr.array, isIndex);
  }
  if (retainedArrays || !globalThis.__roamwrightRetainPositions) dropArray(attr);
}

/** The callback of a geometry's points: their array goes, and where the card keeps them is remembered. */
function releasePositionArray() {
  releaseUploadedGeometryBuffer(this, false);
}

/** The same for a geometry's index. */
function releaseIndexArray() {
  releaseUploadedGeometryBuffer(this, true);
}

// What a geometry made by a builder is made of, in order, with the numbers to a vertex of each; a skinned mesh reads the
// positions and the two skin attributes to find its bounds.
const ATTRIBUTES = {
    position: 3,
    normal: 3,
    color: 3,
    aFace: 4,
    aTag: 1,
    aRest: 4,
    aRun: 4,
    aSewn: 4,
    aCut: 4,
    aHide: 4,
    aBuilt: 3,
    aLimb: 1,
    skinIndex: 4,
    skinWeight: 4,
  },
  WHOLE = ['skinIndex', 'aFace', 'aRun', 'aSewn', 'aCut'], // read as whole numbers, not as shares of one
  SKIN_BOUNDS = ['position', 'skinIndex', 'skinWeight'],
  PADDED_STRIDE = 4; // bytes to a vertex of a padded normal or colour

/**
 * The axis-aligned bounding box of `count` points read every `stride` numbers from `offset` (the defaults read packed
 * `[x, y, z, ...]`; stride 16 and offset 12 read the translations of instance matrices), written to `out` as
 * `[minX, minY, minZ, maxX, maxY, maxZ]`. Pass a reused `out` where it runs every frame.
 *
 * @param {ArrayLike<number>} values
 * @param {number[]|Float64Array} [out]
 * @param {number} [stride=3]
 * @param {number} [offset=0]
 * @param {number} [count] Points to read; all that fit by default.
 * @returns {number[]|Float64Array} `out`
 */
function boxOf(values, out = [0, 0, 0, 0, 0, 0], stride = 3, offset = 0, count = Math.floor((values.length - offset) / stride)) {
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0, o = offset; i < count; i++, o += stride) {
    const x = values[o],
      y = values[o + 1],
      z = values[o + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  if (!(count > 0)) x0 = y0 = z0 = x1 = y1 = z1 = 0;
  out[0] = x0;
  out[1] = y0;
  out[2] = z0;
  out[3] = x1;
  out[4] = y1;
  out[5] = z1;
  return out;
}

/**
 * The bounding sphere of points `[x, y, z, ...]`: the centre of their box and the distance of the farthest point, as
 * `[x, y, z, radius]`. Read straight from the array so workers can compute a bound before transferring it.
 *
 * @param {ArrayLike<number>} points
 * @param {ArrayLike<number>} [box] Their box from `boxOf`, if already computed.
 * @returns {number[]}
 */
function sphereOf(points, box = boxOf(points)) {
  if (!points.length) return [0, 0, 0, 0];
  const cx = (box[0] + box[3]) * 0.5,
    cy = (box[1] + box[4]) * 0.5,
    cz = (box[2] + box[5]) * 0.5;
  let far = 0;
  for (let i = 0; i < points.length; i += 3) {
    const dx = points[i] - cx,
      dy = points[i + 1] - cy,
      dz = points[i + 2] - cz,
      distanceSquared = dx * dx + dy * dy + dz * dz;
    if (distanceSquared > far) far = distanceSquared;
  }
  return [cx, cy, cz, Math.sqrt(far)];
}

/**
 * A padded colour (four bytes to a vertex, the fourth an opaque alpha the builder wrote) as the three-component colour it is
 * drawn as: a view of each vertex's first three bytes at a four-byte stride. The card reads the buffer as it is stored (no
 * driver copy for an unaligned stride), and Three.js sees three components: a four-component colour would make the
 * material's program a vertex-alpha variant (`USE_COLOR_ALPHA`) of its own, beside the program every three-component colour
 * mesh of the same material draws with.
 *
 * @param {Uint8Array} bytes Four bytes to a vertex.
 * @returns {THREE.InterleavedBufferAttribute}
 */
function paddedColour(bytes) {
  return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(bytes, PADDED_STRIDE), 3, 0, true);
}

/**
 * What an attribute keeps its numbers in: the interleaved buffer (or buffer attribute) a view such as {@link paddedColour}
 * reads, or the attribute itself. Its `array` holds `width` numbers to a vertex, of which the attribute draws `itemSize`.
 *
 * @param {THREE.BufferAttribute | THREE.InterleavedBufferAttribute | THREE.GLBufferAttribute} attribute
 * @returns {{ store: object, array: ArrayLike<number> | null, width: number }}
 */
function attributeStore(attribute) {
  const store = attribute.isInterleavedBufferAttribute ? attribute.data : attribute;
  return { store, array: store.array ?? null, width: store.isInterleavedBuffer ? store.stride : store.itemSize };
}

/**
 * Has a mesh keep its own copy of its corners after its first draw, which a mesh of a builder else lets go: for what is cut to
 * pieces later (rendering/props/breaking-thing.js), or set on other ground (rendering/land/things-on-ground.js). Call it before the mesh is first drawn.
 *
 * @param {THREE.Mesh} mesh
 * @returns {THREE.Mesh} The same mesh.
 */
function keepArrays(mesh) {
  const { attributes, index } = mesh.geometry;
  keepOnPage([...Object.values(attributes), ...(index ? [index] : [])]);
  return mesh;
}

/**
 * An attribute drawing `itemSize` numbers of each vertex's `width` in `array`: an ordinary attribute where it draws them all,
 * otherwise a view of the first `itemSize` at a stride of `width` (as {@link paddedColour} is).
 *
 * @param {ArrayLike<number>} array
 * @param {number} width Numbers stored to a vertex.
 * @param {number} itemSize Numbers drawn of them.
 * @param {boolean} normalized
 * @returns {THREE.BufferAttribute | THREE.InterleavedBufferAttribute}
 */
function attributeOver(array, width, itemSize, normalized) {
  if (width === itemSize) return new THREE.BufferAttribute(array, itemSize, normalized);
  return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(array, width), itemSize, 0, normalized);
}

/**
 * A geometry of the arrays a builder filled. Byte normals, colours and skin weights are read as fractions; a padded normal has
 * four numbers to a vertex (the card reads the first three), and a padded colour is drawn through {@link paddedColour}.
 *
 * @param {object} parts Attribute arrays in the builder's layout.
 * @param {number[]|null} [sphere] Bounding sphere as `[x, y, z, radius]`, if already computed.
 * @param {object} [o]
 * @param {boolean} [o.isOwn=false] Whether the arrays were made for this geometry alone: their memory is given back as soon as the card has them.
 * @returns {THREE.BufferGeometry}
 */
function geometryOf(parts, sphere = null, { isOwn = false } = {}) {
  const geometry = new THREE.BufferGeometry(),
    vertices = parts.position.length / 3;
  for (const name in ATTRIBUTES) {
    const array = parts[name],
      size = vertices ? array?.length / vertices : ATTRIBUTES[name];
    if (!array) continue;
    if (name === 'color' && size === PADDED_STRIDE && array instanceof Uint8Array) geometry.setAttribute(name, paddedColour(array));
    else geometry.setAttribute(name, new THREE.BufferAttribute(array, size, !WHOLE.includes(name) && !(array instanceof Float32Array)));
  }
  if (parts.index) geometry.setIndex(new THREE.BufferAttribute(parts.index, 1).onUpload(releaseIndexArray));
  const points = parts.position;
  if (points instanceof Float32Array && points.length) {
    const box = boxOf(points);
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(box[0], box[1], box[2]), new THREE.Vector3(box[3], box[4], box[5]));
    sphere ??= sphereOf(points, box);
  }
  if (sphere) geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(sphere[0], sphere[1], sphere[2]), sphere[3]);
  else geometry.computeBoundingSphere();
  // Skinned meshes compute bounds on the CPU. Keep their positions, joint indices and weights available, including when shared.
  for (const name in geometry.attributes)
    if (!(parts.skinIndex && SKIN_BOUNDS.includes(name)))
      attributeStore(geometry.attributes[name]).store.onUpload(name === 'position' ? releasePositionArray : releaseArray);
  if (isOwn) holdAlone([geometry.index, ...Object.values(geometry.attributes)]);
  return geometry;
}

// The source geometry each view holds the arrays of, by view: what tells a mesh being let go whether card buffers are its own.
const VIEW_SOURCES = new WeakMap();
const LIGHTER_TWINS = new WeakMap(); // kept apart from the geometry: a copy of a model that is then bent or cut has no twin

/**
 * A geometry that holds the arrays of `source` (its index and attributes, and so its buffers on the card and its bounds) under
 * an identity of its own: instanced meshes drawn from one shape share its buffers while Three.js keeps their vertex bindings
 * apart. Disposing the view disposes the source's buffers from the card.
 *
 * @param {THREE.BufferGeometry} source
 * @returns {THREE.BufferGeometry}
 */
function geometryView(source) {
  if (!source.boundingSphere) source.computeBoundingSphere();
  if (!source.boundingBox && source.attributes?.position?.array) source.computeBoundingBox();
  const view = new THREE.BufferGeometry();
  view.setIndex(source.index);
  for (const name in source.attributes) view.setAttribute(name, source.attributes[name]);
  view.boundingSphere = source.boundingSphere.clone();
  if (source.boundingBox) view.boundingBox = source.boundingBox.clone();
  VIEW_SOURCES.set(view, source);
  return view;
}

/**
 * Gives a plant's model a twin that shares its vertices and draws the same leaves on lighter wood: what a level of detail
 * draws a little way off, where the twigs left out are thinner than a pixel.
 *
 * @param {THREE.BufferGeometry} geometry - The whole model, its attributes holding the lighter wood's vertices too.
 * @param {THREE.BufferAttribute} index - The twin's triangles.
 */
function setLighterTwin(geometry, index) {
  const twin = geometryView(geometry);
  twin.setIndex(index);
  LIGHTER_TWINS.set(geometry, twin);
}

/**
 * The twin of lighter wood given to a model ({@link setLighterTwin}), or to the model a view was made of; null for one without.
 *
 * @param {THREE.BufferGeometry} geometry
 * @returns {THREE.BufferGeometry | null}
 */
function lighterTwin(geometry) {
  return LIGHTER_TWINS.get(geometry) ?? LIGHTER_TWINS.get(viewSource(geometry)) ?? null;
}

/**
 * The geometry a view made by {@link geometryView} holds the arrays of, or null for a geometry that is no view.
 *
 * @param {THREE.BufferGeometry} geometry
 * @returns {THREE.BufferGeometry | null}
 */
function viewSource(geometry) {
  return VIEW_SOURCES.get(geometry) ?? null;
}

export {
  attributeOver,
  attributeStore,
  isKeptOnPage,
  keepArrays,
  keepOnPage,
  boxOf,
  geometryOf,
  geometryView,
  holdAlone,
  lighterTwin,
  paddedColour,
  releaseArray,
  releaseIndexArray,
  releasePositionArray,
  releaseRetainedArrays,
  rememberUploadedBuffer,
  retainUploadedArrays,
  setUploadContext,
  setLighterTwin,
  sphereOf,
  uploadedBufferOf,
  viewSource,
};

// Keyed by geometry identity rather than geometry.userData: Three.js BufferGeometry.clone() copies userData by reference,
// so storing toNonIndexed() on userData would share one clone's cached shape with every other clone.
const nonIndexedCache = new WeakMap();

/**
 * A geometry with corners of its own for every triangle, made once and kept.
 *
 * @param {THREE.BufferGeometry} geometry It is not changed.
 * @returns {THREE.BufferGeometry} The geometry itself where no corner is shared.
 */
export function nonIndexedOf(geometry) {
  if (!geometry.index) return geometry;
  let nonIndexed = nonIndexedCache.get(geometry);
  if (!nonIndexed) {
    nonIndexed = geometry.toNonIndexed();
    nonIndexedCache.set(geometry, nonIndexed);
  }
  return nonIndexed;
}
