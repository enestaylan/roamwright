/**
 * What a program can see of how a world's people and doors go, without an eye: each function here is given to `page.evaluate` and stands by itself.
 * `sample-world.mjs` runs them after something of a world was changed.
 * @module
 */

/**
 * Who of a world's people walks on the spot: their legs go, and they stay where they are.
 *
 * @param {{ seconds: number }} how Seconds looked at.
 * @returns {Promise<string[]>} Where each of them is, `x, z`.
 */
export async function heldWalkers({ seconds }) {
  const LEAST = 0.2, // metres a second from which legs are seen to go
    MOVED = 0.06, // metres in a second under which nobody has
    SMOOTH = 10, // pictures in a second: on a page that draws fewer, time itself goes slowly and nobody gets far
    rest = ms => new Promise(comes => setTimeout(comes, ms)),
    // (each crowd by itself: one far off sleeps, and nobody of it walks)
    crowds = (window.world.people?.movers ?? []).map(mover => (mover.figures ?? []).filter(figure => Number.isFinite(figure.ax))),
    figures = [...new Set(crowds.flat())],
    crowdOf = new Map(crowds.flatMap((crowd, n) => crowd.map(figure => [figure, n]))),
    went = figures.map(() => 0),
    awake = new Set();
  let was = figures.map(({ ax, az }) => [ax, az]);
  let drawn = 0,
    asks = requestAnimationFrame(function count() {
      drawn++;
      asks = requestAnimationFrame(count);
    });
  // a second on a page that stutters says nothing of anybody: another in its place, twice as many in all at most
  for (let second = 0, left = seconds * 2; second < seconds && left > 0; left--) {
    const legs = figures.map(() => true);
    drawn = 0;
    for (let part = 0; part < 5; part++) {
      await rest(200);
      // A treadmill moves under the runner for the duration of the exercise.
      figures.forEach(({ out, speed, onBelt }, n) => (legs[n] &&= out === 1 && speed > LEAST && !onBelt));
    }
    if (drawn >= SMOOTH) {
      second++;
      figures.forEach((figure, n) => {
        const gone = Math.hypot(figure.ax - was[n][0], figure.az - was[n][1]);
        if (gone > 0) awake.add(crowdOf.get(figure));
        if (legs[n] && gone < MOVED) went[n]++;
      });
    }
    was = figures.map(({ ax, az }) => [ax, az]);
  }
  cancelAnimationFrame(asks);
  return figures
    .filter((figure, n) => went[n] === seconds && awake.has(crowdOf.get(figure)))
    .map(({ ax, az }) => `${ax.toFixed(1)}, ${az.toFixed(1)}`);
}

/**
 * Flies at a few doors of the houses one can enter, as a visitor does who holds one key, and says which let nobody in.
 *
 * @param {{ many: number, seed: number }} how How many doors, and what picks them.
 * @returns {Promise<string[]>} The house and place of each door that stayed shut.
 */
export async function doorsFlownAt({ many, seed }) {
  const { premises, visitor } = window.world,
    { player } = visitor,
    WITHIN = 6000, // milliseconds
    doors = (premises?.buildings ?? []).flatMap(({ building: { name, at, turn, y, doors: own } }) => {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      return own
        .filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)
        .map(door => ({
          house: name,
          high: door.high,
          wide: door.wide,
          x: at[0] + door.x * cos + door.z * sin,
          z: at[1] - door.x * sin + door.z * cos,
          y: y + door.y,
          nx: door.nx * cos + door.nz * sin,
          nz: door.nz * cos - door.nx * sin,
        }));
    }),
    shut = [],
    key = type => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyW', key: 'w', bubbles: true }));
  visitor.begin(true);
  try {
    key('keydown');
    for (let n = 0, at = seed; n < many && doors.length; n++) {
      at = (at * 48271 + 11) % 2147483647;
      const [door] = doors.splice(at % doors.length, 1);
      // The outward normal may point into another room. Start just outside the sill, clear of the lintel.
      const reach = 1.2;
      Object.assign(player, {
        x: door.x + door.nx * reach,
        y: door.y + Math.min(1.7, door.high - 0.4),
        z: door.z + door.nz * reach,
        vx: 0,
        vy: 0,
        vz: 0,
        pitch: 0,
        yaw: Math.atan2(door.nx, door.nz),
      });
      const began = performance.now();
      let isIn = false;
      while (!isIn && performance.now() - began < WITHIN) {
        await new Promise(requestAnimationFrame);
        const x = player.x - door.x,
          z = player.z - door.z;
        if (Math.abs(x * door.nz - z * door.nx) > door.wide / 2 || player.y < door.y || player.y > door.y + door.high) break;
        isIn = x * door.nx + z * door.nz < -0.8;
      }
      if (!isIn) shut.push(`${door.house} (${door.x.toFixed(1)}, ${door.z.toFixed(1)})`);
    }
  } finally {
    key('keyup');
    visitor.end();
  }
  return shut;
}

/**
 * Lay a sample at the world's own view or between two views, clear of buildings and water. Only interpolated ground views seek a gap in the planting.
 * @param {object} view The named view or an interpolated spot.
 * @param {string} view.name Name for reporting a timeout.
 * @param {string} [view.place] Which place to prepare, including its skyline.
 * @param {number[]} view.eye Camera position in metres.
 * @param {number[]} view.look Target in metres.
 * @param {number} [view.level] Height in metres from which both elevations are measured.
 * @param {number} [view.hour] Local hour.
 * @param {number} [view.fov] Vertical angle in degrees.
 * @param {number} view.usual Default vertical angle in degrees.
 * @param {number[][]} [view.banks] Nearby dry positions in metres for an interpolated spot.
 * @param {number} view.within Milliseconds allowed to prepare the view.
 * @returns {Promise<void>} Resolves when the camera is in place.
 */
export async function standForSample(view) {
  const { name, place, eye, look, level, hour, fov, usual, banks, within } = view,
    { camera, ground, sky, views, spaces } = window.world,
    stand = views.standAt({ eye, look, level }), // as the world itself lays its views, over the sea where there is one
    overWater = ([x, y, z]) => {
      // a flat bed well below the nearest view on dry land is a river's or a sea's: the eye stands over the water, as high as that bank
      const bed = ground(x, z),
        isFlat = [-6, 6].every(d => Math.abs(ground(x + d, z) - bed) < 0.01 && Math.abs(ground(x, z + d) - bed) < 0.01),
        bank = isFlat ? banks.map(([bx, bz]) => ground(bx, bz)).find(height => height > bed + 1) : undefined;
      return [x, bank === undefined ? y : y - bed + bank, z];
    },
    outOfHouses = ([x, y, z]) => {
      // a shut house is hollow: the eye goes out of it towards the nearest view, and stands on the ground there
      const [bx, bz] = banks[0],
        away = Math.hypot(bx - x, bz - z),
        over = y - ground(x, z);
      for (let went = 0; went < away; went += 2) {
        const [px, pz] = [x + ((bx - x) * went) / away, z + ((bz - z) * went) / away],
          py = ground(px, pz) + over;
        if (!(spaces?.solids?.distance(px, py, pz) < 1.5)) return [px, py, pz];
      }
      return [bx, ground(bx, bz) + over, bz];
    };
  const [lx, ly, lz] = stand.look;
  async function groundSpot(origin) {
    const { addresses, land } = window.world,
      { blocks = [] } = (await land?.told) ?? {},
      [ox, oy, oz] = origin,
      height = oy - ground(ox, oz),
      step = 0.6, // metres: closer than the diameter of the smallest gap a sight line needs
      room = 1.5;
    function clear(x, y, z) {
      const dx = lx - x,
        dz = lz - z,
        distance = Math.hypot(dx, dz);
      // Close leaves obscure the lens even when a trunk or a shrub has no solid.
      for (let n = 0; n <= 5; n++) {
        const gone = n * step;
        if (gone > distance) break;
        const share = gone / (distance || 1),
          px = x + dx * share,
          pz = z + dz * share,
          py = y + (ly - y) * share;
        if (
          spaces?.solids?.distance(px, py, pz) < (n ? step : room) ||
          addresses?.isFree(px, pz, n ? step : 2.6, gone) === false ||
          blocks.some(b => (b.x - px) ** 2 + (b.z - pz) ** 2 < (b.r + step) ** 2)
        )
          return false;
      }
      return true;
    }
    if (clear(...origin)) return origin;
    // Stay in the same patch and keep looking at the same place.
    for (let radius = 2; radius <= 12; radius += 2) {
      for (let side = 0; side < 8; side++) {
        const angle = (side * Math.PI) / 4,
          x = ox + radius * Math.cos(angle),
          z = oz + radius * Math.sin(angle);
        const at = overWater([x, ground(x, z) + height, z]);
        if (clear(...at)) return at;
      }
    }
    throw new Error(`${name}: no clear ground within 12 m`);
  }
  let at = stand.eye;
  if (banks) {
    at = overWater(outOfHouses(at));
    if (eye[1] <= 3) at = await groundSpot(at);
  }
  const [x, y, z] = at;
  // A lookout needs its distant land and linked materials even when the ground here is ready.
  const ready = window.world.readyBefore?.({ x, y, z, place, look: { x: lx, y: ly, z: lz } });
  if (ready) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${name} did not stand within ${within} ms`)), within);
    });
    try {
      await Promise.race([ready, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
  if (hour !== undefined) sky.setHour(hour);
  camera.fov = fov ?? usual;
  camera.updateProjectionMatrix();
  camera.position.set(...at);
  camera.lookAt(...stand.look);
}

/**
 * A passer-by can cross the lens while the sample watches the walkers. Wait at the original eye without moving anyone.
 * @param {{within: number}} how Milliseconds to wait for a clear frame.
 * @returns {Promise<boolean>} False if the view stayed blocked.
 */
export async function clearSample({ within }) {
  const { camera, people, nearby } = window.world,
    lens = camera.position,
    end = performance.now() + within,
    close = (x, y, z, high) => Math.hypot(x - lens.x, z - lens.z) < 0.9 && y <= lens.y && lens.y <= y + high;
  function blocked() {
    for (const crowd of nearby ?? []) for (const { x, y, z, high } of crowd.list) if (close(x, y, z, high)) return true;
    // Those standing still are absent from the renderer’s list of nearby walkers.
    for (const mover of people?.movers ?? [])
      for (const person of mover.figures ?? []) {
        if (person.out > 0 && close(person.ax, person.ground, person.az, 2.1 * (person.s ?? 1))) return true;
      }
    return false;
  }
  while (blocked()) {
    if (performance.now() >= end) return false;
    await new Promise(done => setTimeout(done, 80));
  }
  return true;
}
