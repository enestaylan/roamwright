/**
 * Keep terrain heights, raised decks and collision queries together for each space the player can enter.
 *
 * ```js
 * const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
 * spaces.space.ground(10, 20); // metres
 * ```
 *
 * @level world
 * @need ground to stand on, decks, walls and the edge of the world
 * @module
 */

import { cellKey } from '../../math/plane/cell-key.js';
import { rowsTop } from '../../math/land/row-height.js';
import { createCrowns } from './crowns.js';
import { createKeepOut } from './keep-out.js';

/**
 * Whether a space currently allows free flight. A space declares `flyable: true` for open-sky lands and
 * outdoor realms; an optional `canFly()` predicate lets multi-level spaces disable flight while the visitor
 * is underground or inside an enclosed sub-level. A room is not `flyable` (that is the open sky); one that can be flown in
 * under its own roof says `flyInside: true`, with its measured `air` (`measureRoomAir`). A cut that is crawled through is not flown.
 *
 * @param {{ flyable?: boolean, flyInside?: boolean, crawl?: object, canFly?: () => boolean } | null | undefined} space
 * @param {{x: number, y: number, z: number}} [position] Eye position for a takeoff beneath a local roof.
 * @returns {boolean}
 */
export function isFlyableSpace(space, position) {
  if (!space?.flyable && (!space?.flyInside || space.crawl)) return false;
  if (position && space.flyable && space.roofHeight) {
    const roof = space.roofHeight(position.x, position.z);
    if (Number.isFinite(roof) && position.y < space.ground(position.x, position.z) + roof) return false;
  }
  return typeof space.canFly === 'function' ? Boolean(space.canFly()) : true;
}

/**
 * Whether a visitor set down here belongs in the air: they are high over the land (on a roof, a cliff-top hold, an island in
 * the sky), where one step on foot is a fall, and the space can be flown in.
 *
 * @param {object} space Active space.
 * @param {{x: number, y: number, z: number}} position Eye position.
 * @param {number} eye Eye height over the feet, metres.
 * @param {number} [high=4] Metres of the feet over the land or the water from which it counts as high.
 * @param {{ground: Function}} [overhead] The registry's raised surfaces, for one who may also stand on a roof or a deck under them.
 * @returns {boolean}
 */
export function belongsInAir(space, position, eye, high = 4, overhead = null) {
  if (!isFlyableSpace(space, position)) return false;
  const raised = overhead ? overhead.ground(position.x, position.z, position.y - eye) : -Infinity,
    land = Math.max(space.ground(position.x, position.z), space.water ? space.waterLevel : -Infinity, raised);
  return position.y - eye - land > high;
}

/**
 * Horizontal flight bounds of a space (`cx`, `cz`, `bx`, `bz`, and square `span`), taking `space.flight`
 * when declared and falling back to the space's walking bounds plus `flightMargin`.
 *
 * @param {object} space Space descriptor (`cx`, `cz`, `bx`, `bz`, `bound`, `flight`).
 * @param {number} [flightMargin=0] Margin added around walking bounds when `space.flight` omits `bx`/`bz`.
 * @param {object} [out] Optional scratch object written in place.
 * @returns {{ cx: number, cz: number, bx: number, bz: number, span: number }}
 */
export function spaceFlightExtent(space, flightMargin = 0, out = {}) {
  const flight = space?.flight;
  if (space?.flyInside) flightMargin = 0; // out of a room there is no flying
  const cx = flight?.cx ?? space?.cx ?? 0;
  const cz = flight?.cz ?? space?.cz ?? 0;
  const bx = flight?.bx ?? (space?.bx ?? space?.bound ?? Infinity) + flightMargin;
  const bz = flight?.bz ?? (space?.bz ?? space?.bound ?? Infinity) + flightMargin;
  out.cx = cx;
  out.cz = cz;
  out.bx = bx;
  out.bz = bz;
  out.span = Math.max(bx, bz) * 2;
  return out;
}

/**
 * Resolves a space's flight speed, horizontal bounds and floor sampler into `out` with no allocations.
 * When `space.flight.speed` is set it governs cruise speed even on flyable spaces so compact outdoor
 * realms fly smoothly without overshooting; open lands without `flight.speed` use `fly` and `flyFast`.
 *
 * @param {object} space Space descriptor.
 * @param {object} [defaults] Player motion defaults (`fly`, `flyFast`, `flyBounded`, `flyBoundedFast`, `flyRoom`, `flyRoomFast`,
 *   `flightMargin`, `flightBoost`).
 * @param {object} [out] Optional scratch record written in place.
 * @returns {{ cx: number, cz: number, bx: number, bz: number, span: number, speed: number, fastSpeed: number, ground: (x: number, z: number) => number }}
 */
export function resolveFlightEnvelope(space, defaults = {}, out = {}) {
  const {
    fly = 10,
    flyFast = 20,
    flyBounded = fly,
    flyBoundedFast = flyFast,
    flyRoom = 3,
    flyRoomFast = 6,
    flightMargin = 0,
    flightBoost = 2,
  } = defaults;
  spaceFlightExtent(space, flightMargin, out);
  const flight = space?.flight;
  if (flight?.speed !== undefined) {
    out.speed = flight.speed;
    out.fastSpeed = flight.speed * flightBoost;
  } else if (space?.flyInside) {
    out.speed = flyRoom;
    out.fastSpeed = flyRoomFast;
  } else if (space?.flyable) {
    out.speed = fly;
    out.fastSpeed = flyFast;
  } else {
    out.speed = flyBounded;
    out.fastSpeed = flyBoundedFast;
  }
  out.ground = flight?.ground ?? space?.ground ?? (() => 0);
  return out;
}

/**
 * Resolves the maximum eye height a flyer may reach at `(x, z)` above `floor`.
 * Flyable spaces rise to `flightCeiling` (or `floor + flightHeadroom` over high terrain) unless
 * `space.flight.ceiling` sets an explicit physical lid (such as an underwater surface). A flyable space's
 * `space.flight.relief(x, z)`, the highest ground near `(x, z)` (`createReliefField` in `motion/solids/flight-relief.js`), lifts
 * the ceiling to `flightHeadroom` over that ground's eye height, so a flyer down in a gorge can rise clear of its walls. Any finite
 * local roof (`space.flightRoom` with `space.ceiling(x, z)`) caps the eye height beneath that roof.
 *
 * @param {object} space Space descriptor.
 * @param {number} floor Minimum eye height at `(x, z)` (ground/water/overhead + `eye`).
 * @param {number} eye Eye height above feet in metres.
 * @param {number} x World X coordinate.
 * @param {number} z World Z coordinate.
 * @param {object} [defaults] Ceiling defaults (`flightCeiling`, `flightHeadroom`).
 * @returns {number}
 */
export function resolveFlightCeiling(space, floor, eye, x, z, defaults = {}) {
  const { flightCeiling = Infinity, flightHeadroom = 50 } = defaults;
  const flight = space?.flight;
  let ceiling = space?.flyable
    ? flight?.ceiling !== undefined
      ? Math.max(floor, flight.ceiling)
      : Math.max(flightCeiling, floor + flightHeadroom, flight?.relief ? flight.relief(x, z) + eye + flightHeadroom : -Infinity)
    : Math.max(floor, flight?.ceiling ?? floor + flightHeadroom);
  if (space?.flightRoom !== undefined && typeof space.ceiling === 'function') {
    const roof = space.ceiling(x, z);
    if (Number.isFinite(roof)) ceiling = Math.min(ceiling, Math.max(floor, floor - eye + roof - space.flightRoom));
  }
  return ceiling;
}

/**
 * Highest rotated rectangular deck at a point. k is rise per unit of local z. One with `rows` (rows of points,
 * geometry/land/earth-decks.js) is the surface those are drawn as, y over it, and nothing where they do not reach.
 *
 * @param {object[]} list The decks.
 * @param {number} x Metres.
 * @returns {number} Its height, metres; `-Infinity` where there is none.
 */
export function deckTop(list, x, z) {
  let best = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const deck = list[i],
      dx = x - deck.x,
      dz = z - deck.z,
      lx = dx * deck.c - dz * deck.s,
      lz = dx * deck.s + dz * deck.c;
    if (Math.abs(lx) <= deck.hx && Math.abs(lz) <= deck.hz) {
      const y = deck.rows ? deck.y + rowsTop(deck.rows, x, z) : deck.k ? deck.y + lz * deck.k : deck.y;
      if (y > best) best = y;
    }
  }
  return best;
}

const turns = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4];

/**
 * Create an independent registry around a root space with an id and optional
 * terrain height function. Other spaces supply their own ground and collider grid.
 * maxRadius is the largest querying body's radius, in the same units as the grid.
 *
 * @param {object} definition The root space: its `id` and, if it has one, its `ground(x, z)`.
 * @param {object} [options]
 * @param {number} [options.deckCellSize=32] The side of a cell decks are filed in, metres.
 * @param {number} [options.colliderCellSize=16] And of one what stops a walker is filed in.
 */
export function createSpaces(definition, { deckCellSize = 32, colliderCellSize = 16, maxRadius = 1 } = {}) {
  if (!(Number.isFinite(deckCellSize) && deckCellSize > 0 && Number.isFinite(colliderCellSize) && colliderCellSize > 0))
    throw new RangeError('Grid cells must have finite positive dimensions');
  if (!(Number.isFinite(maxRadius) && maxRadius >= 0)) throw new RangeError('maxRadius must be finite and nonnegative');
  const decks = [],
    deckGrid = new Map(),
    built = new Set(),
    hit = { x: 0, z: 0 };
  let indexedDecks = -1,
    terrain = definition.ground ?? (() => 0);

  function setTerrain(heightAt) {
    terrain = heightAt;
  }
  // Length changes are observed automatically. Call this after editing a deck in place.
  function invalidateDecks() {
    indexedDecks = -1;
  }
  function deckHeight(x, z) {
    if (indexedDecks !== decks.length) {
      deckGrid.clear();
      indexedDecks = decks.length;
      for (const deck of decks) {
        const reach = Math.hypot(deck.hx, deck.hz);
        for (let i = Math.floor((deck.x - reach) / deckCellSize); i <= Math.floor((deck.x + reach) / deckCellSize); i++)
          for (let j = Math.floor((deck.z - reach) / deckCellSize); j <= Math.floor((deck.z + reach) / deckCellSize); j++) {
            const key = cellKey(i, j);
            let list = deckGrid.get(key);
            if (!list) deckGrid.set(key, (list = []));
            list.push(deck);
          }
      }
    }
    const list = deckGrid.get(cellKey(Math.floor(x / deckCellSize), Math.floor(z / deckCellSize)));
    return list ? deckTop(list, x, z) : -Infinity;
  }
  const onDeck = (x, z) => deckHeight(x, z) !== -Infinity;
  const worldSpace = {
    tops: [], // where its furniture has its tops (furniture-tops.js)
    cx: 0,
    cz: 0,
    bound: Infinity,
    ...definition,
    colliders: definition.colliders ?? 0,
    grid: definition.grid ?? new Map(),
    ground(x, z) {
      const height = terrain(x, z);
      return decks.length ? Math.max(height, deckHeight(x, z)) : height;
    },
  };
  let space = worldSpace;
  const spaces = Object.assign(Object.create(null), { [worldSpace.id]: worldSpace });
  function useSpace(next) {
    space = next;
  }
  const isBuilt = id => built.has(id);
  function markBuilt(id) {
    built.add(id);
  }
  // A released space can be built afresh on its next visit; its descriptor is removed by the owner.
  function markUnbuilt(id) {
    built.delete(id);
  }
  const overheads = [];
  const crowns = createCrowns(); // the trees of the root space, which an eye keeps out of (motion/solids/crowns.js)
  const solids = createKeepOut(); // what nobody flies or walks into (motion/solids/keep-out.js)
  const overhead = {
    ground(x, z, limit) {
      let best = -Infinity;
      for (let i = 0; i < overheads.length; i++) {
        const g = overheads[i].ground;
        if (!g) continue;
        const y = g(x, z, limit);
        if (y > best) best = y;
      }
      return best;
    },
    wall(x, z, nx, nz, feet) {
      for (let i = 0; i < overheads.length; i++) {
        const w = overheads[i].wall;
        if (w && w(x, z, nx, nz, feet)) return true;
      }
      return false;
    },
    // Moves a walker of this radius, their feet at this height, out of what stands in their way on that storey; the place goes into `hit`.
    push(x, z, feet, radius) {
      let moved = false;
      for (let i = 0; i < overheads.length; i++) {
        const p = overheads[i].push;
        if (!p || !p(x, z, feet, radius, hit)) continue;
        x = hit.x;
        z = hit.z;
        moved = true;
      }
      return moved;
    },
  };
  function addOverhead({ ground = null, wall = null, push = null }) {
    const entry = { ground, wall, push };
    overheads.push(entry);
    return () => removeOverhead(entry);
  }
  function removeOverhead(entry) {
    const index = overheads.indexOf(entry);
    if (index >= 0) overheads.splice(index, 1);
  }
  function clearOverheads() {
    overheads.length = 0;
  }
  // File the obstacle in every cell a querying body's centre could occupy.
  function addCollider(target, obstacle) {
    target.colliders = (target.colliders ?? 0) + 1;
    const reach = (obstacle.r !== undefined ? obstacle.r : Math.hypot(obstacle.hx, obstacle.hz)) + maxRadius;
    const x0 = Math.floor((obstacle.x - reach) / colliderCellSize),
      x1 = Math.floor((obstacle.x + reach) / colliderCellSize),
      z0 = Math.floor((obstacle.z - reach) / colliderCellSize),
      z1 = Math.floor((obstacle.z + reach) / colliderCellSize);
    for (let ix = x0; ix <= x1; ix++)
      for (let iz = z0; iz <= z1; iz++) {
        const key = cellKey(ix, iz);
        let list = target.grid.get(key);
        if (!list) target.grid.set(key, (list = []));
        list.push(obstacle);
      }
  }
  const addBox = (target, x, z, hx, hz, angle = 0) => addCollider(target, { x, z, hx, hz, c: Math.cos(angle), s: Math.sin(angle) });
  const addCircle = (target, x, z, r) => addCollider(target, { x, z, r });
  // What cannot be walked through: boxes { x, z, hx, hz, rot } and circles { x, z, r }.
  function addSolids(target, solids) {
    for (const { x, z, r, hx, hz, rot } of solids)
      if (r) addCircle(target, x, z, r);
      else addBox(target, x, z, hx, hz, rot || 0);
  }
  // Enters a space of its own in the registry, walked within `bx`, `bz` of its origin unless it says otherwise. Its `tops` are
  // its furniture's (furniture-tops.js).
  function addSpace({ solid = [], ...definition }) {
    const { id, origin, bx, bz } = definition,
      made = { round: false, water: false, grid: new Map(), tops: [], bound: Math.max(bx, bz), cx: origin.x, cz: origin.z, ...definition };
    spaces[id] = made;
    addSolids(made, solid);
    return made;
  }
  // The solids of a space walked on more than one level (a ship's decks, a city and the cavern beneath it), where what bars the
  // way on one is open on another: `levels` is { name: solids }, and the function given makes one level's the space's.
  function levelColliders(target, levels) {
    const grids = {};
    for (const name in levels) {
      const holder = { grid: new Map() };
      addSolids(holder, levels[name]);
      grids[name] = holder.grid;
    }
    let current = null;
    return name => {
      if (name === current) return;
      current = name;
      target.grid = grids[name];
      target.colliders = (target.colliders ?? 0) + 1; // who placed people by them knows to look again
    };
  }
  // Broad-phase candidates in all intersecting cells, in insertion order within each cell.
  function collidersOver(target, x0, z0, x1, z1) {
    const found = new Set();
    for (let ix = Math.floor(x0 / colliderCellSize); ix <= Math.floor(x1 / colliderCellSize); ix++)
      for (let iz = Math.floor(z0 / colliderCellSize); iz <= Math.floor(z1 / colliderCellSize); iz++)
        for (const obstacle of target.grid.get(cellKey(ix, iz)) ?? []) found.add(obstacle);
    return [...found];
  }
  function colliderGrid(list) {
    const holder = { grid: new Map() };
    for (const obstacle of list) addCollider(holder, obstacle);
    return holder.grid;
  }
  // Two passes allow a push away from one wall to meet an adjacent face. A resolved
  // point is written into this instance's hit record so a frame needs no allocation.
  function collideIn(grid, x, z, radius) {
    if (!grid) return false;
    let moved = false;
    for (let pass = 0; pass < 2; pass++) {
      const list = grid.get(cellKey(Math.floor(x / colliderCellSize), Math.floor(z / colliderCellSize)));
      if (!list) break;
      let any = false;
      for (let i = 0; i < list.length; i++) {
        const collider = list[i],
          dx = x - collider.x,
          dz = z - collider.z;
        if (collider.r !== undefined) {
          const distance = Math.hypot(dx, dz),
            clearance = collider.r + radius;
          if (distance < clearance && distance > 1e-4) {
            x = collider.x + (dx / distance) * clearance;
            z = collider.z + (dz / distance) * clearance;
            any = true;
          }
        } else {
          let lx = dx * collider.c - dz * collider.s,
            lz = dx * collider.s + dz * collider.c;
          const px = collider.hx + radius - Math.abs(lx),
            pz = collider.hz + radius - Math.abs(lz);
          if (px > 0 && pz > 0) {
            if (px < pz) lx = (lx < 0 ? -1 : 1) * (collider.hx + radius);
            else lz = (lz < 0 ? -1 : 1) * (collider.hz + radius);
            x = collider.x + lx * collider.c + lz * collider.s;
            z = collider.z - lx * collider.s + lz * collider.c;
            any = true;
          }
        }
      }
      if (!any) break;
      moved = true;
    }
    hit.x = x;
    hit.z = z;
    return moved;
  }
  const collide = (x, z, r) => collideIn(space.grid, x, z, r);
  // Try offsets on alternating sides of the desired heading. A body already
  // inside a solid is free to move out along its desired heading.
  function steer(x, z, want, step, radius, lean = 1) {
    if (collide(x, z, radius)) return want;
    for (let i = 0; i < turns.length; i++) {
      const heading = want + turns[i] * lean;
      if (!collide(x + Math.sin(heading) * step, z + Math.cos(heading) * step, radius)) return heading;
    }
    return undefined;
  }
  return {
    worldSpace,
    spaces,
    get space() {
      return space;
    },
    useSpace,
    isBuilt,
    markBuilt,
    markUnbuilt,
    decks,
    deckHeight,
    onDeck,
    invalidateDecks,
    setTerrain,
    overhead,
    overheads,
    solids,
    crowns,
    addOverhead,
    removeOverhead,
    clearOverheads,
    hit,
    addBox,
    addCircle,
    addCollider,
    addSolids,
    addSpace,
    levelColliders,
    collidersOver,
    colliderGrid,
    collide,
    collideIn,
    steer,
  };
}
