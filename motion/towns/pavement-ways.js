/**
 * Where people go on foot in a street plan: along the pavements clear of what stands at the kerb, round the corners, and over the
 * streets where these are crossed. Pure arithmetic on `planStreets`' plan; who walks there is `street-walkers.js`'s.
 *
 * @level place
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { STREET_LEVELS } from '../../geometry/towns/street-kinds.js';
import { beside, sectionAt } from '../../geometry/towns/street-plan.js';

/** How far people keep from the kerb and from the houses, metres: on a broad pavement, and on one too narrow for things to stand on. */
export const PAVEMENT_ROOM = Object.freeze({ kerb: 1.68, houses: 0.95, narrow: 0.75, broad: 2.8, brink: 0.42 });

/**
 * A way on foot: its points and how far each lies along it, metres. One is filled again and again.
 * @typedef {object} FootWay
 * @property {number[]} x
 * @property {number[]} y
 * @property {number[]} z
 * @property {number[]} at Metres from its beginning.
 */

/**
 * Makes a way for {@link pavementWays} to fill; whoever walks keeps one, so that nothing is made anew as they go.
 *
 * @returns {FootWay} One without points.
 */
export const footWay = () => ({ x: [], y: [], z: [], at: [] });

function clear(way) {
  way.x.length = way.y.length = way.z.length = way.at.length = 0;
}

function add(way, x, y, z) {
  const last = way.x.length - 1,
    gone = last < 0 ? 0 : Math.hypot(x - way.x[last], z - way.z[last]);
  if (last >= 0 && gone < 0.02) return;
  way.at.push(last < 0 ? 0 : way.at[last] + gone);
  way.x.push(x);
  way.y.push(y);
  way.z.push(z);
}

/**
 * The place so many metres along a way on foot.
 * @param {FootWay} way
 * @param {number} distance Metres; before its beginning and past its end are those.
 * @param {{ x: number, y: number, z: number }} out Where it is written.
 * @returns {object} `out`.
 */
export function footPlace(way, distance, out) {
  const { x, y, z, at } = way,
    last = at.length - 1;
  let i = 0;
  while (i < last - 1 && at[i + 1] < distance) i++;
  const t = last < 1 ? 0 : Math.max(0, Math.min(1, (distance - at[i]) / (at[i + 1] - at[i] || 1))),
    next = Math.min(last, i + 1);
  out.x = lerp(x[i], x[next], t);
  out.y = lerp(y[i], y[next], t);
  out.z = lerp(z[i], z[next], t);
  return out;
}

/**
 * Finds the ways on foot of a plan.
 *
 * A place is told by the number of a street, its `side` (1 its left as it was drawn, -1 its right), its `end` (0 or 1) where it meets a
 * junction, and `share`, 0 to 1: how far from the kerb towards the houses of the room there is.
 *
 * @param {ReturnType<typeof import('../../geometry/towns/street-plan.js').planStreets>} plan The plan.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The ground's height, metres, as the streets were laid by.
 * @returns {object} `along(way, leg, side, from, to, share)` fills a way along a pavement between two places given in metres along the
 *   street; `corner(way, leg, end, side, share)` one round the corner there, and returns `{ leg, end, side }` of where it comes out;
 *   `over(way, leg, end, side, share, aside)` one across the street from that side, `aside` metres from the middle of the crossing;
 *   `stand(leg, end, aside)` is where along a street one turns off at its end; `place(leg, side, s, inset, out)` a place `inset` metres
 *   from the kerb, and `room(leg, side)` the least and the most inset people walk at. A way begins where the one before it, still in
 *   `way`, ended if `on` is given as the last argument.
 */
export function pavementWays(plan, { heightAt }) {
  const { legs, nodes } = plan,
    { kerb, houses, narrow, broad, brink } = PAVEMENT_ROOM;
  const widthOf = (leg, side) => legs[leg].walks[side > 0 ? 0 : 1];
  const room = (leg, side) => {
    const width = widthOf(leg, side);
    return width < broad ? [narrow, Math.max(narrow + 0.1, width - narrow)] : [Math.min(kerb, width - houses - 0.4), width - houses];
  };
  const insetOf = (leg, side, share) => {
    const [least, most] = room(leg, side);
    return lerp(least, most, share);
  };
  const riseAt = (inset, width) => lerp(STREET_LEVELS.kerb, STREET_LEVELS.houses, Math.min(1, inset / width));

  function place(leg, side, s, inset, out) {
    const section = sectionAt(legs[leg].way, s),
      [x, z] = beside(section, side * (legs[leg].half + inset));
    out.x = x;
    out.y = heightAt(section.x, section.z) + riseAt(inset, widthOf(leg, side));
    out.z = z;
    return out;
  }
  const here = { x: 0, y: 0, z: 0 };
  const put = (way, leg, side, s, inset) => {
    const { x, y, z } = place(leg, side, s, inset, here);
    add(way, x, y, z);
  };

  // A way goes on from where its last one ended, or begins anew.
  function open(way, on) {
    const last = way.x.length - 1;
    if (!on || last < 0) return clear(way);
    const [x, y, z] = [way.x[last], way.y[last], way.z[last]];
    clear(way);
    add(way, x, y, z);
  }

  const stand = (leg, end, aside = 0) => {
    const { crossings, cut, way } = legs[leg],
      span = crossings[end];
    return span ? (span[0] + span[1]) / 2 + aside : end ? way.length - cut[1] : cut[0];
  };

  return {
    room,
    place,
    stand,
    along(way, leg, side, from, to, share, on = false) {
      open(way, on);
      const inset = insetOf(leg, side, share),
        { sections } = legs[leg];
      put(way, leg, side, from, inset);
      const between = sections.filter(({ s }) => s > Math.min(from, to) + 0.5 && s < Math.max(from, to) - 0.5);
      if (to < from) between.reverse();
      for (const { s } of between) put(way, leg, side, s, inset);
      put(way, leg, side, to, inset);
    },
    corner(way, leg, end, side, share, aside = 0, on = false) {
      const node = nodes[end ? legs[leg].to : legs[leg].from],
        arm = node.legs.findIndex(other => other.leg === leg && other.reversed === (end === 1)),
        // seen from the junction, whether this pavement is to the left of its street
        left = side > 0 !== (end === 1),
        count = node.legs.length,
        next = node.legs[(arm + (left ? 1 : count - 1)) % count],
        turn = node.corners[left ? arm : (arm + count - 1) % count],
        out = { leg: next.leg, end: next.reversed ? 1 : 0, side: (left ? -1 : 1) * (next.reversed ? -1 : 1) },
        [near, far] = [turn.kerb, turn.front].map(points =>
          points.length % 2
            ? points[(points.length - 1) / 2]
            : [(points[0][0] + points.at(-1)[0]) / 2, (points[0][1] + points.at(-1)[1]) / 2],
        ),
        deep = 0.34 + 0.34 * share;
      open(way, on);
      if (!on) put(way, leg, side, stand(leg, end, aside), insetOf(leg, side, share));
      put(way, leg, side, end ? legs[leg].way.length - legs[leg].cut[1] : legs[leg].cut[0], insetOf(leg, side, share));
      const [x, z] = [lerp(near[0], far[0], deep), lerp(near[1], far[1], deep)];
      add(way, x, heightAt(x, z) + STREET_LEVELS.kerb + 0.02, z);
      put(way, out.leg, out.side, stand(out.leg, out.end, 0), insetOf(out.leg, out.side, share));
      return out;
    },
    /** The brink of the pavement at a crossing, where one waits. */
    brink(way, leg, end, side, aside, back, on = false) {
      open(way, on);
      put(way, leg, side, stand(leg, end, aside), brink + back);
    },
    over(way, leg, end, side, share, aside, on = false) {
      open(way, on);
      const middle = stand(leg, end, aside),
        { half, way: line } = legs[leg],
        section = sectionAt(line, middle),
        ground = heightAt(section.x, section.z);
      if (!on) put(way, leg, side, middle, brink);
      for (const offset of [side * half, 0, -side * half]) {
        const [x, z] = beside(section, offset);
        add(way, x, ground + (offset ? STREET_LEVELS.dropped : 0), z);
      }
      put(way, leg, -side, middle, brink);
      put(way, leg, -side, middle, insetOf(leg, -side, share));
    },
  };
}
