/**
 * Keeps what moves out of solids: a mountain, a tower, a floating mass that drifts and turns. A move is swept along its whole
 * way, so that no speed jumps through a face, and goes on along the face it meets. Among buildings (`motion/solids/solid-shell.js`) a
 * slow body comes as near as its own breadth, and so through a door; a fast one keeps further off.
 *
 * ```js
 * const solids = createKeepOut();
 * ```
 *
 * @level matter
 * @need a flying camera or a bird that does not go through towers and mountains
 * @module
 */

const HARD = 0.35, // the share of a body's clearance that is never given up; between it and the whole it is given back gently
  STRIDE = 0.45, // the longest step of a sweep, in clearances: short of what could cross a face unseen
  MOST_STEPS = 400, // of one sweep; what is left of a longer one is not gone
  ESCAPES = 80, // steps in which a body put down deep within a solid is brought out
  // Near a face that is known exactly:
  SLOW = 8, // metres a second along it up to which a body may be as near as `close`
  FAST = 46, // and from which it keeps the whole clearance
  APPROACH = 20, // a second: how much of the room left before the face a body may go in that time, so that it slows as it nears
  MOST_OF_ROOM = 0.7, // the share of that room gone in one move at most, however long the move
  SHORT_OF = 0.9, // of the way to the nearest face: no step among such faces is longer, so none can pass through one
  LEAST_STEP = 2e-3, // metres of a step off a face a body lies on
  BETTER = 1e-3, // metres a push must gain: between two walls it would only throw a body from one to the other
  SET_DOWN = 1, // metres from where the last sweep left it at which a body has been put somewhere else
  SQUARE = 48, // metres across a square of the ground by which what stands still is looked up
  WIDE = 16; // squares over which a solid, or a look, goes to all of them
const byAge = (a, b) => a.age - b.age,
  squareOf = (ix, iz) => (ix + 32768) * 65536 + iz + 32768;

/**
 * Makes a registry of solids. Distances are metres.
 *
 * A solid is `{ distance(x, y, z), bounds: { x, y, z, r }, grain }` in its own frame (`createSolidField`, `solidRound`,
 * `solidBox`), and may have
 * - `pose`: `{ position: { x, y, z }, quaternion: { x, y, z, w } }`, read at every sweep (a `THREE.Object3D` serves), for one
 *   that stands or moves elsewhere than where it was made;
 *   One without stays within the ball it had when it was added;
 * - `active()`: whether it stands now;
 * - `flightOnly`: true for one that only who flies is kept out of: walls and floors keep a walker already, on stairs cut into it;
 * - `exact`: true for one whose faces are known to the centimetre (`createSolidShell`): a slow body may come as near as `close`;
 * - `shutIn(x, y, z)`: the height of the roof over a point that is shut in there, -Infinity in the open: a body put down in a shut
 *   building, or round which one is raised, is set on its roof. Not asked of one that has a `pose`.
 */
export function createKeepOut() {
  const solids = [],
    near = [],
    local = { x: 0, y: 0, z: 0 },
    normal = { x: 0, y: 1, z: 0 },
    left = { x: NaN, y: NaN, z: NaN, solids: 0 }; // where the last sweep left the body, and how many solids had ever been added
  const all = [], // a record of each solid
    squares = new Map(), // of the ground: the records of what stands still over each
    everywhere = [], // of what moves, or is too wide for them
    found = []; // those of a look
  let looks = 0;
  let added = 0,
    amongExact = false; // whether one of those in `near` is known exactly

  function toLocal(solid, x, y, z) {
    const pose = solid.pose;
    if (!pose) {
      local.x = x;
      local.y = y;
      local.z = z;
      return;
    }
    const position = pose.position,
      turn = pose.quaternion,
      dx = x - position.x,
      dy = y - position.y,
      dz = z - position.z,
      // by the turn undone
      tx = 2 * (turn.z * dy - turn.y * dz),
      ty = 2 * (turn.x * dz - turn.z * dx),
      tz = 2 * (turn.y * dx - turn.x * dy);
    local.x = dx + turn.w * tx + turn.z * ty - turn.y * tz;
    local.y = dy + turn.w * ty + turn.x * tz - turn.z * tx;
    local.z = dz + turn.w * tz + turn.y * tx - turn.x * ty;
  }
  function distanceTo(solid, x, y, z) {
    toLocal(solid, x, y, z);
    return solid.distance(local.x, local.y, local.z);
  }
  // The squares of the ground that a ball is over; null for more than are worth it.
  function squaresUnder(x, z, r) {
    const [x0, x1, z0, z1] = [x - r, x + r, z - r, z + r].map(at => Math.floor(at / SQUARE));
    if (!((x1 - x0 + 1) * (z1 - z0 + 1) <= WIDE)) return null;
    const under = [];
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) under.push(squareOf(ix, iz));
    return under;
  }
  function lookThrough(records, x, y, z, reach, onFoot) {
    for (let i = 0; i < records.length; i++) {
      const record = records[i],
        { solid } = record;
      if (record.seen === looks) continue;
      record.seen = looks;
      if ((onFoot && solid.flightOnly) || (solid.active && !solid.active())) continue;
      toLocal(solid, x, y, z);
      const b = solid.bounds;
      if (Math.hypot(local.x - b.x, local.y - b.y, local.z - b.z) <= b.r + reach) found.push(record);
    }
  }
  // The solids within reach of a ball, into `near`, in the order they were added. A town has thousands: only those of the squares about it are asked.
  function gather(x, y, z, reach, onFoot = false) {
    near.length = found.length = 0;
    amongExact = false;
    looks++;
    const x0 = Math.floor((x - reach) / SQUARE),
      x1 = Math.floor((x + reach) / SQUARE),
      z0 = Math.floor((z - reach) / SQUARE),
      z1 = Math.floor((z + reach) / SQUARE);
    if (!((x1 - x0 + 1) * (z1 - z0 + 1) <= WIDE)) lookThrough(all, x, y, z, reach, onFoot);
    else {
      lookThrough(everywhere, x, y, z, reach, onFoot);
      for (let ix = x0; ix <= x1; ix++)
        for (let iz = z0; iz <= z1; iz++) {
          const here = squares.get(squareOf(ix, iz));
          if (here) lookThrough(here, x, y, z, reach, onFoot);
        }
      if (found.length > 1) found.sort(byAge);
    }
    for (let i = 0; i < found.length; i++) {
      near.push(found[i].solid);
      amongExact ||= found[i].solid.exact === true;
    }
    return near.length > 0;
  }
  let nearest = null;
  function nearDistance(x, y, z) {
    let best = Infinity;
    for (let i = 0; i < near.length; i++) {
      const d = distanceTo(near[i], x, y, z);
      if (d < best) {
        best = d;
        nearest = near[i];
      }
    }
    return best;
  }
  // The way out of the nearest solid, into `normal`: straight up where the distance has no slope.
  function wayOut(x, y, z) {
    const solid = nearest,
      grain = solid.grain,
      nx = distanceTo(solid, x + grain, y, z) - distanceTo(solid, x - grain, y, z),
      ny = distanceTo(solid, x, y + grain, z) - distanceTo(solid, x, y - grain, z),
      nz = distanceTo(solid, x, y, z + grain) - distanceTo(solid, x, y, z - grain),
      length = Math.hypot(nx, ny, nz);
    if (length < 1e-3 * grain) {
      normal.x = normal.z = 0;
      normal.y = 1;
      return;
    }
    normal.x = nx / length;
    normal.y = ny / length;
    normal.z = nz / length;
  }

  // Whether a body at (x, y, z) was put there, or something was raised since: then it may be shut in.
  const wasSetDown = (x, y, z) => left.solids !== added || !(Math.hypot(x - left.x, y - left.y, z - left.z) < SET_DOWN);
  // The height of the highest roof over a point among `near` that is shut in, -Infinity in the open.
  function roofOver(x, y, z) {
    let roof = -Infinity;
    for (let i = 0; i < near.length; i++) if (near[i].shutIn && !near[i].pose) roof = Math.max(roof, near[i].shutIn(x, y, z));
    return roof;
  }
  function leave(body, x, y, z) {
    body.x = left.x = x;
    body.y = left.y = y;
    body.z = left.z = z;
    left.solids = added;
  }
  // How far a body `d` metres from the nearest face may step, of the way it would go.
  const stepOf = (way, d) => (amongExact ? Math.min(way, Math.max(LEAST_STEP, d * SHORT_OF)) : way);
  // How near an exact face a body going along it at `speed` may be.
  function nearestAt(speed, close, clearance) {
    return close + (clearance - close) * Math.min(1, Math.max(0, (speed - SLOW) / (FAST - SLOW)));
  }

  return {
    /** Adds a solid; the function given takes it away again. */
    add(solid) {
      const { x, z, r } = solid.bounds,
        record = { solid, age: added++, seen: 0 },
        under = solid.pose ? null : squaresUnder(x, z, r),
        lists = [all];
      if (!under) lists.push(everywhere);
      else
        for (const square of under) {
          if (!squares.has(square)) squares.set(square, []);
          lists.push(squares.get(square));
        }
      solids.push(solid);
      for (const list of lists) list.push(record);
      return () => {
        if (!all.includes(record)) return;
        solids.splice(solids.indexOf(solid), 1);
        for (const list of lists) list.splice(list.indexOf(record), 1);
      };
    },
    /** The solids kept, to look through. */
    solids,
    /**
     * Metres from a point to the nearest solid's face, under 0 within one; Infinity where none is within `reach`. `onFoot` leaves
     * out those that keep out only who flies.
     */
    distance(x, y, z, reach = 0, onFoot = false) {
      return gather(x, y, z, reach, onFoot) ? nearDistance(x, y, z) : Infinity;
    },
    /**
     * The height of the roof over a point that is shut in by a solid, where a flyer put down there is set; -Infinity in the open.
     */
    roofOver: (x, y, z) => (gather(x, y, z, 0) ? roofOver(x, y, z) : -Infinity),
    /**
     * Brings a body on from where it was to where it now is (`body.x`, `y`, `z`), stopped by the faces between and carried
     * along them, `clearance` away. Its speed into a face (`body.vx`, `vy`, `vz`) is taken from it. A body that a solid has
     * drifted onto, or that set off nearer than the clearance, is eased away at `ease` metres a second; one within a solid is
     * brought out at once. To a face known exactly it may come as near as `close` when it goes slowly, and slows as it nears.
     * @returns {boolean} Whether a face was met.
     */
    sweep(body, fromX, fromY, fromZ, { clearance = 1, close = clearance * HARD, ease = 5, seconds = 1 / 60 } = {}) {
      const toX = body.x,
        toY = body.y,
        toZ = body.z;
      let restX = toX - fromX,
        restY = toY - fromY,
        restZ = toZ - fromZ,
        rest = Math.hypot(restX, restY, restZ);
      if (!gather(fromX, fromY, fromZ, rest + clearance)) {
        leave(body, toX, toY, toZ);
        return false;
      }
      if (wasSetDown(fromX, fromY, fromZ)) {
        const roof = roofOver(fromX, fromY, fromZ);
        if (roof > -Infinity) {
          body.vx = body.vy = body.vz = 0;
          leave(body, fromX, roof + clearance, fromZ);
          return true;
        }
      }
      let x = fromX,
        y = fromY,
        z = fromZ,
        met = false,
        give = ease * seconds; // how much of the clearance may still be given back in this move
      const ownHard = clearance * HARD;
      let hard = ownHard;
      for (let step = 0; step < MOST_STEPS; step++) {
        let distance = nearDistance(x, y, z);
        const exact = nearest.exact,
          kept = exact ? close : clearance;
        hard = exact ? close : ownHard;
        if (distance < clearance) {
          met = true;
          for (let i = 0; i < ESCAPES && distance < hard; i++) {
            wayOut(x, y, z);
            const out = stepOf(Math.max(hard - distance, nearest.grain * 0.5) + 1e-4, distance);
            x += normal.x * out;
            y += normal.y * out;
            z += normal.z * out;
            distance = nearDistance(x, y, z);
          }
          wayOut(x, y, z);
          const speed = body.vx * normal.x + body.vy * normal.y + body.vz * normal.z,
            along = Math.sqrt(Math.max(0, body.vx * body.vx + body.vy * body.vy + body.vz * body.vz - speed * speed)),
            hold = exact ? nearestAt(along, close, clearance) : clearance;
          if (distance < hold && give > 0) {
            const out = stepOf(Math.min(hold - distance, give), distance),
              outX = x + normal.x * out,
              outY = y + normal.y * out,
              outZ = z + normal.z * out;
            if (!exact || nearDistance(outX, outY, outZ) > distance + BETTER) {
              x = outX;
              y = outY;
              z = outZ;
              give -= out;
            }
          }
          // what of the way into the face is not gone: all of it, but before an exact face only what is more than the room left
          const room = exact ? Math.max(0, distance - hold) * Math.min(MOST_OF_ROOM, APPROACH * seconds) : 0,
            into = restX * normal.x + restY * normal.y + restZ * normal.z + room;
          if (into < 0) {
            restX -= into * normal.x;
            restY -= into * normal.y;
            restZ -= into * normal.z;
            rest = Math.hypot(restX, restY, restZ);
          }
          const tooFast = speed + room / seconds;
          if (tooFast < 0) {
            body.vx -= tooFast * normal.x;
            body.vy -= tooFast * normal.y;
            body.vz -= tooFast * normal.z;
          }
        }
        if (rest < 1e-6) break;
        const go = stepOf(Math.min(rest, Math.max(kept * STRIDE, (distance - kept) * 0.7)), distance),
          share = go / rest;
        x += restX * share;
        y += restY * share;
        z += restZ * share;
        restX -= restX * share;
        restY -= restY * share;
        restZ -= restZ * share;
        rest -= go;
      }
      // the last step may have ended nearer than the clearance that is never given up
      let distance = nearDistance(x, y, z);
      hard = nearest.exact ? close : ownHard;
      for (let i = 0; i < ESCAPES && distance < hard; i++) {
        met = true;
        wayOut(x, y, z);
        const out = stepOf(hard - distance + 1e-4, distance);
        x += normal.x * out;
        y += normal.y * out;
        z += normal.z * out;
        distance = nearDistance(x, y, z);
      }
      // a cleft too narrow to keep that much on both sides lets nobody in: the body stays where it was, if that was better
      if (distance < hard && nearDistance(fromX, fromY, fromZ) > distance) {
        x = fromX;
        y = fromY;
        z = fromZ;
      }
      leave(body, x, y, z);
      return met;
    },
  };
}
