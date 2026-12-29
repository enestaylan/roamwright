/**
 * The floors, walls, stairs and furniture of a building of several storeys, for whoever walks or flies through it: each an upright prism over a
 * convex outline. A walker stands on the highest floor under them, goes up what is no higher than a step and is pushed out of all that stands in
 * their way between foot and head; a flyer is kept out of everything, and comes through whatever door a walker does. Pure arithmetic.
 *
 * ```js
 * const field = createPrismField([
 *   { points: [[0, 0], [0, 8], [6, 8], [6, 0]], y0: 2.7, y1: 3, floor: true }, // an upper floor
 *   { points: [[0, 0], [0, 0.2], [6, 0.2], [6, 0]], y0: 3, y1: 5.7 }, // the wall along its edge
 * ]);
 * const takeAway = spaces.addOverhead(field); // walkers
 * spaces.solids.add(field); // flyers
 * ```
 *
 * @level part
 * @need a building of several storeys that one walks and flies through, held by its own floors, walls and doors
 * @module
 */

const SQUARE = 4, // metres of a square of the ground the prisms are filed in
  REACH = 6, // metres beyond which a prism is only said to be far
  STEP = 0.4, // the highest step a walker goes up
  TALL = 1.75, // the room a walker needs over their feet
  PASSES = 4; // pushes away from one wall may meet another

// A prism as numbers: its sides as `[x, z, out x, out z]` in a row, so that a distance needs no square root while it is inside.
function filed({ points, y0, y1, floor = false, stands = null }) {
  const sides = new Float64Array(points.length * 5);
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  points.forEach(([x, z], i) => {
    const [nextX, nextZ] = points[(i + 1) % points.length],
      long = Math.hypot(nextX - x, nextZ - z) || 1e-9;
    sides.set([x, z, (nextX - x) / long, (nextZ - z) / long, long], i * 5);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  });
  return { sides, y0, y1, floor, stands, x0, x1, z0, z1 };
}

const near = { x: 0, z: 0 }; // the way out of the prism last asked about

// Metres from a point of the plan to a convex outline, under 0 within it; the way out of it goes into `near`.
function planDistance(sides, x, z) {
  let inside = -Infinity,
    best = Infinity,
    wayX = 0,
    wayZ = 0;
  for (let i = 0; i < sides.length; i += 5) {
    const dx = x - sides[i],
      dz = z - sides[i + 1],
      ux = sides[i + 2],
      uz = sides[i + 3],
      // the way out of a side lies to the right of who walks round the outline (`polygon.js`)
      out = -dx * uz + dz * ux,
      along = Math.max(0, Math.min(sides[i + 4], dx * ux + dz * uz));
    if (out > inside) {
      inside = out;
      if (best === Infinity) {
        wayX = -uz;
        wayZ = ux;
      }
    }
    if (out <= 0) continue;
    const ox = dx - ux * along,
      oz = dz - uz * along,
      far = Math.hypot(ox, oz);
    if (far >= best) continue;
    best = far;
    wayX = far > 1e-6 ? ox / far : -uz;
    wayZ = far > 1e-6 ? oz / far : ux;
  }
  near.x = wayX;
  near.z = wayZ;
  return best === Infinity ? inside : best;
}

/**
 * Files prisms so that a frame may ask about them.
 *
 * @param {{ points: number[][], y0: number, y1: number, floor?: boolean, stands?: () => boolean }[]} prisms Each one's convex outline, `[x, z]` points counter-clockwise
 *   seen from above, and the heights of its foot and top, metres; `floor`, that one may stand on it; `stands` says whether it is there now, for a gate.
 * @returns {{ ground: (x: number, z: number, limit: number) => number, push: (x: number, z: number, feet: number, radius: number, hit: { x: number, z: number }) => boolean,
 *   clear: (x: number, z: number, feet: number, radius: number) => boolean, distance: (x: number, y: number, z: number) => number, bounds: object, grain: number, exact: boolean,
 *   flightOnly: boolean }} `ground` and `push` as `spaces.addOverhead` takes them, `clear` whether a walker has room at a point; the rest a solid for `createKeepOut`.
 */
export function createPrismField(prisms) {
  if (!prisms.length) throw new RangeError('A field needs at least one prism');
  const all = prisms.map(filed),
    span = (key, pick) => all.reduce((sum, prism) => pick(sum, prism[key]), pick === Math.min ? Infinity : -Infinity),
    [x0, x1] = [span('x0', Math.min), span('x1', Math.max)],
    [z0, z1] = [span('z0', Math.min), span('z1', Math.max)],
    [y0, y1] = [span('y0', Math.min), span('y1', Math.max)],
    across = Math.floor((x1 - x0) / SQUARE) + 1,
    down = Math.floor((z1 - z0) / SQUARE) + 1,
    squares = Array.from({ length: across * down }, () => []);
  for (const prism of all)
    for (let k = Math.floor((prism.z0 - z0) / SQUARE); k <= Math.floor((prism.z1 - z0) / SQUARE); k++)
      for (let i = Math.floor((prism.x0 - x0) / SQUARE); i <= Math.floor((prism.x1 - x0) / SQUARE); i++)
        squares[k * across + i].push(prism);
  const isThere = prism => prism.stands === null || prism.stands();

  // Pushes a circle at (hit.x, hit.z) out of what stands between a walker's feet and head; whether anything did.
  function pushed(feet, radius, hit) {
    const i0 = Math.max(0, Math.floor((hit.x - radius - x0) / SQUARE)),
      i1 = Math.min(across - 1, Math.floor((hit.x + radius - x0) / SQUARE)),
      k0 = Math.max(0, Math.floor((hit.z - radius - z0) / SQUARE)),
      k1 = Math.min(down - 1, Math.floor((hit.z + radius - z0) / SQUARE));
    let any = false;
    for (let k = k0; k <= k1; k++)
      for (let i = i0; i <= i1; i++) {
        const square = squares[k * across + i];
        for (let n = 0; n < square.length; n++) {
          const prism = square[n];
          if (prism.y1 <= feet + STEP || prism.y0 >= feet + TALL) continue;
          if (hit.x < prism.x0 - radius || hit.x > prism.x1 + radius || hit.z < prism.z0 - radius || hit.z > prism.z1 + radius) continue;
          if (!isThere(prism)) continue;
          const far = planDistance(prism.sides, hit.x, hit.z);
          if (far >= radius - 1e-6) continue;
          hit.x += near.x * (radius - far);
          hit.z += near.z * (radius - far);
          any = true;
        }
      }
    return any;
  }
  // Metres to the nearest of a square's prisms, or `best` where none is nearer.
  function nearestOf(square, x, y, z, best) {
    for (let n = 0; n < square.length; n++) {
      const prism = square[n],
        over = Math.max(prism.y0 - y, y - prism.y1);
      // what is no nearer than what was found needs no reckoning
      if (over >= best || prism.x0 - x >= best || x - prism.x1 >= best || prism.z0 - z >= best || z - prism.z1 >= best) continue;
      if (!isThere(prism)) continue;
      const far = planDistance(prism.sides, x, z),
        away = far > 0 && over > 0 ? Math.hypot(far, over) : Math.max(far, over);
      if (away < best) best = away;
    }
    return best;
  }
  const trial = { x: 0, z: 0 };

  return {
    ground(x, z, limit) {
      const i = Math.floor((x - x0) / SQUARE),
        k = Math.floor((z - z0) / SQUARE);
      if (i < 0 || k < 0 || i >= across || k >= down) return -Infinity;
      const square = squares[k * across + i];
      let top = -Infinity;
      for (let n = 0; n < square.length; n++) {
        const prism = square[n];
        if (!prism.floor || prism.y1 > limit || prism.y1 <= top) continue;
        if (x < prism.x0 || x > prism.x1 || z < prism.z0 || z > prism.z1 || planDistance(prism.sides, x, z) > 0.001) continue;
        top = prism.y1;
      }
      return top;
    },
    push(x, z, feet, radius, hit) {
      hit.x = x;
      hit.z = z;
      let any = false;
      for (let pass = 0; pass < PASSES && pushed(feet, radius, hit); pass++) any = true;
      return any;
    },
    clear(x, z, feet, radius) {
      trial.x = x;
      trial.z = z;
      return !pushed(feet, radius, trial);
    },
    distance(x, y, z) {
      const own = [Math.floor((x - x0) / SQUARE), Math.floor((z - z0) / SQUARE)],
        left = Math.max(0, Math.floor((x - REACH - x0) / SQUARE)),
        right = Math.min(across - 1, Math.floor((x + REACH - x0) / SQUARE)),
        front = Math.max(0, Math.floor((z - REACH - z0) / SQUARE)),
        rear = Math.min(down - 1, Math.floor((z + REACH - z0) / SQUARE)),
        isWithin = own[0] >= left && own[0] <= right && own[1] >= front && own[1] <= rear;
      // where one is first: what is near leaves little to look for in the squares round it
      let best = isWithin ? nearestOf(squares[own[1] * across + own[0]], x, y, z, REACH) : REACH;
      for (let k = front; k <= rear; k++) {
        const down0 = z0 + k * SQUARE,
          farDown = Math.max(down0 - z, z - down0 - SQUARE, 0);
        if (farDown >= best) continue;
        for (let i = left; i <= right; i++) {
          const across0 = x0 + i * SQUARE;
          if (isWithin && i === own[0] && k === own[1]) continue;
          if (Math.max(across0 - x, x - across0 - SQUARE) >= best) continue;
          best = nearestOf(squares[k * across + i], x, y, z, best);
        }
      }
      return best;
    },
    bounds: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 },
    ...{ grain: 0.02, exact: true, flightOnly: true },
  };
}
