/**
 * Road-over-river bridge crossing planner: finds where road polylines cross an outflow or named stream, computes each bridge's
 * centre, elevation, orientation, and span frame, and emits walkable deck records so roads can ride cleanly over the decks.
 *
 * ```js
 * const road = { w: 6, fine: [[0, -20], [0, -10], [0, 0], [0, 10], [0, 20]] }, // sampled points [x, z], in metres
 *   river = { w: 8, fine: [[-20, 0], [-10, 0], [0, 0], [10, 0], [20, 0]] },
 *   { bridge } = planRoadBridges({ roads: [road], rivers: [river], ground: () => 2, decks: [] });
 * if (bridge) console.log(bridge.x, bridge.z, bridge.len); // its middle and its length
 * ```
 *
 * Worker-safe arithmetic only (no Three.js dependency).
 * @level part
 * @need a bridge wherever a road crosses a river
 * @module
 */

function nearestDistance(point, polyline) {
  let bestSq = 1e9;
  for (let i = 0; i < polyline.length; i++) {
    const q = polyline[i],
      dSq = (q[0] - point[0]) ** 2 + (q[1] - point[1]) ** 2;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/**
 * Computes a bridge frame at `road[index]`, oriented along the local road tangent and lifted above the higher bank, and
 * optionally appends a walkable deck record to `decks`.
 *
 * @param {Array<[number, number]>} road Sampled road polyline `[x, z]` in metres.
 * @param {number} index Crossing vertex index along `road`.
 * @param {number} len Bridge span length along the road in metres.
 * @param {object} options
 * @param {number} options.halfWidth Walkable deck half-width across the road in metres.
 * @param {(x: number, z: number) => number} options.ground Terrain elevation sampler in metres.
 * @param {number} [options.tangentSpan=10] Vertex offset each side of `index` used to measure road tangent.
 * @param {number} [options.lift=0.12] Deck clearance above the higher abutment ground height in metres.
 * @param {Array<object> | null} [options.decks=null] Optional deck list to append `{ x, z, hx, hz, c, s, y }` into.
 * @returns {{ x: number, z: number, y: number, len: number, rot: number, dx: number, dz: number, px: number, pz: number }}
 */
export function planBridgeFrame(road, index, len, { halfWidth, ground, tangentSpan = 10, lift = 0.12, decks = null }) {
  const place = road[index],
    a = road[Math.max(0, index - tangentSpan)],
    b = road[Math.min(road.length - 1, index + tangentSpan)];
  let dx = b[0] - a[0],
    dz = b[1] - a[1];
  const l = Math.hypot(dx, dz);
  dx /= l;
  dz /= l;
  const y =
      Math.max(ground(place[0] - (dx * len) / 2, place[1] - (dz * len) / 2), ground(place[0] + (dx * len) / 2, place[1] + (dz * len) / 2)) +
      lift,
    rot = Math.atan2(-dz, dx);
  if (decks) decks.push({ x: place[0], z: place[1], hx: len / 2, hz: halfWidth, c: Math.cos(rot), s: Math.sin(rot), y });
  return { x: place[0], z: place[1], y, len, rot, dx, dz, px: -dz, pz: dx };
}

/**
 * Plans the main outflow bridge (where the primary road crosses the outflow channel) and smaller bridges wherever any road
 * crosses a named stream within `streamThreshold` metres.
 *
 * @param {object} options
 * @param {Array<{ fine: Array<[number, number]>, w: number }>} options.roads Sampled road networks.
 * @param {Array<{ kind: string, name?: string, fine: Array<[number, number]>, w: number }>} options.rivers Sampled rivers and streams.
 * @param {(x: number, z: number) => number} options.ground Terrain elevation sampler in metres.
 * @param {Array<object> | null} [options.decks=null] Optional walkable deck array populated in crossing order.
 * @param {number} [options.primaryRoad=0] Road index carrying the main outflow bridge.
 * @param {number} [options.outflowLength=46] Span length of the main outflow bridge in metres.
 * @param {number} [options.outflowHalfWidth=3.3] Deck half-width of the main outflow bridge in metres.
 * @param {number} [options.streamThreshold=2] Maximum crossing distance in metres for a stream bridge.
 * @param {number} [options.streamSpanMargin=10] Extra span beyond stream width in metres.
 * @param {number} [options.streamDeckMargin=0.6] Extra walkable deck half-width beyond road half-width in metres.
 * @param {number} [options.streamWidthMargin=0.4] Extra masonry half-width beyond road half-width in metres.
 * @param {number} [options.tangentSpan=10] Vertex step for local tangent estimation.
 * @param {number} [options.lift=0.12] Deck lift above the higher bank in metres.
 * @param {Array<{ x: number, z: number, len: number, halfWidth?: number, rot?: number, y?: number, lift?: number, surface?: string, kind?: string }> | null} [options.fixed=null] Optional explicit bridge spans (such as fixed stone arches or harbour bridges not derived from road/river crossings) appended to `bridges` and `decks`.
 * @returns {{ bridge: object | null, bridges: Array<object> }}
 */
export function planRoadBridges({
  roads,
  rivers,
  ground,
  decks = null,
  primaryRoad = 0,
  outflowLength = 46,
  outflowHalfWidth = 3.3,
  streamThreshold = 2,
  streamSpanMargin = 10,
  streamDeckMargin = 0.6,
  streamWidthMargin = 0.4,
  tangentSpan = 10,
  lift = 0.12,
  fixed = null,
}) {
  const frameOpts = { tangentSpan, lift, decks },
    outflow = rivers.find(r => r.kind === 'outflow')?.fine;
  let bridge = null;
  if (outflow && roads[primaryRoad]?.fine?.length) {
    const road = roads[primaryRoad].fine;
    let bi = 0,
      bd = 1e9;
    for (let i = 0; i < road.length; i++) {
      const d = nearestDistance(road[i], outflow);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    bridge = planBridgeFrame(road, bi, outflowLength, { halfWidth: outflowHalfWidth, ground, ...frameOpts });
  }

  const bridges = [];
  for (let ri = 0; ri < rivers.length; ri++) {
    const river = rivers[ri];
    if (river.kind !== 'stream' || !river.name) continue;
    for (let k = 0; k < roads.length; k++) {
      const line = roads[k],
        road = line.fine;
      let nearest = -1,
        nearestAway = streamThreshold;
      for (let i = 0; i < road.length; i++) {
        const d = nearestDistance(road[i], river.fine);
        if (d < nearestAway) {
          nearestAway = d;
          nearest = i;
        }
      }
      if (nearest >= 0) {
        bridges.push({
          ...planBridgeFrame(road, nearest, river.w + streamSpanMargin, { halfWidth: line.w / 2 + streamDeckMargin, ground, ...frameOpts }),
          w: line.w / 2 + streamWidthMargin,
          river: river.w,
        });
      }
    }
  }

  if (fixed?.length) {
    for (let i = 0; i < fixed.length; i++) {
      const spec = fixed[i],
        rot = spec.rot ?? 0,
        dx = Math.cos(rot),
        dz = -Math.sin(rot),
        halfWidth = spec.halfWidth ?? 3,
        spanLift = spec.lift ?? lift,
        y =
          spec.y ??
          Math.max(
            ground(spec.x - (dx * spec.len) / 2, spec.z - (dz * spec.len) / 2),
            ground(spec.x + (dx * spec.len) / 2, spec.z + (dz * spec.len) / 2),
          ) + spanLift;
      if (decks) {
        const deck = { x: spec.x, z: spec.z, hx: spec.len / 2, hz: halfWidth, c: Math.cos(rot), s: Math.sin(rot), y };
        if (spec.surface) deck.surface = spec.surface;
        decks.push(deck);
      }
      bridges.push({
        x: spec.x,
        z: spec.z,
        y,
        len: spec.len,
        rot,
        dx,
        dz,
        px: -dz,
        pz: dx,
        w: halfWidth,
        kind: spec.kind ?? 'stone',
      });
    }
  }

  return { bridge, bridges };
}

/**
 * Samples a centreline crossing path `Array<[x, y, z]>` along a planned bridge frame from abutment to abutment.
 *
 * @param {{ x: number, z: number, y: number, len: number, rot?: number, dx?: number, dz?: number }} frame Bridge frame from `planBridgeFrame` or `planRoadBridges`.
 * @param {object} [options]
 * @param {number} [options.segments=4] Number of intervals along the span (returns `segments + 1` points).
 * @param {number} [options.margin=0] Extra approach distance in metres past each abutment.
 * @param {number} [options.lift=0] Vertical offset in metres above the bridge deck `frame.y`.
 * @returns {Array<[number, number, number]>}
 */
export function bridgeSpanPath(frame, { segments = 4, margin = 0, lift = 0 } = {}) {
  const count = Math.max(1, Math.floor(segments)),
    dx = frame.dx ?? Math.cos(frame.rot ?? 0),
    dz = frame.dz ?? -Math.sin(frame.rot ?? 0),
    half = frame.len / 2 + margin,
    y = frame.y + lift,
    points = new Array(count + 1);
  for (let i = 0; i <= count; i++) {
    const along = -half + (2 * half * i) / count;
    points[i] = [frame.x + dx * along, y, frame.z + dz * along];
  }
  return points;
}

/**
 * Extracts crossing span paths for every bridge returned by {@link planRoadBridges} (both the primary bridge and any
 * stream or fixed stone bridges).
 *
 * @param {{ bridge?: object | null, bridges?: Array<object> }} planned Planned bridge output.
 * @param {object} [options] Forwarded to {@link bridgeSpanPath}.
 * @returns {Array<{ frame: object, path: Array<[number, number, number]> }>}
 */
export function bridgeSpanPaths(planned, options = {}) {
  const list = [...(planned.bridge ? [planned.bridge] : []), ...(planned.bridges ?? [])];
  return list.map(frame => ({ frame, path: bridgeSpanPath(frame, options) }));
}
