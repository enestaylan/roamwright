/**
 * A prop some parts of which move by themselves while it is seen: a door that opens and is slammed, a ship's ramp run out and let fall, a lid, a
 * drawer, what hangs and swings. Each part is a list of things or a shape of its own, and the way it goes is rows of data.
 *
 * ```js
 * import { MeshStandardMaterial } from 'three';
 * import { lid } from 'roamwright/geometry/props/box-parts.js';
 * import { createMovingProp } from 'roamwright/rendering/props/moving-prop.js';
 *
 * const material = new MeshStandardMaterial({ vertexColors: true });
 * const { group, update } = createMovingProp(
 *   [
 *     { build: [{ thing: 'chest', lid: null }] },
 *     { build: into => lid(into, { wide: 0.95, deep: 0.52 }), at: [0, 0.46, -0.26], track: [[0, {}], [1.2, { tip: -1.4 }], [6, {}], [6.3, { tip: 0 }]] },
 *   ],
 *   { material },
 * );
 * scene.add(group);
 * update(3); // seconds from its beginning
 * ```
 *
 * @level whole
 * @need a prop that opens, slides or drops by itself in a scene: a door, a lid, a ramp
 * @module
 */
import { Group } from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { buildGroup } from '../../geometry/props/thing-group.js';
import { poseAmong } from '../../motion/machines/set-motion.js';
import { createTopple } from '../../motion/physics/topple.js';

const WAYS = ['x', 'y', 'z', 'turn', 'tip', 'roll'];

const placeOf = word => {
    const place = WAYS.indexOf(word);
    if (place < 0) throw new Error(`A moving part goes by ${WAYS.join(', ')}, not "${word}"`);
    return place;
  },
  swingsOf = (sways = {}) => Object.entries(sways).map(([word, [far, fast, from = 0]]) => [placeOf(word), far, fast, from]);

// A track's words as the numbers `poseAmong` reads: what a row does not say stays as the row before had it.
function numbered(track) {
  const pose = WAYS.map(() => 0);
  return track.map(([seconds, words, ease]) => {
    for (const word in words) pose[placeOf(word)] = words[word];
    return [seconds, ...pose, ease];
  });
}

/**
 * Stands one part of a prop in its group, in a frame of its own that it moves in.
 *
 * @param {Group} group
 * @param {{ build: any, at?: number[], faces?: number }} part As {@link MovingPart} has them.
 * @param {{ material?: object, shadow?: boolean, houses?: object }} [options] As `createMovingProp` takes them.
 * @returns {Group} What moves.
 */
export function standPart(group, { build, at = [0, 0, 0], faces = 0 }, { material, shadow = true, houses } = {}) {
  const builder = new GeometryBuilder(),
    stand = new Group(),
    part = new Group();
  if (build.isObject3D) part.add(build);
  else {
    if (typeof build === 'function') build(builder);
    else buildGroup(builder, build, { houses });
    builder.mesh(material, part, shadow);
  }
  stand.position.set(...at);
  stand.rotation.y = faces;
  group.add(stand.add(part));
  return part;
}

/**
 * A part of it.
 *
 * @typedef {object} MovingPart
 * @property {object[] | ((builder: GeometryBuilder) => void) | import('three').Object3D} build Its things and tools as rows (`buildGroup`), what writes its shape,
 *   or something drawn already: a still beast, a veil. The origin is what it turns about.
 * @property {number[]} [at] Where that origin is in the prop, `[x, y, z]` metres.
 * @property {number} [faces=0] Which way its front looks, radians from +z towards +x; it moves in its own frame.
 * @property {Array<[number, object, Function?]>} [track] How it goes: `[seconds, { x, y, z, turn, tip, roll }, ease]`, metres and radians from where it
 *   stands. What a row does not say stays as it was. It eases from row to row, or as the function `ease` has it (0 to 1 of 0 to 1).
 * @property {{ after: number, high: number, to: number, from?: number, push?: number, springs?: number }} [drops] It is let go `after` so many seconds and falls about its
 *   origin by its own weight, `high` metres long, until it strikes something at the lean `to`, radians (under 0, to its back), and springs a little. `push`:
 *   radians a second it is sent over with: a gate that is shouldered down.
 * @property {Object<string, [number, number, number?]>} [sways] What it does without end besides, by the same words as a track's: `{ tip: [0.16, 2.3], turn: [0.2, 3.1, 0.5] }`
 *   swings it so far to either side, metres or radians, so many radians of a sine a second, the third where in it it begins.
 * @property {[number, number]} [shown] From when to when it is seen, seconds; always if not said.
 */

/**
 * Makes one.
 *
 * @param {MovingPart[]} parts
 * @param {object} [options]
 * @param {import('three').Material} [options.material] What it is drawn with, where a part of it is not drawn already.
 * @param {{ buildInto: Function }} [options.houses] A house kit (`createHouseKit`), for rows that name a kind of house.
 * @param {boolean} [options.shadow=true] Whether it casts a shadow.
 * @returns {{ group: Group, parts: Group[], update: (seconds: number) => void }} The prop, its parts in their order, and what puts them where they are so long after
 *   its beginning; any moment may be asked for, in any order.
 */
export function createMovingProp(parts, { material, shadow = true, houses } = {}) {
  const group = new Group(),
    pose = new Float64Array(WAYS.length),
    made = parts.map(({ track, drops, sways, shown, ...made }) => {
      const part = standPart(group, made, { material, shadow, houses });
      const { after = 0, to = 0, high = 1, from, push, springs } = drops ?? {},
        fall = drops && createTopple({ height: high, to: Math.abs(to), from, push, springs });
      return { part, rows: track && numbered(track), swings: swingsOf(sways), fall, after, way: Math.sign(to), shown };
    });
  function update(seconds) {
    for (const { part, rows, swings, fall, after, way, shown } of made) {
      if (shown) part.visible = seconds >= shown[0] && seconds < shown[1];
      if (rows) poseAmong(rows, seconds, pose);
      else pose.fill(0);
      for (const [place, far, fast, from] of swings) pose[place] += far * Math.sin(seconds * fast + from);
      const [x, y, z, turn, tip, roll] = pose;
      part.position.set(x, y, z);
      part.rotation.set(tip + (fall && seconds > after ? way * (fall.at(seconds - after) - fall.at(0)) : 0), turn, roll);
    }
  }
  update(0);
  return { group, parts: made.map(({ part }) => part), update };
}
