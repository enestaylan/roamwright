/**
 * Crowd registration: normalizes crowd member specs into monomorphic `CrowdFigure` instances,
 * assigns seeded tints, caches static ground heights, and appends the group to a world's crowd list,
 * either synchronously (`registerCrowd`) or paced across frames (`registerCrowdPaced`).
 *
 * ```js
 * const crowds = [];
 * registerCrowd(crowds, [{ ax: 0, az: 0, bx: 20, bz: 4, sp: 1.1 }], { tones: [0x667788], x: 10, z: 2, range: 120, kind: 'city', groundAt });
 * ```
 *
 * @level place
 * @need a list of people I placed, given to the crowd that draws them
 * @module
 */

import { curveWay, turnsAtMost } from '../../motion/animals/beast-way.js';
import * as THREE from 'three';
import { wearCoat } from '../../geometry/animals/coat-breeds.js';
import { createApart, createDeal, crowdShift } from '../../geometry/people/crowd-own.js';
import { createHash } from '../../math/numbers/random.js';
import { CrowdFigure } from '../../motion/crowds/crowd-figure.js';
import { joinTalks } from '../../motion/people/crowd-talk.js';

const GROUND_UNKNOWN = { gx: NaN, gz: NaN, gy: 0, gs: null };
const _tint = new THREE.Color();
const defaultHash = createHash(42);

const SPARE_TURN = 1.25; // over the turning of its way, that a beast never lags behind it

const PACES = [0.3, 3], // times as fast as they are sent
  ROOMS = [0.4, 1.3], //  metres from middle to middle
  inside = (word, value, [least, most]) => {
    if (value >= least && value <= most) return value;
    throw new Error(`A people's ${word} is ${value}, and may be ${least} to ${most}`);
  };

/**
 * Gives each of a people its own pace and room, where its row has any (motion/crowds/crowd-kinds.js): once, as it is registered, so that a
 * frame reads two numbers.
 * @param {object[]} list The members, before they are registered.
 * @param {import('../../motion/crowds/crowd-kinds.js').People} people Their people's row.
 */
function giveManner(list, { pace, apart }) {
  if (pace !== undefined) {
    const together = new Map(); // those who go together go at one pace, or they would part
    for (const member of list) {
      const own = member.group && together.get(member.group),
        times = own || inside('pace', typeof pace === 'function' ? pace(member) : pace, PACES);
      if (member.group) together.set(member.group, times);
      if (member.sp) member.sp *= times;
      if (member.w) member.w *= times;
    }
  }
  if (apart !== undefined)
    for (const member of list) member.apart = inside('apart', typeof apart === 'function' ? apart(member) : apart, ROOMS);
}

// Keep the same deal and kin between slices, including a family split by a yield.
function dyesFor(tones, hash, shift) {
  const apart = createApart(),
    deal = createDeal(hash, 31 + shift),
    dyes = tones.map((_, n) => n);
  return (i, kin) => tones[apart(kin, again => deal(i + again, dyes))];
}

function initCrowdMembers(list, from, to, { space, groundAt, hash, beasts, shift, draw }) {
  const coats = beasts?.coats;
  for (let i = from; i < to; i++) {
    Object.assign(list[i], GROUND_UNKNOWN);
    // a beast's own coat is its colour; a soldier's is the number of the horse he may ride, and no colour of his clothes
    const own = beasts ? list[i].coat : undefined,
      t = own ?? draw(i, list[i].kin),
      k = 0.75 + hash(i + shift, 9, 32) * 0.45;
    const dye = _tint.setHex(t);
    if (coats)
      wearCoat(dye, coats, hash(i, 11, 33) * 4096); // each beast of a herd in a coat of its own
    else if (own === undefined) dye.multiplyScalar(k);
    const member = (list[i] = new CrowdFigure(list[i]));
    if (beasts?.turns) {
      curveWay(member, beasts.turns * member.s);
      member.turnsMost = SPARE_TURN * turnsAtMost(beasts.turns * member.s);
    }
    member.c1 = dye.clone();
    member.dx = member.bx - member.ax;
    member.dz = member.bz - member.az;
    member.len = Math.hypot(member.dx, member.dz);
    member.pathYaw = Math.atan2(member.dx, member.dz);
    if (member.ground === undefined && !member.sp && !member.legs && !member.r && groundAt) {
      member.ground = groundAt(space, member.ax, member.az);
      member.onGround = true;
    }
  }
}

function makeCrowdEntry(list, tones, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform, without }) {
  return {
    list,
    // Only the first row plan may draw a different dye, once the cut of the clothes is known.
    tones: !beasts && tones.length > 1 ? tones : null,
    beasts,
    herd: null,
    lastDistance: 0,
    cx,
    cz,
    range,
    kind,
    uniform,
    without,
    space,
    hours: '',
    near: false,
    press,
    pressShadow,
  };
}

/**
 * Normalizes a list of plain crowd member records into monomorphic `CrowdFigure` instances,
 * assigns seeded tints from `tones`, caches static ground heights via `groundAt`, and appends
 * the resulting crowd group to `crowds`.
 *
 * @param {object[]} crowds Target crowd list.
 * @param {object[]} list Plain crowd member descriptors (mutated in place into `CrowdFigure`s).
 * @param {object} options
 * @param {number[]} options.tones sRGB hex cloth/coat palette; a beast with a `coat` of its own (sRGB hex) wears that.
 * @param {number} options.x Group centre X (metres).
 * @param {number} options.z Group centre Z (metres).
 * @param {number} options.range Active draw radius around `(x, z)` (metres).
 * @param {string} options.kind Crowd kind identifier (`'city'`, `'camp'`, `'herd'`, etc.).
 * @param {object|null} [options.beasts=null] Herd look descriptor (`herdLook`), or `null` for people.
 * @param {string} [options.space='world'] Space identifier containing this crowd.
 * @param {((spaceId: string, x: number, z: number) => number)|null} [options.groundAt=null] Ground height sampler for static standers.
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash for tint selection.
 * @param {number} [options.press=0] Group-wide press depth tier (`0` open, `1` front gathering rank, `2` deep packed press).
 * @param {boolean} [options.pressShadow=true] Whether group members cast shadows when rendered in the packed press tier.
 * @param {import('../../motion/crowds/crowd-kinds.js').People | null} [options.people=null] The row of its people, whose `pace` and `apart` its members take.
 * @param {string} [options.uniform=kind] Whose uniformed looks they wear (`geometry/people/crowd-dresser.js`), keeping their kind's bearing.
 * @param {string[]} [options.without=[]] Looks, by name, that nobody among them has by chance: what is not worn where they are.
 * @returns {object} Registered crowd record.
 */
export function registerCrowd(
  crowds,
  list,
  {
    tones,
    x,
    z,
    range,
    kind,
    beasts = null,
    space = 'world',
    groundAt = null,
    hash = defaultHash,
    press = 0,
    pressShadow = true,
    uniform = kind,
    without = [],
    people = null,
  },
) {
  if (!beasts) joinTalks(list);
  if (people) giveManner(list, people);
  const shift = beasts ? 0 : crowdShift(hash, { cx: x, cz: z });
  initCrowdMembers(list, 0, list.length, { space, groundAt, hash, beasts, shift, draw: dyesFor(tones, hash, shift) });
  const crowd = makeCrowdEntry(list, tones, x, z, range, kind, { beasts, space, press, pressShadow, uniform, without });
  crowds.push(crowd);
  return crowd;
}

/**
 * Async, frame-paced counterpart to {@link registerCrowd} that initializes members (including terrain height queries)
 * `slice` at a time with `breathe()` between slices so large armies never stall a frame during lazy set raises.
 *
 * @param {object[]} crowds Target crowd list.
 * @param {object[]} list Crowd member specs (mutated into `CrowdFigure` instances).
 * @param {Parameters<typeof registerCrowd>[2] & { breathe?: () => Promise<unknown>, slice?: number }} options As {@link registerCrowd}'s; and
 *   `breathe` gives the frame back, asked after every `slice` members (1000 if left out).
 * @returns {Promise<object>} The registered crowd entry.
 */
export async function registerCrowdPaced(
  crowds,
  list,
  {
    tones,
    x,
    z,
    range,
    kind,
    beasts = null,
    space = 'world',
    groundAt = null,
    hash = defaultHash,
    press = 0,
    pressShadow = true,
    uniform = kind,
    without = [],
    people = null,
    breathe = async () => {},
    slice = 1000,
  },
) {
  const step = Math.max(1, slice | 0),
    shift = beasts ? 0 : crowdShift(hash, { cx: x, cz: z });
  if (!beasts) joinTalks(list);
  if (people) giveManner(list, people);
  const init = { space, groundAt, hash, beasts, shift, draw: dyesFor(tones, hash, shift) };
  for (let i = 0; i < list.length; i += step) {
    initCrowdMembers(list, i, Math.min(list.length, i + step), init);
    if (i + step < list.length) await breathe();
  }
  const crowd = makeCrowdEntry(list, tones, x, z, range, kind, { beasts, space, press, pressShadow, uniform, without });
  crowds.push(crowd);
  return crowd;
}
