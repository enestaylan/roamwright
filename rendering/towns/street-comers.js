/**
 * What stands in the streets of a town, a square of it at a time: made as somebody comes near or is about to, shown within its reach, and let go again behind their back. A thousand lamps,
 * benches and signs are then on the card only where one is, however large the town.
 *
 * ```js
 * const comers = createStreetComers({ batch, rows: [{ x: 40, z: 0, up: 0, radius: 28, reach: 260, make: () => faces.parts() }], fits: parts => batch.prepareRoom(parts.faces * 4) });
 * // each frame:
 * comers.follow(1 / 60, camera.position);
 * comers.makeSome(performance.now() + 4);
 * await comers.readyBefore({ x: 900, z: -1200 }); // before somebody is set down there
 * ```
 *
 * @level part
 * @need the things of a town's streets without all of them being held at once
 * @module
 */
import { createForesight } from '../../motion/visitor/foresight.js';
import { cityGeometry } from './city-mesh.js';

const READY = 1.15, // times its reach at which a square is made, round the eye and round where it will be in a moment
  LET_GO = 1.6, //   and at which it is let go
  ORDERED = 4, // squares in the making at once, the nearest first: whoever turns back does not wait for those they left
  GOAL_HELD = 5; // seconds a place somebody is set down at is kept ready for them

/**
 * @typedef {object} StreetSquare
 * @property {number} x Its middle. @property {number} z
 * @property {number} up The ground's height there.
 * @property {number} radius How far its things stand from the middle, metres.
 * @property {number} reach How near the eye is when they are shown, metres.
 * @property {() => object | Promise<object>} make Its faces, as `CityFaces.parts` gives them.
 */
/**
 * @param {object} o
 * @param {object} o.batch What draws them all (`createPieceBatch`).
 * @param {StreetSquare[]} o.rows
 * @param {(parts: object) => boolean} o.fits Whether the batch has room for these faces: they wait until it has.
 * @returns {{ follow: (seconds: number, eye: { x: number, y: number, z: number }, scale?: number) => void, makeSome: (until: number) => boolean, readyBefore: (at: { x: number, z: number }) =>
 *   Promise<void> | null, squares: () => { x: number, y: number, z: number, radius: number, stands: boolean }[] }} `makeSome` works until the clock says so, true once nothing near is lacking; `readyBefore` null
 *   where all stands already; `squares` those within their reach.
 */
export function createStreetComers({ batch, rows, fits }) {
  const foresight = createForesight(),
    squares = rows.map(row => ({
      ...row,
      id: null,
      sphere: null,
      parts: null,
      isMade: false,
      isAsked: false,
      away: Infinity,
      soonest: Infinity,
    }));
  let lacking = [],
    asked = 0,
    goal = null, // where somebody is about to be set down: { x, z, held, tell }
    scale = 1;
  function awayFrom({ x, z, up, radius, sphere }, { x: ex, y: ey, z: ez }) {
    if (sphere) return Math.hypot(sphere[0] - ex, sphere[1] - ey, sphere[2] - ez) - sphere[3];
    return Math.hypot(x - ex, ey - up, z - ez) - radius;
  }
  function letGo(square) {
    if (square.id !== null) batch.remove(square.id);
    Object.assign(square, { id: null, sphere: null, isMade: false });
  }
  const besideGoal = square => Math.hypot(square.x - goal.x, square.z - goal.z) - square.radius;
  function lookToGoal(seconds) {
    if (!goal) return;
    const isReady = squares.every(square => square.isMade || besideGoal(square) >= square.reach * scale);
    if (isReady) goal.tell();
    goal.held += isReady ? seconds : 0;
    if (goal.held > GOAL_HELD) goal = null;
  }
  function put(square) {
    const { parts } = square;
    if (parts.faces && !fits(parts)) return false;
    square.parts = null;
    square.isMade = true;
    if (!parts.faces) return true;
    square.sphere = parts.sphere;
    square.id = batch.add(cityGeometry(parts));
    batch.show(square.id, square.away < square.reach * scale);
    return true;
  }
  function ask(square) {
    const made = square.make();
    if (typeof made?.then !== 'function') {
      square.parts = made;
      return;
    }
    square.isAsked = true;
    asked++;
    void made
      .then(
        parts => (square.parts = parts),
        () => {}, // (it is asked for again)
      )
      .then(() => {
        square.isAsked = false;
        asked--;
      });
  }
  return {
    follow(seconds, eye, times = 1) {
      scale = times;
      const soon = foresight.follow(seconds, eye);
      lacking = [];
      for (const square of squares) {
        const reach = square.reach * scale;
        square.away = awayFrom(square, eye);
        square.soonest = Math.min(square.away, goal ? besideGoal(square) : Infinity);
        for (const [x, y, z] of soon) square.soonest = Math.min(square.soonest, awayFrom(square, { x, y, z }));
        if (!square.isMade) {
          if (square.soonest < reach * READY) lacking.push(square);
          else square.parts = null; // (nobody came)
        } else if (square.soonest > reach * LET_GO) letGo(square);
        else if (square.id !== null) batch.show(square.id, square.away < reach);
      }
      lacking.sort((a, b) => a.soonest - b.soonest);
      lookToGoal(seconds);
    },
    makeSome(until) {
      for (const square of lacking) {
        if (square.isMade || square.isAsked) continue;
        if (!square.parts) {
          if (asked >= ORDERED) continue;
          ask(square);
        }
        if (square.parts && !put(square)) return false;
        if (performance.now() > until) return false;
      }
      return lacking.every(({ isMade }) => isMade);
    },
    readyBefore({ x, z }) {
      goal?.tell(); // (whoever was told of another place goes here instead)
      goal = { x, z, held: 0, tell() {} };
      if (squares.every(square => square.isMade || besideGoal(square) >= square.reach * scale)) return null;
      return new Promise(resolve => (goal.tell = resolve));
    },
    squares: () =>
      squares
        .filter(({ away, reach }) => away < reach * scale)
        .map(({ x, up, z, radius, isMade }) => ({ x, y: up, z, radius, stands: isMade })),
  };
}
