/**
 * Market stall hours: covers each market stall's wares with a roped canvas overnight and uncovers
 * them in the morning, each stall on its own deterministic rank of the day. Stalls flip only while
 * out of view or when the clock jumps, and nearby covered stalls are drawn in instanced meshes
 * pre-allocated with their space so shader programs warm behind the loading bar.
 *
 * ```js
 * const { kitNew, kitAt } = createHouseKit({ shapes: createUnitShapes() }),
 *   { kitStatic, instancedOf } = createHouseKitMeshes();
 * const { addStalls, updateMarkets } = createMarketHours({
 *   ...{ camera, getFrame: () => frame, clockTurned: () => false, isOpen: rank => rank < 0.4 },
 *   ...{ kitNew, kitAt, kitStatic, instancedOf },
 * });
 * addStalls([[10, 0, -10, 0.2], [25, 0, -12, -0.4]], { id: 'town', group: scene }); // x, y, z and the way each faces
 * updateMarkets(); // each frame
 * ```
 *
 * @level place
 * @need market stalls that are covered at night and opened in the morning
 * @module
 */
import { stallCover as ropedCanvas } from '../../geometry/props/stall-cover.js';
import * as THREE from 'three';
import { TRS } from '../../geometry/builder/primitives.js';
import { mulberry32, sineHash } from '../../math/numbers/random.js';

/** Default distances, frame cadence and capacity for {@link createMarketHours}. */
export const MARKET_HOURS_DEFAULTS = Object.freeze({
  near: 380,
  every: 15,
  first: 32,
  same: 0.5,
  coverSeed: 7121,
});

/**
 * Deterministic [0, 1) rank of the day for a stall at `(x, z)`.
 *
 * @param {number} x The stall's place, metres.
 * @param {number} z As `x`.
 * @returns {number} Its rank: the same for the same place always.
 */
export function stallDayRank(x, z) {
  return sineHash(x, z);
}

/**
 * Creates a market-hours manager bound to a world's camera, clock, visibility test, kit builders
 * and stall-cover prop.
 * @param {object} options
 * @param {THREE.Camera} options.camera Active camera for near-range checks.
 * @param {() => number} options.getFrame Current frame counter.
 * @param {() => boolean} options.clockTurned True on frames where the clock jumped.
 * @param {(rank: number) => boolean} options.isOpen True when a stall of `rank` is open for trade.
 * @param {(x: number, y: number, z: number, radius: number, allowFar?: boolean, soft?: boolean) => boolean} [options.inView] Frustum visibility check.
 * @param {() => object} options.kitNew Allocates a fresh house/prop kit.
 * @param {Function} options.kitAt Places a prop builder into a kit.
 * @param {Function} options.kitStatic Converts a kit into static meshes.
 * @param {Function} options.instancedOf Builds instanced meshes for a template group.
 * @param {Function} [options.stallCover] Lays one stall's cover, `(kit, random)`; a roped canvas (geometry/props/stall-cover.js) if not given.
 * @param {(space: object) => THREE.Object3D} [options.groupOf] Resolves the Three.js parent for a space.
 * @param {number} [options.near=380] Draw distance in metres.
 * @param {number} [options.every=15] Frames between updates unless the clock jumped.
 * @param {number} [options.first=32] Initial instance capacity per space.
 * @param {number} [options.same=0.5] Deduplication radius in metres.
 * @param {number} [options.coverSeed=7121] Seed for building the shared cover template.
 * @returns {{ addStalls: (notes: Array<number[]>, space: object) => void, updateMarkets: () => void, markets: Array<object> }}
 */
export function createMarketHours({
  camera,
  getFrame,
  clockTurned,
  isOpen,
  inView = () => false,
  kitNew,
  kitAt,
  kitStatic,
  instancedOf,
  stallCover = ropedCanvas,
  groupOf = sp => sp.group,
  near = MARKET_HOURS_DEFAULTS.near,
  every = MARKET_HOURS_DEFAULTS.every,
  first = MARKET_HOURS_DEFAULTS.first,
  same = MARKET_HOURS_DEFAULTS.same,
  coverSeed = MARKET_HOURS_DEFAULTS.coverSeed,
}) {
  const markets = [];
  let cover = null;
  const scratch = new THREE.Matrix4();
  const nearSq = near * near;

  function holding(market, n) {
    for (const mesh of market.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    if (!cover) {
      const kit = kitNew();
      kitAt(kit, 0, 0, 0, 0, false, stallCover, mulberry32(coverSeed));
      cover = kitStatic(kit, new THREE.Group(), undefined, false);
    }
    market.size = Math.max(first, n * 2);
    market.meshes = instancedOf(cover, market.size, market.group);
  }

  function addStalls(notes, space) {
    if (!notes?.length) return;
    let market = markets.find(m => m.id === space.id);
    if (!market) markets.push((market = { id: space.id, group: groupOf(space), stalls: [], meshes: [], size: 0 }));
    for (const [x, y, z, yaw] of notes) {
      if (market.stalls.some(s => Math.abs(s.x - x) < same && Math.abs(s.z - z) < same)) continue;
      market.stalls.push({ x, y, z, yaw, rank: stallDayRank(x, z), covered: false });
    }
    // Pre-allocate hidden cover meshes with the space so shader warmup compiles their program behind the loading bar.
    if (!market.meshes.length) holding(market, 0);
  }

  function drawCanvases(market, cx, cz) {
    const { meshes, stalls } = market;
    let n = 0;
    for (let i = 0; i < stalls.length; i++) {
      const s = stalls[i];
      if (!s.covered || (s.x - cx) ** 2 + (s.z - cz) ** 2 >= nearSq) continue;
      scratch.copy(TRS(s.x, s.y, s.z, 1, 1, 1, s.yaw));
      for (let k = 0; k < meshes.length; k++) meshes[k].setMatrixAt(n, scratch);
      n++;
    }
    for (let k = 0; k < meshes.length; k++) {
      const mesh = meshes[k];
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function updateMarkets() {
    const turned = clockTurned();
    if (!turned && getFrame() % every) return;
    const cx = camera.position.x,
      cz = camera.position.z;
    for (let m = 0; m < markets.length; m++) {
      const market = markets[m];
      let drawn = 0;
      for (let i = 0; i < market.stalls.length; i++) {
        const stall = market.stalls[i],
          close = (stall.x - cx) ** 2 + (stall.z - cz) ** 2 < nearSq,
          want = !isOpen(stall.rank);
        if (want !== stall.covered && (turned || !close || !inView(stall.x, stall.y + 1, stall.z, 2, false, true))) stall.covered = want;
        if (close && stall.covered) drawn++;
      }
      if (drawn > market.size) holding(market, drawn);
      drawCanvases(market, cx, cz);
    }
  }

  return { addStalls, updateMarkets, markets };
}
