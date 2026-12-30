/**
 * Dogs that go out on a lead: each keeps a little ahead of its owner on the side of the hand that holds it, runs on and hangs back within the
 * length of the lead, and noses about or sits when they stop. It moves records of the crowd's herds (`rendering/animals/crowd-herd.js`), and tells each
 * owner where the far end of the lead is (`motion/crowds/held-things.js`).
 *
 * ```js
 * const people = [new CrowdFigure({ ax: 0, az: 0, yaw: 0.4, speed: 1.3 })];
 * const dogs = createDogsOnLeads({ people, owners: [0] }); // `dogs.figures` go into a crowd of dogs
 * dogs.update(dt, seconds);
 * ```
 *
 * @level place
 * @need people who walk their dogs
 * @module
 */
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { STREET_BEAST_KINDS } from '../herds/crowd-beasts.js';
import { drawOf } from '../bodies/wander.js';

/** How a dog goes on its lead, metres and seconds. */
export const ON_LEAD = Object.freeze({
  ahead: [0.55, 0.45], // of its owner, at least and how much more, from one while to the next
  side: 0.62, // to their left
  long: 1.45, // as far as the lead lets it go
  while: 6.5, // seconds it keeps to one place by them
  fastest: 2.5,
  turns: 4.5, // radians a second
  near: 0.12, // so near where it would be it stands
  rests: [0.55, 0.35], // the shares of its halts it noses about in, and sits
  collar: [1.42, 0.86], // how high and how far ahead of its middle, of its size
});

const [SNIFFS, SITS] = [0, 1]; // their numbers among the rests of its kind

/**
 * Gives dogs to those who hold a lead.
 *
 * @param {object} o
 * @param {object[]} o.people The list their owners are in, as the crowd holds it: it is read each frame.
 * @param {number[]} o.owners Which of the list they are, by number.
 * @param {typeof ON_LEAD} [o.ways]
 * @returns {{ figures: object[], update: (dt: number, seconds: number) => void }} `figures`: the list for the crowd's `addCrowd` with the look of a herd
 *   of dogs, which puts its own records in their places. `update` moves them, once a frame after their owners.
 */
export function createDogsOnLeads({ people, owners, ways = ON_LEAD }) {
  const { size } = STREET_BEAST_KINDS.dog,
    places = [0, 0],
    figures = owners.map(n => {
      const { ax, az, yaw, ground, ph } = people[n],
        s = size[0] + size[1] * drawOf(n, 3.7);
      return {
        ax: ax + Math.cos(yaw) * ways.side,
        az: az - Math.sin(yaw) * ways.side,
        yaw,
        ground,
        ph,
        s,
        steady: true,
        graze: false,
        rest: 0,
        role: 'dog',
      };
    });

  // Where a dog would be: beside whoever walks it, and somewhere about them when they stand.
  function placeBy(owner, n, seconds) {
    const at = seconds / ways.while + n * 0.61,
      slot = Math.floor(at),
      now = drawOf(slot, n),
      was = drawOf(slot - 1, n),
      share = sstep(0, 0.35, at - slot),
      drawn = was + (now - was) * share,
      stands = owner.speed > 0 ? 0 : 1,
      ahead = ways.ahead[0] + ways.ahead[1] * drawn,
      side = ways.side + (stands ? 0.5 * (drawn - 0.5) : 0.12 * (drawn - 0.5)),
      [s, c] = [Math.sin(owner.yaw), Math.cos(owner.yaw)];
    places[0] = owner.ax + s * ahead + c * side;
    places[1] = owner.az + c * ahead - s * side;
    return slot;
  }

  function move(dog, owner, n, dt, seconds) {
    const slot = placeBy(owner, n, seconds);
    let [dx, dz] = [places[0] - dog.ax, places[1] - dog.az],
      far = Math.hypot(dx, dz);
    if (far > 6) {
      // its owner was put elsewhere
      dog.ax = places[0];
      dog.az = places[1];
      dog.yaw = owner.yaw;
      dx = dz = far = 0;
    }
    const goes = owner.speed > 0 || far > ways.near * (dog.speed > 0 ? 1 : 3),
      along = far > 0.35 ? Math.atan2(dx, dz) : owner.yaw,
      turn = goes ? clamp(wrapRadians(along - dog.yaw), -ways.turns * dt, ways.turns * dt) : 0;
    dog.yaw += turn;
    // it hurries when it is behind and slackens when it is ahead of its place
    const lag = dx * Math.sin(owner.yaw) + dz * Math.cos(owner.yaw),
      pace = goes ? clamp(owner.speed > 0 ? owner.speed + 1.6 * lag : 1.8 * far, 0, ways.fastest) : 0,
      gone = pace * dt;
    dog.speed = pace > 0.05 ? pace : 0;
    if (dog.speed) {
      dog.ax += Math.sin(dog.yaw) * gone;
      dog.az += Math.cos(dog.yaw) * gone;
      dog.travel += gone;
      // aside to its own line without turning broadside for it
      const over = (dx - Math.sin(owner.yaw) * lag) * Math.min(1, 2.2 * dt),
        overZ = (dz - Math.cos(owner.yaw) * lag) * Math.min(1, 2.2 * dt);
      if (owner.speed > 0) {
        dog.ax += over;
        dog.az += overZ;
      }
    }
    dog.ground = owner.ground;
    // it is out and in with whoever has it
    if (owner.out >= 0) [dog.out, dog.home] = [owner.out, owner.home];
    const chance = drawOf(slot, n + 9.3);
    dog.rest = chance < ways.rests[0] ? SNIFFS : SITS;
    dog.graze = !dog.speed && chance < ways.rests[0] + ways.rests[1];
    // never farther than the lead is long
    const [ox, oz] = [dog.ax - owner.ax, dog.az - owner.az],
      off = Math.hypot(ox, oz);
    if (off > ways.long) {
      dog.ax = owner.ax + (ox / off) * ways.long;
      dog.az = owner.az + (oz / off) * ways.long;
    }
  }

  return {
    figures,
    update(dt, seconds) {
      for (let i = 0; i < owners.length; i++) {
        const owner = people[owners[i]];
        owner.leash ??= { dog: null, at: [0, 0, 0] };
        owner.leash.dog = figures[i];
        move(figures[i], owner, i, dt, seconds);
      }
    },
  };
}

/**
 * Where the far end of an owner's lead is, in their own figure as it is modelled: at the dog's collar.
 *
 * @param {import('../crowds/crowd-figure.js').CrowdFigure} owner Their record, whose `leash.at` is written.
 * @param {{ x: number, y: number, z: number }} here Where they are drawn.
 * @param {number} scale Their size.
 */
export function leadTo(owner, { x, y, z }, scale) {
  const { dog, at } = owner.leash,
    [high, ahead] = ON_LEAD.collar,
    dx = dog.ax + Math.sin(dog.dir ?? dog.yaw) * ahead * dog.s - x,
    dz = dog.az + Math.cos(dog.dir ?? dog.yaw) * ahead * dog.s - z,
    [s, c] = [Math.sin(owner.dir), Math.cos(owner.dir)];
  // (a crowd is drawn mirrored: crowd-pose.js)
  at[0] = -(dx * c - dz * s) / scale;
  at[1] = ((dog.ground ?? y) + high * dog.s - y) / scale;
  at[2] = (dx * s + dz * c) / scale;
}
