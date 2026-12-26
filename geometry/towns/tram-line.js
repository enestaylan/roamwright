/**
 * The line of a tram: grooved rails let into the road along the ways it takes, and the wire it draws its current from, hung from
 * cross-wires between posts on the pavements. Worker-safe.
 *
 * ```js
 * const { plan, heightAt } = planQuarter({ seed: 7 }),
 *   net = streetLanes(plan),
 *   round = wideRound(net, junctionsAlong(plan, plan.legs[0].line)),
 *   [rails, wires] = [new CityFaces(), new CityFaces()];
 * layTramLine(rails, wires, { plan, net, round, heightAt });
 * ```
 *
 * @level place
 * @need a tram's rails in the road and its wire over them
 * @module
 */

import { C } from '../builder/primitives.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { STREET_LEVELS } from './street-kinds.js';
import { beside, sectionAt } from './street-plan.js';

/** Metres: between the rails, how broad one is, how high the wire hangs and how far apart its cross-wires are. */
export const TRAM_LINE = Object.freeze({ gauge: 1.435, rail: 0.065, wire: 5.7, every: 28, step: 3 });

const BEYOND_KERB = 0.42; // metres from the kerb to the posts that hold the cross-wires

const STEEL = C(0x9a9c9d),
  GROOVE = C(0x1d1c1b),
  IRON = C(0x2b2f31);

/**
 * Lays the rails along a way.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the faces are added to; they lie on the road as its markings do.
 * @param {{ way: { pts: number[][] }, offset?: number }} piece A lane or a link (motion/towns/street-lanes.js).
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {(offset: number) => number} [o.fallAt] How far the road lies under the ground's height, by how far from the middle of the
 *   street, metres; for a link at half its fall if not said.
 */
function layRails(faces, { way: { pts } }, { heightAt, fallAt = () => STREET_LEVELS.gutter * 0.4 }) {
  const { gauge, rail } = TRAM_LINE,
    normals = pts.map((_, i) => {
      const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
    }),
    strip = (inner, outer, lift) => {
      let run = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const long = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        if (long < 0.01) continue;
        const at = (k, offset) => {
          const [x, z] = [pts[k][0] + normals[k][0] * offset, pts[k][1] + normals[k][1] * offset];
          return [x, heightAt(pts[k][0], pts[k][1]) + fallAt(offset) + lift, z];
        };
        faces.ground(
          [at(i, outer), at(i, inner), at(i + 1, outer), at(i + 1, inner)],
          [
            [outer, run],
            [inner, run],
            [outer, run + long],
            [inner, run + long],
          ],
        );
        run += long;
      }
    };
  for (const side of [1, -1]) {
    const middle = (side * gauge) / 2;
    faces.use(SURFACE.metal, STEEL, 0.2, 0);
    strip(middle - rail / 2, middle + rail / 2, 0.004);
    faces.use(SURFACE.paint, GROOVE, 0.9, 0);
    strip(middle - side * rail * 0.5 - (side > 0 ? 0.035 : 0), middle - side * rail * 0.5 + (side > 0 ? 0 : 0.035), 0.004);
  }
}

/**
 * Hangs the wire over a way.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the faces are added to.
 * @param {{ way: object }} piece A lane or a link.
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 */
function hangWire(faces, { way: { pts } }, heightAt) {
  faces.use(SURFACE.metal, GROOVE, 0.3);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[i + 1],
      long = Math.hypot(bx - ax, bz - az);
    if (long < 0.01) continue;
    faces.place(
      { x: ax, y: heightAt(ax, az), z: az, ax: (bx - ax) / long, az: (bz - az) / long, nx: -(bz - az) / long, nz: (bx - ax) / long },
      { gap: 16, rise: 12 },
    );
    faces.bar([0, TRAM_LINE.wire, 0], [long, TRAM_LINE.wire + heightAt(bx, bz) - heightAt(ax, az), 0], 0.009);
  }
}

/**
 * Sets a pair of posts with a cross-wire over a street.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the faces are added to.
 * @param {number[]} from `[x, y, z]` of the foot of one post, metres.
 * @param {number[]} to `[x, y, z]` of the other.
 */
function spanWire(faces, from, to) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]),
    [ax, az] = [(to[0] - from[0]) / long, (to[2] - from[2]) / long],
    { wire } = TRAM_LINE;
  faces.place({ x: from[0], y: from[1], z: from[2], ax, az, nx: -az, nz: ax }, { gap: 16, rise: 12 });
  faces.use(SURFACE.metal, IRON, 0.35);
  for (const u of [0, long]) {
    const foot = u ? to[1] - from[1] : 0;
    faces.drum([u, foot, 0], 0.7, [0.13, 0.12], 8, false);
    faces.drum([u, foot + 0.7, 0], wire + 0.35, [0.09, 0.07], 8);
    faces.slab([u - 0.16, u + 0.16], [foot, foot + 0.04], [-0.16, 0.16], SIDE.all - SIDE.bottom);
  }
  faces.use(SURFACE.metal, GROOVE, 0.3);
  // it sags a little, and the wire of the line hangs from it
  const low = wire + 0.1;
  faces.bar([0, wire + 0.75, 0], [long * 0.35, low + 0.12, 0], 0.007);
  faces.bar([long * 0.35, low + 0.12, 0], [long * 0.65, low + 0.12, 0], 0.007);
  faces.bar([long * 0.65, low + 0.12, 0], [long, wire + 0.75, 0], 0.007);
}

/**
 * Lays the whole line of a round: its rails in lanes and bends, the wire over them, and the cross-wires from pavement to pavement.
 *
 * @param {import('../builder/city-surface.js').CityFaces} rails What the rails are added to; they lie on the road as its markings do.
 * @param {import('../builder/city-surface.js').CityFaces} wires What the wires are added to.
 * @param {object} o
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} o.plan The streets.
 * @param {object} o.net Their lanes and links (`streetLanes`).
 * @param {{ lanes: number[], links: number[] }} o.round The lanes it goes by and the link that leaves each.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 */
export function layTramLine(rails, wires, { plan, net, round, heightAt }) {
  round.lanes.forEach((id, i) => {
    const lane = net.lanes[id],
      bend = net.links[round.links[i]],
      { half, way, cut } = plan.legs[lane.leg],
      turned = lane.reversed ? -1 : 1,
      long = way.length - cut[0] - cut[1],
      count = Math.max(1, Math.round(long / TRAM_LINE.every)),
      foot = (section, side) => {
        const [x, z] = beside(section, side * (half + BEYOND_KERB));
        return [x, heightAt(section.x, section.z) + STREET_LEVELS.kerb, z];
      };
    layRails(rails, lane, { heightAt, fallAt: offset => (STREET_LEVELS.gutter * Math.abs(lane.offset + turned * offset)) / half });
    layRails(rails, bend, { heightAt });
    hangWire(wires, lane, heightAt);
    hangWire(wires, bend, heightAt);
    for (let k = 0; k < count; k++) {
      const section = sectionAt(way, cut[0] + (long * (k + 0.5)) / count);
      spanWire(wires, foot(section, 1), foot(section, -1));
    }
  });
}
