/**
 * Three.js group builder for a stepped pack of ground crawlers (`createCrawlerPack`) and the default giant spider pack
 * preset (`createGiantSpiderPack`): displays one baked gait-moment mesh per pack member each frame via `pack.userData.tick(dt)`
 * with zero per-frame allocations.
 * @module
 */

import * as THREE from 'three';
import { spiderGeometry } from '../geometry/crawl-shapes.js';
import { GIANT_SPIDER_GAIT, GIANT_SPIDER_LOOK, giantSpiderMoments } from '../geometry/crawler-giant-spider.js';
import { TRS } from '../geometry/primitives.js';
import { CRAWLER_PACK_DEFAULTS, WALL_CRAWLER_DEFAULTS, createCrawlerPackMotion, createWallCrawlerMotion } from '../motion/crawler-pack.js';

/**
 * Builds a `THREE.Group` containing a pack of ground crawlers driven by `createCrawlerPackMotion`, switching each member's
 * visible gait-moment mesh inside `pack.userData.tick(dt)` without per-frame allocations.
 *
 * @param {object} options
 * @param {THREE.BufferGeometry[]} options.moments Baked gait-moment geometries shared by every pack member.
 * @param {Array<[number, number, number]>} [options.places=CRAWLER_PACK_DEFAULTS.places] Per-member `[side, ahead, scale]` slots in metres.
 * @param {THREE.Material} [options.material] Shared material (defaults to flat-shaded vertex-coloured `MeshStandardMaterial`).
 * @param {(x: number, z: number) => number} [options.ground] World terrain height sampler in metres (defaults to flat `0`).
 * @param {number} [options.stride=CRAWLER_PACK_DEFAULTS.stride] Metres per gait cycle at scale 1.
 * @param {number} [options.mill=CRAWLER_PACK_DEFAULTS.mill] Idle milling cycles per second.
 * @param {number} [options.turn=CRAWLER_PACK_DEFAULTS.turn] Heading turn rate in inverse seconds.
 * @param {number} [options.jump=CRAWLER_PACK_DEFAULTS.jump] Teleport jump threshold in metres.
 * @param {number} [options.moveThreshold=CRAWLER_PACK_DEFAULTS.moveThreshold] Minimum running speed in metres per second.
 * @param {number} [options.wander=CRAWLER_PACK_DEFAULTS.wander] Slot-wander amplitude in metres.
 * @param {boolean} [options.castShadow=true] Whether member meshes cast shadows.
 * @returns {THREE.Group} Pack group whose `userData.tick(dt)` advances the pack.
 */
export function createCrawlerPack({
  moments,
  places = CRAWLER_PACK_DEFAULTS.places,
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true }),
  ground = () => 0,
  castShadow = true,
  ...motionOptions
}) {
  const pack = new THREE.Group(),
    motion = createCrawlerPackMotion({
      places,
      moments: moments.length,
      ...motionOptions,
    }),
    bodies = motion.members.map(member => {
      const body = new THREE.Group();
      for (let i = 0; i < moments.length; i++) {
        const mesh = new THREE.Mesh(moments[i], material);
        mesh.castShadow = castShadow;
        mesh.visible = false;
        body.add(mesh);
      }
      body.scale.setScalar(member.scale);
      pack.add(body);
      return { body, shown: 0 };
    });

  pack.userData.tick = dt => {
    motion.step(dt, pack.position.x, pack.position.y, pack.position.z, ground);
    for (let i = 0; i < bodies.length; i++) {
      const entry = bodies[i],
        member = motion.members[i];
      entry.body.position.set(member.localX, member.localY, member.localZ);
      entry.body.rotation.y = member.yaw;
      if (member.shown !== entry.shown) {
        entry.body.children[entry.shown].visible = false;
        entry.shown = member.shown;
      }
      entry.body.children[member.shown].visible = true;
    }
  };

  return pack;
}

/**
 * Convenience preset that builds a giant spider pack using {@link giantSpiderMoments} and {@link createCrawlerPack}.
 *
 * @param {object} [options] Combined options for {@link giantSpiderMoments} (`shapes`, `look`, `gait`) and {@link createCrawlerPack} (`places`, `material`, `ground`, `stride`, `mill`, `turn`, `jump`, `castShadow`, or pre-baked `moments`).
 * @returns {THREE.Group}
 */
export function createGiantSpiderPack(options = {}) {
  const moments =
    options.moments ??
    giantSpiderMoments({
      moments: options.gait?.moments ?? GIANT_SPIDER_GAIT.moments,
      shapes: options.shapes,
      look: options.look ?? GIANT_SPIDER_LOOK,
      gait: options.gait ?? GIANT_SPIDER_GAIT,
    });
  return createCrawlerPack({ ...options, moments });
}

/**
 * Builds an `InstancedMesh` of wall-dashing crawlers (defaulting to {@link spiderGeometry}) driven by
 * {@link createWallCrawlerMotion}. Calling `crawl(t)` updates every instance matrix in place with zero per-frame allocations.
 *
 * @param {object} [options] Options forwarded to {@link createWallCrawlerMotion}, plus rendering parameters below.
 * @param {THREE.BufferGeometry} [options.geometry] Shared crawler geometry (defaults to `spiderGeometry(shapes, look)`).
 * @param {object} [options.shapes] Unit shapes passed to `spiderGeometry` when `geometry` is omitted.
 * @param {object} [options.look] Linear colours passed to `spiderGeometry` when `geometry` is omitted.
 * @param {THREE.Material} [options.material] Shared material (defaults to vertex-coloured `MeshStandardMaterial`).
 * @param {number} [options.size=WALL_CRAWLER_DEFAULTS.size] Uniform crawler scale factor.
 * @param {Function} [options.transform=TRS] Transform matrix helper (`TRS`).
 * @returns {{ mesh: THREE.InstancedMesh, crawl: (t: number) => void, motion: ReturnType<typeof createWallCrawlerMotion> }}
 */
export function createWallCrawlers({
  geometry = null,
  shapes,
  look,
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true }),
  size = WALL_CRAWLER_DEFAULTS.size,
  transform = TRS,
  ...motionOptions
} = {}) {
  const motion = createWallCrawlerMotion(motionOptions),
    { runs } = motion,
    geo = geometry ?? spiderGeometry(shapes, look),
    mesh = new THREE.InstancedMesh(geo, material, runs.length);
  mesh.frustumCulled = false;

  const crawl = t => {
    motion.step(t);
    for (let i = 0; i < runs.length; i++) {
      const s = runs[i];
      // Lying on the wall: belly to the stone, head pointing along the dash.
      mesh.setMatrixAt(i, transform(s.posX, s.posY, s.posZ, size, size, size, 0, s.rx, s.rz));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return { mesh, crawl, motion };
}
