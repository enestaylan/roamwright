/**
 * Pieces of a place that are not built until somebody comes near or a scene needs them, and then in slices, so that no frame waits for
 * them.
 *
 * ```js
 * const set = createSetFrame({ space: { ground: groundAt }, origin: { x: 100, z: 40 } }); // its own metres begin there
 * const height = set.Y(2, 3); // of the ground, 2 m along and 3 on
 * ```
 *
 * @level place
 * @need a set that is built only when the visitor comes near, a slice to a frame
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { nextFrame } from '../frames/frame-yield.js';

/**
 * How long a set's raise may run between two frames, in milliseconds. A device built for performance (a phone: `aim` of
 * runtime/device/device.js) has less of its frame to spare than one built for quality (a desk, a tablet), so it is given the smaller
 * slice. While nothing is drawn at all (a curtain closed over a scene being prepared), a frame given back only waits for the
 * display, so the raise then runs in long slices, kept short enough for the page to answer a tap.
 */
export const RAISE_SLICE_MS = Object.freeze({ performance: 3, quality: 6, unseen: 50 });

/**
 * A set's slice of a drawn frame for a device ({@link RAISE_SLICE_MS}).
 *
 * @param {{ aim?: 'performance' | 'quality' } | null} [device] From `readDevice` or `describeDevice` (runtime/device/device.js).
 * @returns {number} Milliseconds.
 */
export function raiseSliceMs(device = null) {
  return device?.aim === 'performance' ? RAISE_SLICE_MS.performance : RAISE_SLICE_MS.quality;
}

// Work begun this long after a frame was given back counts as the first of the frame: a step too big for any slice is then run
// rather than put off to a frame that would hold no more room for it.
const FRESH_MS = 0.25;

/**
 * A breather for one long piece of building: `await breathe()` between its parts gives a frame back to the page once this frame's
 * slice of building has run, so what is built while a world is being drawn is built over several frames, never in one long one.
 * While `behindBar()` is true (nothing is drawn yet: a loading bar stands) it gives nothing back, so loading is no longer for it;
 * while `unseen()` is true (frames go by and draw nothing) it gives one back only after a long slice.
 *
 * Indivisible steps of a kind seen before (`breathe.step(kind, run)`) wait for the next frame first when what the last of their
 * kind took would not fit in what is left of this frame's slice: work past the slice waits instead of running over it. A step
 * that leaves buffers for the next drawn frame to send to the card is followed by `breathe.uploaded()`, which gives a frame back
 * when frames are drawn, so two such steps never send theirs in one frame; while nothing is drawn it only keeps to the long slice.
 *
 * @param {object} [options]
 * @param {number} [options.budgetMs] Milliseconds of building in a drawn frame; by default the device's ({@link raiseSliceMs}).
 * @param {{ aim?: 'performance' | 'quality' } | null} [options.device] The device the slice is chosen for.
 * @param {() => boolean} [options.behindBar] Whether no world is drawn yet.
 * @param {() => boolean} [options.unseen] Whether the frames given back draw nothing (a closed curtain).
 * @param {() => Promise<void>} [options.yieldFrame] Waits for the next frame.
 * @param {{ took: (ms: number) => void, turn: () => Promise<void> } | null} [options.share] What all long work of the page shares a frame by (`pageShare`): it is told what was built, and waited for in the place of `yieldFrame`.
 * @param {() => number} [options.clock] Milliseconds.
 * @returns {(() => Promise<void>) & { step: <T>(kind: string, run: () => T) => Promise<T>, uploaded: () => Promise<void> }}
 */
export function createBreather({
  budgetMs = undefined,
  device = null,
  behindBar = () => false,
  unseen = () => false,
  share = null,
  yieldFrame = share?.turn ?? nextFrame,
  clock = () => performance.now(),
} = {}) {
  const shownMs = budgetMs ?? raiseSliceMs(device),
    took = new Map(); // kind -> milliseconds its last step took
  let since = clock();
  const giveFrame = async () => {
    share?.took(clock() - since);
    await yieldFrame();
    since = clock();
  };
  // gives a frame back first unless `aheadMs` more fits in this frame's slice
  const breathe = async (aheadMs = 0) => {
    if (behindBar()) return;
    const sliceMs = unseen() ? RAISE_SLICE_MS.unseen : shownMs,
      spent = clock() - since;
    if (spent >= sliceMs || (spent > FRESH_MS && spent + aheadMs > sliceMs)) await giveFrame();
  };
  const step = async (kind, run) => {
    await breathe(took.get(kind) ?? 0);
    const began = clock(),
      out = run();
    took.set(kind, clock() - began);
    return out;
  };
  const uploaded = async () => {
    if (behindBar()) return;
    if (unseen()) await breathe();
    else await giveFrame();
  };
  return Object.assign(() => breathe(), { step, uploaded });
}

/**
 * Tells what is added to a group from now on. Counting from the group's length now would miss a set's first parts whenever
 * somebody else leaves the group meanwhile: a scene's people go home while the next one's set is built.
 *
 * @template T
 * @param {{ children: T[] }} parent The group.
 * @returns {() => T[]} Those of its children that were not there when this was asked, in their order.
 */
export function childrenAddedTo(parent) {
  const stood = new Set(parent.children);
  return () => parent.children.filter(child => !stood.has(child));
}

/**
 * Keeps what a builder adds to `parent` from being drawn while it is built: `breathe` hides every child added to `parent` since
 * the veil was made (and still shown) before it waits for the next frame, and `lift()` shows them again once the building is
 * done, for the caller to warm and hand over. Between two breaths a builder may add a mesh before its programs are compiled; the
 * frames it gives back would draw it in whichever pass meets it first (a water mirror's, often, at a distance the screen's own
 * camera does not see it from) and link its programs in that frame. A child added hidden is left as it is. Once lifted, the
 * veil's `breathe` only waits: a builder that goes on after its set stands (a camp raised when the reader reaches its chapter,
 * parts kept to the book's time) keeps its breather, and what it adds then is drawn as it comes, never hidden for good.
 *
 * @param {{ children: { visible: boolean }[] }} parent The group a builder adds to.
 * @param {() => Promise<void>} breathe The builder's breather ({@link createBreather}).
 * @returns {{ breathe: () => Promise<void>, lift: () => void }}
 */
export function createBuildVeil(parent, breathe) {
  const added = childrenAddedTo(parent),
    veiled = new Set();
  let lifted = false;
  // a builder breathes many times between two things it adds, and a land has thousands of children: they are gone through again only
  // when there are others
  let mine = [],
    count = parent.children.length,
    last = parent.children.at(-1);
  const hide = () => {
    const { children } = parent;
    if (children.length !== count || children.at(-1) !== last) {
      mine = added();
      count = children.length;
      last = children.at(-1);
    }
    for (const child of mine)
      if (child.visible) {
        child.visible = false;
        veiled.add(child);
      }
  };
  return {
    breathe: async () => {
      if (!lifted) hide();
      await breathe();
    },
    lift: () => {
      lifted = true;
      for (const child of veiled) child.visible = true;
      veiled.clear();
    },
  };
}

/**
 * Sets that are declared when a land is built and raised only when first needed: what a staged scene needs standing at its
 * place (a camp, a ruin, a tower), or anything else too dear to build for a visitor who never goes there. A set is declared with
 * its place and reach and a `load()` that fetches its builder; it is raised the first time someone asks for it (`raise`) or
 * comes within its reach (`raiseNearest`, one at a time, nearest first: two builders in the same frames would each take their
 * share of it). The sets it `needs` are raised before it, their builders fetched beside its own.
 *
 * @param {object} options
 * @param {(id: string, builder: any) => Promise<void>} options.build Builds a fetched set where it stands and resolves when it
 *   does; `builder` is what the set's `load()` resolved to.
 * @param {(id: string) => void} [options.unfetched] Told when a set's builder, or a needed set's, could not be fetched (and the
 *   asker was not another set): the set is asked for again the next time someone raises it.
 * @returns {{ declare: Function, fetch: (id: string) => void, raise: (id: string, quiet?: boolean) => Promise<boolean>,
 *   raiseWithin: (x: number, z: number) => Promise<boolean[]>, raiseNearest: (x: number, z: number) => void,
 *   settled: () => Promise<void>, stands: (id: string) => boolean, declared: () => { id: string, x: number, z: number, range: number }[] }}
 *   `declare(id, { x, z, range, load, needs })`; `fetch` starts a set's fetch (and its needs') without raising it, so that a
 *   fetch and a fade overlap; `raise` resolves true once the set stands (at once if it stood already or was never declared), false
 *   if it could not be fetched, and rejects if its builder failed (built again the next time someone raises it); `raiseWithin` raises every set whose reach holds (x, z);
 *   `settled()` resolves once every set being raised now stands or has failed (a curtain about to lift waits for it, so a set a
 *   visitor's approach began is finished in the dark rather than shown, its programs and pipelines first made, in view);
 *   `stands(id)`: it stands, or is no set here; `declared()`: those not yet raised.
 */
export function createLazySets({ build, unfetched: tellUnfetched = () => {} }) {
  const sets = new Map(), // id -> { x, z, range, load, needs, part }; a set leaves the map when it is raised
    rising = new Map(), // id -> the promise of a set being raised, until it stands
    unfetched = new Map(); // id -> a set whose builder could not be fetched, or failed: raised again only when someone asks

  function declare(id, { x, z, range, load, needs = [] }) {
    sets.set(id, { x, z, range, load, needs, part: null });
  }
  function fetch(id) {
    const set = sets.get(id) ?? unfetched.get(id);
    if (!set) return;
    for (const need of set.needs) fetch(need);
    if (!set.part) (set.part = set.load()).catch(() => {}); // a failure is raise's to tell
  }
  function raise(id, quiet = false) {
    const set = sets.get(id) ?? unfetched.get(id);
    if (set && !rising.has(id)) {
      fetch(id);
      unfetched.delete(id);
      const notFetched = () => {
        set.part = null; // asked again the next time
        unfetched.set(id, set);
        if (!quiet) tellUnfetched(id);
        return false;
      };
      const raised = Promise.all(set.needs.map(need => raise(need, true))).then(stood =>
        stood.every(Boolean) ? set.part.then(builder => build(id, builder).then(() => true), notFetched) : notFetched(),
      );
      rising.set(id, raised);
      raised.then(
        () => {
          sets.delete(id); // a second asker waits for the same build until it stands
          rising.delete(id);
        },
        // A builder that fails is the caller's to report. The set is no longer rising, or no other set would rise after it as a
        // visitor comes near; it is built again, with its builder fetched afresh, only when someone asks for it.
        () => {
          sets.delete(id);
          rising.delete(id);
          set.part = null;
          unfetched.set(id, set);
        },
      );
    }
    return rising.get(id) ?? Promise.resolve(true);
  }
  const stands = id => !sets.has(id) && !rising.has(id) && !unfetched.has(id);
  async function raiseWithin(x, z) {
    const due = [...sets]
      .map(([id, set]) => ({ id, d: Math.hypot(set.x - x, set.z - z), range: set.range }))
      .filter(({ d, range }) => d < range)
      .sort((a, b) => a.d - b.d)
      .map(({ id }) => id);
    // Prefetch every due module in parallel, then build one set at a time (nearest first) so frame budgets never stack.
    for (const id of due) fetch(id);
    const results = [];
    for (const id of due) results.push(await raise(id));
    return results;
  }
  function raiseNearest(x, z) {
    if (rising.size) return;
    let near = null,
      least = Infinity;
    for (const [id, set] of sets) {
      const d = Math.hypot(set.x - x, set.z - z);
      if (d < set.range && d < least) {
        least = d;
        near = id;
      }
    }
    if (near) raise(near);
  }
  const declared = () => [...sets].map(([id, { x, z, range }]) => ({ id, x, z, range }));
  // every set rising now, and any a rising set's own build asks for before it stands
  async function settled() {
    let waited = [];
    for (let now = [...rising.values()]; now.some(p => !waited.includes(p)); now = [...rising.values()]) {
      waited = now;
      await Promise.allSettled(now);
    }
  }

  return { declare, fetch, raise, raiseWithin, raiseNearest, settled, stands, declared };
}

/**
 * Creates a local-frame set builder helper anchored at `origin` in `space`: binds a seeded PRNG,
 * kit and optional rock geometry builders, a local ground sampler `Y(x, z)`, collider recording via
 * `block`, kit placement via `build`, and a `finish(group, enter)` finaliser that meshes static
 * geometry and registers colliders. Worker-safe.
 *
 * @param {object} options
 * @param {{ ground: (x: number, z: number) => number, group?: object }} options.space - Host space providing `ground(x, z)` and default `group`.
 * @param {{ x: number, z: number }} options.origin - Local frame world origin in metres.
 * @param {number} [options.seed=0] - Per-set seed offset added to `baseSeed`.
 * @param {number} [options.baseSeed=0] - World seed offset added before seeding `mulberry32`.
 * @param {() => number} [options.random] - Optional pre-seeded PRNG (defaults to `mulberry32(baseSeed + seed)`).
 * @param {() => object} [options.createKit] - Factory for the set's kit builders.
 * @param {(() => { ox?: number, oz?: number, p?: ArrayLike<number> }) | null} [options.createRock=null] - Optional factory for the set's rock geometry builder; receives `ox` and `oz` origin offsets.
 * @param {(kit: object, x: number, y: number, z: number, yaw: number, plain: boolean, parts: Function, rng: () => number) => void} [options.placeKit] - Places `parts` into `kit` at `(x, y, z)`.
 * @param {(kit: object, group: object) => void} [options.meshKit] - Meshes `kit` into `group` on `finish`.
 * @param {(kit: object, group: object, breathe: () => Promise<unknown>) => Promise<unknown>} [options.meshKitPaced] - The same over frames, for `finishPaced`; `meshKit` at once if not given.
 * @param {(rock: object, group: object) => void} [options.meshRock] - Meshes `rock` into `group` on `finish` when `rock.p.length > 0`.
 * @param {(space: object, solids: object[]) => void} [options.addSolids] - Registers collected colliders on `finish` when `enter` is true.
 * @param {object[]} [options.solid=[]] - Where its colliders go: a list of the caller's, for a set built over what another has begun.
 * @param {object[]} [options.decks=null] - The space's decks, for a set whose steps and floors carry a visitor; without it the set has no `floor`, and its
 *   builder lays them itself.
 * @returns {{
 *   O: { x: number, z: number },
 *   B: object,
 *   rock: object | null,
 *   rng: () => number,
 *   Y: (x: number, z: number) => number,
 *   block: (s: object) => number,
 *   floor?: (deck: object) => number,
 *   build: (parts: Function) => void,
 *   drawnBy: (chance: () => number) => object,
 *   solid: object[],
 *   finish: (group?: object, enter?: boolean) => void,
 *   finishPaced: (breathe: () => Promise<unknown>, group?: object, enter?: boolean) => Promise<void>,
 * }}
 *   `floor` lays a deck in `decks`, a step or a floor that carries a visitor, in the set's own metres as `block` takes a collider.
 *   `build` within a `build` draws in the same frame: what is told a set may stand rows on it (`raiseHouses`, `standThings`) while it is built.
 *   `drawnBy` gives the same set drawn by another chance: what is built with it neither moves what comes after nor is moved by what came before.
 *   `finishPaced` is `finish` for a set raised in a world that is being drawn: a breath (`createBreather`) between the kit's kinds, the rock
 *   and the colliders, where the whole set's meshes made at once would hold a frame.
 */
export function createSetFrame({
  space,
  origin,
  seed = 0,
  baseSeed = 0,
  random,
  createKit = () => ({}),
  createRock = null,
  placeKit = (kit, _x, _y, _z, _yaw, _plain, parts, rng) => parts(kit, rng),
  meshKit = () => {},
  meshKitPaced = async (kit, group) => meshKit(kit, group),
  meshRock = () => {},
  addSolids = () => {},
  solid = [],
  decks = null,
}) {
  const kit = createKit();
  const rock = createRock ? createRock() : null;
  const rng = random ?? mulberry32(baseSeed + seed);
  if (rock) {
    rock.ox = origin.x;
    rock.oz = origin.z;
  }
  const there = own => ({ ...own, x: origin.x + own.x, z: origin.z + own.z });
  let open = false; // while something is built, the kit stands at the origin already
  const buildBy = chance => parts => {
    if (open) return parts(kit, chance);
    open = true;
    try {
      placeKit(kit, origin.x, 0, origin.z, 0, false, parts, chance);
    } finally {
      open = false;
    }
  };
  const frame = {
    O: origin,
    B: kit,
    rock,
    rng,
    Y: (x, z) => space.ground(origin.x + x, origin.z + z),
    block: s => solid.push(there(s)),
    ...(decks && { floor: deck => decks.push(there(deck)) }),
    build: buildBy(rng),
    drawnBy: chance => ({ ...frame, rng: chance, build: buildBy(chance) }),
    solid,
    finish(group = space.group, enter = true) {
      meshKit(kit, group);
      if (rock?.p?.length) meshRock(rock, group);
      if (enter) addSolids(space, solid);
    },
    async finishPaced(breathe, group = space.group, enter = true) {
      await meshKitPaced(kit, group, breathe);
      await breathe();
      if (rock?.p?.length) meshRock(rock, group);
      await breathe();
      if (enter) addSolids(space, solid);
    },
  };
  return frame;
}

/**
 * Create a lightweight local-coordinate spot frame anchored at `origin + offset`: returns the world
 * origin `{ x0, z0 }`, a local ground sampler `Y(x, z)`, and a `make()` factory that allocates a
 * geometry builder shifted to `(x0, z0)`. Worker-safe.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - World ground elevation sampler `(x, z) => y` in metres.
 * @param {{ x: number, z: number }} options.origin - Reference place world origin `{ x, z }` in metres.
 * @param {[number, number]} [options.offset=[0, 0]] - Local east/south offset `[dx, dz]` from `origin` in metres.
 * @param {() => { ox: number, oz: number }} [options.createBuilder] - Builder factory called by `make()`.
 * @returns {{ x0: number, z0: number, make: () => { ox: number, oz: number }, Y: (x: number, z: number) => number }}
 */
export function createSpotFrame({ ground, origin, offset = [0, 0], createBuilder = () => ({ ox: 0, oz: 0 }) }) {
  const x0 = origin.x + offset[0];
  const z0 = origin.z + offset[1];
  const make = () => {
    const b = createBuilder();
    b.ox = x0;
    b.oz = z0;
    return b;
  };
  return { x0, z0, make, Y: (x, z) => ground(x0 + x, z0 + z) };
}

/**
 * Binds a scene-only group so it becomes visible only when its scene emits `[t, 'cue', cueId, showAction]` and hides
 * again on `[t, 'cue', cueId, hideAction]` or `'scene:end'`. By default only cues of exact length 4 toggle the set,
 * leaving longer cues targeted at child troops or props untouched. Worker-safe (accepts any group object with a
 * `visible` flag and an event subscription function).
 *
 * @param {object} options
 * @param {string} options.cueId - Cue target name (`step[2]`) that controls this set's visibility.
 * @param {{ visible: boolean }} options.group - Group or scene node whose `visible` flag is toggled.
 * @param {(event: string, listener: (payload?: any) => void) => void} options.on - Event subscription function (e.g. global `on` or space-scoped `onFor`).
 * @param {(step?: any) => void} [options.onShow] - Optional callback invoked after the set becomes visible.
 * @param {(step?: any) => void} [options.onHide] - Optional callback invoked after the set is hidden or the scene ends.
 * @param {string} [options.showAction='show'] - Cue verb (`step[3]`) that shows the set.
 * @param {string} [options.hideAction='hide'] - Cue verb (`step[3]`) that hides the set.
 * @param {number} [options.exactLength=4] - Required cue tuple length (0 disables the length check).
 * @returns {{ show: (step?: any) => void, hide: (step?: any) => void, ready: () => void }}
 */
export function bindSceneOnlySet({ cueId, group, on, onShow, onHide, showAction = 'show', hideAction = 'hide', exactLength = 4 }) {
  const show = step => {
    group.visible = true;
    onShow?.(step);
  };
  const hide = step => {
    group.visible = false;
    onHide?.(step);
  };
  on('scene:cue', step => {
    if (!step || step[2] !== cueId) return;
    if (exactLength && step.length !== exactLength) return;
    if (step[3] === showAction) show(step);
    else if (hideAction && step[3] === hideAction) hide(step);
  });
  on('scene:end', () => hide());
  return {
    show,
    hide,
    ready: () => {
      group.visible = false;
    },
  };
}

/**
 * Creates a hosted set descriptor `{ space, group, ready }` whose group is attached to `parent` (defaulting to
 * `land.group`) and kept hidden except while its scene plays ({@link bindSceneOnlySet}). Worker-safe.
 *
 * @param {object} options
 * @param {string} options.id - Set id and default cue id (`group.name` is set to this).
 * @param {{ id: string, group?: { add: Function }, ground: (x: number, z: number) => number, origin?: object, ticks?: Array<Function>, tops?: object[] }} options.land - Host land providing `id`, `ground`, and optional `group`, `origin` (what is placed without a place of its own counts from it), `ticks` and `tops`.
 * @param {{ add: Function }} [options.parent=options.land.group] - Parent container to add the created group to.
 * @param {(id: string) => { name?: string, visible: boolean }} options.createGroup - Factory that creates the set's group node.
 * @param {(event: string, listener: (payload?: any) => void) => void} options.on - Event subscription function.
 * @param {string} [options.cueId=options.id] - Cue target name (`step[2]`) if different from `id`.
 * @param {(step?: any) => void} [options.onShow] - Optional callback invoked when the set is shown.
 * @param {(step?: any) => void} [options.onHide] - Optional callback invoked when the set is hidden or the scene ends.
 * @param {number} [options.exactLength=4] - Required cue tuple length (0 disables the length check).
 * @returns {{ space: { id: string, group: object, ground: (x: number, z: number) => number, origin?: object, ticks?: Array<Function>, tops?: object[] }, group: object, ready: () => void }}
 */
export function createSceneOnlyHost({ id, land, parent = land.group, createGroup, on, cueId = id, onShow, onHide, exactLength = 4 }) {
  const group = createGroup(id);
  group.name = id;
  // hidden from the first: what its builder adds is drawn only once warmed and shown by its scene, never in a frame given
  // back while it is built (a program first used in such a frame waits there for the driver to link it, 80 ms and more)
  group.visible = false;
  parent.add(group);
  const { ready } = bindSceneOnlySet({ cueId, group, on, onShow, onHide, exactLength });
  const space = {
    id: land.id,
    group,
    ground: (x, z) => land.ground(x, z),
  };
  if (land.origin) space.origin = land.origin;
  if (land.ticks) space.ticks = land.ticks;
  if (land.tops) space.tops = land.tops; // its furniture's go into the land's, shown with `group` (geometry/props/furniture-tops.js)
  return { space, group, ready };
}
