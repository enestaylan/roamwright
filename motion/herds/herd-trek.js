/**
 * When each beast of a herd sets off for a place they all come to at one hour, so that none walks through another on the way: each goes
 * straight from its place to its new one at an even pace, so how near any two come is known without playing it.
 *
 * @level place
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

// A beast's half length and half breadth, for its size, and a little air about it.
const BODY = [1.32, 0.4],
  TRIES = [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.55, 0.7, 0.85, 1]; // where between the least and the most lead it may set off instead, from where it would, by shares of the span

// Where one is `u` before the hour, by its lead: at its new place at none, back at its old one from its lead on.
const placeAt = (g, lead, u) => 1 - Math.min(1, u / lead);

/**
 * How near two come on their way, in breadths and lengths of their bodies: under 1 they touch.
 * @param {object} one A beast: `ax, az` where it stands, `wx, wz` how far it goes from there, `s` its size.
 * @param {number} leadOne How long before the hour it sets off.
 * @param {object} other
 * @param {number} leadOther
 * @returns {number}
 */
export function nearestOnTheWay(one, leadOne, other, leadOther) {
  const far = Math.hypot(one.wx, one.wz) || 1,
    fx = one.wx / far,
    fz = one.wz / far,
    size = (one.s ?? 1) + (other.s ?? 1),
    long = BODY[0] * size,
    broad = BODY[1] * size;
  let near = Infinity,
    px = 0,
    pz = 0;
  // two stretches, each with both going evenly or one of them standing: along each their offset runs straight
  for (const [k, u] of [0, Math.min(leadOne, leadOther), Math.max(leadOne, leadOther)].entries()) {
    const sa = placeAt(one, leadOne, u),
      sb = placeAt(other, leadOther, u),
      dx = other.ax + other.wx * sb - one.ax - one.wx * sa,
      dz = other.az + other.wz * sb - one.az - one.wz * sa,
      x = (dx * fz - dz * fx) / broad,
      z = (dx * fx + dz * fz) / long;
    if (k) {
      const ex = x - px,
        ez = z - pz,
        on = clamp(-(px * ex + pz * ez) / (ex * ex + ez * ez || 1), 0, 1);
      near = Math.min(near, Math.hypot(px + ex * on, pz + ez * on));
    }
    px = x;
    pz = z;
  }
  return near;
}

/**
 * Moves the leads of a herd's beasts, within the span they have, to where each keeps clear of those that set off before it; the young go
 * with their mothers. Those with the longest lead choose first.
 * @param {object[]} list The herd: `ax, az, wx, wz, s, lead`, and a young one's `mother`, its place in the list.
 */
export function clearLeads(list) {
  const families = new Map();
  for (const [i, g] of list.entries()) if (g.mother === undefined) families.set(i, [g]);
  // a young one walks as its mother does, at the side of her it has come round to (`by`, crowd-water.js)
  for (const member of list) {
    const mother = list[member.mother];
    if (!mother) continue;
    const sin = Math.sin(member.by.off),
      cos = Math.cos(member.by.off);
    families.get(member.mother).push({
      ...{
        ax: mother.ax + member.by.x * cos + member.by.z * sin,
        az: mother.az + member.by.z * cos - member.by.x * sin,
        wx: mother.wx,
        wz: mother.wz,
      },
      ...{ s: member.s, lead: 0, of: member },
    });
  }
  const order = [...families.values()].sort((a, b) => b[0].lead - a[0].lead),
    most = order[0]?.[0].lead ?? 0,
    span = most - (order.at(-1)?.[0].lead ?? 0),
    gone = [];
  // how clear a family keeps of those who have chosen, no more than it asks
  const clear = (family, lead, least) => {
    let near = 1;
    for (const g of family)
      for (const other of gone) {
        near = Math.min(near, nearestOnTheWay(g, lead, other, other.lead));
        if (near <= least) return near;
      }
    return near;
  };
  for (const family of order) {
    const wish = family[0].lead;
    let best = wish,
      room = -1;
    for (const share of TRIES) {
      const lead = clamp(wish + share * span, most - span, most),
        near = clear(family, lead, room);
      if (near > room) [best, room] = [lead, near];
      if (room >= 1) break;
    }
    for (const member of family) {
      member.lead = best;
      if (member.of) member.of.lead = best;
      gone.push(member);
    }
  }
}
