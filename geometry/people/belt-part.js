/**
 * A belt by itself, and with what hangs on it: round clothes on a stand, round a body of your own, or lying on a table.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { beltWith } from 'roamwright/geometry/people/belt-part.js';
 * import { buildTool } from 'roamwright/geometry/props/build-tool.js';
 *
 * const into = new GeometryBuilder();
 * const { belt } = beltWith(into, { colour: 0x33261a, pouch: { colour: 0x7a4a2a } });
 * buildTool(into, 'hammer', { at: belt.leftHung.at });
 * ```
 *
 * @level part
 * @need a belt, and things to hang on it
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { assemble, definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { pouch } from './bag-parts.js';
import { BELT, HIDE, addBuckle } from './belts.js';
import { addStrap, ovalLine } from './figure-straps.js';
import { addBeltCharms } from './trinkets.js';
import { boundTo } from './worn-bones.js';

const WAIST = [0.33, 0.25], // a middling one with clothes on, how broad and how deep
  UP = new Vector3(0, 1, 0),
  outOf = ({ at }, far) => new Vector3(0, 0, far).applyMatrix4(at),
  DOWN = new Matrix4().makeRotationX(Math.PI / 2); // from going out of the belt to hanging down from it

/**
 * A belt. It lies level round its joint, its buckle toward +z. On clothes (`on: 'clothes.waist'`) it goes round all that is worn there; on
 * anything else it goes round an oval as `broad` and `deep` as the joint is, or as it is told.
 *
 * `colour` is its hide's and `buckle` its metal's, 0 for none; `wide` and `thick` are its own, and `tongue` how far its end hangs down past the
 * buckle, all of a common one's size and `size` times as large. `charms` hangs beads and teeth from it. `hooks` are places for things of yours, radians round from the front toward the wearer's left.
 *
 * Joints: `front`, `back`, `left`, `right` and `hooks` (a list), each on its outer side, going out, with y up, for what hangs flat against it; and
 * `leftHung` and `rightHung`, which go down, for a tool or a sword: so far out as `clear` says, past the skirts and hips under it.
 */
const belt = definePart(
  'belt',
  {
    colour: [0x33261a],
    buckle: [BELT.buckle],
    wide: [BELT.wide, 0.005, 1, 'm'],
    thick: [BELT.thick, 0.001, 0.1, 'm'],
    tongue: [BELT.tongue, 0, 2, 'm'],
    size: [1, 0.05, 60, 'times'],
    broad: [null, 0.02, 20, 'm'],
    deep: [null, 0.02, 20, 'm'],
    charms: [false],
    clear: [0.045, 0, 5, 'm'],
    hooks: [[]],
  },
  (into, own) => {
    const { at, bone, detail, fits, wide, thick, size } = own,
      far = detail > 0,
      round = !own.broad && !own.deep && fits?.line,
      across = own.broad ?? fits?.wide ?? WAIST[0] * size,
      oval = () => ovalLine(across, own.deep ?? fits?.deep ?? across * (WAIST[1] / WAIST[0]), far),
      // what it goes round is as large as it is; the belt is made of a common one's size there, and drawn as much larger as it is told
      line = (round || oval()).map(point => ({ ...point, at: point.at.map(v => v / size), lean: point.lean / size })),
      frame = at ?? new Matrix4(),
      worn = { ...own, bar: (BELT.bar * wide) / BELT.wide };
    boundTo(into, { at: frame.clone().scale(new Vector3(size, size, size)), moves: new Map(), rest: bone }, () => {
      addStrap(into, line, { wide, thick, colour: C(own.colour), tag: HIDE });
      if (far) return;
      if (own.charms) addBeltCharms(into, line);
      addBuckle(into, line[0], worn);
    });
    // the place on it that is that far round from the front
    const place = turn => {
        const way = [Math.sin(turn), Math.cos(turn)],
          most = line.reduce((best, point) => {
            const along = ([x, , z]) => (x * way[0] + z * way[1]) / (Math.hypot(x, z) || 1);
            return along(point.at) > along(best.at) ? point : best;
          }),
          out = new Vector3(most.out[0], 0, most.out[2]).normalize(),
          joint = new Matrix4()
            .makeBasis(new Vector3().crossVectors(UP, out), UP, out)
            .setPosition(...most.at.map((v, k) => (v + most.out[k] * thick) * size));
        return { at: frame.clone().multiply(joint), wide: wide * size, deep: wide * size, bone };
      },
      [left, right] = [place(Math.PI / 2), place(-Math.PI / 2)],
      hanging = joint => ({
        ...joint,
        at: joint.at
          .clone()
          .multiply(DOWN)
          .setPosition(outOf(joint, own.clear * size)),
      });
    return {
      front: place(0),
      left,
      back: place(Math.PI),
      right,
      hooks: own.hooks.map(place),
      leftHung: hanging(left),
      rightHung: hanging(right),
    };
  },
);

/** A belt with a pouch: change a row, or add your own (`{ part: satchel, on: 'belt.right' }`, bag-parts.js). */
const BELT_PARTS = Object.freeze({
  belt: { part: belt, hooks: [-0.75] },
  pouch: { part: pouch, on: 'belt.hooks' },
});

/**
 * Builds a belt with what hangs on it.
 *
 * @param {object} into The builder.
 * @param {object} [options] What the whole is told (assemble.js); a part by its name is told alone, `null` leaves it out.
 * @param {Object<string, object>} [recipe] Its parts.
 * @returns {Object<string, object>} The joints of each part by its name.
 */
const beltWith = (into, options, recipe = BELT_PARTS) => assemble(into, recipe, options);

export { BELT_PARTS, belt, beltWith };
