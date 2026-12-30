/**
 * Walks up to a house of a world that stands, in by its door and out again, and a hundred metres away and back: what is told anew when a visitor comes, goes in and
 * leaves runs then, on shapes that the card has long had. `scripts/open-pages.mjs` runs it in each world's page and fails on what the page says of it.
 */

/** Seconds the whole way may take on a busy computer. */
export const WALKED_WITHIN = 180;

/**
 * Runs in the page, given to `page.evaluate`: it stands by itself. Resolves once the way is walked.
 *
 * @param {{ pace: number, rests: number, within: number }} how Metres a second; seconds stood at the end of each stretch, in which rooms are built or let go; seconds until it gives up.
 * @returns {Promise<{ house: string, wentIn: boolean, seconds: number }>} Which house, and whether it has rooms one goes into.
 */
export function walkByHouse({ pace, rests, within }) {
  const { world } = window,
    { visitor, spaces } = world,
    { player } = visitor,
    eye = 1.7,
    from = [player.x, player.z],
    away = ([x, z]) => Math.hypot(x - from[0], z - from[1]),
    groundAt = (x, z) => spaces.space.ground(x, z);
  // the way to a house one walks into, by its broadest door, nearest first
  const doors = (world.premises?.buildings ?? []).flatMap(({ building: { name, at, turn, y, doors: own } }) => {
    const outer = own
        .filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)
        .sort((p, q) => (q.wide ?? 1.8) - (p.wide ?? 1.8))[0],
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      out = n => [outer.x + outer.nx * n, outer.z + outer.nz * n],
      put = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos];
    return outer ? [{ name, floor: y + outer.y, at: n => put(out(n)) }] : [];
  });
  doors.sort((a, b) => away(a.at(0)) - away(b.at(0)));
  const [door] = doors,
    // or, where none is walked into, past the nearest house, or what the world's views look on from
    past = [
      ...(world.homes ?? [])
        .filter(({ x, z, w }) => [x, z, w].every(Number.isFinite))
        .map(({ name, x, z, w }) => ({ name: name ?? 'a house', at: n => [x + w / 2 + n, z] })),
      ...(world.views?.views ?? []).map(({ name, eye: [x, , z] }) => ({ name: name ?? 'a view', at: n => [x + n - 6, z] })),
    ].sort((a, b) => away(a.at(6)) - away(b.at(6))),
    aim = door ?? past[0] ?? { name: 'where one begins', at: n => [from[0] + n - 6, from[1]] },
    way = (door ? [30, 6, -4, 6, 30, 130, 6] : [30, 6, 130, 6]).map(n => ({
      to: aim.at(n),
      floor: door && Math.abs(n) <= 6 ? door.floor : null,
    }));
  return new Promise((resolve, reject) => {
    const began = performance.now();
    let [x, z] = way[0].to,
      last = began,
      stood = 0;
    visitor.begin(false);
    requestAnimationFrame(function step(now) {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (now - began > within * 1000) return reject(new Error(`the way by ${aim.name} is not walked after ${within} s`));
      const { to, floor } = way[0],
        [dx, dz] = [to[0] - x, to[1] - z],
        left = Math.hypot(dx, dz),
        share = left > 0 ? Math.min(1, (pace * seconds) / left) : 1;
      x += dx * share;
      z += dz * share;
      if (left < 0.01) stood += seconds;
      const yaw = left > 0.01 ? Math.atan2(-dx, -dz) : player.yaw;
      Object.assign(player, { x, z, y: (floor ?? groundAt(x, z)) + eye, vx: 0, vy: 0, vz: 0, yaw, pitch: 0 });
      if (stood > rests) {
        way.shift();
        stood = 0;
        if (!way.length) return resolve({ house: aim.name, wentIn: Boolean(door), seconds: Math.round((now - began) / 1000) });
      }
      requestAnimationFrame(step);
    });
  });
}
