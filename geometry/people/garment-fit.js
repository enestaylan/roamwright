/**
 * Garments put on whoever wears them. Each is hung once on a body of middling build (garment-sew.js) and kept; for a person it is
 * moved as their own body differs from that one: broader, round a belly, the arms further out. So it keeps the folds it fell into and
 * stays outside the skin it was hung outside of. What is put on first holds what comes after it off by as much as it stands out.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { reachOut } from '../../math/plane/taut-line.js';
import { armShare, downArm, shares } from './body-build.js';
import { hasLegs } from './body-form.js';
import { bodyNet } from './body-net.js';
import { meshNormals } from './cloth-cut.js';
import { nearestOf, neighboursOf } from './cloth-drape.js';
import { hangsOut } from './cloth-hangs.js';
import { dressedHull } from './dressed-hull.js';
import { garmentAsText, madeAhead } from './garment-data.js';
import { hang, hullOver, hungFrom, middle } from './garment-sew.js';

/** How wide the net of a body under a skirt is, metres. */
const KEPT = 240, // garments kept, the last asked for longest
  FURTHEST = 0.045, // metres off the body that what is worn over a garment can be held by it
  EASED = 0.004, // how softly one that hangs free passes into one that is held off
  EVENED = 8, // times
  RINGS = 2, // of a body's points, between two of a cloth's of few pieces
  LIES = [1.18, 1.36], // over these heights a cloak passes from hanging about someone to lying on their shoulders
  SWUNG = [0.011, 0.001], // metres a cloak lies clear of what is worn under it, which an arm swings about in; and far off, where what is under it already stands out to its folds' tops
  SWAYS = 0.03, // metres it hangs clear of the skirts under it, which go with the legs
  BARE = -1, // what stands off a form where nothing does
  SKIRTS = 1.05, // under this height what is cut on the closed form hangs clear of the legs, and is held off by what else does
  SKIRT_NET = 0.024, // metres between the points that is reckoned at
  LEGS_ROUND = 40, // the ways round two legs are measured in: a skirt spans them smoothly
  HEELS = [0.24, 0.11, -0.035], // from what height down a trouser leg is led out over the heel of a shoe, where wholly, and from how far behind the leg's middle
  OVER_LEGS = [0.004, 0.006], // metres a skirt clears what the legs wear, and how softly it passes over it
  FOREARM = 0.36; // metres down the arm from the shoulder's joint, from which it is the forearm

const kept = new Map(); // of each garment, how it hangs

// The larger of two, passing softly from one to the other.
const larger = (a, b, soft) => (a + b + Math.sqrt((a - b) ** 2 + soft * soft)) / 2;

// The closed form of a sex below the belt, which the skirts of one garment are held off those of another by.
const skirtNets = [null, null];
function skirtNet(fem) {
  if (skirtNets[fem]) return skirtNets[fem];
  const { at, normal, index } = bodyNet('gown', fem, SKIRT_NET);
  return (skirtNets[fem] = { at, normal, limb: new Uint8Array(at.length / 3), ...neighboursOf(index, at.length / 3) });
}

// How far out of a mesh each point stands from the point of it that is its home.
function standing(at, homes, { at: body, normal }) {
  const out = new Float32Array(homes.length);
  for (let i = 0; i < homes.length; i++) {
    const h = homes[i] * 3;
    if (h < 0) continue;
    out[i] =
      (at[i * 3] - body[h]) * normal[h] + (at[i * 3 + 1] - body[h + 1]) * normal[h + 1] + (at[i * 3 + 2] - body[h + 2]) * normal[h + 2];
  }
  return out;
}

// What fitting needs of a garment as it hangs: where its points are on the sculpted body, and how far off it.
function measured(hung, cut, fem) {
  const { base, at, homes } = hung,
    count = homes.length,
    wearer = middle(fem),
    round = hullOver(cut, wearer)?.off(at) ?? null,
    legs = hasLegs(cut.form),
    // what is thrown over someone goes on their shoulders with whatever is under it there
    bones = round
      ? Array.from(homes, h => wearer.bones[h])
      : Array.from({ length: count }, (_, i) => shares(base[i * 3], base[i * 3 + 1], fem, legs)),
    skirts = round ? null : new Int32Array(count).fill(-1);
  if (skirts) {
    const free = [];
    for (let i = 0; i < count; i++) if (base[i * 3 + 1] < SKIRTS && !armShare(base[i * 3], base[i * 3 + 1], fem)) free.push(i);
    const near = nearestOf(
      skirtNet(fem),
      Float64Array.from({ length: free.length * 3 }, (_, k) => at[free[Math.floor(k / 3)] * 3 + (k % 3)]),
    );
    free.forEach((i, k) => (skirts[i] = near[k]));
  }
  return {
    ...hung,
    normal: meshNormals(at, hung.index),
    bones,
    legs,
    round,
    about: round && neighboursOf(hung.index, count),
    skirts,
    sculpted: Float32Array.from(wearer.build.unstood(at, bones)),
    away: standing(at, homes, wearer),
    clear: skirts && standing(at, skirts, skirtNet(fem)),
  };
}

/**
 * What a garment's folds are drawn from.
 * @param {string} name What tells it from every other.
 * @returns {number} The seed `hang` and `hungFrom` (geometry/people/garment-sew.js) take.
 */
function seedOf(name) {
  let seed = 0;
  for (let i = 0; i < name.length; i++) seed = (Math.imul(seed, 31) + name.charCodeAt(i)) | 0;
  return seed;
}
/**
 * What a garment made ahead is kept by.
 *
 * @param {string} name The garment's name.
 * @param {boolean} far Whether it is the one in few pieces.
 * @returns {string} The name it is kept by.
 */
const aheadName = (name, far) => `${far ? 'far' : 'near'} ${name}`;

/**
 * How a garment hangs, read if it was hung ahead (garment-data.js) or else hung when it is first asked for, and kept.
 * @param {import('./garment-sew.js').Cut} cut
 * @param {0|1} fem
 * @param {string} name - What tells this garment from every other.
 * @param {boolean} far - Only the few hundred pieces of one seen far off.
 * @returns {object} garment-sew.js's Hung, and its `normal`.
 */
function garment(cut, fem, name, far) {
  const of = keptOf(name),
    side = far ? 'far' : 'near';
  if (!of[side]) {
    const text = madeAhead(aheadName(name, far));
    of[side] = measured((text && hungFrom(text, cut, fem, far, seedOf(name))) || hungNow(of, cut, fem, name)[side](), cut, fem);
  }
  return of[side];
}
function keptOf(name) {
  const of = kept.get(name) ?? { hung: null, far: null, near: null };
  kept.delete(name);
  kept.set(name, of);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value);
  return of;
}
const hungNow = (of, cut, fem, name) => (of.hung ??= hang(cut, fem, seedOf(name)));

/**
 * A garment hung now and written down (garment-data.js), as `aheadName` names it.
 *
 * @param {{ cut: object, fem: 0 | 1, name: string }} garment What it is.
 * @param {boolean} far Whether it is the one in few pieces.
 */
const hangAhead = ({ cut, fem, name }, far) => garmentAsText(hungNow(keptOf(name), cut, fem, name)[far ? 'far' : 'near']());

// Moves a garment's points out, each by its share, where what is worn already (`off`, at each point of a mesh, and `bare` where there is
// nothing) leaves them no room, and gives how far out each then stands. `most` is that mesh's, raised to the garment itself.
function holdOff(at, homes, away, share, { normal, off, bare, thick, furthest }) {
  const most = Float64Array.from(off),
    moved = Float32Array.from(away);
  for (let i = 0; i < homes.length; i++) {
    const h = homes[i];
    if (h < 0) continue;
    if (off[h] > bare && share(i) > 0) {
      const push = (larger(away[i], off[h] + thick, Math.min(EASED, off[h] - bare)) - away[i]) * share(i);
      for (let k = 0; k < 3; k++) at[i * 3 + k] += normal[h * 3 + k] * push;
      moved[i] += push;
    }
    most[h] = Math.max(most[h], Math.min(moved[i], furthest));
  }
  return { most, moved };
}

// Evens how far each point of a cloth was moved from where it hung with the points about it: a cloak goes with an arm and with the
// breast beside it, and is one cloth over both.
function evenly(at, hung, { begin, next }) {
  let moved = Float64Array.from(at, (v, i) => v - hung[i]);
  for (let round = 0; round < EVENED; round++) {
    const eased = new Float64Array(moved.length);
    for (let i = 0; i + 1 < begin.length; i++)
      for (let k = 0; k < 3; k++) {
        let sum = moved[i * 3 + k];
        for (let n = begin[i]; n < begin[i + 1]; n++) sum += moved[next[n] * 3 + k];
        eased[i * 3 + k] = sum / (1 + begin[i + 1] - begin[i]);
      }
    moved = eased;
  }
  for (let i = 0; i < at.length; i++) at[i] = hung[i] + moved[i];
}

// Moves out what of a cloth evening has brought within what it lies on, short of its edges.
function clearOff(at, homes, edge, { at: skin, normal, body: { off } }, least) {
  for (let i = 0; i < homes.length; i++) {
    const h = homes[i] * 3;
    if (edge[i] || !off[homes[i]]) continue;
    let out = 0;
    for (let k = 0; k < 3; k++) out += (at[i * 3 + k] - skin[h + k]) * normal[h + k];
    const push = Math.min(FURTHEST, off[homes[i]] + least - out);
    if (push > 0) for (let k = 0; k < 3; k++) at[i * 3 + k] += normal[h + k] * push;
  }
}

// Lets the trunk of a garment hang from the fullest places of who wears it, and what is worn over it be held off by that.
function hangFrom(at, base, homes, cut, fem, { out, most, turn }) {
  const share = i => (armShare(base[i * 3], base[i * 3 + 1], fem) > 0.5 ? 0 : cut.hangs.share(base[i * 3 + 1])),
    moves = hangsOut(at, share, { ...cut.hangs, turn });
  for (let i = 0; i < moves.length; i++) {
    const push = moves[i];
    if (!(push > 0)) continue;
    const [x, z] = [at[i * 3], at[i * 3 + 2]],
      far = Math.hypot(x, z) || 1;
    at[i * 3] += (x / far) * push;
    at[i * 3 + 2] += (z / far) * push;
    out[i] += push;
    if (homes[i] >= 0) most[homes[i]] = Math.min(cut.stands ?? FURTHEST, most[homes[i]] + push);
  }
}

// The points of a garment that goes round each leg for itself which lie on a leg.
const legsOf = ({ at, base, legs }, fem) =>
  legs ? at.filter((_, k) => base[k - (k % 3) + 1] < SKIRTS && !armShare(base[k - (k % 3)], base[k - (k % 3) + 1], fem)) : [];

// Moves a skirt out to where it clears what is on the legs: their form is not the closed one it was cut on, and breeches stand out of
// that by their folds. A taut line round both legs, as cloth hangs over them. `out` is how far each point stands off that closed form.
function overLegs(at, base, homes, out, { normal }, legs, room) {
  for (let i = 0; i < homes.length; i++) {
    if (homes[i] < 0) continue;
    const share = sstep(SKIRTS, SKIRTS - 0.06, base[i * 3 + 1]),
      [r, reach, x, z] = legs.from(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]);
    if (r > reach + room + 2 * OVER_LEGS[1]) continue;
    const push = (larger(r, reach + room, OVER_LEGS[1]) - r) * share,
      h = homes[i] * 3;
    at[i * 3] += x * push;
    at[i * 3 + 2] += z * push;
    out[i] += (x * normal[h] + z * normal[h + 2]) * push;
  }
}

// The points of the wearer's forearms, where a garment keeps to its own ground on a body of its own proportions. Everywhere else each
// thing worn carries all that was worn before it a ring further, which gives the next one room; down an arm it would bring the
// thickness of a shirt, a cuirass and four plates at the shoulder to the bracers, and stand them off a bare wrist.
function forearmsOf(wearer) {
  const { net, build } = wearer;
  return (wearer.forearms ??= Uint8Array.from({ length: net.at.length / 3 }, (_, i) => {
    const [x, y] = [net.at[i * 3], net.at[i * 3 + 1]];
    return armShare(x, y, build.fem) > 0.9 && downArm(x, y, build.fem) > FOREARM ? 1 : 0;
  }));
}

// Raises what holds off a mesh's points to the garment now on it: to the tops of its folds, which cloth over them spans. The points
// of `close` only within so many rings of where that garment lies.
function raise({ begin, next }, off, most, rings, close = null) {
  let near = null;
  if (close) {
    near = Uint8Array.from(most, (v, i) => v > off[i]);
    for (let ring = 0; ring < rings; ring++) {
      const about = Uint8Array.from(near);
      for (let i = 0; i < off.length; i++) for (let n = begin[i]; n < begin[i + 1]; n++) about[i] |= near[next[n]];
      near = about;
    }
  }
  let tops = most;
  for (let ring = 0; ring < rings; ring++) {
    const about = Float64Array.from(tops);
    for (let i = 0; i < off.length; i++) for (let n = begin[i]; n < begin[i + 1]; n++) about[i] = Math.max(about[i], tops[next[n]]);
    tops = about;
  }
  for (let i = 0; i < off.length; i++) {
    if (near && close[i] && !near[i]) continue;
    let sum = tops[i];
    for (let n = begin[i]; n < begin[i + 1]; n++) sum += tops[next[n]];
    off[i] = Math.max(most[i], sum / (1 + begin[i + 1] - begin[i]));
  }
}

// A band crosses the join between the trunk and a skirt, where neither surface alone describes its reach.
function clearBand(at, { at: height, wide, rim }, thick) {
  const centre = [0, 0],
    way = [0, 0];
  for (let i = 0; i < at.length; i += 3) {
    const beyond = Math.abs(at[i + 1] - height) - wide / 2,
      ease = sstep(0.055, 0.016, beyond);
    if (!ease) continue;
    const radius = Math.hypot(at[i], at[i + 2]);
    if (!radius) continue;
    way[0] = at[i] / radius;
    way[1] = at[i + 2] / radius;
    const room = reachOut(rim, centre, way) + thick + EASED;
    if (radius >= room) continue;
    at[i] += way[0] * (room - radius) * ease;
    at[i + 2] += way[1] * (room - radius) * ease;
  }
}

// Leads the back of each trouser leg out over the heel of the shoe under it, which stands further back than the ankle: `heel` metres behind the leg's middle.
function clearHeels(at, base, middle, heel) {
  for (let i = 0; i < at.length; i += 3) {
    const low = sstep(HEELS[0], HEELS[1], base[i + 1]),
      beside = (Math.abs(at[i]) - middle) / heel;
    if (!low || Math.abs(beside) >= 1) continue;
    const back = -heel * Math.sqrt(1 - beside * beside);
    if (at[i + 2] > back) at[i + 2] = lerp(at[i + 2], back, low * sstep(0, HEELS[2], at[i + 2]));
  }
}

/**
 * Puts a garment on someone, over what they wear already.
 * @param {object} wearer - garment-sew.js's.
 * @param {import('./garment-sew.js').Cut} cut
 * @param {string} name - What tells this garment from every other.
 * @param {boolean} far
 * @param {{ at: Float64Array }[]} [over] - All they wear already, which what is thrown over them lies on.
 * @returns {{ at: Float64Array, normal: Float64Array, index: Uint32Array, edge: Uint8Array, base: Float64Array, homes: Uint32Array, legs: boolean }}
 *   `at` standing at ease; `legs`: whether it goes round each leg for itself; `base` the same points on the sculpted body; `homes` the point of the wearer's body each lies over.
 */
function fit(wearer, cut, name, far, over = []) {
  const { build, body, normal } = wearer,
    { fem } = build,
    { at: hung, base, index, edge, homes, bones, legs, round, about, skirts, sculpted, away, clear } = garment(cut, fem, name, far),
    thick = cut.thick ?? 0.003,
    at = build.stood(build.shaped(sculpted, legs, away), bones);
  if (round) {
    holdOff(at, homes, away, () => 1, { normal, off: body.off, bare: 0, thick, furthest: 0 });
    evenly(at, hung, about);
    clearOff(at, homes, edge, wearer, SWUNG[far ? 1 : 0]);
    const skin = Float64Array.from(wearer.at, (v, i) => v + normal[i] * body.off[Math.floor(i / 3)]),
      hanging = dressedHull([skin, ...over.map(worn => worn.at)], undefined, true).laid(hung, round, y =>
        Math.max(thick, SWAYS * sstep(1, 0.8, y)),
      );
    for (let i = 0; i < at.length; i++) at[i] = lerp(at[i], hanging[i], sstep(LIES[1], LIES[0], hung[Math.floor(i / 3) * 3 + 1]));
    // and what is thrown over this lies on it at the shoulders
    const most = Float64Array.from(body.off);
    standing(at, homes, wearer).forEach((out, i) => {
      if (hung[i * 3 + 1] > LIES[0]) most[homes[i]] = Math.max(most[homes[i]], Math.min(out, FURTHEST));
    });
    raise(body, body.off, most, RINGS, build.apart ? forearmsOf(wearer) : null);
  } else {
    // skirts hang clear of the legs: they are held off by what stands out of their own form, not by each leg
    const net = skirtNet(fem),
      above = i => (legs || skirts[i] < 0 ? 1 : sstep(SKIRTS - 0.06, SKIRTS, base[i * 3 + 1])),
      { most, moved } = holdOff(at, homes, away, above, { normal, off: body.off, bare: 0, thick, furthest: cut.stands ?? FURTHEST }),
      out = Float32Array.from(clear, (v, i) => v + moved[i] - away[i]);
    if (cut.heel) clearHeels(at, base, build.lx, cut.heel);
    if (cut.hangs) hangFrom(at, base, homes, cut, fem, { out, most, turn: (seedOf(name) >>> 0) % 628 });
    const breeches = legs ? [] : over.map(worn => legsOf(worn, fem)).filter(on => on.length);
    if (breeches.length)
      overLegs(at, base, skirts, out, net, (wearer.breeches ??= dressedHull(breeches, LEGS_ROUND)), cut.room ?? OVER_LEGS[0]);
    wearer.skirts ??= new Float64Array(net.limb.length).fill(BARE);
    const held = holdOff(at, skirts, out, () => (legs ? 0 : 1), {
      normal: net.normal,
      off: wearer.skirts,
      bare: BARE,
      thick,
      furthest: Infinity,
    });
    if (!legs) raise(net, wearer.skirts, held.most, far ? RINGS : 1);
    raise(body, body.off, most, far ? RINGS : 1, build.apart ? forearmsOf(wearer) : null);
  }
  if (wearer.bands) for (const band of wearer.bands) clearBand(at, band, thick);
  return { base, index, edge, homes, at, legs, normal: meshNormals(at, index) };
}

export { SKIRT_NET, aheadName, fit, garment, hangAhead, seedOf };
