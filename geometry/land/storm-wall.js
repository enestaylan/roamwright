/**
 * Pure typed-array geometry builder for a curved multi-layer storm curtain wall (sandstorm, blizzard, or ash wall):
 * concentric vertical strips following a circular arc with ground-conforming footings, scrolling UVs, and per-vertex
 * arc-end, layer-depth and ground-height attributes (so a material can thin the curtains where they meet the ground).
 * Worker-safe and free of Three.js.
 *
 * ```js
 * const wall = stormWallArrays({ x: 0, z: -2000, radius: 1200, height: 260, ground: groundAt });
 * ```
 *
 * @level part
 * @need a wall of sand, snow or ash that comes over the plain
 * @module
 */

/** Default subdivision and layout constants for a layered storm wall mesh. */
export const STORM_WALL_DEFAULTS = {
  layers: 5,
  along: 150,
  up: 10,
  footSink: 8,
  uvScale: 210,
  layerUvOffset: 0.37,
  footCurve: 1,
};

/**
 * Generates vertex attribute and index typed arrays for a concentric multi-curtain storm wall arc.
 * @param {object} options
 * @param {number} [options.x=0] - Arc centre world X coordinate in metres.
 * @param {number} [options.z=0] - Arc centre world Z coordinate in metres.
 * @param {number} [options.radius=1200] - Mean arc radius in metres.
 * @param {number} [options.sweep=1.5] - Half-angle of the arc on each side of `+x` in radians.
 * @param {number} [options.width=150] - Radial thickness spanned across all curtain layers in metres.
 * @param {number} [options.height=300] - Curtain wall height in metres.
 * @param {(x: number, z: number) => number} [options.ground] - Ground height sampler `(x, z) => y` in metres (defaults to 0).
 * @param {number} [options.layers=5] - Number of concentric curtain sheets.
 * @param {number} [options.along=150] - Horizontal segments along the arc.
 * @param {number} [options.up=10] - Vertical segments from foot to crest.
 * @param {number} [options.footSink=8] - Metres the bottom edge sinks below ground so slopes never expose a gap.
 * @param {number} [options.uvScale=210] - Arc-length metres per U repeat.
 * @param {number} [options.layerUvOffset=0.37] - U phase shift per curtain layer so layers never align.
 * @param {number} [options.footCurve=1] - How the vertical rows are spread: 1 evenly, more packs them towards the foot (row j
 *   of `up` at `(j / up) ** footCurve` of the height), so a curtain thinned near the ground is shaped there finely.
 * @returns {{ position: Float32Array, uv: Float32Array, aEdge: Float32Array, aFoot: Float32Array, index: Uint16Array | Uint32Array }}
 *   Typed mesh arrays; `aFoot` is the ground's height under each vertex's column, before the foot is sunk.
 */
export function stormWallArrays({
  x: cx = 0,
  z: cz = 0,
  radius = 1200,
  sweep = 1.5,
  width = 150,
  height = 300,
  ground = () => 0,
  layers = STORM_WALL_DEFAULTS.layers,
  along = STORM_WALL_DEFAULTS.along,
  up = STORM_WALL_DEFAULTS.up,
  footSink = STORM_WALL_DEFAULTS.footSink,
  uvScale = STORM_WALL_DEFAULTS.uvScale,
  layerUvOffset = STORM_WALL_DEFAULTS.layerUvOffset,
  footCurve = STORM_WALL_DEFAULTS.footCurve,
} = {}) {
  const row = up + 1;
  const vertsPerLayer = (along + 1) * row;
  const totalVerts = layers * vertsPerLayer;
  const position = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const aEdge = new Float32Array(totalVerts * 2);
  const aFoot = new Float32Array(totalVerts);
  const index = totalVerts > 65535 ? new Uint32Array(layers * along * up * 6) : new Uint16Array(layers * along * up * 6);
  const layerSpan = layers > 1 ? layers - 1 : 1;

  let entry = 0;
  let u = 0;
  let edgeEntry = 0;
  let idx = 0;
  let footEntry = 0;
  for (let layer = 0; layer < layers; layer++) {
    const layerRadius = radius + (layers > 1 ? layer / layerSpan - 0.5 : 0) * width;
    const base = layer * vertsPerLayer;
    const layerShare = layers > 1 ? layer / layerSpan : 0.5;
    for (let i = 0; i <= along; i++) {
      const t = i / along;
      const a = (t * 2 - 1) * sweep;
      const x = cx + Math.cos(a) * layerRadius;
      const z = cz + Math.sin(a) * layerRadius;
      const land = Math.max(ground(x, z), 0);
      const foot = land - footSink;
      const stU = (a * layerRadius) / uvScale + layer * layerUvOffset;
      const edgeT = Math.min(t, 1 - t);
      for (let j = 0; j <= up; j++) {
        const v = (j / up) ** footCurve;
        position[entry++] = x;
        position[entry++] = foot + v * height;
        position[entry++] = z;
        uv[u++] = stU;
        uv[u++] = v;
        aEdge[edgeEntry++] = edgeT;
        aEdge[edgeEntry++] = layerShare;
        aFoot[footEntry++] = land;
        if (i && j) {
          const k = base + i * row + j;
          index[idx++] = k - row - 1;
          index[idx++] = k - row;
          index[idx++] = k;
          index[idx++] = k - row - 1;
          index[idx++] = k;
          index[idx++] = k - 1;
        }
      }
    }
  }
  return { position, uv, aEdge, aFoot, index };
}
