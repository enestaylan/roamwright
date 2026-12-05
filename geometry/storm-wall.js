/**
 * Pure typed-array geometry builder for a curved multi-layer storm curtain wall (sandstorm, blizzard, or ash wall):
 * concentric vertical strips following a circular arc with ground-conforming footings, scrolling UVs, and per-vertex
 * arc-end and layer-depth attributes. Worker-safe and free of Three.js.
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
 * @returns {{ position: Float32Array, uv: Float32Array, aEdge: Float32Array, index: Uint16Array | Uint32Array }} Typed mesh arrays.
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
} = {}) {
  const row = up + 1;
  const vertsPerLayer = (along + 1) * row;
  const totalVerts = layers * vertsPerLayer;
  const position = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const aEdge = new Float32Array(totalVerts * 2);
  const index = totalVerts > 65535 ? new Uint32Array(layers * along * up * 6) : new Uint16Array(layers * along * up * 6);
  const layerSpan = layers > 1 ? layers - 1 : 1;

  let p = 0;
  let u = 0;
  let e = 0;
  let idx = 0;
  for (let layer = 0; layer < layers; layer++) {
    const r = radius + (layers > 1 ? layer / layerSpan - 0.5 : 0) * width;
    const base = layer * vertsPerLayer;
    const layerShare = layers > 1 ? layer / layerSpan : 0.5;
    for (let i = 0; i <= along; i++) {
      const t = i / along;
      const a = (t * 2 - 1) * sweep;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const foot = Math.max(ground(x, z), 0) - footSink;
      const stU = (a * r) / uvScale + layer * layerUvOffset;
      const edgeT = Math.min(t, 1 - t);
      for (let j = 0; j <= up; j++) {
        const v = j / up;
        position[p++] = x;
        position[p++] = foot + v * height;
        position[p++] = z;
        uv[u++] = stU;
        uv[u++] = v;
        aEdge[e++] = edgeT;
        aEdge[e++] = layerShare;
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
  return { position, uv, aEdge, index };
}
