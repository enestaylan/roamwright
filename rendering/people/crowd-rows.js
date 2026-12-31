/**
 * The crowd pose texture's rows for every member of the crowds batched together: each one's look, pace and stride, and its
 * clothes', skin's and hair's tints written into the pose array. Planned a slice at a time (a generator) so that the tens of
 * thousands of a land's hosts are planned over frames, and swapped into the batches at once (`crowd-batches.js`).
 *
 * ```js
 * const row = poseRowFor(7, true, 4); // where the next of a crowd, who has four arms, is written
 * ```
 *
 * @level place
 * @need how a crowd's looks, paces and colours are laid out for the card
 * @module
 */

import * as THREE from 'three';
import { apartFromSkin } from '../../geometry/people/cloth-colour.js';
import {
  CROWD_TINT_FLOATS,
  DEFAULT_CROWD_SECOND,
  createApart,
  createDeal,
  OWN_AT,
  createChooser,
  crowdShift,
  ownShape,
  packColour,
  writeOwn,
} from '../../geometry/people/crowd-own.js';
import { CROWD_BONES, CROWD_DYE } from '../../geometry/people/crowd-weld.js';
import { crowdStride } from '../../motion/walking/crowd-stride.js';
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';

const _cc = new THREE.Color(),
  _grey = new THREE.Color(0x9a958c);

// How a kind's skins and hair differ from one to the next beyond its palette's few: lighter and darker, paler and ruddier, greyed.
const SKIN_LIGHT = [0.86, 0.24],
  SKIN_WARM = [0.96, 0.1],
  HAIR_LIGHT = [0.75, 0.6],
  GREYED = 0.16; // the share of people whose hair is greying, where the look does not say

/** The most rows of texels the pose texture is given; past it, members' rows are laid side by side (`foldOf`). */
export const CROWD_POSE_ROWS = 4096;
/** How many members' rows share one row of the pose texture's texels, for `people` members. */
export const foldOf = people => Math.max(1, Math.ceil(people / CROWD_POSE_ROWS));

/** The bones of whoever has more than two arms run on into the row after their own, which lies beside it in the texture and not under it. */
export const FOLD_ARMED = 2;
/** The rows such a one may take of the poses, beside their own: the second, and one left empty where theirs would be the last of its texels. */
const ROWS_ARMED = 2;

/**
 * The first row a member's pose is written to, and how many it takes.
 * @param {number} posed Rows written so far.
 * @param {boolean} manyArmed Whether they have more than two arms.
 * @param {number} fold Members' rows to a row of texels.
 * @returns {number} The row; whoever has more arms has the one after it too.
 */
export const poseRowFor = (posed, manyArmed, fold) => (manyArmed && posed % fold === fold - 1 ? posed + 1 : posed);

/**
 * @typedef {object} CrowdRows
 * @property {number} people - Members planned (the herds' left out: they are drawn by their own skins).
 * @property {number} fold - Members' rows to a row of texels (`foldOf`).
 * @property {Float32Array} data - The pose texture's texels, the members' tints written.
 * @property {Uint16Array} sizes - Members of each look.
 * @property {Array<[object,number]>} dyes Changed members and their sRGB dyes to keep when installing the plan.
 * @property {object[]} members - The members, in their rows' order.
 * @property {Uint16Array} lookOf - Each row's look.
 * @property {Float64Array} paces - Each row's walking pace in m/s.
 * @property {Float64Array} strides - Each row's stride in metres.
 * @property {number} pressCount - Members using a packed press-depth tier (its own `press` or its crowd's).
 * @property {boolean} manyArmed - Whether any of them has more than two arms.
 */

/**
 * Plans the rows of every member of `allGroups`, yielding the rows planned so far after each `slice` members; returns the
 * plan. The members are not changed: `crowd-batches.js` gives each its row, look, pace and stride when it swaps the batches.
 * @param {object[]} allGroups - The registered crowds (`registerCrowd`); herds (`beasts`) are left out.
 * @param {object} options
 * @param {ReturnType<typeof import('../../geometry/people/crowd-dresser.js').createCrowdDresser>} options.dresser - Who wears what.
 * @param {(x: number, y: number, salt?: number) => number} options.hash - Seeded 2D hash.
 * @param {((group: object, member: object, index: number, pick: Function, look: number) => [number, number]) | null} options.pickSkinHair -
 *   A member's skin and hair where its people have none of their own; `look` is the number of the look it has.
 * @param {number[]} options.skins - Skin colours (sRGB hex) of a people without its own.
 * @param {number[]} options.hair - Hair colours (sRGB hex) of a people without its own.
 * @param {number} [options.clothRadius=15] Metres within which to distinguish similar outfits on arrival.
 * @param {number[]} [options.seconds=DEFAULT_CROWD_SECOND] Second colours (sRGB hex) of a people without its own: of whatever a look marks with `CROWD_SECOND`.
 * @param {boolean} [options.nearHeads] - Whether the nearest are given heads of their own, which the bodies' faces then keep to
 *   where a look has no choices.
 * @param {number} [slice=Infinity] - Members planned between yields.
 * @returns {Generator<number, CrowdRows, void>}
 */
// The numbers a crowd's people are drawn by: `pick(i, salt, list)` for its member `i`.
const LOOK = 38; // the salt of a look, which is dealt (`createDeal`), as nobody is to have the clothes of three round them; all else is drawn
function pickOf(hash, shift) {
  const deal = createDeal(hash, LOOK + shift);
  return (i, salt, a) => (salt === LOOK ? deal(i, a) : a[(hash(i + shift, salt, 79) * a.length) | 0]);
}
// What of a look is seen first: how the top is cut, over which only bags hang.
const topOf = ({ wears }) => wears?.findLast(({ cut }) => cut && !HUNG.has(cut));
const HUNG = new Set(['backpack', 'cross bag', 'shoulder bag', 'scarf', 'headscarf', 'tie']);

// Compare packed square-root RGB channels (0 to 255). Two off-whites or
// dark blues can read as a match even when the clothes came from different lists.
const CLOTH_GAP = 46,
  SECOND_GAP = 65;
const shade = c => packColour(c.r, c.g, c.b);
function similarCloth(a, b, gap) {
  const r = (a & 255) - (b & 255),
    g = ((a >> 8) & 255) - ((b >> 8) & 255),
    blue = (a >> 16) - (b >> 16);
  return r * r + g * g + blue * blue < gap * gap;
}

// One temporary grid for the whole plan, including the people already out
// when another crowd joins. A room's unplaced people all start at its centre.
function clothesAmong(groups, { dresser, clothRadius = 15, previous = [] }) {
  const cells = new Map(),
    changes = [],
    near = [],
    limit = clothRadius * clothRadius;
  // A hash collision only adds a distance check. The radius is still circular.
  const stride = 65536,
    cell = (x, z) => Math.floor(x / clothRadius) * stride + Math.floor(z / clothRadius);
  function add(crowd, member, cut, colour, secondDye) {
    const key = cell(member.ax, member.az);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({ crowd, member, cut, colour, secondDye });
  }
  if (!(clothRadius > 0) || !groups.some(group => group.tones)) return { changes };
  const spaces = new Set(groups.filter(group => group.tones).map(group => group.space));
  for (const crowd of previous)
    if (!crowd.beasts && spaces.has(crowd.space)) {
      for (const member of crowd.list)
        if (member.out !== 0 && member.home !== -1) {
          const top = topOf(dresser.looks[member.look][1]);
          if (!top || top.colour === CROWD_DYE) add(crowd, member, top?.cut ?? member.look, shade(member.c1));
        }
    }
  const tint = new THREE.Color();
  // A matching outfit matters more than any number of similar shirts over different trousers.
  function cost(colour, secondDye) {
    let score = 0;
    for (const other of near)
      if (similarCloth(colour, other.colour, CLOTH_GAP))
        score += other.secondDye === undefined || similarCloth(secondDye, other.secondDye, SECOND_GAP) ? near.length + 1 : 1;
    return score;
  }
  function draw(crowd, member, look, cloth, secondDye, skin, who) {
    if (member.out === 0 || member.home === -1 || !spaces.has(crowd.space)) return cloth;
    const top = topOf(dresser.looks[look][1]),
      cut = top?.cut ?? look;
    if (top && top.colour !== CROWD_DYE) return cloth;
    const { tones } = crowd;
    let chosen = null,
      colour = shade(cloth);
    if (tones) {
      const key = cell(member.ax, member.az);
      near.length = 0;
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          const others = cells.get(key + dx * stride + dz);
          if (!others) continue;
          for (const other of others) {
            if (other.crowd.space !== crowd.space || other.member.inRoom !== member.inRoom) continue;
            if (other.cut !== cut && !(member.kin && other.crowd === crowd && other.member.kin === member.kin)) continue;
            const x = member.ax - other.member.ax,
              z = member.az - other.member.az;
            if (x * x + z * z <= limit) near.push(other);
          }
        }
      let best = cost(colour, secondDye);
      for (let i = 0; best > 0 && i < tones.length; i++) {
        const hex = apartFromSkin(tones[(who + i) % tones.length], skin),
          candidate = shade(tint.setHex(hex)),
          score = cost(candidate, secondDye);
        if (score < best) {
          best = score;
          colour = candidate;
          chosen = hex;
        }
      }
      if (chosen !== null) {
        changes.push([member, chosen]);
        tint.setHex(chosen);
      }
    }
    add(crowd, member, cut, colour, secondDye);
    return chosen === null ? cloth : tint;
  }
  return { changes, draw };
}

// What a crowd's members are drawn with, one for the crowd: who wears what, their numbers, and their choices apart from their neighbours'.
function drawingOf(crowd, { dresser, hash }, clothes) {
  const shift = crowdShift(hash, crowd);
  return {
    shift,
    clothes,
    pick: pickOf(hash, shift),
    choose: createChooser(hash),
    looksApart: createApart(look => topOf(dresser.looks[look][1])?.cut ?? look),
    secondsApart: createApart(),
    dress: dresser.dress(crowd),
  };
}

// Computes a single member's look, pace and stride, and writes the texels that end its row (cloth, skin, hair and what is its own,
// geometry/people/crowd-own.js) at `tintOffset` in `tintTarget`; `shift`, `pick`, `choose` and `dress` are its crowd's (`drawingOf`).
function writeMemberPlan(
  crowd,
  member,
  i,
  options,
  { pick, shift, choose, looksApart, secondsApart, dress, clothes },
  tintTarget,
  tintOffset,
) {
  const { dresser, pickSkinHair, skins, hair, hash, nearHeads, seconds = DEFAULT_CROWD_SECOND } = options,
    { palette } = dress,
    who = i + shift,
    drawn = salt => hash(who, salt, 79),
    look = looksApart(member.kin, again => dress.lookOf(member, i + again, pick)),
    worn = dresser.looks[look][1],
    // (a near head is made once for all who share a skin and a hair, where their look has no choices: theirs stay the palette's, and their faces the look's)
    alike = nearHeads && !worn.either,
    pace = member.walkSpeed || member.sp || (member.r ? Math.abs(member.w) * member.r : 1.25),
    stride = crowdStride(pace, member.s * (worn.h || 1));
  const drawnFor = pickSkinHair?.(crowd, member, i, pick, look),
    skinHex = palette.skins || !drawnFor ? pick(i, 39, palette.skins ?? skins) : drawnFor[0],
    hairHex = palette.hair || !drawnFor ? pick(i, 40, palette.hair ?? hair) : drawnFor[1];
  _cc.setHex(skinHex);
  if (!alike) {
    _cc.multiplyScalar(SKIN_LIGHT[0] + SKIN_LIGHT[1] * drawn(42));
    _cc.r *= SKIN_WARM[0] + SKIN_WARM[1] * drawn(43);
  }
  _cc.toArray(tintTarget, tintOffset + 4);
  _cc.setHex(hairHex);
  if (!alike) {
    _cc.multiplyScalar(HAIR_LIGHT[0] + HAIR_LIGHT[1] * drawn(44));
    const greying = (worn.greyed ?? GREYED) - drawn(45);
    if (greying > 0) _cc.lerp(_grey, 0.35 + 0.6 * drawn(46));
  }
  _cc.toArray(tintTarget, tintOffset + 8);
  _cc
    .setHex(
      apartFromSkin(
        secondsApart(member.kin, again => pick(i + again, 48, palette.second ?? seconds)),
        skinHex,
      ),
    )
    .multiplyScalar(0.75 + 0.5 * drawn(49));
  const secondDye = packColour(_cc.r, _cc.g, _cc.b),
    cloth = member.c1.getHex(),
    apart = apartFromSkin(cloth, skinHex),
    base = apart === cloth ? member.c1 : _cc.setHex(apart);
  const dyed = clothes.draw?.(crowd, member, look, base, secondDye, skinHex, who) ?? base;
  dyed.toArray(tintTarget, tintOffset);
  writeOwn(
    tintTarget,
    tintOffset + OWN_AT,
    { ...ownShape(hash, who, worn, alike), inRoom: member.inRoom },
    choose(who, look, worn.either, member.ax ?? 0, member.az ?? 0),
    secondDye,
  );
  return {
    look,
    pace,
    stride: member.distance ? member.distance / Math.max(1, Math.round(member.distance / stride)) : stride,
    press: member.press > 0 || crowd.press > 0 ? 1 : 0,
  };
}

/**
 * @typedef {object} CrowdRowsAppend
 * @property {number} startRow - First row index assigned to the appended members.
 * @property {number} addedPeople - Newly planned members (herds omitted).
 * @property {number} totalPeople - `startRow + addedPeople`.
 * @property {Uint16Array} addedSizes - Added members of each look.
 * @property {Array<[object,number]>} dyes Changed members and their sRGB dyes to keep when installing the plan.
 * @property {object[]} members - Newly planned members, in row order.
 * @property {Uint16Array} lookOf - Each added member's look index.
 * @property {Float64Array} paces - Each added member's walking pace in m/s.
 * @property {Float64Array} strides - Each added member's stride in metres.
 * @property {Float32Array} tints - The texels that end each added member's row (`CROWD_TINT_FLOATS`: cloth, skin, hair, their own).
 * @property {number} addedPressCount - Added members using a packed press-depth tier.
 */

/**
 * The members' rows planned `slice` members at a time between yields: each one's look, pace and stride, and its tints written into a
 * new pose array; the members themselves are left as they are, drawn by the batches standing, until `buildCrowdBatches` swaps the new
 * in. In the same space, when two people within `clothRadius` metres wear the same cut and similar colours, the next draws
 * from their crowd's own tones. The original cut, fixed colours and the people already here stay as they are.
 *
 * @param {object[]} allGroups The crowds, each with its `list` of members.
 * @param {object} options The crowd's looks and the hash that hands them out, as `createCrowdBatches` holds them.
 * @param {number} [options.clothRadius=15] Neighbourhood for comparing clothes in metres. Zero leaves kin only.
 * @param {number} [slice=Infinity] Members planned between two pauses.
 * @returns {Generator<void, object>} Its value at the end holds the array of poses, who wears which look, and how many of each there
 *   are.
 */
export function* planCrowdRows(allGroups, options, slice = Infinity) {
  const { dresser } = options,
    groups = allGroups.filter(c => !c.beasts),
    clothes = clothesAmong(groups, options),
    drawings = groups.map(crowd => drawingOf(crowd, options, clothes)), // (all, before the looks are counted: a crowd's dress may bring its own)
    people = groups.reduce((n, c) => n + c.list.length, 0),
    arms = groups.reduce((n, c, g) => n + (drawings[g].dress.manyArmed ? c.list.length : 0), 0),
    rows = people + ROWS_ARMED * arms,
    fold = Math.max(foldOf(rows), arms ? FOLD_ARMED : 1),
    // member r's row is the same run of floats however the rows are folded (r * width), so writers index it unchanged
    data = new Float32Array(CROWD_POSE_WIDTH * fold * Math.ceil(rows / fold) * 4),
    sizes = new Uint16Array(dresser.looks.length),
    members = new Array(people),
    lookOf = new Uint16Array(people),
    paces = new Float64Array(people),
    strides = new Float64Array(people);
  let row = 0,
    pressCount = 0;
  for (const [g, crowd] of groups.entries()) {
    const drawing = drawings[g];
    for (let i = 0; i < crowd.list.length; i++) {
      const member = crowd.list[i],
        offset = (row * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4,
        planned = writeMemberPlan(crowd, member, i, options, drawing, data, offset);
      pressCount += planned.press;
      members[row] = member;
      lookOf[row] = planned.look;
      paces[row] = planned.pace;
      strides[row] = planned.stride;
      sizes[planned.look]++;
      if (++row % slice === 0) yield row;
    }
  }
  return { dyes: clothes.changes, people, fold, data, sizes, members, lookOf, paces, strides, pressCount, manyArmed: arms > 0 };
}

/**
 * Plans only newly appended crowd groups starting at `startRow`, without touching existing rows or
 * allocating a full pose-texture array. The ends of their rows are returned in a compact buffer so
 * callers can write them straight into the tail of an existing or grown pose texture.
 *
 * @param {object[]} newGroups Newly registered crowd groups appended after the existing batches.
 * @param {object} options Same look/palette options accepted by {@link planCrowdRows}.
 * @param {object[]} [options.previous] Groups already drawn, for comparing the newcomers' clothes.
 * @param {number} startRow First row index for the newly appended members.
 * @param {number} [slice=Infinity] Members planned between yields.
 * @returns {Generator<number, CrowdRowsAppend, void>}
 */
export function* planCrowdRowsAppend(newGroups, options, startRow, slice = Infinity) {
  const { dresser } = options,
    groups = newGroups.filter(c => !c.beasts),
    clothes = clothesAmong(groups, options),
    drawings = groups.map(crowd => drawingOf(crowd, options, clothes)), // (as above)
    addedPeople = groups.reduce((n, c) => n + c.list.length, 0),
    addedSizes = new Uint16Array(dresser.looks.length),
    members = new Array(addedPeople),
    lookOf = new Uint16Array(addedPeople),
    paces = new Float64Array(addedPeople),
    strides = new Float64Array(addedPeople),
    tints = new Float32Array(addedPeople * CROWD_TINT_FLOATS);
  let idx = 0,
    addedPressCount = 0;
  for (const [g, crowd] of groups.entries()) {
    const drawing = drawings[g];
    for (let i = 0; i < crowd.list.length; i++) {
      const member = crowd.list[i],
        planned = writeMemberPlan(crowd, member, i, options, drawing, tints, idx * CROWD_TINT_FLOATS);
      addedPressCount += planned.press;
      members[idx] = member;
      lookOf[idx] = planned.look;
      paces[idx] = planned.pace;
      strides[idx] = planned.stride;
      addedSizes[planned.look]++;
      if (++idx % slice === 0) yield idx;
    }
  }
  return {
    dyes: clothes.changes,
    startRow,
    addedPeople,
    totalPeople: startRow + addedPeople,
    addedSizes,
    members,
    lookOf,
    paces,
    strides,
    tints,
    addedPressCount,
  };
}

/**
 * Upload the touched prefix of pose rows. Three sends one call per update range, so a contiguous prefix
 * without pending tint ranges uses a temporarily shorter image. A new or restored GPU texture needs its full size.
 *
 * @param {THREE.WebGLRenderer} renderer The renderer that holds the texture.
 * @param {THREE.DataTexture} texture The pose texture.
 * @param {number} posed How many rows from the first were written this frame.
 */
export function uploadCrowdPoses(renderer, texture, posed) {
  const image = texture.image;
  const fold = image.width / CROWD_POSE_WIDTH; // members' rows to a row of texels (crowd-batches.js, foldOf)
  if (renderer?.properties?.get(texture).__webglTexture) {
    if (!posed) return; // on the card, and nothing to send
    const posedRows = Math.ceil(posed / fold);
    if (texture.updateRanges.length > 0) {
      const rowFloats = image.width * 4;
      for (let r = 0; r < posedRows; r++) texture.addUpdateRange(r * rowFloats, rowFloats);
    } else {
      image.height = posedRows;
    }
  } else {
    const rows = image.data.length / (image.width * 4);
    if (!posed && image.height === rows) return; // nothing to send, and the image already says every row
    image.height = rows;
  }
  texture.needsUpdate = true;
}
