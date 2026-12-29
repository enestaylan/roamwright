/**
 * Shows and hides single copies of an instanced mesh, so that the hidden ones cost nothing.
 *
 * ```js
 * const crates = new THREE.InstancedMesh(geometry, material, 40);
 * const show = createInstanceVisibility(crates);
 * show(12, false);
 * ```
 *
 * @level matter
 * @need to hide one tree, crate or person of a thousand that are drawn together
 * @module
 */

/**
 * For opaque, independently owned instance attributes. Logical ids remain stable while visible records occupy the front of the arrays.
 * The original full bounds stay valid.
 *
 * @param {THREE.InstancedMesh} mesh The mesh.
 * @returns {(id: number, visible: boolean) => boolean | void} Shows or hides the copy made as number `id`.
 */
export function createInstanceVisibility(mesh) {
  const slots = Uint32Array.from({ length: mesh.count }, (_, i) => i);
  const logicalIds = slots.slice();
  const attributes = [mesh.instanceMatrix];
  if (mesh.instanceColor) attributes.push(mesh.instanceColor);
  // the geometry's own per-instance attributes (a far wall's window dressing) move with their instance's matrix
  for (const attribute of Object.values(mesh.geometry.attributes ?? {}))
    if (attribute.isInstancedBufferAttribute) attributes.push(attribute);
  if (!mesh.boundingSphere) mesh.computeBoundingSphere();
  if (!mesh.boundingBox && (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array)) mesh.computeBoundingBox();
  return function show(id, visible) {
    if (!Number.isInteger(id) || id < 0 || id >= logicalIds.length) throw new RangeError('Unknown instance id');
    const from = slots[id];
    if (from < mesh.count === visible) return;
    const to = visible ? mesh.count++ : --mesh.count;
    if (from === to) return;
    const other = logicalIds[to];
    logicalIds[from] = other;
    slots[other] = from;
    logicalIds[to] = id;
    slots[id] = to;
    for (const attribute of attributes) {
      const { array, itemSize } = attribute;
      const sourceOffset = from * itemSize,
        destinationOffset = to * itemSize;
      for (let i = 0; i < itemSize; i++) {
        const value = array[sourceOffset + i];
        array[sourceOffset + i] = array[destinationOffset + i];
        array[destinationOffset + i] = value;
      }
      // Include the hidden slot: it can become visible by growing count without another swap.
      const start = Math.min(sourceOffset, destinationOffset),
        end = Math.max(sourceOffset, destinationOffset) + itemSize;
      const range = attribute.updateRanges[0];
      if (range) {
        const limit = Math.max(end, range.start + range.count);
        range.start = Math.min(start, range.start);
        range.count = limit - range.start;
      } else attribute.addUpdateRange(start, end - start);
      attribute.needsUpdate = true;
    }
  };
}
