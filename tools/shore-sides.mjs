// Every spot of a land that must keep its side of the waterline: its places, city corners and quays, roads and sites, and where the scenes'
// people stand, walk and are filmed from. A coast may be shaped freely anywhere else. No browser: a world sounds the spots with its own ground.
//
//   const spots = [...landSpots(data, frames), ...sceneSpots(scene, resolveAnchor)];
//   const sounded = spots.map(([x, z, what]) => [x, z, what, heightOver(x, z)]);
//   compareSoundings(before, { coast: sounded });      // what was dry and is wet, or was wet and is dry
import { outlineDistance, outlineEdges } from '../geometry/ground/shore-grid.js';

const ROAD_STEP = 25, // metres between the points of a road
  QUAY_STEP = 30, // and between those of a city's waterfront and its harbour
  HARBOUR = [20, 60, 100]; // how far off the quay its water is sounded, in metres

const NEAR_SHORE = 450, // metres from the outline within which a spot is kept in mind
  BUILT = /^(city|harbour|set) /, // what stands on or in the water by people's doing: the shore about it stays as drawn
  KEPT_STEP = { holds: 60, keeps: 40 }; // metres to a spot of each kind; the rest beside it say the same

const scan = (a, b, step) => Array.from({ length: Math.max(1, Math.ceil((b - a) / step)) + 1 }, (_, i) => Math.min(b, a + i * step));

/**
 * The spots of a land's own data: its places, roads, sites and cities.
 *
 * @param {object} data The land's data: `places` by id (`{ x, z }`), and where it has them `locations`, `roads`, `villages`, `camps`, `farms` and the like.
 * @param {{ plan: object, id: string, world: (u: number, v: number) => [number, number] }[]} frames Its cities' frames.
 * @returns {[number, number, string][]} x, z and what stands there.
 */
export function landSpots(data, frames) {
  const spots = [];
  for (const [id, p] of Object.entries(data.places)) if (Number.isFinite(p?.x)) spots.push([p.x, p.z, `place ${id}`]);
  for (const l of data.locations ?? []) {
    const p = l.at && data.places[l.at];
    if (p && l.arrive) spots.push([p.x + l.arrive[0], p.z + l.arrive[1], `arrival ${l.id}`]);
  }
  for (const [r, road] of (data.roads ?? []).entries()) {
    const pts = road.pts ?? road;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i],
        [bx, bz] = pts[i + 1];
      for (const s of scan(0, Math.hypot(bx - ax, bz - az), ROAD_STEP)) {
        const t = s / (Math.hypot(bx - ax, bz - az) || 1);
        spots.push([ax + (bx - ax) * t, az + (bz - az) * t, `road ${road.id ?? r}`]);
      }
    }
  }
  for (const kind of ['villages', 'camps', 'farmsteads', 'hamlets', 'farms', 'paddocks', 'mounds'])
    for (const [i, s] of (Array.isArray(data[kind]) ? data[kind] : []).entries()) {
      const p = s.at ? data.places[s.at] : s,
        x = p?.x ?? s[0],
        z = p?.z ?? s[1];
      if (Number.isFinite(x) && Number.isFinite(z)) spots.push([x, z, `${kind} ${s.id ?? i}`]);
    }
  for (const { plan, id, world } of frames) {
    for (const u of scan(-plan.half, plan.half, QUAY_STEP)) {
      for (const v of scan(0, plan.depth, 40)) spots.push([...world(u, v), `city ${id}`]);
      if (!plan.inland) for (const off of HARBOUR) spots.push([...world(u, -off), `harbour ${id}`]);
    }
  }
  return spots;
}

/**
 * Where a scene's people stand and walk and its camera flies.
 *
 * @param {object} event The scene.
 * @param {(event: object, key: string | null) => { x: number, z: number } | null} resolveAnchor Its anchors' places.
 * @returns {[number, number, string][]} x, z and what is there; none when its place is not known here.
 */
export function sceneSpots(event, resolveAnchor) {
  const opening = resolveAnchor(event, null);
  if (!opening) return [];
  const spots = [],
    steps = [...(event.steps ?? [])].sort((a, b) => a[0] - b[0]),
    anchors = [[-1, opening]];
  for (const s of steps) {
    const at = s[1] === 'anchor' && resolveAnchor(event, s[2]);
    if (at) anchors.push([s[0], at]);
  }
  const add = (t, dx, dz, what) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) return;
    const { x, z } = anchors.findLast(a => a[0] <= t)[1];
    spots.push([x + dx, z + dz, `${what} ${event.id}`]);
  };
  add(0, 0, 0, 'anchor');
  for (const c of Object.values(event.cast ?? {})) if (c?.p) add(0, c.p[0], c.p.at(-1), 'cast');
  for (const s of steps) if (s[1] === 'move' || s[1] === 'place') add(s[0], s[3], s[4], 'cast');
  if (!event.camOn)
    for (const c of event.cam ?? []) {
      add(c[0], c[1], c[3], 'camera');
      add(c[0], c[4], c[6], 'aim');
    }
  return spots;
}

/**
 * The spots that changed side between two soundings of the same land, and the harbour water that has silted.
 * @param {Array} before Rows of `[x, z, what, height over the water]`, in metres.
 * @param {Array} after
 * @returns {{ x: number, z: number, what: string, before: number, after: number }[]} The heights over the water, in metres.
 */
export function changedSides(before, after) {
  const now = new Map(after.map(s => [`${s[0]} ${s[1]} ${s[2]}`, s[3]])),
    changed = [];
  for (const [x, z, what, height] of before) {
    const h = now.get(`${x} ${z} ${what}`);
    if (h === undefined) continue;
    if (h > 0 !== height > 0 && Math.abs(h - height) > 0.1) changed.push({ x, z, what, before: height, after: h });
    else if (what.startsWith('harbour') && height < -1 && h > height + 0.5 && h > -6)
      changed.push({ x, z, what, before: height, after: h });
  }
  return changed;
}

/**
 * What a land's coast has to leave alone: the built places the outline is held about, and one of the spots that only keep their
 * side of the shore for each few metres, the one nearest the water first.
 *
 * @param {object} data The land's data.
 * @param {[number, number, string][]} spots Its spots.
 * @returns {{ holds: number[], keeps: number[] }} Each x, z after the other.
 */
export function coastKeeps(data, spots) {
  const out = { holds: [], keeps: [] };
  if (!data.coast?.length) return out;
  const edges = [data.coast, ...(data.islands ?? [])].map(outlineEdges),
    taken = new Set(),
    near = spots
      .map(([x, z, what]) => ({
        x,
        z,
        kind: BUILT.test(what) ? 'holds' : 'keeps',
        d: Math.max(...edges.map(e => outlineDistance(e, x, z))),
      }))
      .filter(s => Math.abs(s.d) < NEAR_SHORE)
      .sort((a, b) => Math.abs(a.d) - Math.abs(b.d) || a.x - b.x || a.z - b.z);
  for (const { x, z, kind, d } of near) {
    const step = KEPT_STEP[kind],
      cell = `${kind} ${Math.round(x / step)} ${Math.round(z / step)} ${kind === 'keeps' && d > 0}`;
    if (taken.has(cell)) continue;
    taken.add(cell);
    out[kind].push(Math.round(x), Math.round(z));
  }
  return out;
}

/**
 * Prints, land by land, what changed side between two soundings, and the harbour water that has grown shallower by more than half a metre.
 *
 * @param {Record<string, Array>} before Each land's rows, by its id.
 * @param {Record<string, Array>} after
 * @returns {boolean} Whether nothing changed.
 */
export function compareSoundings(before, after) {
  let count = 0;
  for (const land of Object.keys(before)) {
    if (!after[land]) continue;
    const changed = changedSides(before[land], after[land]);
    count += changed.length;
    console.log(`${land}: ${before[land].length} spots, ${changed.length} changed side`);
    for (const { what, x, z, before: was, after: is } of changed.slice(0, 60)) console.log(`  ${what} at ${x}, ${z}: ${was} -> ${is} m`);
  }
  return !count;
}
