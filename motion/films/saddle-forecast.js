/**
 * What a scene's script has a horse do, as far as it moves the rider, for scene-forecast.js: a horse that bolts takes them along, one
 * that founders or throws them leaves them on the ground beside it, whoever gets down stands to its left, and whoever mounts walks up to
 * it first. The horse stands where its rider left it (`beside`), or goes on
 * without them (loose-horse.js).
 * Metres, radians and seconds.
 *
 * @level world
 * @module
 */
import { byTheStirrup, placeGettingDown, placeGettingUp, walkUp } from '../people/figure-mount-up.js';
import { horseByRider, stepRound } from '../walking/figure-round-horse.js';
import { advanceHorsePath } from '../animals/horse-action.js';
import { createLooseHorses } from '../animals/loose-horse.js';
import { ACCELERATION, GALLOP, WHEEL_RATE, exitPlace, exitRise, saddleExit, slideOn } from '../animals/saddle-exit.js';

const SEAT = 0.9, // metres over the ground a rider leaves the saddle from,
  DOWN = 0.09, // and lies at
  STAYS_DOWN = 0.9; // seconds somebody who is to get up again lies first
const LIES = new Set(['dead', 'lie', 'prone']);

/**
 * @param {(x: number, z: number) => number} ground - The ground's height.
 * @returns {{ tell: (step: Array, rider: object, anchor: { x: number, z: number }, people: Record<string, object>) => void,
 *   standBy: (rider: object) => void,
 *   getDown: (rider: object) => void, getUp: (rider: object) => void, step: (dt: number) => void }} `tell` is told each `horse` step as
 *   it falls due with the stand-in of whoever rides, `standBy` who begins on foot with their horse at their side, `getDown` and `getUp`
 *   who is told to; `step` moves those riders on by `dt` seconds.
 */
export function createSaddleForecast(ground) {
  const rides = new Map(), // by rider: what their horse is doing with them
    walkers = new Set(), // those who have stood by theirs
    horses = createLooseHorses();

  function standBy(rider) {
    rider.beside = horseByRider(rider);
    walkers.add(rider);
  }

  function leave(rider, ride) {
    if (ride.kind === 'founder') horses.goDown(rider, { side: ride.side, killed: ride.outcome === 'dead' });
    else horses.goOn(rider, ride.goal);
    ride.flight = saddleExit(rider, ride.side, ground(rider.x, rider.z) + SEAT);
    ride.slide = { pace: Math.max(0, rider.fwd), yaw: rider.yaw, seconds: 0 };
    rider.move = null;
  }

  function tell(step, rider, anchor, people) {
    const [, , , kind, { to, side = -1, speed = GALLOP, leader, across, outcome = kind === 'founder' ? 'crouch' : 'dead' } = {}] = step;
    if (kind === 'hold') horses.hold(rider);
    if (kind === 'lead' && !rider.mount && rider.beside && people[leader]) horses.lead(rider, people[leader], across);
    if (!rider.mount) return;
    rides.delete(rider);
    if (kind !== 'bolt' && kind !== 'founder' && kind !== 'throw') return;
    const goal = to ? { toX: anchor.x + to[0], toZ: anchor.z + to[1], pace: speed } : null,
      ride = { kind, side: side < 0 ? -1 : 1, outcome, flight: null, path: null, goal };
    rides.set(rider, ride);
    if (kind === 'bolt') {
      const { x, z, yaw, fwd } = rider;
      ride.path = { x, z, yaw, speed: Math.max(0, fwd), pace: speed, toX: x, toZ: z, ...goal };
      rider.move = null;
    } else if (kind === 'founder' || outcome !== 'dead' || rider.pose === 'dead') leave(rider, ride);
  }

  function getDown(rider) {
    if (!rider.mount) return;
    rides.set(rider, { place: placeGettingDown, seconds: 0, horse: { x: rider.x, z: rider.z, yaw: rider.yaw } });
    walkers.add(rider);
    rider.move = null;
    rider.mounting = {}; // they walk nowhere until they are down
  }

  function getUp(rider) {
    const { beside: horse } = rider;
    if (rider.mounting || rider.rounding?.mounts) return;
    if (!horse) rider.mount = {};
    else if (!byTheStirrup(horse, rider.x, rider.z)) walkUp(rider, horse);
    else {
      const from = { x: rider.x, z: rider.z, yaw: rider.yaw };
      horses.hold(rider);
      rides.set(rider, { place: (at, seconds) => placeGettingUp(at, from, seconds), seconds: 0, horse });
      rider.move = null;
      rider.mounting = {};
    }
  }

  function step(dt) {
    horses.step(dt);
    for (const rider of walkers) {
      if (!rider.rounding) continue;
      const { mounts, horse } = rider.rounding;
      if (rider.beside !== horse) rider.rounding = null;
      else if (stepRound(rider, dt) && mounts) getUp(rider);
    }
    for (const [rider, ride] of rides) {
      const { flight, path, horse } = ride;
      if (horse) {
        const { x, z, yaw, astride, over } = ride.place(horse, (ride.seconds += dt));
        Object.assign(rider, { x, z, yaw, turn: NaN });
        rider.mount = astride ? (rider.mount ?? {}) : null;
        rider.beside = astride ? null : horse;
        if (!over) continue;
        rider.mounting = null;
        rides.delete(rider);
      } else if (path) {
        if (rider.move)
          rides.delete(rider); // sent another way
        else {
          advanceHorsePath(path, dt, ACCELERATION, WHEEL_RATE);
          rider.x = path.x;
          rider.z = path.z;
          rider.yaw = path.yaw;
        }
      } else if (flight) {
        flight.time += dt;
        exitPlace(flight, rider);
        rider.y = ground(rider.x, rider.z);
        if (exitRise(flight) > rider.y + DOWN) continue;
        ride.flight = null;
        ride.down = true;
        rider.mount = rider.support = null;
        rider.forward = ride.outcome !== 'dead';
        rider.pose = LIES.has(ride.outcome) ? ride.outcome : 'prone';
      } else if (ride.down) {
        const { slide } = ride;
        slideOn(rider, slide, dt);
        slide.seconds += dt;
        if (!rider.move && (slide.seconds < STAYS_DOWN || slide.pace > 0)) continue;
        rides.delete(rider);
        if (rider.pose === 'prone') rider.pose = ride.outcome;
      } else if (rider.pose === 'dead') leave(rider, ride); // struck down in the saddle
    }
  }

  return { tell, standBy, getDown, getUp, step };
}
