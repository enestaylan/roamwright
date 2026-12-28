/**
 * A whole whose parts move, taken apart along its joints: what stands still in one builder, and each part that moves in one of its own, built
 * round the axis it turns on. What stands on a moving part goes with it, as the pole with an axle that steers.
 * A renderer draws each as one instanced mesh for all wholes of a kind; nothing of this runs in a frame. Worker-safe.
 *
 * ```js
 * const parts = splitMoving(() => new GeometryBuilder(), CARTS.cart.recipe, { wheels: 'rolls' });
 * const [still, wheels] = parts; // `wheels.places`, where each is put back
 * ```
 *
 * @level part
 * @need the parts of a machine that move, each apart, round the axis it turns on
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { movementOf } from '../../motion/machines/part-moves.js';
import { assemble, definePart } from './assemble.js';

// Where the axis of a part that moves lies, as its movement says (motion/machines/part-moves.js): at its joint, along the way out of it; upright through
// it from the ground the whole stands on; or level through it. The last two look the way the joint does, over the ground.
const standingAt = ({ at: { elements } }, y) =>
    new Matrix4().makeRotationY(Math.atan2(elements[8], elements[10])).setPosition(elements[12], y, elements[14]),
  AXES = Object.freeze({
    joint: joint => joint.at.clone(),
    upright: joint => standingAt(joint, 0),
    level: joint => standingAt(joint, joint.at.elements[13]),
  }),
  ALIKE = 0.7; // wheels of one make are one shape, drawn larger and smaller, if the small one has at least this share of the large one's height

// Hands a part the joint it stands on, seen from its own axis.
const base = definePart('base', { joint: [null], far: [null] }, (into, { joint, far }) => ({ here: joint, there: far }));

/**
 * One moving part of a whole, with all that stands on it.
 * @typedef {object} MovingPart
 * @property {string} name Its name in the recipe; `''` for what stands still. Wheels of one make under two names have the first one's.
 * @property {string | object | Function} how How it moves, as the kind's `moves` says (`movementOf`, motion/machines/part-moves.js); `''` for what stands
 *   still.
 * @property {MovingPlace[]} places Where it is: once, or several alike (the wheels of all axles).
 * @property {object} into The builder, or the kit of them, it was built into.
 * @property {Object<string, object>} joints The joints of its parts, in its own frame.
 */

/**
 * One place of a moving part.
 * @typedef {object} MovingPlace
 * @property {string} name The name in the recipe of what stands here: that of the part, or of the other wheels of its make.
 * @property {number} on Which of the list it stands on, -1 for the one that stands still.
 * @property {number} nth At which of that one's places.
 * @property {Matrix4} at Where it is in the frame of that one, and how large: a small wheel may be a large one's shape.
 * @property {number} high How high it is there, metres: a wheel's height, by which it rolls; a drum's, by the `rim` it gives back; else what
 *   its joint is `deep`, as far as a hook can be lifted. Of a rope between two parts, how long it was built.
 * @property {number} wide What its joint is wide, metres.
 * @property {{ on: number, nth: number, at: Matrix4 }} [to] Of a rope between two parts, its other end.
 */

// The names of the parts that go with `root` (null: with none that moves), itself first.
function goesWith(recipe, moves, root) {
  const owner = {};
  for (const [name, { on }] of Object.entries(recipe)) {
    const from = on?.split('.')[0];
    owner[name] = moves[name] ? name : from ? owner[from] : null;
  }
  return Object.keys(recipe).filter(name => owner[name] === root);
}

// What of the options concerns these parts.
function forParts(options, recipe, names) {
  const told = {};
  for (const key in options)
    if (
      key in recipe
        ? names.includes(key)
        : key === 'seed' || key === 'detail' || names.some(name => key in partOf(recipe, options, name).takes)
    )
      told[key] = options[key];
  return told;
}
const partOf = (recipe, options, name) => options[name]?.part ?? recipe[name].part;

// What a part that rolls is made by, and whether two of them are of one make.
function makeOf(recipe, options, name) {
  const { part, ...own } = { ...recipe[name], ...options[name], on: null };
  return { part, own: JSON.stringify(own) };
}
const sameMake = (one, other) => one.part === other.part && one.own === other.own;

// How high a part is that turns as something else than its joint asks: what the `rim` it gives back says.
const rimOf = made => [made].flat()[0]?.rim?.deep;

// Joints that ask for the same shape, together, each `{ joint, on, scale }`: a wheel is built once, for the highest.
function alike(joints) {
  const kinds = [];
  for (const each of joints.toSorted((a, b) => (b.joint.deep ?? 0) - (a.joint.deep ?? 0))) {
    const { wide, deep } = each.joint,
      kind = kinds.find(({ of }) =>
        deep ? deep / of.deep >= ALIKE && wide / of.wide === deep / of.deep : wide === of.wide && deep === of.deep,
      );
    if (kind) kind.list.push({ ...each, scale: deep ? deep / kind.of.deep : 1 });
    else kinds.push({ of: each.joint, list: [{ ...each, scale: 1 }] });
  }
  return kinds;
}

// Where each place of each part is as the whole was built.
function placesOf(parts) {
  const frames = [];
  for (const { places } of parts)
    frames.push(places.map(({ on, nth, at }) => (on < 0 ? at.clone() : frames[on][nth].clone().multiply(at))));
  return frames;
}

/**
 * Builds a whole with its moving parts apart. The options are those of `assemble`, and so are the shapes: put back in their places, the parts
 * are the whole that builds.
 *
 * @param {() => object} newInto Makes a builder or a kit of them, one for each part of the list.
 * @param {Object<string, object | null>} recipe As `assemble` takes it: a part that is `null` is left out.
 * @param {Object<string, string | object | Function>} moves The parts that move, by name, and how: a word (`'rolls'`), a movement
 *   (`swings({ to: 2 })`) or a function, as `movementOf` takes them (motion/machines/part-moves.js). What `ties` two parts together is drawn from its
 *   joint to the one it `joins`, wherever both are.
 * @param {object} [options] As `assemble` takes them.
 * @returns {MovingPart[]} What stands still first, then each moving part after the one it stands on, and the ropes last.
 */
export function splitMoving(newInto, recipe, moves, options = {}) {
  const taken = Object.fromEntries(Object.entries(recipe).filter(([name, own]) => own && options[name] !== null)),
    parts = [];
  // a word no part takes is refused as `assemble` refuses it, before anything is built
  const names = Object.keys(taken);
  for (const key in options)
    if (options[key] !== null && !(key in forParts({ [key]: options[key] }, taken, names))) assemble(null, recipe, options);

  const still = goesWith(taken, moves, null),
    into = newInto(),
    rows = list => Object.fromEntries(list.map(name => [name, taken[name]]));
  parts.push({
    name: '',
    how: '',
    places: [{ name: '', on: -1, nth: 0, at: new Matrix4(), high: 0, wide: 0 }],
    into,
    joints: assemble(into, rows(still), forParts(options, taken, still)),
  });
  // builds a part for the joints found, once for each shape they ask for
  const put = ({ name, mine, found }) => {
    const axis = AXES[movementOf(moves[name]).axis];
    for (const { of, list } of alike(found)) {
      const seen = { ...of, at: axis(of).invert().multiply(of.at) },
        shape = newInto(),
        joints = assemble(
          shape,
          { base: { part: base, joint: seen }, ...rows(mine), [name]: { ...taken[name], on: 'base.here' } },
          forParts(options, taken, mine),
        ),
        rim = rimOf(joints[name]);
      parts.push({
        name,
        how: moves[name],
        places: list.map(({ name: own, joint, on, nth, scale }) => ({
          name: own,
          on,
          nth,
          at: axis(joint).scale(new Vector3(scale, scale, scale)),
          high: rim ? rim * scale : (joint.deep ?? 0),
          wide: joint.wide ?? 0,
        })),
        into: shape,
        joints,
      });
    }
  };
  // The joints that `where` names, on each of the places of the part they are on.
  const standing = where => {
    const [from, joint, one] = where.split('.');
    return parts.flatMap((part, on) =>
      [part.joints[from] ?? []]
        .flat()
        .flatMap(made => (one === undefined ? made[joint] : made[joint]?.[one]) ?? [])
        .flatMap(joint => part.places.flatMap((place, nth) => (place.name === part.name ? [{ joint, on, nth }] : []))),
    );
  };
  // A rope is built once, along +z, as long as the longest of its places.
  const tie = name => {
    const row = { ...taken[name], ...options[name] },
      starts = standing(row.on),
      ends = standing(row.joins),
      place = new Vector3(),
      end = new Vector3(),
      frames = placesOf(parts);
    if (!starts.length || !ends.length) throw new Error(`"${name}" ties "${row.on}" to "${row.joins}": one of them is not there`);
    const places = starts.map(({ joint, on, nth }, i) => {
        const to = ends[i] ?? ends.at(-1);
        place.setFromMatrixPosition(joint.at).applyMatrix4(frames[on][nth]);
        end.setFromMatrixPosition(to.joint.at).applyMatrix4(frames[to.on][to.nth]);
        return { name, on, nth, at: joint.at, to: { on: to.on, nth: to.nth, at: to.joint.at }, high: place.distanceTo(end), wide: 0 };
      }),
      high = Math.max(...places.map(place => place.high)),
      shape = newInto(),
      here = { ...starts[0].joint, at: new Matrix4() },
      far = { ...ends[0].joint, at: new Matrix4().makeTranslation(0, 0, high) };
    parts.push({
      name,
      how: moves[name],
      places: places.map(place => ({ ...place, high })),
      into: shape,
      joints: assemble(
        shape,
        { base: { part: base, joint: here, far }, [name]: { ...taken[name], on: 'base.here', joins: 'base.there' } },
        forParts(options, taken, [name]),
      ),
    });
  };
  const wheels = []; // what rolls, and carries nothing: built last, when all that they stand on is there
  const ropes = names.filter(name => moves[name] && movementOf(moves[name]).axis === 'between');
  for (const name of names) {
    if (!moves[name] || ropes.includes(name)) continue;
    const found = standing(options[name]?.on ?? taken[name].on).map(where => ({ name, ...where })),
      group = { name, mine: goesWith(taken, moves, name), found, make: makeOf(taken, options, name) },
      same = wheels.find(({ make }) => sameMake(make, group.make));
    if (moves[name] !== 'rolls' || group.mine.length > 1) put(group);
    else if (same) same.found.push(...found);
    else wheels.push(group);
  }
  wheels.forEach(put);
  ropes.forEach(tie);
  return parts;
}
