/**
 * Still water or another liquid lying flat in a basin, a spring or a hollow: dark and glossy, one mesh, without waves or a mirror.
 *
 * ```js
 * addStillPool(scene, { x: 4, y: 0.3, z: -2, width: 3.2, depth: 2.4 }); // a round one
 * addStillPool(scene, { x: 9, y: 0.3, z: -2, width: 3, depth: 5, square: true, material }); // within a kerb, in the page's own water
 * ```
 *
 * @level part
 * @need a pool of still, dark water in a basin or a hollow
 * @module
 */
import * as THREE from 'three';
import { flatFittingGeometry } from '../light/glow-mesh.js';

/**
 * Add a glossy oval or circular pool of still water (or liquid decal) lying flat in a basin, spring
 * or hollow. Pass `material` to share an existing water/liquid material, or omit it to create a
 * `MeshStandardMaterial` from `color`, `roughness`, `metalness`, `transparent` and `opacity`.
 * Pass `radius` (with optional `scaleX`/`scaleZ`) to size the `CircleGeometry` directly, or omit it
 * to scale a unit-diameter disc by `(width, depth)`; with `square` it is a rectangle of that size, for a
 * pool within its kerb (`kerbedPool`, geometry/towns/basin-parts.js).
 *
 * @param {THREE.Object3D | null} group - Destination scene or group.
 * @param {object} [options]
 * @param {{ x: number, z: number }} [options.origin={ x: 0, z: 0 }] - Local frame world origin.
 * @param {number} [options.x=0] - Local X position in metres.
 * @param {number} [options.y=0] - Surface elevation in metres.
 * @param {number} [options.z=0] - Local Z position in metres.
 * @param {number} [options.width=2] - Pool width in metres (when `radius` is omitted).
 * @param {number} [options.depth=2] - Pool depth in metres (when `radius` is omitted).
 * @param {number | null} [options.radius=null] - Explicit `CircleGeometry` radius in metres.
 * @param {boolean} [options.square=false] - A rectangle of `width` by `depth` in place of the disc.
 * @param {number} [options.scaleX=1] - X scale multiplier when `radius` is set.
 * @param {number} [options.scaleZ=1] - Z scale multiplier when `radius` is set.
 * @param {number} [options.yaw=0] - Rotation around Y in radians.
 * @param {number} [options.color=0x1c2a2a] - Base sRGB colour when `material` is omitted.
 * @param {number} [options.roughness=0.05] - Surface roughness when `material` is omitted.
 * @param {number} [options.metalness=0.4] - Surface reflectivity factor when `material` is omitted.
 * @param {number} [options.glow=0x000000] - What it gives off itself, sRGB: a glimmer in the dark, when `material` is omitted.
 * @param {boolean} [options.transparent=true] - Whether the default material is transparent.
 * @param {number} [options.opacity=0.88] - Opacity when `material` is omitted and `transparent` is true.
 * @param {THREE.Material | null} [options.material=null] - Optional shared material to reuse.
 * @param {number} [options.segments=20] - Perimeter circle segments.
 * @param {number | null} [options.renderOrder=null] - Optional Three.js `renderOrder`.
 * @returns {THREE.Mesh}
 */
export function addStillPool(group, options = {}) {
  const {
    origin = { x: 0, z: 0 },
    x = 0,
    y = 0,
    z = 0,
    width = 2,
    depth = 2,
    radius = null,
    square = false,
    scaleX = 1,
    scaleZ = 1,
    yaw = 0,
    color = 0x1c2a2a,
    roughness = 0.05,
    metalness = 0.4,
    glow = 0x000000,
    transparent = true,
    opacity = 0.88,
    material = null,
    segments = 20,
    renderOrder = null,
  } = options;
  const mat =
    material ??
    new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: glow, ...(transparent && { transparent, opacity }) });
  const geo = square ? flatFittingGeometry('plane', 1, 1) : flatFittingGeometry('circle', radius ?? 0.5, segments);
  const water = new THREE.Mesh(geo, mat);
  water.position.set(origin.x + x, y, origin.z + z);
  if (square || radius === null) water.scale.set(width, 1, depth);
  else if (scaleX !== 1 || scaleZ !== 1) water.scale.set(scaleX, 1, scaleZ);
  if (yaw) water.rotation.y = yaw;
  if (renderOrder !== null) water.renderOrder = renderOrder;
  if (group) group.add(water);
  return water;
}
