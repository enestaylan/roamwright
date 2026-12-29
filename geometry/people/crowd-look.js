/**
 * Builds a crowd look as pure typed arrays (worker-safe): its far body for skeleton assembly
 * and its three welded instanced figures (near, medium, and light) with their gear attached.
 *
 * ```js
 * const build = createCrowdLookBuilder({ buildBody });
 * const [, look] = DEFAULT_CROWD_LOOKS[0];
 * const bodies = build(look, 1); // its near, middle and light figure, as plain arrays
 * ```
 *
 * @level whole
 * @need the bodies of one kind of person in a crowd, near and far, made on a worker
 * @module
 */

import { CROWD_GEAR, crowdGearParts } from './crowd-dress.js';
import { looksOf, mergeChoices } from './crowd-either.js';
import { crowdArrays, hairSwings } from './crowd-weld.js';
import { toolOf } from '../props/build-tool.js';

const NEAR = 3; // the detail of a body near by (figure-body.js): a crowd's people are many, and none of them is a hero
/** The levels of detail a crowd's look is built in, the nearest first. */
export const LOOK_DETAILS = Object.freeze([NEAR, 1, 2]);

// A look whose right hand is closed on the tool its gear has it hold.
function closedOn(look, { pieces = CROWD_GEAR, kinds }) {
  if (look.fist || look.hands?.hold) return look;
  for (const piece of look.gear ?? []) {
    const { tool, on = 'hand' } = typeof piece === 'string' ? { tool: piece } : piece,
      hold = on === 'hand' && !pieces[tool] ? toolOf(tool, kinds).hold : null;
    if (hold?.r && !hold.left) return { ...look, fist: hold.r };
  }
  return look;
}

/**
 * Builds a crowd look's far body and its three welded detail levels (near, medium, light).
 * The far body (lod 1) is built first so its proportions match skeleton assembly.
 *
 * @param {(look: object, seed: number, lod: number) => { parts: object, sx: number }} buildBody Figure body builder (`createFigureBuilder().buildBody`).
 * @param {object} look Figure look specification dyed with the crowd marker hues; its `gear` names the pieces worn over it (`CROWD_GEAR`), its
 *   `either` what some of its people wear and others do not (`looksOf`, crowd-either.js).
 * @param {number} seed Deterministic seed for body variation.
 * @param {object} [options] Forwarded to `crowdGearParts` (`{ hash, dyeColor, pieces, kinds }`).
 * @returns {{ far: object, figures: ReturnType<typeof crowdArrays>[] }}
 */
export function buildCrowdLook(buildBody, look, seed, options = {}) {
  const all = looksOf(look),
    person = !!look.person,
    build = (one, detail) => buildBody({ ...closedOn(one, options), ...(person ? { dyed: true } : { ofCrowd: true }) }, seed, detail),
    made = build(all[0].look, 1),
    // the rig is hung on the far body, whose head it takes for one of the kit's own unless told otherwise
    far = person ? { ...made, known: false } : made,
    weld = (body, { gear, hood }, level) =>
      crowdArrays(body.parts, crowdGearParts(gear, far.sx, Math.min(level, 1), hood ? { ...options, hood } : options), {
        supple: person && level < 2,
        paint: body.paint,
        hands: body.handSkin,
        made: body.made,
        short: body.short,
        swings: hairSwings(look),
      });
  return {
    far,
    figures: [person ? NEAR : 0, 1, 2].map((detail, level) =>
      mergeChoices(
        all.map((one, i) => weld(level === 1 && !i ? far : build(one.look, detail), one.look, level)),
        all,
        look.either,
      ),
    ),
  };
}

/**
 * Creates a reusable crowd-look builder bound to a world's figure body builder, hash function and pieces of gear.
 *
 * @param {object} config
 * @param {(look: object, seed: number, lod: number) => { parts: object, sx: number }} config.buildBody Figure body builder.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash for the gear's details.
 * @param {number} [config.dyeColor] Optional tunic marker hex colour.
 * @param {Record<string, Function>} [config.pieces] The pieces a look's `gear` can name; a world's own go beside `CROWD_GEAR`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [config.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {(look: object, seed: number) => { far: object, figures: ReturnType<typeof crowdArrays>[] }}
 */
export function createCrowdLookBuilder({ buildBody, hash, dyeColor, pieces, kinds } = {}) {
  const options = { hash, dyeColor, pieces, kinds };
  return (look, seed) => buildCrowdLook(buildBody, look, seed, options);
}
