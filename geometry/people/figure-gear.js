/**
 * What a person carries: things worn on the body, and a tool or a weapon in the hand or put away at the hip, on the belt or across the back.
 * Its row (props/tool-kinds.js) says what it is made of and how it is carried; a world's own rows are told once (runtime/kinds/kinds.js).
 * @module
 */
import * as THREE from 'three';
import { HANGS, KIND, garmentTag } from '../bodies/garment-tags.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { satchel } from './bag-parts.js';
import { loft } from './figure-sculpt.js';
import { heldAt } from '../../motion/people/hand-grasp.js';
import { BELT, CHEST, HAND_L, HAND_R, ITEM_L, ITEM_R, STOWED } from '../bodies/figure-bones.js';
import { buildPutAway, inHand } from './carried-tools.js';
import { bowGear } from './figure-bow.js';
import { buildTool, toolOf } from '../props/tool-kinds.js';

const SHAPES = plainUnitShapes(),
  BELT_AT = 1.03, // the height a scabbard hangs from,
  BACK_AT = [1.32, 0.07], // and where a weapon slung across the back lies on it: the height, and how far from the spine
  WORN = new Set(['fiddle', 'sack', 'satchel', 'rope']); // what a look's `item` may name beside the tools: worn, not held

/**
 * The row of what someone carries for use, by their look's `item`.
 *
 * @param {{ item?: string | null }} look
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {import('../props/tool-kinds.js').ToolKind | null} Its row, or null for one who carries nothing, or only something worn.
 */
function toolCarried({ item }, kinds) {
  return item && !WORN.has(item) ? toolOf(item, kinds) : null;
}
// What hangs from the belt at the right hip, its front turned out from the body.
const OUTWARD = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
/** Turns a loft's rings along y into rings along z. */
const HORIZ = new THREE.Matrix4().makeRotationX(Math.PI / 2);
/**
 * Things worn on the body, built before the arms.
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function wornItems(fig) {
  const { body, L: look, lod } = fig,
    hip = fig.trunk.hipX + 0.026; // just off the hip
  fig.kit.worn?.(fig); // what the world's own looks wear (createFigureBuilder, worn)
  if (look.item === 'fiddle') {
    body.box(0.04, 0.98, -0.2, 0.2, 0.36, 0.07, fig.wood, 0, 0, 0.4);
    body.box(-0.1, 1.32, -0.2, 0.04, 0.28, 0.04, C(0x3a2818), 0, 0, 0.4);
  }
  if (look.item === 'sack') {
    if (!lod) body.tv = garmentTag(HANGS, KIND.linen);
    body.add(SHAPES.sph, C(0x8a7a5a), TRS(-hip, 1.0, -0.24, 0.5, 0.66, 0.42));
    body.tv = 0;
  }
  if (look.item === 'satchel') {
    const side = Math.min(hip, fig.trunk.at(BELT_AT).rx); // the belt lies closer than the hips and the skirts under it
    satchel(body, { at: OUTWARD.clone().setPosition(side, BELT_AT, 0), bone: BELT, detail: lod ? 1 : 0, clear: hip - side });
  }
  if (look.item === 'rope') body.add(SHAPES.cyl6, C(0x8a7a5a), TRS(hip - 0.01, 0.8, 0.04, 0.18, 0.08, 0.18));
}
/**
 * A part on a bone, in `frame`: add puts a shape in it, rod a tube of rings along z ([z, half thickness, half width, colour]), col a
 * tube of rings along y starting at z.
 * @param {object} body - The figure's GB builder.
 * @param {number} bone - The bone it is skinned to.
 * @param {THREE.Matrix4} frame - Its frame in the body.
 * @returns {{add: Function, rod: Function, col: Function}} The part, each method returning it again.
 */
function part(body, bone, frame) {
  const along = frame.clone().multiply(HORIZ),
    parts = {
      add(geo, col, m) {
        body.bone = bone;
        body.M = frame;
        body.add(geo, col, m);
        body.bone = 0;
        body.M = null;
        return parts;
      },
      rod(rings, seg = 6) {
        body.M = along;
        loft(
          body,
          0,
          0,
          0,
          rings.map(r => [r[0], r[1], r[2], 0, 0, r[3], bone]),
          seg,
        );
        body.M = null;
        return parts;
      },
      col(z, rings, seg = 4) {
        body.M = frame;
        loft(
          body,
          0,
          0,
          z,
          rings.map(r => [r[0], r[1], r[2], 0, 0, r[3], bone]),
          seg,
        );
        body.M = null;
        return parts;
      },
    };
  return parts;
}
/**
 * The tool or weapon a person holds, and where it is put away.
 * @param {object} fig The figure being built: its look, its builder and its measures; it is told where the tool lies put away (`sheaths`).
 * @returns {void}
 */
function heldGear(fig) {
  const { body, L: look, lod, sx, trunk, tool } = fig;
  fig.sheaths = null;
  if (!tool) return;
  const { hold } = tool,
    { wood, steel, leather, metal } = fig,
    stuffs = { wood, steel, leather, metal, iron: C(0x2a2622) },
    detail = Math.min(lod, 2),
    backZ = -(trunk.reach(BACK_AT[0], -1, 1, BACK_AT[1]) + (look.cloak ? 0.07 : 0.025)); // behind the shoulder blades, over a cloak if one is worn
  if (hold.bow) return bowGear(fig, hold.r, backZ);
  const sides = hold.both ? [1, -1] : [hold.left ? -1 : 1];
  for (const side of sides)
    buildTool(
      body,
      tool,
      // on the bone that is slung, laid down, taken or hidden; what lies on a palm goes with the hand
      { at: inHand(hold, { sx }, side), bone: hold.flat ? (side > 0 ? HAND_R : HAND_L) : side > 0 ? ITEM_R : ITEM_L, detail },
      { stuffs },
    );
  if (!hold.stow || hold.bare) return; // carried bare: nothing is worn to put it in, and it never goes back
  // where each hand's weapon lies put away, for drawing it out along its length: the frame of the one put away (its grip's middle, z along the
  // blade), and the middle of the hand's grip, in the body as built
  const place = hold.stow,
    bearer = {
      sx,
      hipX: trunk.at(BELT_AT).rx + 0.034,
      backZ,
      cloaked: !!look.cloak,
      wrapped: trunk.cloaked,
      lies: trunk.lies?.bind(trunk),
      reach: trunk.reach?.bind(trunk),
    },
    hands = [null, null];
  let ends;
  // at the belt a sheath at each hip, each drawn from by the hand on its side
  for (const side of place === 'belt' ? [-1, 1] : [1]) {
    const { frame, ...own } = buildPutAway(body, tool, {
      place,
      bearer,
      bones: { worn: BELT, tool: STOWED, back: CHEST },
      side,
      detail,
      stuffs,
    });
    ends = own;
    hands[side > 0 ? 0 : 1] = { frame: frame.toArray(), grip: heldAt(sx, side, hold.r) };
  }
  fig.sheaths = { kind: place, ...ends, hands };
}

export { HORIZ, heldGear, part, toolCarried, wornItems };
