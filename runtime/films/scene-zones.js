/**
 * Scene anchor resolution, multi-zone pre-streaming collector, and caption timing helpers.
 * Pure runtime module with zero Three.js or DOM dependencies.
 *
 * ```js
 * const prepare = createZonePreparer({
 *   ...{ playback: { A: { x: 10, y: 0, z: 0 } }, spaces: { land: { ground: groundAt } }, orderSeenFrom() {}, nearDetailAt: async () => {} },
 *   anchorAt: (film, key, out) => Object.assign(out, { x: 500, z: 0 }),
 * });
 * ```
 *
 * @level world
 * @need every place a film will show loaded before it begins, and its captions timed
 * @module
 */

/**
 * Default minimum distance in metres between distinct scene camera or actor zones queued for pre-streaming.
 */
export const DEFAULT_ZONE_STRIDE = 90;

/**
 * Resolves a scene's world anchor into `out` (`{ x, y, z }`) from either a named place or the scene
 * space's origin, moved by the opening offset `ev.off` where the scene has one (a place moved to by key has none).
 * @param {object} scene Scene event record with `space`, optional `at`, and optional `off`.
 * @param {string | null | undefined} key Optional override place key (e.g. from an `'anchor'` step).
 * @param {Record<string, { origin: { x: number, z: number }, ground: (x: number, z: number) => number }>} spaces Map of spaces by id.
 * @param {(name: string) => { x: number, z: number }} resolveNamed Named-place lookup.
 * @param {{ x: number, y: number, z: number }} out Destination anchor object.
 * @returns {{ x: number, y: number, z: number }} The populated `out` object.
 */
export function resolveSceneAnchor(scene, key, spaces, resolveNamed, out) {
  const space = spaces[scene.space],
    off = key ? null : scene.off,
    p = key || scene.at ? resolveNamed(key || scene.at) : space.origin;
  out.x = p.x + (off ? off[0] : 0);
  out.z = p.z + (off ? off[1] : 0);
  out.y = space.ground(out.x, out.z);
  return out;
}

/**
 * Collects distinct `(x, z)` zones visited by a scene's opening anchor, secondary `'anchor'` shifts,
 * `'place'`/`'move'` actor marks, and camera track keyframes spaced at least `stride` metres apart.
 * @param {object} scene Scene event record with `steps` and `cam`.
 * @param {{ x: number, z: number }} openingAnchor Opening world anchor.
 * @param {(key: string, out: { x: number, y: number, z: number }) => { x: number, y: number, z: number }} resolveAnchor Resolves a secondary anchor key.
 * @param {number} [stride] Minimum separation in metres between queued zones (default `90`).
 * @returns {[number, number][]} Array of `[x, z]` zone coordinates.
 */
export function collectSceneZones(scene, openingAnchor, resolveAnchor, stride = DEFAULT_ZONE_STRIDE) {
  const zones = [[openingAnchor.x, openingAnchor.z]];
  const zoneAnchor = { x: 0, y: 0, z: 0 };
  const addZone = (x, z) => {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    for (let i = 0; i < zones.length; i++) if (Math.hypot(x - zones[i][0], z - zones[i][1]) < stride) return;
    zones.push([x, z]);
  };
  let ax = openingAnchor.x,
    az = openingAnchor.z;
  const anchors = [[0, ax, az]];
  for (const step of scene.steps ?? []) {
    if (step[1] === 'anchor') {
      resolveAnchor(step[2], zoneAnchor);
      ax = zoneAnchor.x;
      az = zoneAnchor.z;
      anchors.push([step[0], ax, az]);
      addZone(ax, az);
    } else if (step[1] === 'place' || step[1] === 'move') addZone(ax + step[3], az + step[4]);
  }
  let anchorIndex = 0;
  for (const k of scene.cam ?? []) {
    while (anchorIndex + 1 < anchors.length && anchors[anchorIndex + 1][0] <= k[0]) anchorIndex++;
    addZone(anchors[anchorIndex][1] + k[1], anchors[anchorIndex][2] + k[3]);
  }
  return zones;
}

/**
 * Pre-streams ambient figures and near settlement/set detail across every zone a scene visits.
 * @param {object} scene Scene event record.
 * @param {{ x: number, z: number }} openingAnchor Opening world anchor.
 * @param {object} options
 * @param {(key: string, out: { x: number, y: number, z: number }) => { x: number, y: number, z: number }} options.resolveAnchor Secondary anchor resolver.
 * @param {(x: number, z: number) => number} options.groundAt Ground height sampler for the scene's space.
 * @param {(spaceId: string, x: number, y: number, z: number) => void} [options.orderSeenFrom] Orders ambient cast visible from a zone point.
 * @param {(spaceId: string, x: number, z: number) => Promise<any> | null | undefined} [options.nearDetailAt] Requests near settlement/set detail at `(x, z)`.
 * @param {number} [options.stride] Minimum zone spacing in metres (default `90`).
 * @returns {Promise<any[]> | null} Combined promise for pending detail loads, or `null` when nothing async was queued.
 */
export function prepareSceneZones(
  scene,
  openingAnchor,
  { resolveAnchor, groundAt, orderSeenFrom, nearDetailAt, stride = DEFAULT_ZONE_STRIDE },
) {
  const zones = collectSceneZones(scene, openingAnchor, resolveAnchor, stride);
  const waits = [];
  for (let i = 0; i < zones.length; i++) {
    const [zx, zz] = zones[i];
    orderSeenFrom?.(scene.space, zx, groundAt(zx, zz) + 2, zz);
    const detail = nearDetailAt?.(scene.space, zx, zz);
    if (detail) waits.push(detail);
  }
  return waits.length ? Promise.all(waits) : null;
}

/**
 * What makes the zones of any film of a world ready, as `createSceneDirector` asks for it (`prepareZones`).
 *
 * @param {object} options
 * @param {{ A: { x: number, y: number, z: number } }} options.playback The film that is made ready: `A`, its opening anchor.
 * @param {Record<string, { ground: (x: number, z: number) => number }>} options.spaces The world's spaces, by id.
 * @param {(scene: object, key: string, out: object) => object} options.anchorAt Resolves another anchor of a film.
 * What else `prepareSceneZones` takes, `orderSeenFrom`, `nearDetailAt` and `stride`, is told here too.
 * @returns {(scene: object) => Promise<any[]> | null}
 */
export const createZonePreparer =
  ({ playback, spaces, anchorAt, ...options }) =>
  scene =>
    prepareSceneZones(scene, playback.A, {
      ...options,
      resolveAnchor: (key, out) => anchorAt(scene, key, out),
      groundAt: (x, z) => spaces[scene.space].ground(x, z),
    });

/** Seconds before a scene's first caption comes, and those of the scene that have none, at its start and its end together. */
const LEAD_IN = 1.6,
  MARGIN = 2.4;

/**
 * Resolves `[start, end]` display windows in seconds for `count` captions. When `times` is supplied
 * (an array of length `count`, each element either a start time in seconds or a `[start, end]` pair),
 * each caption runs from its start to its explicit end or the next caption's start (the last caption
 * until just before the scene ends). Otherwise the captions share the scene equally, but for a little at its start and its end.
 *
 * @param {number} duration Scene total duration in seconds.
 * @param {number} count Number of caption lines.
 * @param {Array<number | [number, number]> | null} [times=null] Optional per-caption beat start times or `[start, end]` windows.
 * @returns {Array<[number, number]>} Array of `[start, end]` pairs in seconds.
 */
export function captionWindows(duration, count, times = null) {
  const out = [];
  if (count <= 0) return out;
  const tailEnd = Math.max(0, duration - (MARGIN - LEAD_IN));
  if (Array.isArray(times) && times.length === count) {
    for (let i = 0; i < count; i++) {
      const entry = times[i];
      const start = Array.isArray(entry) ? entry[0] : entry;
      let end;
      if (Array.isArray(entry) && Number.isFinite(entry[1])) {
        end = entry[1];
      } else if (i + 1 < count) {
        const next = times[i + 1];
        end = Array.isArray(next) ? next[0] : next;
      } else {
        end = Math.max(start, tailEnd);
      }
      out.push([start, end]);
    }
    return out;
  }
  const slot = (duration - MARGIN) / count;
  for (let i = 0; i < count; i++) {
    const start = LEAD_IN + i * slot;
    out.push([start, start + slot]);
  }
  return out;
}

/**
 * Returns the active caption index (`-1` when no caption is active). When `times` is supplied
 * (length `count`, each element a start second or `[start, end]` window), selects the caption
 * whose beat window contains `elapsed` with zero allocations. Otherwise the captions share the scene
 * equally, but for a little at its start and its end.
 * @param {number} elapsed Scene elapsed time in seconds.
 * @param {number} duration Scene total duration in seconds.
 * @param {number} count Number of caption lines.
 * @param {Array<number | [number, number]> | null} [times] Optional per-caption beat start times or `[start, end]` windows.
 * @returns {number} Active caption index in `-1 .. count - 1`.
 */
export function captionIndexAt(elapsed, duration, count, times = null) {
  if (count <= 0) return -1;
  if (Array.isArray(times) && times.length === count) {
    for (let i = count - 1; i >= 0; i--) {
      const entry = times[i];
      const start = Array.isArray(entry) ? entry[0] : entry;
      if (elapsed < start) continue;
      if (Array.isArray(entry) && Number.isFinite(entry[1]) && elapsed >= entry[1]) return -1;
      return i;
    }
    return -1;
  }
  if (elapsed < LEAD_IN) return -1;
  const slot = (duration - MARGIN) / count;
  return Math.min(count - 1, Math.floor((elapsed - LEAD_IN) / slot));
}
