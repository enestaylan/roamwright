/**
 * Turn builder arrays into BufferGeometry, and share a source geometry's buffers under a view's own identity.
 * Kept apart from the larger coloured-part builder so disposal can also find a view's source.
 * @module
 */
import * as THREE from 'three';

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

// Three.js calls this upload callback with the attribute as its receiver. Static geometry can release its CPU copy once the GPU owns the buffer.
function releaseArray() {
  if (!this.array) return;
  this.bytes = this.array.byteLength; // what stands on the card, for the reckoning of memory
  if (retainedArrays) retainedArrays.add(this);
  else this.array = null;
}

// What a geometry made by a builder is made of, in order, with the numbers to a vertex of each; a skinned mesh reads the
// positions and the two skin attributes to find its bounds.
const ATTRIBUTES = { position: 3, normal: 3, color: 3, aTag: 1, skinIndex: 4, skinWeight: 4 },
  SKIN_BOUNDS = ['position', 'skinIndex', 'skinWeight'];

/**
 * The axis-aligned bounding box of points `[x, y, z, ...]` as `[minX, minY, minZ, maxX, maxY, maxZ]`.
 *
 * @param {ArrayLike<number>} points
 * @returns {number[]}
 */
function boxOf(points) {
  if (!points.length) return [0, 0, 0, 0, 0, 0];
  let x0 = Infinity,
    y0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return [x0, y0, z0, x1, y1, z1];
}

/**
 * The bounding sphere of points `[x, y, z, ...]`: the centre of their box and the distance of the farthest point, as
 * `[x, y, z, radius]`. Read straight from the array so workers can compute a bound before transferring it.
 *
 * @param {ArrayLike<number>} points
 * @returns {number[]}
 */
function sphereOf(points) {
  if (!points.length) return [0, 0, 0, 0];
  const [x0, y0, z0, x1, y1, z1] = boxOf(points),
    cx = (x0 + x1) * 0.5,
    cy = (y0 + y1) * 0.5,
    cz = (z0 + z1) * 0.5;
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
 * A geometry of the arrays a builder filled. Byte normals, colours and skin weights are read as fractions; a padded normal or
 * colour has four numbers to a vertex (the fourth a colour's opaque alpha, which Three.js reads as vertex alpha).
 *
 * @param {object} parts Attribute arrays in the builder's layout.
 * @param {number[]|null} [sphere] Bounding sphere as `[x, y, z, radius]`, if already computed.
 * @returns {THREE.BufferGeometry}
 */
function geometryOf(parts, sphere = null) {
  const geometry = new THREE.BufferGeometry(),
    vertices = parts.position.length / 3;
  for (const name in ATTRIBUTES) {
    const array = parts[name],
      size = vertices ? array?.length / vertices : ATTRIBUTES[name];
    if (array)
      geometry.setAttribute(name, new THREE.BufferAttribute(array, size, name !== 'skinIndex' && !(array instanceof Float32Array)));
  }
  if (parts.index) geometry.setIndex(new THREE.BufferAttribute(parts.index, 1).onUpload(releaseArray));
  const points = parts.position;
  if (points instanceof Float32Array && points.length) {
    const [x0, y0, z0, x1, y1, z1] = boxOf(points);
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    if (!sphere) {
      const cx = (x0 + x1) * 0.5,
        cy = (y0 + y1) * 0.5,
        cz = (z0 + z1) * 0.5;
      let far = 0;
      for (let i = 0; i < points.length; i += 3) {
        const dx = points[i] - cx,
          dy = points[i + 1] - cy,
          dz = points[i + 2] - cz,
          distanceSquared = dx * dx + dy * dy + dz * dz;
        if (distanceSquared > far) far = distanceSquared;
      }
      sphere = [cx, cy, cz, Math.sqrt(far)];
    }
  }
  if (sphere) geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(sphere[0], sphere[1], sphere[2]), sphere[3]);
  else geometry.computeBoundingSphere();
  // Skinned meshes compute bounds on the CPU. Keep their positions, joint indices and weights available, including when shared.
  for (const name in geometry.attributes)
    if (!(parts.skinIndex && SKIN_BOUNDS.includes(name))) geometry.attributes[name].onUpload(releaseArray);
  return geometry;
}

// The source geometry each view holds the arrays of, by view: what tells a mesh being let go whether card buffers are its own.
const VIEW_SOURCES = new WeakMap();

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
 * The geometry a view made by {@link geometryView} holds the arrays of, or null for a geometry that is no view.
 *
 * @param {THREE.BufferGeometry} geometry
 * @returns {THREE.BufferGeometry | null}
 */
function viewSource(geometry) {
  return VIEW_SOURCES.get(geometry) ?? null;
}

export { boxOf, geometryOf, geometryView, releaseArray, releaseRetainedArrays, retainUploadedArrays, sphereOf, viewSource };
