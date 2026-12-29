/**
 * Buildings as solids a visitor can go into: the body of each, from the outline its builder set down or from its plan, and the
 * rule that tells a visitor who goes in on purpose from one who brushes along a wall, skims a roof or is set down beside it.
 * Worker-safe: imports nothing of Three.js or the DOM.
 *
 * ```js
 * const body = bodyOfPlan({ hx: 6, hz: 4, high: 5 }, 40, -20, 2); // twelve metres by eight, standing on ground at 2 m
 * ```
 *
 * @level whole
 * @need to go into a building by walking against its wall or its door
 * @module
 */
import { hullOf } from '../../math/plane/taut-line.js';

/** How a visitor goes into a building anywhere but by its door, unless a world says otherwise. */
export const WAY_IN = Object.freeze({
  near: 1.1, // metres from a wall within which a push into it counts
  straight: Math.cos((35 * Math.PI) / 180), // how squarely a push must point into the wall
  hold: 0.4, // seconds a push is held
  deep: 0.8, // metres through a wall or a roof that a flight goes before it is inside
  share: 0.35, // of a small body's half width or height, where that is less
  clear: 1.5, // metres a visitor must have been from a building since they came before it takes them in
  rearm: 6, // metres they must go from the one they came out of
});
const FEET_UNDER_TOP = 0.3, // metres: whoever stands this near a building's top stands on it
  OVER_ROOF = 0.6, // metres over standing height within which a flight can press on a roof
  OWN_STEP = 1.5, // times their speed that a visitor's own step can cover
  JITTER = 0.35, // metres a wall or a step can shift them besides
  FAINT = 0.3, // of full speed: a lighter push on a stick is no wish to go in
  LONGEST_FRAME = 0.1, // seconds one frame can add to a push
  DRUM_SIDES = 16;
const MIN_HEIGHT = 1.2, // metres: a lower outline marks a hatch or a rim in the ground
  MIN_HALF = 0.6; // metres: a thinner one marks only an opening

function halfWidthOf(line, planes) {
  let narrowest = Infinity;
  for (let i = 0; i < planes.length; i += 3) {
    let far = 0;
    for (const [x, z] of line) far = Math.max(far, planes[i + 2] - planes[i] * x - planes[i + 1] * z);
    narrowest = Math.min(narrowest, far);
  }
  return narrowest / 2;
}

function bodyOf(points, low, high) {
  const line = hullOf(points);
  if (line.length < 3) return null;
  const corners = new Float64Array(line.length * 2),
    planes = new Float64Array(line.length * 3); // each wall's outward x and z, and how far out along them it stands
  let x = 0,
    z = 0;
  line.forEach(([ax, az], i) => {
    const [bx, bz] = line[(i + 1) % line.length],
      length = Math.hypot(bx - ax, bz - az),
      nx = (bz - az) / length,
      nz = (ax - bx) / length;
    corners.set([ax, az], i * 2);
    planes.set([nx, nz, nx * ax + nz * az], i * 3);
    x += ax / line.length;
    z += az / line.length;
  });
  const radius = Math.max(...line.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  return { corners, planes, x, z, radius, half: halfWidthOf(line, planes), low, high, lift: 0 };
}

/**
 * The body a building's outline closes round: upright walls on its outermost corners, from its foot to its highest line.
 * @param {number[]} segments World positions, two points of three numbers to a segment (`geometry/meshes/outline-segments.js`).
 * @param {number} [foot=Infinity] The ground at its door, where that lies lower than the lowest line.
 * @returns {object | null} Null for an outline that is no solid: a hatch in the ground, a frame round an opening.
 */
export function bodyOfOutline(segments, foot = Infinity) {
  const points = [];
  let low = foot,
    high = -Infinity;
  for (let i = 0; i + 2 < segments.length; i += 3) {
    points.push([segments[i], segments[i + 2]]);
    low = Math.min(low, segments[i + 1]);
    high = Math.max(high, segments[i + 1]);
  }
  if (!(high - low >= MIN_HEIGHT)) return null;
  const body = bodyOf(points, low, high);
  return body && body.half >= MIN_HALF ? body : null;
}

/**
 * The body of a building told by its plan: a box, or a drum where it gives a radius.
 * @param {{ x?: number, z?: number, hx?: number, hz?: number, yaw?: number, r?: number, low?: number, high: number }} plan Its
 *   middle from the building's point, half its size along its own axes and its turn as a rectangle outline's
 *   (`geometry/meshes/outline-segments.js`), or its radius; and its foot and top over the ground.
 * @param {number} x The building's point.
 * @param {number} z
 * @param {number} ground
 * @returns {object}
 */
export function bodyOfPlan({ x: dx = 0, z: dz = 0, hx, hz, yaw = 0, r: radius, low = 0, high }, x, z, ground) {
  const points = [];
  if (radius)
    for (let i = 0; i < DRUM_SIDES; i++) {
      const turn = (i / DRUM_SIDES) * Math.PI * 2;
      points.push([x + dx + Math.cos(turn) * radius, z + dz + Math.sin(turn) * radius]);
    }
  else {
    const cosYaw = Math.cos(yaw),
      sinYaw = Math.sin(yaw);
    for (const [u, v] of [
      [-hx, -hz],
      [hx, -hz],
      [hx, hz],
      [-hx, hz],
    ])
      points.push([x + dx + u * cosYaw + v * sinYaw, z + dz - u * sinYaw + v * cosYaw]);
  }
  return bodyOf(points, ground + low, ground + high);
}

const toward = { x: 0, y: 0, z: 0, apart: Infinity };
// Which way is straight into a body's walls from a point, and how far off the nearest of them is, below nothing within them.
function lookIntoWalls(body, x, z) {
  const { corners, planes } = body;
  let out = -Infinity,
    side = 0;
  for (let i = 0; i < planes.length; i += 3) {
    const d = planes[i] * x + planes[i + 1] * z - planes[i + 2];
    if (d > out) {
      out = d;
      side = i;
    }
  }
  toward.y = 0;
  if (out <= 0) {
    toward.x = -planes[side];
    toward.z = -planes[side + 1];
    toward.apart = out;
    return;
  }
  toward.apart = Infinity;
  for (let i = 0; i < corners.length; i += 2) {
    const j = (i + 2) % corners.length,
      ax = corners[i],
      az = corners[i + 1],
      ex = corners[j] - ax,
      ez = corners[j + 1] - az,
      t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))),
      wx = ax + ex * t - x,
      wz = az + ez * t - z,
      apart = Math.hypot(wx, wz);
    if (apart >= toward.apart) continue;
    toward.apart = apart;
    toward.x = wx / apart;
    toward.z = wz / apart;
  }
}

// How far a point is from a body, over its roof as beside its walls; nothing within it.
function gapTo(body, x, y, z) {
  lookIntoWalls(body, x, z);
  return Math.max(0, toward.apart, y - body.high - body.lift, body.low + body.lift - y);
}

// Whether the way from one point to another goes through a body, `deep` metres and more within its walls and its roof.
function goesThrough(body, x0, y0, z0, x1, y1, z1, deep) {
  const { planes, lift } = body,
    top = body.high + lift - deep;
  let from = 0,
    to = 1;
  for (let i = -2; i < planes.length / 3; i++) {
    let before, beyond;
    if (i === -2) {
      before = y0 - top;
      beyond = y1 - top;
    } else if (i === -1) {
      before = body.low + lift - y0;
      beyond = body.low + lift - y1;
    } else {
      const nx = planes[i * 3],
        nz = planes[i * 3 + 1],
        d = planes[i * 3 + 2] - deep;
      before = nx * x0 + nz * z0 - d;
      beyond = nx * x1 + nz * z1 - d;
    }
    if (before > 0 && beyond > 0) return false;
    if (before > 0) from = Math.max(from, before / (before - beyond));
    else if (beyond > 0) to = Math.min(to, before / (before - beyond));
    if (from > to) return false;
  }
  return true;
}

/**
 * Watches a visitor's own movement for the moment they go into a building anywhere: pushing into a wall on foot, or flying through
 * a wall or a roof. Whoever is set down in or beside one (an arrival, a jump on a map, coming out of its door) is not taken in
 * until they have been clear of it.
 * @param {object} options
 * @param {{ x: number, y: number, z: number, vx: number, vy: number, vz: number }} options.player The visitor's eye.
 * @param {(out: { x: number, y: number, z: number }) => void} [options.wish] Writes the way they want to go, of length 1 at full
 *   speed (`createPlayer`'s `wish`). Without it, the way they are moving, which a wall that stops them hides.
 * @param {number} [options.eyeHeight=1.7]
 * @param {Partial<typeof WAY_IN>} [options.rule]
 * @returns {{ step: Function, rest: (now: number) => void, disarm: () => void, wentIn: (building: object, rearm?: number) => void }}
 *   - `step(buildings, land, now, flying)`: once a frame while the visitor is free to go in; the door they are taken to, or null.
 *     A building is `{ land, doors, armed, left, pushed }`, a door `{ x, y, z, open, bodies, rearm }`.
 *   - `rest(now)`: instead of a step while they are not (a panel is open).
 *   - `disarm()`: they are set down somewhere. `wentIn(building, rearm)`: they went in by its door.
 */
export function createWayIn({ player, wish, eyeHeight = 1.7, rule = {} }) {
  const { near, straight, hold, deep, share, clear, rearm } = { ...WAY_IN, ...rule },
    want = { x: 0, y: 0, z: 0 };
  let known = false,
    then = 0,
    lx = 0,
    ly = 0,
    lz = 0;

  function readWish() {
    if (wish) wish(want);
    else {
      want.x = player.vx;
      want.y = player.vy;
      want.z = player.vz;
    }
    const length = Math.hypot(want.x, want.y, want.z);
    if (length < FAINT) want.x = want.y = want.z = 0;
    else {
      want.x /= length;
      want.y /= length;
      want.z /= length;
    }
  }

  function pushes(body, flying) {
    const { x, y, z } = player,
      top = body.high + body.lift,
      foot = body.low + body.lift;
    lookIntoWalls(body, x, z);
    if (flying && y >= top) {
      if (toward.apart > 0 || y - top > eyeHeight + OVER_ROOF) return false;
      return -want.y >= straight;
    }
    if (toward.apart > near || y < foot || (!flying && y - eyeHeight > top - FEET_UNDER_TOP)) return false;
    return want.x * toward.x + want.z * toward.z >= straight;
  }

  function goneInto(building, flying, dt) {
    let pushed = false;
    for (let i = 0; i < building.doors.length; i++) {
      const { bodies } = building.doors[i];
      for (let j = 0; j < bodies.length; j++) {
        const body = bodies[j];
        if (flying) {
          const within = Math.min(deep, share * body.half, share * (body.high - body.low));
          if (goesThrough(body, lx, ly, lz, player.x, player.y, player.z, within)) return true;
        }
        pushed ||= pushes(body, flying);
      }
    }
    building.pushed = pushed ? building.pushed + dt : 0;
    return building.pushed >= hold;
  }

  // Whether a visitor has been far enough from a building for it to take them in; asked closely only where they are near it.
  function isArmed(building, moved) {
    const wait = Math.max(clear, building.left);
    let gap = Infinity,
      about = false;
    for (let i = 0; i < building.doors.length; i++) {
      const { bodies } = building.doors[i];
      for (let j = 0; j < bodies.length; j++) {
        const body = bodies[j],
          reach = body.radius + wait + moved,
          dx = player.x - body.x,
          dz = player.z - body.z;
        if (dx * dx + dz * dz > reach * reach) continue;
        about = true;
        if (!building.armed) gap = Math.min(gap, gapTo(body, player.x, player.y, player.z));
      }
    }
    if (!about || (!building.armed && gap > wait)) {
      building.armed = true;
      building.left = 0;
      building.pushed = 0;
    }
    return about && building.armed;
  }

  function nearestDoor(building) {
    let best = null;
    for (let i = 0; i < building.doors.length; i++) {
      const door = building.doors[i];
      if (door.open && (!best || apartFrom(door) < apartFrom(best))) best = door;
    }
    return best;
  }
  const apartFrom = door => Math.hypot(door.x - player.x, door.y + eyeHeight - player.y, door.z - player.z);

  function wentIn(building, distance = rearm) {
    building.armed = false;
    building.left = distance;
    building.pushed = 0;
  }

  function step(buildings, land, now, flying) {
    const dt = now - then,
      moved = Math.hypot(player.x - lx, player.z - lz),
      own = known && moved <= Math.hypot(player.vx, player.vz) * dt * OWN_STEP + JITTER;
    let taken = null;
    if (own) readWish();
    for (let i = 0; i < buildings.length; i++) {
      const building = buildings[i];
      if (building.land !== land) continue;
      const door = own ? nearestDoor(building) : null;
      if (!door) {
        building.armed = false;
        building.pushed = 0;
      } else if (isArmed(building, moved) && goneInto(building, flying, Math.min(dt, LONGEST_FRAME))) {
        wentIn(building, door.rearm); // of two that share their walls, neither takes them straight back
        if (!taken || apartFrom(door) < apartFrom(taken)) taken = door;
      }
    }
    known = !taken;
    then = now;
    lx = player.x;
    ly = player.y;
    lz = player.z;
    return taken;
  }

  return {
    step,
    wentIn,
    rest(now) {
      then = now;
    },
    disarm() {
      known = false;
    },
  };
}
