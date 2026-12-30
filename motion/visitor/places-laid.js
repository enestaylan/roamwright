/**
 * Where something people rest at is still to come: the chairs of a terrace, a counter, the furniture of a room. Whoever sits, leans or queues there is drawn only
 * once it stands, and both come into view as one, over half a second. A world has one of these (`world.comers.places`); whatever lays things for people tells it,
 * and a crowd asks it, so that a world itself need say nothing.
 *
 * ```js
 * const places = createPlacesLaid(),
 *   terrace = places.wait({ x: 4, z: 9, radius: 6 });
 * places.shareAt(4, 0, 8); // 0: nobody is drawn sitting there yet
 * terrace.come(places.slot()); // the chairs stand
 * places.follow(1); // once a frame
 * places.shareAt(4, 0, 8); // 1
 * ```
 *
 * @level part
 * @need nobody ever seen sitting on a chair that is not there yet
 * @module
 */

const CELL = 8, // metres: what waits is kept by squares, for a crowd asks in every frame
  SECONDS = 0.5, // to come into view
  SLOTS = 4, // so many things may come at once by a share of their own: each is a copy of the materials
  WHOLE = Object.freeze({ value: 1 }),
  NOTHING = Object.freeze({ value: 0 });

const cellOf = metres => Math.floor(metres / CELL),
  keyOf = (i, k) => i * 65536 + k;

/** @returns {{ changes: number, wait: Function, keep: Function, free: Function, slot: () => ({ value: number } | null), shareAt: (x: number, y: number, z: number) => number, follow: (seconds: number) => void }}
 *   - `wait({ x, z, radius, holds })`: something is still to be laid within that round; `holds(x, y, z)` says of a point in it whether it belongs to it, or, as a
 *     number, how much of it is there already. It returns `come(share)`, once it stands: at once, or by a `slot`; the promise is kept when it is there whole;
 *     `again()`, when it is let go and will have to be laid anew; and `drop()`.
 *   - `keep({ x, z, radius, holds })`: a house, which stays and says by `holds` of each point how much of the furniture there is seen, 0 to 1; `come(share)` has a
 *     share grow, `changed()` tells that something was let go. `changes` counts all this: whoever asked needs not ask again until it is another number.
 *   - `slot()`: a share from 0 to 1 for what comes and for those at it alike, null where too many come at once.
 *   - `shareAt`: how much is to be seen of whoever rests there. `follow`: once a frame. */
export function createPlacesLaid() {
  const cells = new Map(), // by square, what is not wholly there
    slots = Array.from({ length: SLOTS }, () => ({ value: 0 })),
    taken = new Set(),
    coming = new Map(); // by share, whom to tell when it is whole

  function squaresOf({ x, z, radius }) {
    const keys = [];
    for (let i = cellOf(x - radius); i <= cellOf(x + radius); i++)
      for (let k = cellOf(z - radius); k <= cellOf(z + radius); k++) keys.push(keyOf(i, k));
    return keys;
  }
  let changes = 0; // how many times something was laid or let go
  // `coming` shares grow; whoever waits for one is told when it is whole
  const whole = share =>
    share &&
    new Promise(done => {
      coming.set(share, done);
      changes++;
    });
  // Kept in the squares it touches while anything of it is not there.
  function keeperOf(entry) {
    const keys = squaresOf(entry);
    let isKept = false;
    return is => {
      if (is === isKept) return;
      isKept = is;
      changes++;
      for (const key of keys) {
        if (!cells.has(key)) cells.set(key, new Set());
        const cell = cells.get(key);
        if (is) cell.add(entry);
        else if (cell.delete(entry) && !cell.size) cells.delete(key);
      }
    };
  }
  const changed = () => void changes++;
  return {
    get changes() {
      return changes;
    },
    wait({ x, z, radius, holds = () => true }) {
      const entry = { x, z, radius, holds, share: NOTHING },
        keep = keeperOf(entry);
      keep(true);
      return {
        async come(share = null) {
          const own = share ?? WHOLE;
          entry.share = own;
          changed();
          await whole(share);
          if (entry.share === own) keep(false);
        },
        again() {
          entry.share = NOTHING;
          changed();
          keep(true);
        },
        drop: () => keep(false),
      };
    },
    keep({ x, z, radius, holds }) {
      const keep = keeperOf({ x, z, radius, holds, share: WHOLE });
      keep(true);
      return {
        async come(share = null) {
          changed();
          await whole(share);
        },
        ...{ changed, drop: () => keep(false) },
      };
    },
    shares: slots,
    slot() {
      const share = slots.find(each => !taken.has(each)) ?? null;
      if (!share) return null;
      taken.add(share);
      share.value = 0;
      return share;
    },
    /** Gives a slot back whose things have their own materials again. */
    free: share => void taken.delete(share),
    shareAt(x, y, z) {
      const cell = cells.get(keyOf(cellOf(x), cellOf(z)));
      if (!cell) return 1;
      let least = 1;
      for (const entry of cell) {
        if (Math.hypot(x - entry.x, z - entry.z) > entry.radius) continue;
        const held = entry.holds(x, y, z);
        if (typeof held === 'number') least = Math.min(least, held);
        else if (held) least = Math.min(least, entry.share.value);
      }
      return least;
    },
    follow(seconds) {
      for (const [share, done] of coming) {
        share.value = Math.min(1, share.value + seconds / SECONDS);
        if (share.value < 1) continue;
        changes++;
        coming.delete(share);
        done();
      }
    },
  };
}

/**
 * Says of a point whether it is by one of these things, for `holds`: a chair, a counter, a stand.
 *
 * @param {{ x: number, y?: number, z: number }[]} things Where they stand. @param {number} [by=1.5] Metres to whoever rests at one.
 * @returns {(x: number, y: number, z: number) => boolean}
 */
export function byThings(things, by = 1.5) {
  const high = 2.5; // metres up or down: another storey's
  return (x, y, z) =>
    things.some(thing => Math.hypot(x - thing.x, z - thing.z) < by && (thing.y === undefined || Math.abs(y - thing.y) < high));
}
