/**
 * Where a tool lies on whoever carries it, by its row's `hold`: in a hand, at the hip, at the belt or across the back; the same for a
 * person built one by one and for a crowd's.
 *
 * @level whole
 * @module
 */
import * as THREE from 'three';
import { SHOULDERS } from '../bodies/figure-bones.js';
import { heldAt } from '../../motion/people/hand-grasp.js';
import { backLoops } from './back-loops.js';
import { buildSheath, buildTool } from '../props/tool-kinds.js';
import { paint } from '../builder/stuff.js';

const LAID = [-0.05, 0.75], // what of a weapon, before and behind its grip, a back holds it up by
  SLACK = 0.004, //        and how far off the cloth its strap leaves it
  SLUNG = [0.15, 1.5, 0, -0.25, -0.95, -0.14, -0.02]; // slung across the back, hilt over the right shoulder (ToolHold, lies)

/**
 * A frame that is aimed.
 *
 * @param {number[]} at Where its origin is.
 * @param {number[]} along The way its z runs.
 * @param {number[]} facing What its y is square to, as to its z: the way its x comes nearest to.
 * @returns {THREE.Matrix4} The frame.
 */
export function aimedFrame(at, along, facing) {
  const z = new THREE.Vector3(...along).normalize(),
    y = new THREE.Vector3().crossVectors(z, new THREE.Vector3(...facing)).normalize(),
    x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at);
}

/**
 * What of a bearer's body a tool lies against.
 *
 * @typedef {object} Bearer
 * @property {number} sx How far out the arms hang, metres.
 * @property {number} hipX How far out from the middle a hip carries a thing.
 * @property {number} backZ Where, behind the middle (-z), what is slung lies.
 * @property {boolean} [cloaked] Whether a cloak hangs from the shoulders. @property {boolean} [wrapped] Whether one covers the hips.
 * @property {Function} [lies] Where a thing lies against the back as dressed (person-dress.js), where that is known.
 * @property {Function} [reach] How far the dressed trunk reaches (person-dress.js).
 */

/**
 * The frame of a tool put away.
 *
 * @param {import('../props/tool-kinds.js').ToolKind} tool Its row.
 * @param {'hip' | 'belt' | 'back'} place Where.
 * @param {Bearer} bearer
 * @param {number} [side=1] At the belt: 1 the right hip, -1 the left.
 * @returns {THREE.Matrix4} Its grip's middle, z along it.
 */
export function putAway({ hold, sheath }, place, { hipX, backZ, cloaked, wrapped, lies }, side = 1) {
  // a scabbard hangs steeper beside a cloak, which its end would stand through
  if (place === 'hip') return aimedFrame([-hipX, 1.045, 0.03], [-0.1, -0.9, wrapped ? -0.08 : -0.42], [1, 0, 0]);
  // at the belt a blade hangs in its sheath, and what has none is thrust through from below, its head above
  if (place === 'belt' && !sheath) return aimedFrame([side * (hipX + 0.01), 0.87, 0.02], [side * -0.06, 0.99, 0.1], [1, 0, 0]);
  if (place === 'belt') return aimedFrame([side * hipX, 1.03, 0.0], [side * 0.12, -0.95, -0.28], [1, 0, 0]);
  const { lies: how = SLUNG, turned = 0, head } = hold,
    [x, y, out, dx, dy, over, bare] = how,
    long = Math.hypot(dx, dy),
    on = lies?.([x, y], [dx, dy], ...LAID, head),
    frame = on
      ? aimedFrame([x, y, -(on.out + hold.r + SLACK)], [dx / long, dy / long, -on.slope], [0, 0, 1])
      : aimedFrame([x, y, backZ + out], [dx, dy, cloaked ? over : bare], [0, 0, 1]);
  return turned ? frame.multiply(new THREE.Matrix4().makeRotationZ(turned)) : frame;
}

/**
 * The frame of a tool in a hand. One that is `flat` lies on the open palm.
 *
 * @param {import('../props/tool-kinds.js').ToolHold} hold How it is carried: `r`, the radius the fingers close on, metres, and `flat`.
 * @param {{ sx: number }} bearer How far out the arms hang, metres.
 * @param {number} [side=1] 1 the right hand, -1 the left.
 * @returns {THREE.Matrix4} Its grip's middle, z along it.
 */
export function inHand(hold, bearer, side = 1) {
  const { r, flat } = hold,
    { sx } = bearer,
    at = flat ? [side * (sx - 0.017), SHOULDERS - 0.705, 0.004] : heldAt(sx, side, r);
  return new THREE.Matrix4().makeTranslation(...at);
}

/**
 * Builds a tool put away, with what it is put into. Of a `recipe` in a sheath the hilt alone is built, and that not from afar.
 *
 * @param {object} into The builder.
 * @param {import('../props/tool-kinds.js').ToolKind} tool Its row.
 * @param {object} o
 * @param {'hip' | 'belt' | 'back'} o.place Where.
 * @param {Bearer} o.bearer
 * @param {{ worn: number, tool: number, back: number }} o.bones What moves the thing it is put into, itself, and a harness's loops.
 * @param {number} [o.side] At the belt: 1 the right hip, -1 the left.
 * @param {number} [o.detail]
 * @param {object} o.stuffs The bearer's stuffs (buildTool).
 * @param {object} [o.own] What is told of the tool itself.
 * @returns {{ frame: THREE.Matrix4, mouth: number, tip: number }} Where it lies, and how far along it the mouth and the end of its sheath are.
 */
export function buildPutAway(into, tool, { place, bearer, bones, side, detail = 0, stuffs, own = {} }) {
  const { hold, recipe, sheath } = tool,
    at = putAway(tool, place, bearer, side),
    whole = { ...own, at, bone: bones.tool, detail };
  if (sheath && place !== 'back') {
    const ends = buildSheath(into, tool, { ...stuffs, at, bone: bones.worn, detail });
    // of what is in it the hilt alone is seen, and that not from afar
    if (!detail)
      buildTool(into, { hold, recipe: { hilt: recipe.hilt } }, { at, bone: bones.tool, ...(own.hilt && { hilt: own.hilt }) }, { stuffs });
    return { frame: at, ...ends };
  }
  buildTool(into, tool, whole, { stuffs });
  if (place === 'back' && hold.loops)
    backLoops(into, at, bearer, {
      loops: hold.loops,
      gripRadius: hold.r,
      detail,
      hide: paint(into, hold.hide ?? stuffs.leather),
      bone: bones.back,
    });
  return { frame: at, mouth: 0, tip: 0 };
}
