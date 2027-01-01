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
  key('keydown');
  for (let n = 0, at = seed; n < many && doors.length; n++) {
    at = (at * 48271 + 11) % 2147483647;
    const [door] = doors.splice(at % doors.length, 1);
    let isIn = false;
    // (from whichever side is the outer one)
    for (const side of [1, -1]) {
      if (isIn) break;
      Object.assign(player, {
        x: door.x + side * door.nx * 7,
        y: door.y + 2.6,
        z: door.z + side * door.nz * 7,
        vx: 0,
        vy: 0,
        vz: 0,
        pitch: -0.05,
      });
      player.yaw = Math.atan2(player.x - door.x, player.z - door.z);
      const began = performance.now();
      while (!isIn && performance.now() - began < WITHIN) {
        await new Promise(requestAnimationFrame);
        isIn = side * ((player.x - door.x) * door.nx + (player.z - door.z) * door.nz) < -0.8;
      }
    }
    if (!isIn) shut.push(`${door.house} (${door.x.toFixed(1)}, ${door.z.toFixed(1)})`);
  }
  key('keyup');
  visitor.end();
  return shut;
}
