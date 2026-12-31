/**
 * What a world holds only while somebody is near it: each thing is made as the visitor comes near or is about to, stands before it is within its reach, and is let go again behind their
 * back, from the page and from the card. How much a world holds then depends on where one is in it, and not on how large it is.
 *
 * ```js
 * const comers = createWorldComers(),
 *   letGo = () => {}, // disposes of what was made
 *   shed = { x: 40, y: 0, z: 0, radius: 28, reach: () => 260 }, // seen from 260 m
 *   sheds = comers.add([{ ...shed, make: async () => new THREE.Group(), stand: group => ({ show: isShown => (group.visible = isShown), letGo }) }]);
 * comers.follow(1 / 60, new THREE.Vector3()); // each frame, `createWorld` does it for `world.comers`
 * await comers.readyBefore({ x: 900, z: -1200 }); // before somebody is set down there
 * sheds.drop();
 * ```
 *
 * @level part
 * @need a world of any size held by what is near alone, which nobody sees come or go
 * @module
 */
import { pageShare } from '../../runtime/frames/frame-share.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';
import { createForesight } from './foresight.js';
import { createPlacesLaid } from './places-laid.js';

const READY = 1.15, // times its reach within which a thing is made, round the eye and round where it will be in a moment,
  EARLY = 70, //   and at least so many metres before it: a worker takes a moment
  LET_GO = 1.6, // times its reach at which it is let go,
  KEPT = 120, //   and at least so many metres past it: whoever turns about at an edge finds it still
  ORDERED = 4, // in the making at once, the most urgent first: whoever turns back does not wait for those they left,
  SPARE = 3, // milliseconds of a frame for what has come,
  SPARE_AWAITED = 7, //   and while somebody waits for it
  ABOUT = 25, // metres round the place one is set down at where all stands before that, and beyond them what lies before the eye:
  WIDE = Math.PI / 3, //   so far to each side of where it looks. The rest is made at once after, before anybody has turned round
  AFTER = 1000, // milliseconds after all else stands for which one waits for what is `readyFor` them, before a house,
  LONGEST = 60000, //   and within it, where nobody may find bare walls, only so long that something broken does not keep them for ever
  CLOSE = 60, // metres within which it is waited for however long that takes, and beyond them only
  PATIENCE = 1200, //   for so many milliseconds: a worker may be seconds deep in other work, and what comes far off is small
  RESTED = 45, // metres within which what people rest at is made before all else, unless it says how many (`awaited`),
  FIRST = 1e5, //   as if it were so much nearer
  PASSED = 6, // full frames in a row after which something is stood all the same
  HELD = 5; // seconds a place somebody is set down at is kept ready for them

const KEEPERS = new WeakMap(); // by the group whose things they keep

/**
 * Says who keeps what is near in a world, for all that is ever stood in this group: `createWorld` does it for a world's own.
 * @param {object} group The world's group (`Object3D`).
 * @param {ReturnType<typeof createWorldComers>} comers
 */
export const keepWith = (group, comers) => void KEEPERS.set(group, comers);

/**
 * Who keeps what is near where something stands: whatever builds for a world asks it of the group it builds into, and so the world has to say nothing.
 * @param {object | null} group A group of the world (`Object3D`), however deep.
 * @returns {ReturnType<typeof createWorldComers> | null} Null outside a world.
 */
export function comersOf(group) {
  for (let at = group; at; at = at.parent) if (KEEPERS.has(at)) return KEEPERS.get(at);
  return null;
}

/**
 * @typedef {object} WorldComer
 * @property {number} x The middle of the ball it stands in. @property {number} y @property {number} z @property {number} radius
 * @property {() => number} reach How far the eye is from that ball where it is seen no more, metres.
 * @property {(isAwaited: boolean) => unknown | Promise<unknown>} make What it is made of, which somebody may already wait for. A worker makes it wherever that is more than a millisecond or two.
 * @property {number} [many] How much of its owner's own measure it is, told again by `near`: by it an owner foresees what is still to come.
 * @property {number} [awaited] Metres within which somebody who is set down somewhere waits for it: its reach unless given. For what gives them, it is made before all else within them.
 * @property {boolean} [isWithin] Whether it is only for what is seen within a house: whoever is set down before it waits a second at most for it, as for what is `readyFor` them.
 * @property {(at: { x: number, y?: number, z: number }) => boolean} [contains] Whether a place lies within that house. Whoever is set down there waits until all is there that they see of it.
 * @property {boolean} [stays] Whether it is kept once it stands, however far off the eye goes.
 * @property {(x: number, y: number, z: number) => boolean} [holds] Of what people rest at: whether whoever rests at a point does so at this. They are drawn once it stands (places-laid.js).
 * @property {(made: unknown, isShown: boolean, place: object | null, isAwaited: boolean) => { show: (isShown: boolean) => void, letGo: () => void } | null} stand Stands it in the world; null while there is no room for it, and it is asked again. `comes` in what it
 *   returns: it tells `places` itself when it stands; `stand` is given its `place` for that. `ready`, a promise in what it returns, is kept once it is drawn, where that is some frames later;
 *   `readyFor(at)`, asked while somebody waits to be set down there, `look` being the way from it that they will look, says whether what they see within is there too, and goes on with it: that is waited for, a second at most by whoever stands outside;
 *   `isAwaited` says that somebody waits for it who sees none of it yet, so it need not come little by little.
 */
/**
 * @param {object} [o]
 * @param {<T>(ask: () => T) => T} [o.hurry] Has what is asked for within it done before all else: the `hurry` of the pool that makes it.
 * @returns {{ places: ReturnType<typeof createPlacesLaid>, add: (rows: WorldComer[]) => { near: () => { x: number, y: number, z: number, radius: number, many?: number, stands: boolean }[], drop: () => void },
 *   follow: (seconds: number, eye: { x: number, y: number, z: number }) => void, near: () => object[], makeSome: (until?: number) => boolean, isWithin: (at: { x: number, y?: number, z: number }) => boolean,
 *   readyBefore: (at: { x: number, y?: number, z: number, look?: { x: number, z: number } }) => Promise<void> | null, foresee: (at: { x: number, y?: number, z: number }) => void }} `add` takes more of them, and gives those of them that are within their reach and how to be rid of all; `near` gives those of everybody: whoever
 *   does not stand (`stands`) is late;
 *   `follow` looks what is due and makes some of it; `makeSome` works until the clock says so, true once nothing near is lacking; `readyBefore` has all made that is seen from a place, and what lies behind whoever
 *   will `look` that way right after it; null where it is; `isWithin` says whether a place lies in one of the houses; `foresee` begins with a place somebody may go to in a moment.
 */
export function createWorldComers({ hurry = ask => ask() } = {}) {
  const foresight = createForesight(),
    places = createPlacesLaid(),
    all = new Set();
  let lacking = [],
    ordered = 0,
    passed = 0, // frames in a row that had no time left for what lacks
    goal = null; // where somebody is about to be set down, and how long that has stood ready
  const awayFrom = ({ x, y, z, radius }, at) => Math.hypot(x - at.x, y - (at.y ?? y), z - at.z) - radius,
    isWanted = (away, reach) => away < Math.max(reach * READY, reach + EARLY),
    isLacking = thing => !thing.standing || thing.standing === thing.coming,
    isNearGoal = thing => awayFrom(thing, goal) < Math.min(thing.reach(), thing.awaited ?? Infinity);
  function isSeenFromGoal(thing) {
    if (!isNearGoal(thing) || (thing.isWithin && !goal.look)) return false; // (who looks nowhere yet looks into no house)
    if (!goal.look || awayFrom(thing, goal) < ABOUT) return true;
    const [x, z] = [thing.x - goal.x, thing.z - goal.z],
      aside = Math.abs(Math.atan2(x * goal.look.z - z * goal.look.x, x * goal.look.x + z * goal.look.z));
    return aside - Math.asin(Math.min(1, thing.radius / Math.hypot(x, z))) < WIDE;
  }
  const nearOf = things =>
    [...things]
      .filter(({ away, reach }) => away < reach())
      .map(({ x, y, z, radius, many, standing }) => ({ x, y, z, radius, many, stands: !!standing }));
  function letGo(thing) {
    if (thing.standing) thing.place?.again();
    thing.standing?.letGo();
    Object.assign(thing, { standing: null, made: null, hasCome: false });
  }
  // Asked for before all else the workers have to do: a few small jobs at a time, and each of them is soon in view, while a town's houses may lie seconds deep in their queue.
  function order(thing, isAwaited) {
    const made = hurry(() => thing.make(isAwaited));
    if (typeof made?.then !== 'function') {
      Object.assign(thing, { made, hasCome: true });
      return;
    }
    thing.isOrdered = true;
    ordered++;
    made
      .then(
        parts => all.has(thing) && Object.assign(thing, { made: parts, hasCome: true }),
        () => {}, // (it is asked for again)
      )
      .then(() => {
        thing.isOrdered = false;
        ordered--;
      });
  }
  // Orders it, or stands what has come; whether it stands now.
  function bringOn(thing, isAwaited = false) {
    if (!thing.hasCome && !thing.isOrdered && (isAwaited || ordered < ORDERED)) order(thing, isAwaited);
    if (!thing.hasCome) return false;
    thing.standing = thing.stand(thing.made, thing.away < thing.reach(), thing.place, isAwaited);
    if (thing.standing) {
      thing.made = null;
      if (!thing.standing.comes) void thing.place?.come();
      const { standing } = thing;
      if (standing.ready) {
        thing.coming = standing;
        const hasCome = () => thing.coming === standing && (thing.coming = null);
        standing.ready.then(hasCome, hasCome);
      }
    }
    return !!thing.standing;
  }
  // (every one of them is asked, so that all go on with it)
  const unreadyFor = place => [...all].filter(({ standing }) => standing?.readyFor && !standing.readyFor(place));
  async function bringTo(place) {
    const began = performance.now(),
      isHeldFor = thing => !place.look || last - began < PATIENCE || awayFrom(thing, place) < CLOSE;
    let last = began,
      stood = Infinity,
      spare = SPARE_AWAITED;
    while (goal === place) {
      const due = [...all]
        .filter(thing => isLacking(thing) && isSeenFromGoal(thing) && isHeldFor(thing))
        .sort((a, b) => awayFrom(a, place) - awayFrom(b, place));
      const unready = unreadyFor(place),
        isReady = !unready.length && !due.length,
        isWithin = last - began < LONGEST && [...due, ...unready].some(thing => thing.contains?.(place));
      if (isWithin || due.some(thing => !thing.isWithin)) stood = Infinity;
      else {
        stood = Math.min(stood, last);
        if (isReady || last - stood > AFTER) return;
      }
      const until = performance.now() + spare;
      for (const thing of due) {
        if (!thing.standing) bringOn(thing, true);
        if (performance.now() > until) break;
      }
      await nextFrameOrTurn();
      const now = performance.now();
      spare = Math.max(SPARE_AWAITED, (now - last) / 4); // (a slow device has fewer frames to do it in)
      last = now;
    }
  }
  function lookAt(thing, eye, soon) {
    const reach = thing.reach();
    thing.away = awayFrom(thing, eye);
    let soonest = thing.away;
    // while somebody waits, what lies behind them there does not hold up what they will see
    if (goal && (goal.isReady || thing.standing || isSeenFromGoal(thing))) soonest = Math.min(soonest, awayFrom(thing, goal));
    for (const [x, y, z] of soon) soonest = Math.min(soonest, awayFrom(thing, { x, y, z }));
    if (thing.standing) {
      if (!thing.stays && soonest > Math.max(reach * LET_GO, reach + KEPT)) letGo(thing);
      else thing.standing.show(thing.away < reach);
    } else if (isWanted(soonest, reach)) {
      // What somebody sits or stands at near by, and a house's porch, goes before all that only fills the view, however deep within its reach that is
      thing.urgent = soonest < (thing.awaited ?? (thing.place ? RESTED : 0)) ? soonest - FIRST : soonest - reach;
      lacking.push(thing);
    } else if (thing.hasCome) letGo(thing); // (nobody came)
  }
  function makeSome(until = Infinity) {
    for (const thing of lacking) {
      if (!thing.standing) bringOn(thing, !!goal && isNearGoal(thing));
      if (performance.now() > until) break;
    }
    return lacking.every(({ standing }) => standing);
  }
  return {
    places,
    makeSome,
    near: () => nearOf(all),
    follow(seconds, eye) {
      places.follow(seconds);
      const soon = foresight.follow(seconds, eye);
      lacking = [];
      for (const thing of all) lookAt(thing, eye, soon);
      lacking.sort((a, b) => a.urgent - b.urgent);
      if (goal?.isReady && (goal.held += seconds) > HELD) goal = null;
      const began = performance.now(),
        isDue = lacking.length > 0 && lacking[0].urgent < -FIRST / 2,
        most = pageShare.left(SPARE);
      passed = most > 0 || !lacking.length ? 0 : passed + 1;
      // (where every frame is full already, they come nevertheless)
      if (lacking.length && (most > 0 || passed > (isDue ? 1 : PASSED))) {
        passed = 0;
        makeSome(began + most);
      }
      pageShare.took(performance.now() - began);
    },
    add(rows) {
      const own = rows.map(row => ({
        ...row,
        standing: null,
        coming: null, // what stands and is not drawn yet
        made: null,
        hasCome: false,
        isOrdered: false,
        away: Infinity,
        urgent: 0,
        place: row.holds ? places.wait(row) : null,
      }));
      for (const thing of own) all.add(thing);
      return {
        near: () => nearOf(own),
        drop() {
          for (const thing of own) {
            all.delete(thing);
            letGo(thing);
            thing.place?.drop();
          }
        },
      };
    },
    isWithin: at => [...all].some(thing => thing.contains?.(at)),
    foresee({ x, y, z }) {
      if (!goal || goal.isReady) goal = { x, y, z, look: null, held: 0, isReady: true };
    },
    readyBefore(at) {
      const look = at.look && { x: at.look.x - at.x, y: (at.look.y ?? NaN) - at.y || 0, z: at.look.z - at.z },
        place = (goal = { x: at.x, y: at.y, z: at.z, look, held: 0, isReady: false });
      if (![...all].some(thing => isLacking(thing) && isSeenFromGoal(thing)) && !unreadyFor(place).length) {
        place.isReady = true;
        return null;
      }
      return bringTo(place).then(() => void (place.isReady = true));
    },
  };
}
