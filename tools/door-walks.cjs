// Offline check that nobody a scene's script moves walks through a door's leaf (no browser, no Three.js).
// Follows each of the script's walks over the floor (`traceWalks`), steps the doors of its room for the walkers as a page does,
// and counts each time a body's middle goes through a leaf where it stands (`walkThroughDoors`).
// `doorsPassed` does both for all the films of a room, and `runDoorWalks` for every room a world gives it, as a command.
// Require `roamwright/tools/door-walks.cjs` and pass an anchor resolver and the doors' swings (`motion/rooms/door-swing.js`).
'use strict';

const RADIUS = 0.27; // metres round a walker's middle
const STEP_SECONDS = 1 / 30;

/**
 * Where a script takes each of its cast on foot: straight runs from place to place, in the order they begin.
 *
 * @param {object} scene - The scene: `cast` (`{ id: { p: [x, z], y, hide } }`) and `steps` (`[seconds, verb, ...]`).
 * @param {object} world
 * @param {(scene: object, key?: string) => { x: number, y: number, z: number }} world.anchorOf - Where the scene is set, and a later `anchor` step's place.
 * @param {(x: number, z: number) => number} world.ground - The floor.
 * @returns {Array<{ who: string, from: number, to: number, x0: number, z0: number, x1: number, z1: number, y: number, on: boolean, seenFrom: number, seenTo: number, stays: number }>}
 * Each walk or stay: `on` when another walk follows at once, `seenFrom` and `seenTo` the seconds the body is shown between.
 */
function traceWalks(scene, { anchorOf, ground }) {
  const A = { ...anchorOf(scene) },
    bodies = new Map(),
    walks = [],
    heightAt = (y, x, z) => (typeof y === 'number' ? A.y + y : ground(x, z));
  const begin = (body, t, x, z, seconds, y) => {
    end(body, t);
    body.now = {
      who: body.who,
      from: t,
      to: t + Math.max(seconds, 0.01),
      x0: body.x,
      z0: body.z,
      x1: x,
      z1: z,
      y,
      on: false,
      seenFrom: body.shown ? t : Infinity,
      seenTo: Infinity,
    };
    walks.push(body.now);
  };
  // The walk a body is on is broken off where it has come to.
  const end = (body, t) => {
    const w = body.now;
    if (!w) return;
    const k = Math.min(1, Math.max(0, (t - w.from) / (w.to - w.from)));
    body.x = w.x0 + (w.x1 - w.x0) * k;
    body.z = w.z0 + (w.z1 - w.z0) * k;
    w.on = t <= w.to + 0.05;
    if (t < w.to) Object.assign(w, { x1: body.x, z1: body.z, to: Math.max(t, w.from + 0.01) });
    w.seenTo = Math.min(w.seenTo, t);
    body.now = null;
  };
  for (const [who, c] of Object.entries(scene.cast ?? {})) {
    if (!c.p) continue;
    const x = A.x + c.p[0],
      z = A.z + c.p[1],
      body = { who, x, z, shown: !c.hide, now: null };
    bodies.set(who, body);
    begin(body, 0, x, z, 0, heightAt(c.y, x, z));
  }
  for (const step of [...(scene.steps ?? [])].sort((a, b) => a[0] - b[0])) {
    const [t, verb, who, dx, dz] = step;
    if (verb === 'anchor') {
      Object.assign(A, anchorOf(scene, who));
      continue;
    }
    const body = bodies.get(who);
    if (!body) continue;
    if (verb === 'move' || verb === 'back') {
      const x = A.x + dx,
        z = A.z + dz;
      begin(body, t, x, z, step[5], heightAt(step[6], x, z));
    } else if (verb === 'place') {
      end(body, t);
      body.x = A.x + dx;
      body.z = A.z + dz;
      begin(body, t, body.x, body.z, 0, heightAt(step[5], body.x, body.z));
    } else if (verb === 'show') {
      body.shown = true;
      if (body.now) body.now.seenFrom = Math.min(body.now.seenFrom, t);
    } else if (verb === 'hide') {
      body.shown = false;
      if (body.now) body.now.seenTo = Math.min(body.now.seenTo, t);
    }
  }
  return walks;
}

/**
 * Plays a scene's walks past its room's doors.
 *
 * @param {ReturnType<typeof traceWalks>} walks
 * @param {Array<{ door: object, angle: number, step: Function, settle: Function, crosses: Function }>} swings - The doors' swings.
 * @param {{ still?: boolean, radius?: number }} [options] - `still` leaves the leaves as they were built.
 * @returns {{ through: Array<{ who: string, t: number, x: number, z: number, door: number }>, opened: number, fastest: number, nearest: number }}
 * Who went through a leaf, when and where; how many leaves were swung; the fastest a leaf went, radians a second; and the least
 * distance, metres, from a leaf to the middle of a body as it passed the doorway.
 */
function walkThroughDoors(walks, swings, { still = false, radius = RADIUS } = {}) {
  const through = [],
    swung = new Set();
  let fastest = 0,
    nearest = Infinity;
  if (!walks.length || !swings.length) return { through, opened: 0, fastest, nearest };
  const last = Math.max(...walks.map(w => w.to)) + 3,
    bodies = new Map(),
    ids = [...new Set(walks.map(w => w.who))],
    own = new Map(ids.map(id => [id, walks.filter(w => w.who === id)]));
  for (const s of swings) s.settle();
  for (let t = 0; t <= last; t += STEP_SECONDS) {
    const here = [];
    for (const id of ids) {
      let w = null;
      for (const each of own.get(id)) if (each.from <= t) w = each;
      if (!w || t < w.seenFrom || t >= w.seenTo) {
        bodies.delete(id);
        continue;
      }
      const k = Math.min(1, (t - w.from) / (w.to - w.from)),
        walking = k < 1,
        x = w.x0 + (w.x1 - w.x0) * k,
        z = w.z0 + (w.z1 - w.z0) * k,
        was = bodies.get(id);
      // one put somewhere else at once has not walked there
      if (was && Math.hypot(x - was.x, z - was.z) < 0.5)
        swings.forEach((s, door) => {
          if (w.y < s.door.y + s.door.height && w.y > s.door.y - 0.6 && s.crosses(was.x, was.z, x, z))
            through.push({ who: id, t: +t.toFixed(2), x: +x.toFixed(2), z: +z.toFixed(2), door });
        });
      const body = {
        x,
        y: w.y,
        z,
        vx: walking ? (w.x1 - w.x0) / (w.to - w.from) : 0,
        vz: walking ? (w.z1 - w.z0) / (w.to - w.from) : 0,
        radius,
        stopX: w.on ? NaN : w.x1,
        stopZ: w.on ? NaN : w.z1,
      };
      bodies.set(id, body);
      here.push(body);
    }
    if (still) continue;
    swings.forEach((s, i) => {
      const before = s.angle;
      if (s.step(STEP_SECONDS, here)) swung.add(i);
      fastest = Math.max(fastest, Math.abs(s.angle - before) / STEP_SECONDS);
      const { door } = s,
        c = Math.cos(s.angle),
        k = Math.sin(s.angle),
        lx = door.ux * c + door.nx * k,
        lz = door.uz * c + door.nz * k;
      for (const b of here) {
        const dx = b.x - door.x,
          dz = b.z - door.z,
          along = dx * door.ux + dz * door.uz;
        if (along < 0.3 || along > door.width - 0.2 || Math.abs(dx * door.nx + dz * door.nz) > 0.5) continue;
        const on = Math.min(door.width, Math.max(0, dx * lx + dz * lz));
        if (b.vx || b.vz) nearest = Math.min(nearest, Math.hypot(dx - lx * on, dz - lz * on));
      }
    });
  }
  for (const s of swings) s.settle();
  return { through, opened: swung.size, fastest, nearest };
}

/**
 * Everyone who goes through a leaf in the films of one room, and how its doors were swung for them.
 *
 * @param {object[]} films Its films' scripts.
 * @param {object} room
 * @param {object[]} [room.doors=[]] Its doors' swings (`motion/rooms/door-swing.js`).
 * @param {(scene: object, key?: string) => { x: number, y: number, z: number }} room.anchorOf As {@link traceWalks} takes it.
 * @param {(x: number, z: number) => number} room.ground The floor.
 * @param {{ still?: boolean }} [options] `still`: the doors stay shut, to see who would go through them.
 * @returns {{ films: number, doors: number, through: object[], opened: number, fastest: number, nearest: number }} Who went `through` a leaf and
 *   where, how often one `opened`, the `fastest` it swung (radians a second) and the `nearest` anyone came to one (metres).
 */
function doorsPassed(films, { doors = [], anchorOf, ground }, { still = false } = {}) {
  const told = { films: films.length, doors: doors.length, through: [], opened: 0, fastest: 0, nearest: Infinity };
  if (!doors.length) return told;
  for (const film of films) {
    const { through, opened, fastest, nearest } = walkThroughDoors(traceWalks(film, { anchorOf, ground }), doors, { still });
    told.through.push(...through.map(hit => ({ film: film.id, ...hit })));
    told.opened += opened;
    told.fastest = Math.max(told.fastest, fastest);
    told.nearest = Math.min(told.nearest, nearest);
  }
  return told;
}

/**
 * Walks every film of a world past the doors of its rooms and prints a line for each room that has any.
 *
 * @param {object} world
 * @param {string[]} world.argv `[--still] [--part k/n] [room ...]`: `--part` takes the k-th of n shares of the rooms, from 0.
 * @param {Map<string, object[]>} world.films The films of every room, by its id.
 * @param {(id: string, films: object[], options: { still: boolean }) => Promise<ReturnType<typeof doorsPassed>>} world.passedIn Raises a room and
 *   gives {@link doorsPassed} of it.
 * @returns {Promise<boolean>} Whether nobody walked through a leaf; with `--still`, true.
 */
async function runDoorWalks({ argv, films, passedIn }) {
  const words = [...argv],
    still = words.includes('--still'),
    at = words.indexOf('--part'),
    [part, parts] = at < 0 ? [0, 1] : words.splice(at, 2)[1].split('/').map(Number),
    named = words.filter(word => !word.startsWith('--')),
    ids = named.length ? named : [...films.keys()].filter((_, i) => i % parts === part);
  let people = 0,
    rooms = 0;
  for (const id of ids) {
    const told = await passedIn(id, films.get(id) ?? [], { still });
    if (!told.doors) continue;
    rooms++;
    people += told.through.length;
    const who = told.through.map(hit => `${hit.film} ${hit.who} at ${hit.t} s`).join('; ');
    console.log(
      `${id}: ${told.films} films, ${told.doors} leaves, ${told.opened} swung, fastest ${told.fastest.toFixed(1)} rad/s, nearest ${told.nearest.toFixed(2)} m, through ${told.through.length}${who && ` (${who})`}`,
    );
  }
  console.log(`${ids.length} spaces, ${rooms} with doors: ${people} times someone walked through a leaf`);
  return still || !people;
}

module.exports = { doorsPassed, runDoorWalks, traceWalks, walkThroughDoors };
