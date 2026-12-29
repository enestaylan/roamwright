/**
 * The near head of one of a crowd (rendering/people/crowd-heads.js draws it): what figure-body.js builds for a known person's head, without
 * the body under it, and with as many of the hair's locks as are ever drawn at the distance people of a crowd are met at. Plain
 * arrays, so that a worker can make it.
 *
 * @level part
 * @module
 */

import { lookWith } from './crowd-either.js';
import { crowdHands } from './crowd-hands.js';
import { bendToOwn, ofHead } from './crowd-own-form.js';
import { overCloth } from './hair-over-cloth.js';
import { BODY_SKIN } from './neck-join.js';
import { neckWithin } from './neck-within.js';
import { shadeIndex } from '../meshes/shade-index.js';

const LOCKS = { short: 0.6, hanging: 0.9 }, // the share of a head's locks that is kept, each the broader for it (figure-near-skins.js): a head of a
  //   crowd is seen from a step away, not from a hand's breadth. Of hair that hangs nearly all is: with fewer it falls apart in strings, as if wet
  BIB = { down: 0.2, out: 0.115, over: 0.02 }, // metres under the foot of the neck, and to either side, to which the throat and chest go with the head,
  //   (an armpit begins farther out, where a raised or a drawn back arm would bring it through a sleeve) and by how much they go over the body's own skin, which ends there
  HANGS_BELOW = 1.6, // metres
  BODY = 3, // the level of detail whose arms the hands are set on (figure-body.js): the body a crowd is drawn with near by
  HAND_SHADE = 0.008, // the cubes the hands' shade is drawn together in (metres)
  ARMS = 1.1, // metres from a head to which its hands reach
  LIKE = 1e-3,
  CORNERS = 3;

// The mesh's arrays with only the points these corners use, and the corners numbered anew; `also` are corners over the same points
// (those of its shade), of which the triangles whose points are all kept stay.
function only(skin, corners, also) {
  const { index: _index, ...names } = skin,
    count = skin.position.length / 3,
    now = new Int32Array(count).fill(-1),
    kept = [];
  for (const at of corners)
    if (now[at] < 0) {
      now[at] = kept.length;
      kept.push(at);
    }
  const shade = [];
  for (let i = 0; i < also.length; i += CORNERS) {
    const [a, b, c] = [now[also[i]], now[also[i + 1]], now[also[i + 2]]];
    if (a >= 0 && b >= 0 && c >= 0) shade.push(a, b, c);
  }
  const index = new (kept.length > 65535 ? Uint32Array : Uint16Array)(corners.length);
  for (let i = 0; i < corners.length; i++) index[i] = now[corners[i]];
  const out = { index };
  for (const [name, from] of Object.entries(names)) {
    const size = from.length / count,
      to = (out[name] = new from.constructor(kept.length * size));
    for (let i = 0; i < kept.length; i++) for (let k = 0; k < size; k++) to[i * size + k] = from[kept[i] * size + k];
  }
  return { skin: out, shade: new index.constructor(shade) };
}

// The corners of the head and neck and of the body's skin about them (`BIB`), and the height of the neck's foot.
function headAndThroat({ position, aTag }, index) {
  const body = at => Math.abs(aTag[at] - BODY_SKIN) < LIKE;
  let foot = Infinity;
  for (let i = 0; i < position.length / 3; i++) if (!body(i)) foot = Math.min(foot, position[i * 3 + 1]);
  const near = at => position[at * 3 + 1] > foot - BIB.down && Math.abs(position[at * 3]) < BIB.out,
    kept = [];
  for (let i = 0; i < index.length; i += CORNERS)
    if (near(index[i]) && near(index[i + 1]) && near(index[i + 2])) kept.push(index[i], index[i + 1], index[i + 2]);
  return { kept, foot };
}

// How much of the hair hangs lower than the ears.
function hangingShare({ position }) {
  let low = 0;
  for (let i = 1; i < position.length; i += 3) if (position[i] < HANGS_BELOW) low++;
  return low / (position.length / 3);
}

// The head's arrays and the hands' one after the other, and the corners of their shade.
function joined(first, second) {
  const count = first.skin.position.length / 3,
    out = {},
    corners = first.skin.index.length + second.index.length,
    Corners = count + second.position.length / 3 > 65535 ? Uint32Array : Uint16Array,
    after = second.index.map(i => i + count),
    cast = shadeIndex(second, HAND_SHADE).map(i => i + count);
  for (const [name, from] of Object.entries(first.skin)) {
    if (name === 'index') continue;
    out[name] = new from.constructor(from.length + second[name].length);
    out[name].set(from);
    out[name].set(second[name], from.length);
  }
  out.index = new Corners(corners);
  out.index.set(first.skin.index);
  out.index.set(after, first.skin.index.length);
  const shade = new Corners(first.shade.length + cast.length);
  shade.set(first.shade);
  shade.set(cast, first.shade.length);
  return { skin: out, shade };
}

/**
 * @typedef {object} CrowdHead
 * @property {object} flesh - The skin of head and neck, and of the hands: its arrays, as flesh-mesh.js lays them out.
 * @property {?import('./crowd-hands.js').CrowdHands} hands - How the hands bend, without their arrays; null for one in gloves, or whose own stay.
 * @property {object} hair - The hair's.
 * @property {Uint16Array|Uint32Array} shade - The corners the flesh casts its shade with.
 * @property {Uint16Array|Uint32Array} hairShade - The corners the hair does.
 * @property {number} always - How many of the hair's corners are drawn at any distance.
 * @property {number} kept - The share of its locks that it has.
 * @property {?object} marks - What is drawn on the skin (figure-body.js).
 * @property {number} up - How far above the head's joint the middle of its bounds is; `reach` of flesh and hair from there.
 * @property {{ flesh: number, hair: number }} reach
 * @property {number} from - The height above which the body's own skin and hair are left out, and how far `out` to either side (metres, in the
 *   figure as it is modelled).
 * @property {number} out
 * @property {{ eye: number[], brow: number[] }} sockets - Where the right eye and the right brow turn, metres in the figure as it is modelled.
 * @property {number} open - How far its lids turn from shut to wide open, radians, and which share of that they are drawn down at `rest`.
 * @property {number} rest
 */

/**
 * Makes the near head of one look of a crowd.
 *
 * @param {(look: object, seed: number, lod: number) => object} buildBody figure-body.js's.
 * @param {object} look The look, with the `skin` and `hair` of whoever wears it.
 * @param {number} seed The look's.
 * @param {{ locks?: { short: number, hanging: number }, press?: ?function(Float32Array, number): void, lay?: ?function(object): void, fit?: ?function(object): void, own?: ?import('./crowd-own.js').OwnShape, hands?: boolean }} [options]
 *   `locks`: the share of the hair's locks that is kept, by whether it hangs below the ears;
 *   `press`: moves the point that begins at an index of an array of positions to where what is worn on the head leaves room for it;
 *   `lay`: lays the hair on what is worn below it (hair-over-cloth.js);
 *   `fit`: fits the flesh of the neck to the body it stands on (neck-within.js); without it that is the body of a `person`, whose clothes the skin of the neck is cut and drawn in by;
 *   `own`: their own shape (crowd-own.js), into which face, neck and hair are bent as the crowd's shader bends their body;
 *   `hands`: whether its hands come with it, whose fingers bend.
 * @returns {?CrowdHead} None for one whose look has no near head of its own.
 */
export function crowdHead(
  buildBody,
  look,
  seed,
  { locks = LOCKS, press = null, lay = null, fit = null, own = null, hands: bend = true } = {},
) {
  const { head, lidA, lidRest = 0, eyeP, browP } = buildBody({ ...look, clothedAt: BODY, hands: undefined, handless: true }, seed, 0);
  if (!head) return null;
  const { kept, foot } = headAndThroat(head.flesh, head.flesh.index),
    neck = only(head.flesh, kept, head.shade),
    { skin: hands, ...bends } = (bend && crowdHands(buildBody(look, seed, BODY).hands)) || {},
    hangs = hangingShare(head.hair) > 0.1,
    most = hangs ? locks.hanging : locks.short,
    share = Math.round(((head.hair.index.length - head.always) * most) / CORNERS) * CORNERS,
    hair = only(head.hair, head.hair.index.subarray(0, head.always + share), head.hairShade);
  if (fit) fit(neck.skin);
  if (press) for (const { position } of [neck.skin, hair.skin]) for (let i = 0; i < position.length; i += 3) press(position, i);
  if (lay) lay(hair.skin);
  if (own) {
    bendToOwn(neck.skin, own);
    bendToOwn(hair.skin, own, true);
  }
  const flesh = hands ? joined(neck, hands) : neck;
  return {
    flesh: flesh.skin,
    hands: hands ? bends : null,
    shade: flesh.shade,
    hair: hair.skin,
    hairShade: hair.shade,
    always: head.always,
    kept: most,
    marks: head.marks,
    up: head.up,
    reach: hands ? { ...head.reach, flesh: Math.max(head.reach.flesh, ARMS) } : head.reach,
    from: foot - BIB.down + BIB.over,
    out: BIB.out - BIB.over,
    sockets: own ? { eye: ofHead(eyeP, own), brow: ofHead(browP, own) } : { eye: eyeP, brow: browP },
    open: lidA,
    rest: lidRest,
  };
}

const COVERS = new Set(['cap', 'mantle', 'neckCloth', 'quills']); // gear that lies where a near head's own hair and neck would be

/**
 * Whether one of a crowd dressed by a cut (`garb`) may be given a near head: one whose head is bare, and a living one's.
 *
 * @param {{ helm?: unknown, hood?: unknown, mask?: unknown, skull?: number, bare?: number, gear?: string[] }} look The look (crowd-looks.js).
 * @returns {boolean} False for one under a helmet, a hood, a cap or a mantle, with a bare breast, or a bare skull.
 */
export const showsHead = look =>
  !['helm', 'hood', 'mask', 'skull', 'bare'].some(covered => look[covered]) && !look.gear?.some(piece => COVERS.has(piece));

/**
 * Makes the near head of one of a crowd: a face from the look's seed, bent to what is their own of it, and its hair over the clothes.
 * Their hands stay the body's own, closed on whatever they carry.
 *
 * @param {(look: object, seed: number, lod: number) => object} buildBody figure-body.js's.
 * @param {object} look The look, with the `skin` and `hair` of whoever wears it, and their `own` shape (crowd-own.js, `readOwn`) where they have one. Of
 *   a look with choices the first are taken.
 * @param {number} seed The look's.
 * @returns {?CrowdHead} None where `showsHead` says no.
 */
export function wornHead(buildBody, look, seed) {
  const { own, ...worn } = look.either ? lookWith(look, []) : look;
  if (!showsHead(worn)) return null;
  // (the neck of a `person` is of one form with the near one, and needs no fitting to it)
  const body = buildBody({ ...worn, hairStyle: 'bald', beard: undefined }, seed, worn.person ? BODY : 0).parts;
  return crowdHead(buildBody, worn.person ? worn : { ...worn, person: {}, wears: [] }, seed, {
    lay: overCloth(body),
    fit: worn.person ? null : neckWithin(body),
    own,
    hands: false,
  });
}
