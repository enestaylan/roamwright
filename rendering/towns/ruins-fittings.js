/**
 * Architectural fittings and light/water decals for ruins and courtyards: additive radial ground
 * light pools, dark still water basins, small flames and iron wall lanterns.
 *
 * @level whole
 * @module
 */

import * as THREE from 'three';
import { defaultUnitShapes } from '../../geometry/builder/primitives.js';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { flamesOf, standing } from '../../geometry/props/craft.js';
import { buildThing } from '../../geometry/props/thing-kinds.js';
import { fireOnCoals } from '../../runtime/towns/effect-sites.js';
import { flatFittingGeometry, glowMesh, lightPoolMaterial } from '../light/glow-mesh.js';
import { createHeldFlames, tonguesOnCoals } from '../effects/held-flames.js';
import { falloffAt, pixelTexture } from '../gpu/textures.js';

/** Default parameters for additive radial ground light pools built by {@link addLightPool}. */
export const LIGHT_POOL = Object.freeze({
  size: 64,
  falloff: Object.freeze([Object.freeze([0, 1]), Object.freeze([0.35, 0.42]), Object.freeze([1, 0])]),
  hex: 0xffb060,
  strength: 0.75,
  lift: 0.04,
  renderOrder: 4,
});

const TONGUES = 5; // the standing tongues of a fire on coals, each a draw; the world's particles leap among them
const FLAME_OVER_FOOT = 0.2; // metres: from the foot of a wall lantern's bracket up to its flame
let defaultPoolTexture = null;
/**
 * Create a radial white alpha-falloff texture for additive ground light pools.
 *
 * @param {object} [options]
 * @param {number} [options.size=LIGHT_POOL.size] - Texture width and height in pixels.
 * @param {readonly (readonly [number, number])[]} [options.falloff=LIGHT_POOL.falloff] - Radial `[t, alpha]` control stops.
 * @returns {THREE.CanvasTexture}
 */
export function createLightPoolTexture({ size = LIGHT_POOL.size, falloff = LIGHT_POOL.falloff } = {}) {
  return pixelTexture(
    size,
    (u, v, out) => {
      out[0] = out[1] = out[2] = 255;
      out[3] = 255 * falloffAt(falloff, (Math.hypot(u - 0.5, v - 0.5) * size - 1) / (size / 2 - 2));
    },
    { clamp: true },
  );
}

/**
 * Place a soft additive pool of warm light lying flat on the ground at `(x, y, z)` so unlit street
 * lanterns read warmly without extra dynamic point lights. The plane and material are shared. Clone them before editing.
 *
 * @param {THREE.Object3D} group - Destination scene or group.
 * @param {object} options
 * @param {number} options.x - World X position in metres.
 * @param {number} options.y - Ground elevation in metres.
 * @param {number} options.z - World Z position in metres.
 * @param {number} options.radius - Pool radius in metres.
 * @param {number} [options.hex=LIGHT_POOL.hex] - Light pool sRGB colour.
 * @param {number} [options.strength=LIGHT_POOL.strength] - Intensity multiplier.
 * @param {number} [options.lift=LIGHT_POOL.lift] - Vertical offset above ground in metres.
 * @param {number} [options.renderOrder=LIGHT_POOL.renderOrder] - Three.js `renderOrder`.
 * @param {boolean} [options.fogFades=false] - Attach `{ FOG_FADES: '' }` define for worlds with custom haze fading.
 * @param {THREE.Texture} [options.texture] - Optional prebuilt radial glow texture.
 * @returns {THREE.Mesh}
 */
export function addLightPool(group, { x, y, z, radius, ...options }) {
  const {
    hex = LIGHT_POOL.hex,
    strength = LIGHT_POOL.strength,
    lift = LIGHT_POOL.lift,
    renderOrder = LIGHT_POOL.renderOrder,
    fogFades = false,
  } = options;
  const map = options.texture ?? (defaultPoolTexture ??= createLightPoolTexture());
  const material = lightPoolMaterial(hex, strength, map, fogFades);
  const pool = new THREE.Mesh(flatFittingGeometry('plane', 1, 1), material);
  pool.position.set(x, y + lift, z);
  pool.scale.set(radius * 2, 1, radius * 2);
  pool.renderOrder = renderOrder;
  group.add(pool);
  return pool;
}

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

/** Default emissive core and lamp-threshold settings for {@link addFlame}. */
export const FLAME_DEFAULTS = Object.freeze({
  color: 0xffb24a,
  boost: 1.5,
  lampSize: 0.2,
  lampLight: Object.freeze({ lift: 0.25, light: 0.14 }),
});

/**
 * Place a glowing flame core at `(x, y, z)` in local coordinates offset by `origin` and invoke an
 * optional `onSite` callback with the fire-site parameters (attaching `lampLight` overrides when
 * `size < lampSize` so small lamp wicks keep low, tight lighting).
 *
 * @param {THREE.Object3D | null} group - Destination group receiving the glowing flame core.
 * @param {object} options
 * @param {{ x: number, z: number }} [options.origin={ x: 0, z: 0 }] - Local frame world origin.
 * @param {number} [options.x=0] - Local X in metres.
 * @param {number} [options.y=0] - World Y in metres.
 * @param {number} [options.z=0] - Local Z in metres.
 * @param {number} [options.size=0.3] - Flame size in metres.
 * @param {number} [options.color=FLAME_DEFAULTS.color] - Emissive core sRGB hex colour.
 * @param {number} [options.boost=FLAME_DEFAULTS.boost] - Emissive intensity multiplier.
 * @param {number} [options.lampSize=FLAME_DEFAULTS.lampSize] - Threshold below which `lampLight` is applied.
 * @param {{ lift: number, light: number }} [options.lampLight=FLAME_DEFAULTS.lampLight] - Light override for small wicks.
 * @param {object} [options.shapes] - Unit shapes containing `sph`.
 * @param {((geo: THREE.BufferGeometry, hex: number, boost: number, group: THREE.Object3D | null) => THREE.Mesh) | null} [options.makeGlowMesh=null] - Custom emissive mesh factory.
 * @param {((site: object) => void) | null} [options.onSite=null] - Optional callback receiving the fire effect-site record.
 * @param {{ wide: number, heap: number, under: number }} [options.bed] - The bed of coals it stands on, as `burningIn` (geometry/props/craft.js)
 *   gives it for a fireplace, a brazier or a pit: then it is a fire of several tongues rooted on them, its size and its light by the bed's
 *   width, and `core` is their group.
 * @returns {{ core: THREE.Object3D, site: object, update?: (dt: number) => void }} `update`, of a fire on coals, makes its tongues lick:
 *   called each frame with the seconds since the last.
 */
export function addFlame(group, options = {}) {
  const {
    origin = { x: 0, z: 0 },
    x = 0,
    y = 0,
    z = 0,
    size = 0.3,
    color = FLAME_DEFAULTS.color,
    boost = FLAME_DEFAULTS.boost,
    lampSize = FLAME_DEFAULTS.lampSize,
    lampLight = FLAME_DEFAULTS.lampLight,
    shapes = defaultUnitShapes(),
    makeGlowMesh = null,
    onSite = null,
    space = 'world',
    bed = null,
  } = options;
  if (bed) {
    const at = { x: origin.x + x, y: y - bed.under, z: origin.z + z },
      tongues = createHeldFlames(tonguesOnCoals({ ...at, wide: bed.wide, count: TONGUES })),
      site = fireOnCoals({ ...at, space, wide: bed.wide, heap: bed.heap });
    group?.add(tongues.group);
    onSite?.(site);
    return { core: tongues.group, site, update: tongues.update };
  }
  const core = (makeGlowMesh ?? glowMesh)(shapes.sph, color, boost, group);
  core.position.set(origin.x + x, y, origin.z + z);
  core.scale.set(size * 0.5, size * 1.1, size * 0.5);
  const lamp = size < lampSize;
  const site = {
    space,
    type: 'fire',
    x: origin.x + x,
    y,
    z: origin.z + z,
    rate: 3 + size * 8,
    size: size * 0.9,
    hot: 1,
    soot: 0.1,
    ...(lamp && lampLight),
  };
  onSite?.(site);
  return { core, site };
}

/**
 * Hangs a lantern on a wall: the engine's `wallLantern` with its iron in the kit and its lit panes a glowing mesh of their own, a light site
 * for the caller, and a soft pool of light on the ground under it.
 *
 * @param {object} kit - Destination builders, by stuff: the iron goes into `metal`, `trim` or `cloth`.
 * @param {object} options
 * @param {THREE.Object3D} options.group - Group receiving the glowing lantern panes and ground light pool.
 * @param {{ x: number, z: number }} [options.origin={ x: 0, z: 0 }] - Local frame world origin.
 * @param {number} [options.x=0] - Wall anchor local X in metres.
 * @param {number} [options.y=2.5] - The height of its flame in metres.
 * @param {number} [options.z=0] - Wall anchor local Z in metres.
 * @param {number} [options.out=0] - Outward bearing in radians (`0` east, on through south).
 * @param {object} [options.lantern] - What else the thing is told, `{ color, bracket: { reach } }`.
 * @param {number} [options.ground=0] - Ground elevation below the lantern for its light pool.
 * @param {number} [options.poolRadius=5] - Ground light pool radius in metres.
 * @param {boolean} [options.fogFades=false] - Forwarded to {@link addLightPool}.
 * @param {((geo: THREE.BufferGeometry, hex: number, boost: number, group: THREE.Object3D) => THREE.Mesh) | null} [options.makeGlowMesh=null] - Custom emissive mesh factory.
 * @param {((x: number, y: number, z: number) => void) | null} [options.onSite=null] - Optional callback receiving world lantern flame coordinates.
 * @returns {{ horn: THREE.Mesh, pool: THREE.Mesh, flame: number[] }} Its panes, its pool and where its flame is, in the kit's frame.
 */
export function addWallLantern(kit, options) {
  const {
      group,
      origin = { x: 0, z: 0 },
      x = 0,
      y = 2.5,
      z = 0,
      out = 0,
      ground = 0,
      poolRadius = 5,
      fogFades = false,
      makeGlowMesh = null,
      onSite = null,
    } = options,
    panes = new GeometryBuilder(),
    joints = buildThing({ ...kit, flame: panes }, 'wallLantern', {
      detail: 1,
      ...options.lantern,
      at: standing(x, y - FLAME_OVER_FOOT, z, Math.PI / 2 - out),
    }),
    [flame] = flamesOf(joints),
    horn = (makeGlowMesh ?? glowMesh)(panes.build(), 0xffb860, 1.15, group);
  horn.position.set(origin.x, 0, origin.z);
  onSite?.(origin.x + flame[0], flame[1], origin.z + flame[2]);
  const pool = addLightPool(group, { x: origin.x + flame[0], y: ground, z: origin.z + flame[2], radius: poolRadius, fogFades });
  return { horn, pool, flame };
}
