/**
 * How each moving part of a whole is turned or shifted in a frame, by what the whole does. A kind says in `moves` how each of its parts
 * moves (`splitMoving`, geometry/builder/moving-parts.js): by a word, `'rolls'`; by one of the movements here with numbers of its own,
 * `swings({ to: 2 })`; or by a function of what the whole does, `state => radians`, by which the part turns about the way out of its joint,
 * as a mill's sails by the wind. They keep nothing of their own and make nothing new. Worker-safe.
 *
 * ```js
 * const [, wheels] = splitMoving(() => new GeometryBuilder(), CARTS.cart.recipe, { wheels: 'rolls' });
 * const at = new THREE.Matrix4().copy(wheels.places[0].at);
 * movePart(at, 'rolls', wheels.places[0], { ...vehicleLie(), travel: 12 });
 *
 * const barrier = { boom: tips({ to: 1.2 }) }; // the `moves` of a kind: up as its state's `open` goes from 0 to 1
 * ```
 *
 * @level part
 * @need to move the parts of a machine or a vehicle that I draw myself
 * @module
 */
import { Euler, Matrix4 } from 'three';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';

const turned = new Matrix4(),
  lean = new Euler(0, 0, 0, 'YXZ');

// Which way a part's joint looks: 1 where that is to +x, -1 to -x, so that the two of a pair move alike.
const sideOf = ({ at }) => Math.sign(at.elements[8]) || 1;

/**
 * How far a part goes, for a movement below: `from` and `to` as `state.open` goes from 0 to 1, or a function of what the whole does and of the
 * part's place that says it.
 *
 * @typedef {{ from?: number, to?: number } | ((state: object, place: import('../../geometry/builder/moving-parts.js').MovingPlace) => number)} HowFar
 */

/**
 * One way for a part to move.
 *
 * @typedef {object} Movement
 * @property {'joint' | 'upright' | 'level' | 'between'} axis Where its axis is: at its joint, along the way out of it; upright through it from
 *   the ground the whole stands on; level through it, as the whole stands; or from its joint to the one it `joins`.
 * @property {(place: import('../../geometry/builder/moving-parts.js').MovingPlace, state: object) => Matrix4} [move] What its frame is multiplied by.
 * @property {number} [lifts] The metres it goes up for each metre hauled.
 * @property {boolean} [flies] Whether it goes far from the rest.
 * @property {(state: object) => boolean} [isThere] Of what ties two parts, whether it does now.
 */
const movement = (axis, move, more) => Object.freeze({ axis, move, ...more });

// How far a part goes: what a function of the state says, or from one end to the other as the whole opens.
const farOf = (told, { from = 0, to }) => {
  if (typeof told === 'function') return told;
  const start = told?.from ?? from,
    end = told?.to ?? to;
  return ({ open = 0 }) => start + (end - start) * open;
};

/**
 * A drum, a sheave or a gear, turned by the rope that runs over it: `state.haul`, the metres hauled in. How far a metre turns it is by how
 * high it is, as a wheel.
 *
 * @param {number} [share=1] The rope's metres for each metre hauled: 2 where a load hangs in the bight; less than 0 turns the other way.
 * @returns {Movement}
 */
export const winds = (share = 1) =>
  movement('joint', ({ high }, { haul = 0 }) => turned.makeRotationZ(high ? (haul * share * 2) / high : 0));

/**
 * What a rope lifts straight up: a hook with its load, a cage, a portcullis. By `state.haul`, metres.
 *
 * @param {number} [share=1] Its metres for each metre hauled: less than 0 for a counterweight, that goes down as the other goes up.
 * @returns {Movement}
 */
export const lifts = (share = 1) =>
  movement('level', (place, { haul = 0 }) => turned.makeTranslation(0, haul * share, 0), { lifts: share });

/**
 * What turns about an upright: a jib on its mast, a bridge on its pier, a tower's cap.
 *
 * @param {(state: object, place: object) => number} [told] How many radians; `state.slew` unless told.
 * @returns {Movement}
 */
export const slews = (told = ({ slew = 0 }) => slew) => movement('upright', (place, state) => turned.makeRotationY(told(state, place)));

/**
 * A leaf on an upright hinge, that goes out from its joint: the two of a gate, hung on its two posts, open to the same side.
 *
 * @param {HowFar} [told] Radians toward +z, 1.48 at last unless told; less than 0 are toward -z.
 * @returns {Movement}
 */
export const swings = told => {
  const far = farOf(told, { to: 1.48 });
  return movement('upright', (place, state) => turned.makeRotationY(-sideOf(place) * far(state, place)));
};

/**
 * What goes along the way out of its joint: a leaf that is pushed aside, a slide that is drawn back.
 *
 * @param {HowFar} [told] Metres out of its joint; back from it by nearly the breadth of the joint unless told.
 * @returns {Movement}
 */
export const slides = (told = ({ open = 0 }, { wide }) => -open * wide * 0.92) => {
  const far = farOf(told, { to: 1 });
  return movement('joint', (place, state) => turned.makeTranslation(0, 0, far(state, place)));
};

/**
 * What tips up and down on a level hinge across it: a drawbridge, a barrier's boom, an engine's arm.
 *
 * @param {HowFar} [told] Radians its far end is raised, 1.4 at last unless told.
 * @returns {Movement}
 */
export const tips = told => {
  const far = farOf(told, { to: 1.4 });
  return movement('joint', (place, state) => turned.makeRotationX(-far(state, place)));
};

/**
 * What hangs from two ropes or chains and swings fore and aft without turning: a ram's log, a cradle. By `state.swing`, radians of its ropes.
 *
 * @param {{ long?: number }} [options] `long`: metres of its ropes.
 * @returns {Movement}
 */
export const sways = ({ long = 1.5 } = {}) =>
  movement('level', (place, { swing = 0 }) => turned.makeTranslation(0, long * (1 - Math.cos(swing)), long * Math.sin(swing)));

/**
 * What is there for a while only: a shot in its sling until it is let go.
 *
 * @param {(state: object) => boolean} isThere Whether it is.
 * @returns {Movement}
 */
export const shows = isThere => movement('joint', (place, state) => turned.makeScale(...(isThere(state) ? [1, 1, 1] : [0, 0, 0])));

/**
 * What is thrown from where it stands and falls, the way out of its joint: by `state.flown`, seconds since it was let go. Before that, and
 * once it is `gone` seconds in the air, it is not drawn.
 *
 * @param {{ pace?: number, gone?: number, falls?: number }} [options] `pace`: metres a second; `falls`: metres a
 *   second every second.
 * @returns {Movement}
 */
export const flies = ({ pace = 30, gone = 4, falls = 9.8 } = {}) =>
  movement(
    'joint',
    ({ at: { elements } }, state) => {
      const { flown = -1 } = state;
      if (flown < 0 || flown > gone) return turned.makeScale(0, 0, 0);
      // down, as its joint sees it
      const drop = (falls * flown * flown) / 2;
      return turned.makeTranslation(-drop * elements[1], -drop * elements[5], pace * flown - drop * elements[9]);
    },
    { flies: true },
  );

/**
 * A rope, a chain or a rod between two parts, of which either may move: from its joint to the one it `joins`, however far that is.
 *
 * @param {(state: object) => boolean} [isThere] Whether it is made fast now; always unless told.
 * @returns {Movement}
 */
export const ties = isThere => movement('between', undefined, { isThere });

/** The movements that have a word: of a vehicle those by which it goes, and the others as they are with nothing said. */
export const MOVEMENTS = Object.freeze({
  // about the way out of the vehicle: on its left that turns the other way
  rolls: movement('joint', ({ at, high }, { travel = 0 }) => turned.makeRotationZ((travel * Math.sign(at.elements[8]) * 2) / high)),
  steers: movement('upright', (place, { steer = 0 }) => turned.makeRotationY(steer)),
  gives: movement('level', (place, { give = 0, nod = 0, sway = 0 }) =>
    turned.makeRotationFromEuler(lean.set(nod, 0, sway)).setPosition(0, give, 0),
  ),
  winds: winds(),
  lifts: lifts(),
  slews: slews(),
  swings: swings(),
  slides: slides(),
  tips: tips(),
  sways: sways(),
  ties: ties(),
});

const TURNS = new WeakMap(); // the movement of each function that says how far a part turns
/**
 * What a kind says of one of its parts in `moves`, as a movement.
 *
 * @param {string | Movement | ((state: object, place: object) => number)} how A word of {@link MOVEMENTS}, a movement, or a function that says
 *   how many radians the part turns about the way out of its joint.
 * @returns {Movement}
 */
export function movementOf(how) {
  if (typeof how === 'function') {
    if (!TURNS.has(how))
      TURNS.set(
        how,
        movement('joint', (place, state) => turned.makeRotationZ(how(state, place))),
      );
    return TURNS.get(how);
  }
  if (how?.axis) return how;
  const words = Object.keys(MOVEMENTS);
  if (!Object.hasOwn(MOVEMENTS, how))
    throw new Error(`No part moves "${how}". Did you mean "${nearestWord(String(how), words)}"? There are ${words.join(', ')}.`);
  return MOVEMENTS[how];
}

/**
 * Turns a part's frame by how it moves.
 *
 * @param {Matrix4} frame Where the part is, and written: where it is once it has moved.
 * @param {string | Movement | Function} how How it moves, as {@link movementOf} takes it; `''` leaves it.
 * @param {import('../../geometry/builder/moving-parts.js').MovingPlace} place Its place on the part it stands on.
 * @param {object} state What the whole does: a `VehicleLie` (motion/vehicles/vehicle-rolling.js) and `travel`, the metres it has gone; of a machine
 *   `haul`, `slew`, `open`, `swing`, and whatever its own movements read. What it does not say is 0.
 * @returns {Matrix4} `frame`.
 */
export function movePart(frame, how, place, state) {
  const move = how && movementOf(how).move;
  return move ? frame.multiply(move(place, state)) : frame;
}
