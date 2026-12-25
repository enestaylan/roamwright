/**
 * A whole whose parts can move, built as it stands at one moment: a bridge half drawn up, an engine wound, a hook let down. For what never moves in
 * a picture; it is then part of what it is built into, and costs nothing of its own. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { GATES } from 'roamwright/geometry/machines/gate-kinds.js';
 * import { assembleAs } from 'roamwright/geometry/builder/posed-build.js';
 *
 * const { recipe, moves } = GATES.barrier;
 * assembleAs(new GeometryBuilder(), recipe, moves, {}, { open: 0.5 });
 * ```
 *
 * @level part
 * @need a machine that stands still, half open or let down, in one shape with what is round it
 * @module
 */
import { Matrix4 } from 'three';
import { poseParts } from '../../motion/machines/pose-parts.js';
import { assemble } from './assemble.js';
import { layFrame } from './builder-frame.js';
import { splitMoving } from './moving-parts.js';

const NOTHING = { M: null, bone: 0, add() {}, box() {}, raw() {} };

// A builder that writes all it is given into another, once in each of these frames.
class PlacedBuilder {
  constructor(into, frames) {
    const takeOff = layFrame(into),
      base = into.M; // with the builder's own origin in it
    takeOff();
    this.into = into;
    this.places = frames.map(frame => (base ? base.clone().multiply(frame) : frame.clone()));
    this.corners = [];
    this.bone = into.bone;
    this.M = null;
  }
  get M() {
    return this.own;
  }
  set M(own) {
    this.own = own;
    this.frames = own ? this.places.map(place => place.clone().multiply(own)) : this.places;
  }
  each(write) {
    const { into, frames, bone } = this,
      { M, bone: before, ox, oy, oz } = into;
    into.bone = bone;
    into.ox = into.oy = into.oz = 0;
    for (const frame of frames) {
      into.M = frame;
      write(into);
    }
    Object.assign(into, { M, bone: before, ox, oy, oz });
  }
  add(...told) {
    this.each(into => into.add(...told));
  }
  box(...told) {
    this.each(into => into.box(...told));
  }
  // corner by corner: a triangle goes to one place whole before it goes to the next
  raw(...corner) {
    if (this.frames.length === 1) return this.each(into => into.raw(...corner));
    this.corners.push(corner);
    if (this.corners.length < 3) return undefined;
    this.each(into => this.corners.forEach(told => into.raw(...told)));
    this.corners.length = 0;
    return undefined;
  }
}

const placed = (into, frames) =>
  typeof into.add === 'function'
    ? new PlacedBuilder(into, frames)
    : Object.fromEntries(
        Object.entries(into)
          .filter(([, builder]) => typeof builder?.add === 'function')
          .map(([stuff, builder]) => [stuff, new PlacedBuilder(builder, frames)]),
      );

// A part's joints, where one of its places is.
const jointsAt = (made, frame) =>
  Array.isArray(made)
    ? made.map(each => jointsAt(each, frame))
    : made?.at instanceof Matrix4
      ? { ...made, at: frame.clone().multiply(made.at) }
      : Object.fromEntries(Object.entries(made ?? {}).map(([name, joint]) => [name, joint && jointsAt(joint, frame)]));

/**
 * Builds a whole as it stands when it does what `state` says.
 *
 * @param {object} into A builder or a kit of them.
 * @param {Object<string, object>} recipe As `assemble` takes it.
 * @param {Object<string, string | object | Function>} [moves] How its parts move, as `splitMoving` takes them (moving-parts.js).
 * @param {object} [options] As `assemble` takes them.
 * @param {object | null} [state] What it does (`movePart`, motion/machines/part-moves.js); null for as its parts are built.
 * @returns {Object<string, Object<string, import('./assemble.js').Joint>>} The joints of each part, where they then are.
 */
export function assembleAs(into, recipe, moves = {}, options = {}, state = null) {
  if (!state) return assemble(into, recipe, options);
  // once with nothing to build in, to know where all parts are, and then in those places
  const posed = poseParts(splitMoving(() => NOTHING, recipe, moves, options)),
    joints = {};
  posed.pose(state);
  const frames = posed.parts.map(part => part.frames),
    isSeen = frame => frame.determinant() !== 0;
  let next = 0;
  const parts = splitMoving(() => placed(into, frames[next++].filter(isSeen)), recipe, moves, options);
  parts.forEach(({ joints: made }, i) => {
    for (const [name, each] of Object.entries(made)) {
      if (name === 'base') continue;
      const all = frames[i].flatMap(frame => jointsAt(each, frame));
      joints[name] = all.length > 1 ? all : all[0];
    }
  });
  return joints;
}
