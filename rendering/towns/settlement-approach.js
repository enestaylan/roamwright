/**
 * Near detail built on approach. A settlement (`createTowns`) whose near meshes are not built with its land: they are asked for when
 * the visitor heads for it, well before they could be seen, built (on workers, where the caller's builder sends them), their programs
 * compiled, and handed to the graphics card a few at a time, so no frame is long; only then does the settlement give its far version
 * up for them (`createSettlementSwitch` waits while it is `pending`). A journey or a scene that sets the visitor down near one waits
 * for it (`nearDetailAt`). Once the visitor has long been far away they are let go, and built again on the next approach. A place only
 * names how its near meshes are made (`buildOnApproach`).
 *
 * ```js
 * const approach = createSettlementApproach({ camera, ground: groundAt, standing: land => land === 'world' });
 * approach.approachTick(); // each frame; `buildOnApproach` tells it of a town
 * ```
 *
 * @level place
 * @need a town that is built in detail only when somebody heads for it
 * @module
 */

import * as THREE from 'three';
import { createWithdrawableTask } from '../../runtime/workers/withdrawable-task.js';
import { disposeMeshRoots } from '../gpu/dispose-meshes.js';

/**
 * How far ahead a preset builds. `reach`: metres beyond a settlement's range at which a visitor standing still asks for its near
 * detail; `lead`: a visitor closing on it asks this many seconds of their speed sooner; `rise`: metres of reach for each metre a
 * flyer is above the ground (from the air a town is seen, and dived on, from further); `dive`: the closing is measured in 3-D, to
 * the settlement's ground, so that a flyer coming down on it counts as coming; `dropReach`: metres beyond the range, and `dropS`:
 * seconds, a visitor must be away before the near detail is let go. `near` keeps to what a visitor needs; `far` builds well ahead
 * and keeps what it passed (for a device with the memory).
 */
export const APPROACH_PRESETS = {
  near: { reach: 300, lead: 4, rise: 0, dive: false, dropReach: 900, dropS: 30 },
  far: { reach: 900, lead: 10, rise: 1, dive: true, dropReach: 2500, dropS: 120 },
};

/**
 * Settlements' near detail, built as the visitor comes and let go once they have long gone.
 * @param {object} options
 * @param {import('three').Camera} options.camera - The visitor's eye.
 * @param {(x: number, z: number) => number} options.ground - The ground's height in metres, in the land the visitor is in.
 * @param {(land: string) => boolean} options.standing - Whether the visitor is in the land `land` and it stands built.
 * @param {() => object} [options.preset] - The preset in use (one of {@link APPROACH_PRESETS}' shape), read at each look.
 * @param {(holder: import('three').Object3D, o: { signal: AbortSignal, retryKey: object }) => Promise<void>} [options.warm] - Compiles
 * the programs of what was built before it is shown.
 * @param {(meshes: import('three').Object3D[], signal: AbortSignal) => Promise<void>} [options.toCard] - Hands the meshes to the card
 * a few at a time (`handToCard` of `createHandOver`).
 * @param {(path: string|null, land: string) => ({ x: number, z: number }|null)} [options.resolveArrival] - Where the visitor will be
 * set down in `land` for the address `path`, before the land's places stand (a world's own resolver; none if not given).
 * @param {number} [options.reach] - Metres beyond a settlement's range within which a visitor set down sees its near detail (300); a page's
 * start-up behind its loading screen builds the preset's own `reach` if that is more (`nearDetailAt`).
 * @param {number} [options.withdrawMargin] - Metres beyond the approach's threshold before a pending request is withdrawn (40).
 * @param {number} [options.topSpeed] - Metres a second: a faster closing is a jump (a journey, a cut), which asks by itself (250).
 * @returns {object} `buildOnApproach(s, land, parent, make, { shown, built, sharedGeometries })`: watches settlement `s` of the
 * land `land`, `make(holder, signal)` building its near meshes into `holder` (its promise kept with what it notes elsewhere, if
 * anything: `{ add(), remove() }`), shown under `parent` (at once where `shown`; `built`: `{ meshes, notes }` where they stand
 * already); `approachTick(full)`, each time the settlements are fitted to the view; `nearDetailAt(land, x, z, loading)`, the
 * promise that every near detail seen from (x, z) stands; `whenNear(hook)`, what else a land builds near a place first
 * (`hook(land, x, z)` gives a promise); `inReach(s, x, z)`; `expectArrival(spot, path)` and `arrivalExpected(land)`, where the
 * visitor will be set down once the land being built stands.
 */
export function createSettlementApproach({
  camera,
  ground,
  standing,
  preset = () => APPROACH_PRESETS.near,
  warm = async () => {},
  toCard = async () => {},
  resolveArrival = () => null,
  reach: REACH = 300,
  withdrawMargin: WITHDRAW_MARGIN = 40,
  topSpeed: TOP_SPEED = 250,
}) {
  // { s: the settlement, land: the land it stands in, parent, make, shown, meshes: once they stand, notes: what make noted of
  // them, task: the current request, lastD, lastY, lastT: the visitor's distance from it over the ground, their height and the
  // seconds when last looked at, groundY: the height of the ground at its middle, farSince: seconds since when the visitor has
  // been far beyond it }
  const watched = [],
    nearHooks = []; // what else a land builds near a place before the visitor is set down there

  function buildOnApproach(settlement, land, parent, make, { shown = false, built = null, sharedGeometries } = {}) {
    const watch = {
      s: settlement,
      land,
      parent,
      make,
      shown,
      meshes: null,
      notes: null,
      task: createWithdrawableTask((staged, signal) => raise(watch, staged, signal)),
      failed: false,
      sharedGeometries,
      lastD: -1,
      lastY: 0,
      lastT: 0,
      groundY: null,
      farSince: 0,
    };
    watched.push(watch);
    if (!built) settlement.pending = true;
    else {
      Object.assign(watch, built);
      settlement.near.push(...built.meshes);
      built.notes?.add();
    }
  }
  // Marks a step of a settlement's near detail in the browser's performance timeline ('near asked <id>', 'near stood <id>',
  // 'near dropped <id>'), with where the visitor and the settlement were: headless tools time an approach by these.
  function mark(step, w) {
    const { x, y, z } = camera.position;
    performance.mark(`near ${step} ${w.s.id}`, { detail: { x, y, z, sx: w.s.x, sz: w.s.z, range: w.s.range } });
  }
  let building = 0; // skip the between-frame distance checks when all settlements are settled
  // Only publish the roots and their notes once every stage succeeds. A loading arrival uploads with its first draw.
  async function raise(watch, staged, signal) {
    const holder = new THREE.Group();
    let meshes, notes;
    building++;
    try {
      mark('asked', watch);
      const made = await watch.make(holder, signal);
      signal.throwIfAborted();
      await warm(holder, { signal, retryKey: watch });
      signal.throwIfAborted();
      meshes = [...holder.children];
      for (const mesh of meshes) {
        mesh.visible = false;
        watch.parent.add(mesh);
      }
      if (staged) await toCard(meshes, signal);
      signal.throwIfAborted();
      if (watch.shown) for (const mesh of meshes) mesh.visible = true;
      notes = typeof made?.add === 'function' ? made : null;
      notes?.add();
      watch.s.near.push(...meshes);
      watch.meshes = meshes;
      watch.notes = notes;
      watch.s.pending = watch.failed = false;
      mark('stood', watch);
    } catch (error) {
      try {
        notes?.remove();
      } finally {
        disposeMeshRoots(meshes ?? holder.children, watch.sharedGeometries);
      }
      if (!signal.aborted) {
        watch.failed = true;
        console.warn('Near detail failed for ' + watch.s.id, error);
      }
      throw error;
    } finally {
      building--;
    }
  }
  // Lets a settlement's near detail go, the card's copy with it; its far version stands in, as it does while the visitor is far.
  function drop(watch) {
    mark('dropped', watch);
    const gone = new Set(watch.meshes);
    disposeMeshRoots(watch.meshes, watch.sharedGeometries);
    watch.notes?.remove();
    watch.s.near = watch.s.near.filter(o => !gone.has(o));
    watch.s.pending = true;
    watch.meshes = watch.notes = null;
  }

  // The distance by which a visitor's closing on the settlement of `watch` is measured, from `distance` metres away over the ground at height y: over
  // the ground, or in 3-D to the ground at its middle where the preset dives.
  function gauge(watch, distance, y, ahead) {
    if (!ahead.dive) return distance;
    if (watch.groundY === null) watch.groundY = ground(watch.s.x, watch.s.z);
    return Math.hypot(distance, y - watch.groundY);
  }
  function withdraw(w) {
    if (w.task.withdraw()) mark('withdrew', w);
  }
  const ignoreOptionalFailure = () => {}; // raise logs the fault; an explicit request still receives the rejection.
  // Each time the settlements are fitted to the view: asks for the near detail of those the visitor is heading for, and lets go
  // of what has long been far behind. Between these looks only pending requests need a distance check.
  function approachTick(full = true) {
    if (!full && !building) return;
    const now = performance.now() / 1000,
      ahead = preset(),
      { x, y, z } = camera.position;
    let above = -1; // the viewer's height over the ground under them, once a settlement of this land asks for it
    for (let i = 0; i < watched.length; i++) {
      const watch = watched[i];
      if (!full && !watch.task.pending) continue;
      if (!standing(watch.land)) {
        withdraw(watch);
        watch.lastD = -1;
        watch.failed = false;
        continue;
      }
      if (above < 0) above = ahead.rise ? Math.max(0, y - ground(x, z)) : 0;
      const distance = Math.hypot(x - watch.s.x, z - watch.s.z),
        speed =
          watch.lastD >= 0
            ? (gauge(watch, watch.lastD, watch.lastY, ahead) - gauge(watch, distance, y, ahead)) / Math.max(now - watch.lastT, 1e-3)
            : 0,
        closing = speed > TOP_SPEED ? 0 : Math.max(0, speed);
      const beyond = distance - closing * ahead.lead - (watch.s.range + ahead.reach + above * ahead.rise);
      if (beyond > WITHDRAW_MARGIN) withdraw(watch);
      if (!full) continue;
      watch.lastD = distance;
      watch.lastY = y;
      watch.lastT = now;
      if (beyond > WITHDRAW_MARGIN) watch.failed = false;
      if (beyond < 0 && !watch.meshes && !watch.task.pending && !watch.failed) watch.task.request(true).catch(ignoreOptionalFailure);
      if (distance < watch.s.range + ahead.dropReach) watch.farSince = 0;
      else if (!watch.farSince) watch.farSince = now;
      else if (watch.meshes && now - watch.farSince > ahead.dropS) drop(watch);
    }
  }
  // Where the visitor will be set down once the land being built stands: told before the land's steps run, so that a land can
  // begin, with its first passes, the near detail seen from there. `spot()` gives { x, z }, or null where it is not known yet;
  // `path` is the address the visitor goes to, if any, which a world can resolve in its own data before its places stand.
  let expected = { spot: () => null, path: null };
  function expectArrival(spot, path) {
    expected = { spot, path };
  }
  function arrivalExpected(land) {
    const spot = expected.spot();
    if (spot) return spot;
    return resolveArrival(expected.path, land);
  }
  // Whether a visitor set down at (x, z) would see the near detail of settlement s.
  const inReach = (s, x, z) => Math.hypot(x - s.x, z - s.z) < s.range + REACH;
  // The promise that every settlement whose near detail a visitor set down at (x, z) in the land `land` would see stands: a
  // journey or a scene waits for it, and a page's start-up behind its loading screen (loading: before the world is drawn).
  // Behind the screen it is every settlement the preset asks for at that spot (the visitor's first look asks, a quarter of a
  // second into play, for those within the preset's `reach` of its range), so what the first frames of play would build, and
  // hand to the card in them, is built and handed over before the world is shown.
  function nearDetailAt(land, x, z, loading = false) {
    const first = loading ? Math.max(REACH, preset().reach) : REACH;
    const near = watched.filter(w => w.land === land && Math.hypot(x - w.s.x, z - w.s.z) < w.s.range + first);
    for (const w of near) w.farSince = 0;
    return Promise.all([
      ...near.map(w => (w.meshes ? undefined : w.task.request(!loading, true))),
      ...nearHooks.map(hook => hook(land, x, z, loading)),
    ]);
  }
  // Adds what a land builds near (x, z) before a visitor is set down there: hook(land, x, z, loading) gives a promise kept once it stands.
  function whenNear(hook) {
    nearHooks.push(hook);
  }
  return { approachTick, arrivalExpected, buildOnApproach, expectArrival, inReach, nearDetailAt, whenNear };
}
