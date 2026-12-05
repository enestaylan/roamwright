/**
 * Scene anchor resolution, multi-zone pre-streaming collector, and caption timing helpers.
 * Pure runtime module with zero Three.js or DOM dependencies.
 * @module
 */

/**
 * Default minimum distance in metres between distinct scene camera or actor zones queued for pre-streaming.
 */
export const DEFAULT_ZONE_STRIDE = 90;

/**
 * Resolves a scene's world anchor into `out` (`{ x, y, z }`) from either a named place (with
 * optional opening offset `ev.off`) or the scene space's origin.
 * @param {object} ev Scene event record with `space`, optional `at`, and optional `off`.
 * @param {string | null | undefined} key Optional override place key (e.g. from an `'anchor'` step).
 * @param {Record<string, { origin: { x: number, z: number }, ground: (x: number, z: number) => number }>} spaces Map of spaces by id.
 * @param {(name: string) => { x: number, z: number }} resolveNamed Named-place lookup.
 * @param {{ x: number, y: number, z: number }} out Destination anchor object.
 * @returns {{ x: number, y: number, z: number }} The populated `out` object.
 */
export function resolveSceneAnchor(ev, key, spaces, resolveNamed, out) {
  const sp = spaces[ev.space];
  if (!ev.at && !key) {
    const o = sp.origin;
    out.x = o.x;
    out.z = o.z;
    out.y = sp.ground(o.x, o.z);
    return out;
  }
  const p = resolveNamed(key || ev.at),
    off = key ? null : ev.off;
  out.x = p.x + (off ? off[0] : 0);
  out.z = p.z + (off ? off[1] : 0);
  out.y = sp.ground(out.x, out.z);
  return out;
}

/**
 * Collects distinct `(x, z)` zones visited by a scene's opening anchor, secondary `'anchor'` shifts,
 * `'place'`/`'move'` actor marks, and camera track keyframes spaced at least `stride` metres apart.
 * @param {object} ev Scene event record with `steps` and `cam`.
 * @param {{ x: number, z: number }} openingAnchor Opening world anchor.
 * @param {(key: string, out: { x: number, y: number, z: number }) => { x: number, y: number, z: number }} resolveAnchor Resolves a secondary anchor key.
 * @param {number} [stride] Minimum separation in metres between queued zones (default `90`).
 * @returns {[number, number][]} Array of `[x, z]` zone coordinates.
 */
export function collectSceneZones(ev, openingAnchor, resolveAnchor, stride = DEFAULT_ZONE_STRIDE) {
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
  for (const s of ev.steps ?? []) {
    if (s[1] === 'anchor') {
      resolveAnchor(s[2], zoneAnchor);
      ax = zoneAnchor.x;
      az = zoneAnchor.z;
      anchors.push([s[0], ax, az]);
      addZone(ax, az);
    } else if (s[1] === 'place' || s[1] === 'move') addZone(ax + s[3], az + s[4]);
  }
  let ai = 0;
  for (const k of ev.cam ?? []) {
    while (ai + 1 < anchors.length && anchors[ai + 1][0] <= k[0]) ai++;
    addZone(anchors[ai][1] + k[1], anchors[ai][2] + k[3]);
  }
  return zones;
}

/**
 * Pre-streams ambient figures and near settlement/set detail across every zone a scene visits.
 * @param {object} ev Scene event record.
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
  ev,
  openingAnchor,
  { resolveAnchor, groundAt, orderSeenFrom, nearDetailAt, stride = DEFAULT_ZONE_STRIDE },
) {
  const zones = collectSceneZones(ev, openingAnchor, resolveAnchor, stride);
  const waits = [];
  for (let i = 0; i < zones.length; i++) {
    const [zx, zz] = zones[i];
    orderSeenFrom?.(ev.space, zx, groundAt(zx, zz) + 2, zz);
    const detail = nearDetailAt?.(ev.space, zx, zz);
    if (detail) waits.push(detail);
  }
  return waits.length ? Promise.all(waits) : null;
}

/**
 * Returns the active caption index (`-1` before `leadIn`) sharing a scene's duration equally across `count` captions.
 * @param {number} elapsed Scene elapsed time in seconds.
 * @param {number} duration Scene total duration in seconds.
 * @param {number} count Number of caption lines.
 * @param {number} [leadIn] Opening delay in seconds before the first caption appears (default `1.6`).
 * @param {number} [margin] Combined lead-in/out margin subtracted from duration (default `2.4`).
 * @returns {number} Active caption index in `-1 .. count - 1`.
 */
export function captionIndexAt(elapsed, duration, count, leadIn = 1.6, margin = 2.4) {
  if (count <= 0 || elapsed < leadIn) return -1;
  const slot = (duration - margin) / count;
  return Math.min(count - 1, Math.floor((elapsed - leadIn) / slot));
}
