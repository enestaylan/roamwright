/**
 * A walled town's ground, in the town's own frame: `u` along its front (a port's waterfront), `v` inland from it.
 *
 * {@link geometry/towns/town-frame!townFrame townFrame} turns world coordinates into that frame; {@link geometry/towns/town-frame!townMask townMask} says how far a place lies in or about a
 * town, for a land that shapes its coast differently there; and {@link createTownGround} shapes the ground itself. A port
 * has deep water dug off its quay, a level apron behind it, streets climbing inland (steadily, or in terraces where its
 * plan gives tiers), a hill if its plan has one and a terrace under its keep. An inland town stands on the land as it lies. Outside the walls are the paved aprons before
 * the gates, the tracks worn out from them and the grounds beaten bare beside them, which the land's colours read from the
 * site record the ground writes into. A port may have a cleft harbour cut through its ground in place of a quay (`cleft`,
 * cleft-plan.js), and a port walled to an outline may lay its ground only inside it (`outlineGround`), so the country beside
 * it keeps its own shape. Plain arithmetic over seeded noise, the same on a page and in a worker.
 *
 * ```js
 * const { fbm, vnoise } = createNoise(7),
 *   keep = { u: -90, v: 170, w: 40, d: 40, terrace: 2 },
 *   plan = { yaw: 0, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [], keep },
 *   frame = townFrame({ id: 'port', x: 0, z: 0, water: 0, plan }),
 *   ground = createTownGround({ fbm, vnoise, site: createLandSite() });
 * ground.groundAt(frame, ...frame.world(0, 80), 6); // metres, a street behind the quay
 * ```
 *
 * @level part
 * @need the ground of a walled town: its streets' level, its quay, its gates' aprons
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createCanalGround } from './canal-plan.js';
import { createCleft } from './cleft-plan.js';
import { fanTracks, ownTracks } from './gate-tracks.js';
import { insideOutline, outsideOutline } from './town-plan.js';

const TIER_STEP = 12; // metres a terrace's riser takes, where the plan does not say
const HILL_TOP = 0.74, // the share of its radius a town hill's level top covers, where the plan does not say
  HILL_SKIRT = 5, // and the height in metres of the low skirt about its foot
  BANK_RISE = 0.9; // metres over a water the land left over which a town's ground takes over from the bank as it was

// Where a port's water's edge lies along v at u, on its `waterline`: straight between the points, level beyond the ends.
function edgeAt(line, u) {
  if (u <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [u1, v1] = line[i];
    if (u <= u1) {
      const [u0, v0] = line[i - 1];
      return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0 || 1);
    }
  }
  return line[line.length - 1][1];
}

// How far a terraced town's ground has climbed at depth v: the sum of the steps behind it.
function tiersAt(tiers, v) {
  let up = 0;
  for (const tier of tiers) {
    const half = (tier.w ?? TIER_STEP) / 2;
    up += tier.h * sstep(tier.v - half, tier.v + half, v);
  }
  return up;
}

/** The shape of the ground about a town's gates and quay, in metres unless said. */
export const TOWN_GROUND_SHAPE = {
  /** A gate's paved apron runs this far out from the threshold. */
  apron: 24,
  /** A gate's worn tracks run this far out before they fade into the land. */
  trackReach: 170,
  /** The bearings, in radians off straight out, of the tracks that fan out from a gate. */
  trackFan: [-0.6, 0.04, 0.55],
  /** The harbour off a quay is dug this far under its water. */
  harbourDepth: 6.05,
  /** A low shore's bed falls this many metres for each metre out from the water's edge. */
  shoreShelf: 0.06,
  /** A cleft harbour is dug to its bed this far beyond its rim, under the works along its edge, */
  cleftDig: 4,
  /** and climbs back to the town's ground over this much more. */
  cleftRise: 6,
  /** An outline port's ground is whole within this far of its outline, */
  outlineNear: 40,
  /** and gone this far from it. */
  outlineFar: 150,
  /** A ground's wear fades into the land round it over this much. */
  yardEdge: 5,
};

/**
 * @typedef {object} TownGround
 * @property {(frame: import('./town-frame.js').TownFrame, x: number, z: number, h: number) => number} groundAt - A town's ground at a world place over
 * land of height `h`; the land beyond its reach is returned as it was. Writes into the site record what lies there:
 * `paved`, `track`, `yard` and `chalk` (each raised to how far the place is that, 0 to 1), and `water` (the level of a
 * lake's harbour where one is dug).
 * @property {(frame: import('./town-frame.js').TownFrame, x: number, z: number, h?: number) => number} uncutAt - The ground of a town with a cleft
 * harbour as it would lie had the cut not been dug, for what stands along the cut's rims; the site record is left as it was.
 */

/**
 * Make the ground of a land's towns.
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, channel: number) => number} options.fbm - Seeded fractal noise, 0 to 1.
 * @param {(x: number, z: number, channel: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {{ paved: number, track: number, yard: number, chalk: number, water: number, riverWater?: number }} options.site - The record of the place the land is working out, which the ground writes into. Its `riverWater`, where the land's rivers say so ({@link geometry/land/land-waters!createLandWaters createLandWaters}), is the level of a river whose bed or bank the place lies on: a port leaves the bed as it was.
 * @param {(frame: import('./town-frame.js').TownFrame, gate: number) => [number, number, number, number][]} [options.gateGrounds] - The grounds beaten
 * bare outside a town's gate number `gate`, each as metres [out from the gate, to the right of the way out, across the way, along it].
 * @param {Partial<typeof TOWN_GROUND_SHAPE>} [options.shape] - Changes to {@link TOWN_GROUND_SHAPE}.
 * @returns {TownGround}
 */
export function createTownGround({ fbm, vnoise, site, gateGrounds = () => [], shape = {} }) {
  const {
    apron: APRON,
    trackReach: TRACK_REACH,
    trackFan: TRACK_FAN,
    harbourDepth: HARBOUR_DEPTH,
    shoreShelf: SHORE_SHELF,
    yardEdge: YARD_EDGE,
    cleftDig: CLEFT_DIG,
    cleftRise: CLEFT_RISE,
    outlineNear: OUTLINE_NEAR,
    outlineFar: OUTLINE_FAR,
  } = { ...TOWN_GROUND_SHAPE, ...shape };
  // How far (u, v) lies outside a rectangle { u, v, w, d } of a city's frame, in metres; negative inside it.
  const outsideRect = (r, u, v) => Math.max(Math.abs(u - r.u) - r.w / 2, Math.abs(v - r.v) - r.d / 2);
  // Where a gate is and which way is out of it, in the town's frame, as [u, v, out along u, out along v] (gateFrame's, without its object).
  const GATE_AT = {
    back: (p, gate) => [gate.u, p.depth, 0, 1],
    front: (p, gate) => [gate.u, 0, 0, -1], // an inland town's
    left: (p, gate) => [-p.half, gate.v, -1, 0],
    right: (p, gate) => [p.half, gate.v, 1, 0],
  };
  // (an outline port that lays its ground about its outline, `outlineGround`, stands its gates where they say they are, `at`)
  const gateAt = (p, gate) =>
    p.outlineGround && gate.at
      ? [gate.at[0], gate.at[1], ...(gate.out ?? GATE_AT[gate.side](p, gate).slice(2))]
      : GATE_AT[gate.side](p, gate);
  // How far (u, v) of a town's frame lies on the paved apron before one of its gates: setts from the threshold out for a few
  // paces, as wide as the way through the gate and spreading a little, fading into the trodden earth beyond.
  function gateApron(p, gate, u, v) {
    const [gu, gv, ou, ov] = gateAt(p, gate),
      out = (u - gu) * ou + (v - gv) * ov,
      across = Math.abs((u - gu) * ov - (v - gv) * ou);
    if (out < -3 || out > APRON + 4) return 0;
    return sstep(APRON, APRON * 0.45, out) * sstep(6.5 + out * 0.25, 4 + out * 0.15, across);
  }
  // How far (u, v) lies on one of the tracks worn into the ground out of a gate (gate-tracks.js), 0..1: the gate's own, or
  // the shape's fan of them.
  function gateTracks(p, gate, u, v) {
    const [gu, gv, ou, ov] = gateAt(p, gate),
      out = (u - gu) * ou + (v - gv) * ov,
      across = (u - gu) * ov - (v - gv) * ou;
    return gate.tracks ? ownTracks(gate.tracks, out, across, gu, gv, TRACK_REACH) : fanTracks(TRACK_FAN, out, across, gu, gv, TRACK_REACH);
  }
  // How far (u, v) lies on one of the grounds outside a gate (`gateGrounds`): beaten bare by the
  // beasts and people that use it, its edge ragged, 0..1.
  function gateYards(yards, u, v) {
    let on = 0;
    for (let i = 0; i < yards.length; i += 4) {
      const past = Math.max(Math.abs(u - yards[i]) - yards[i + 2], Math.abs(v - yards[i + 1]) - yards[i + 3]);
      if (past < YARD_EDGE) on = Math.max(on, sstep(YARD_EDGE, -1, past + (vnoise(u * 0.21, v * 0.21, 363) - 0.5) * 4));
    }
    return on;
  }
  // A town's grounds as gateYards reads them, worked out once: the middle of each in the town's frame and half its reach along u
  // and along v, one after another (every point of the ground round a town asks them all).
  const yardsOf = new Map();
  function townYards(frame) {
    if (yardsOf.has(frame.plan)) return yardsOf.get(frame.plan);
    const yards = [];
    frame.plan.gates.forEach((gate, i) => {
      const [gu, gv, ou, ov] = gateAt(frame.plan, gate);
      // `right` is to the right of the way out: (-ov, ou); a ground lies across the way by w and along it by d
      for (const [out, right, w, d] of gateGrounds(frame, i))
        yards.push(gu + ou * out - ov * right, gv + ov * out + ou * right, (ou ? d : w) / 2, (ou ? w : d) / 2);
    });
    yardsOf.set(frame.plan, Float64Array.from(yards));
    return yardsOf.get(frame.plan);
  }
  // The town's own ground inside its walls, and outside them the aprons before its gates, the tracks worn from them and the
  // grounds beside them.
  function aboutTown(f, u, v, inside) {
    const p = f.plan;
    if (inside)
      site.paved = 1; // the town's own ground (its streets are its plan's)
    else {
      for (const gate of p.gates) {
        site.paved = Math.max(site.paved, gateApron(p, gate, u, v));
        site.track = Math.max(site.track, gateTracks(p, gate, u, v));
      }
      site.yard = Math.max(site.yard, gateYards(townYards(f), u, v));
    }
  }
  // A port's cleft, worked out once, and where the place being shaped lies about it.
  const cleftOf = new Map(),
    reach = { along: 0, across: 0, half: 0, rim: 0, outside: 0 };
  function cleftFor(p) {
    if (!cleftOf.has(p)) cleftOf.set(p, createCleft(p.cleft));
    return cleftOf.get(p);
  }
  // How far (u, v) lies cut away by a port's cleft, 0 to 1, with `reach` left measured.
  function cutBy(cleft, u, v) {
    cleft.measure(u, v, reach);
    return sstep(CLEFT_DIG + CLEFT_RISE, CLEFT_DIG, reach.outside);
  }
  // An outline port's reach along its front: the open legs' span along u, where its harbour is dug.
  const fronts = new Map();
  function frontOf(plan) {
    if (!fronts.has(plan)) {
      let u0 = Infinity,
        u1 = -Infinity;
      for (const leg of plan.outline)
        if (leg.open) {
          u0 = Math.min(u0, leg.a[0], leg.b[0]);
          u1 = Math.max(u1, leg.a[0], leg.b[0]);
        }
      fronts.set(plan, u0 <= u1 ? [u0, u1] : [-plan.quayHalf, plan.quayHalf]);
    }
    return fronts.get(plan);
  }
  // How far along u a port's low shore runs (1) rather than the landing it keeps (0).
  const lowShore = (shore, u) => (shore.keep ? 1 - sstep(4, -4, Math.max(shore.keep[0] - u, u - shore.keep[1])) : 1);
  const canalGround = createCanalGround();
  // A city's ground: deep water off the quay, a level apron behind it, then the streets climbing inland, its hill if it has
  // one and the terrace its keep stands on if it has one; a parade ground is white with dust (site.chalk). An inland town stands
  // on the land as it lies, its walls and houses stepping with it: only what lies on its ground is the town's. A port's
  // `waterline` moves its water's edge off v = 0, and its `shore` lays a beach where a quay would stand.
  function groundAt(frame, x, z, height) {
    const plan = frame.plan,
      u = frame.u(x, z),
      v = frame.v(x, z),
      aside = Math.abs(u),
      byOutline = !plan.inland && plan.outline && plan.outlineGround,
      beyond = byOutline ? Math.max(160, (plan.outlineGround.far ?? OUTLINE_FAR) + 10) : 160;
    if (aside > plan.half + beyond || v > plan.depth + beyond || v < (plan.inland ? -160 : -260)) return height;
    if (plan.inland) {
      aboutTown(frame, u, v, aside < plan.half && v > 0 && v < plan.depth && insideOutline(plan, u, v));
      if (plan.streetY != null) {
        const outside = plan.outline ? outsideOutline(plan, u, v) : Math.max(aside - plan.half, -v, v - plan.depth),
          dry = site.water > frame.water ? sstep(site.water, site.water + BANK_RISE, height) : 1;
        let grade = plan.streetY + (plan.tiers ? tiersAt(plan.tiers, v) : 0);
        if (plan.sinks)
          for (const sink of plan.sinks) {
            const du = u - sink.u,
              dv = v - sink.v;
            if (Math.abs(du) < sink.ru && Math.abs(dv) < sink.rv)
              grade -= sink.depth * sstep(1, 0.22, Math.hypot(du / sink.ru, dv / sink.rv));
          }
        height = lerp(height, grade, dry * sstep(OUTLINE_FAR, OUTLINE_NEAR, outside));
      }
      return plan.canals ? canalGround(plan.canals, u, v, height) : height;
    }
    const inland = plan.waterline ? v - edgeAt(plan.waterline, u) : v, // metres inland of the water's edge
      low = plan.shore ? lowShore(plan.shore, u) : 0,
      cleft = plan.cleft ? cleftFor(plan) : null,
      cut = cleft ? cutBy(cleft, u, v) : 0,
      cutBed = cleft ? frame.water - cleft.depth : 0;
    if (cut > 0 && plan.lake) site.water = frame.water; // a lake port's cleft is of the lake's water
    if (inland < 0) {
      // along the front: off the quay, or off an outline port's open legs
      const front = byOutline
          ? sstep(70, 12, Math.max(frontOf(plan)[0] - u, u - frontOf(plan)[1]))
          : sstep(plan.quayHalf + 70, plan.quayHalf + 12, aside),
        dug = sstep(-260, -170, v) * sstep(-1, -5, inland) * front,
        bed = low
          ? lerp(frame.water - HARBOUR_DEPTH, Math.max(frame.water - HARBOUR_DEPTH, frame.water - 0.5 + inland * SHORE_SHELF), low)
          : frame.water - HARBOUR_DEPTH;
      if (plan.lake && dug > 0) site.water = frame.water; // a lake's harbour is of the lake's water, wherever it is dug
      const harbour = Math.min(height, lerp(height, bed, dug)); // dug, never filled: where the sea is deeper off the quay a basin raised the bed into a pale rectangle
      return cut > 0 ? Math.min(harbour, lerp(harbour, cutBed, cut)) : harbour;
    }
    let ground =
      lerp(plan.quay - 1, plan.quay + 0.15, clamp((inland - (plan.quayApron === undefined ? 44 : plan.quayApron - 10)) / 12, 0, 1)) +
      (plan.tiers ? tiersAt(plan.tiers, v) : plan.rise * sstep(60, plan.depth, v));
    if (low) ground = lerp(ground, lerp(frame.water - 0.5, ground, sstep(-2, plan.shore.slope, inland)), low); // the beach rising from the water
    ground += (fbm(x * 0.011, z * 0.011, 2, 361) - 0.5) * 1.6 * sstep(70, 130, v);
    if (plan.hill) ground += hillAt(plan.hill, x, z, u, v);
    if (plan.hills) for (const hill of plan.hills) ground += hillAt(hill, x, z, u, v);
    if (plan.keep.terrace) ground += plan.keep.terrace * sstep(9, -1, outsideRect(plan.keep, u, v));
    if (plan.parade) site.chalk = Math.max(site.chalk, sstep(5, -5, outsideRect(plan.parade, u, v)));
    if (cut > 0) ground = lerp(ground, cutBed, cut); // the cleft's sheer sides, dug a little past its rim
    aboutTown(frame, u, v, aside < plan.half && v < plan.depth && insideOutline(plan, u, v) && !(low && inland < plan.shore.slope));
    // a river's bed (and its cut on past its mouth) is left as the land cut it, its bank laid over only above its water: a
    // port's ground never fills a river that runs by it
    const dry = site.riverWater > -Infinity ? sstep(site.riverWater, site.riverWater + BANK_RISE, height) : 1;
    if (byOutline) {
      const { near = OUTLINE_NEAR, far = OUTLINE_FAR } = plan.outlineGround === true ? {} : plan.outlineGround,
        laid = lerp(height, ground, dry * sstep(far, near, outsideOutline(plan, u, v)));
      return plan.ditches ? laid - ditchAt(plan.ditches, u, v) : laid;
    }
    const laid = lerp(height, ground, dry * sstep(plan.half + 150, plan.half + 40, aside) * sstep(plan.depth + 150, plan.depth + 40, v));
    return plan.ditches ? laid - ditchAt(plan.ditches, u, v) : laid;
  }

  // How high a hill of a port's plan raises (u, v): its level top, its flank, and the low skirt about its foot; its outline
  // roughened by noise so it does not read as a circle.
  function hillAt({ u: hu, v: hv, h, r, top = HILL_TOP, skirt = HILL_SKIRT, scarp }, x, z, u, v) {
    const hd = Math.hypot(u - hu, v - hv) * (0.9 + 0.2 * vnoise(x * 0.016, z * 0.016, 362));
    let rise = h * sstep(r, r * top, hd);
    if (scarp) {
      const past = (u - scarp.at[0]) * scarp.out[0] + (v - scarp.at[1]) * scarp.out[1];
      rise *= 1 - (1 - scarp.keep) * sstep(0, scarp.run, past);
    }
    return rise + skirt * sstep(r * 2.1, r, hd);
  }

  // How deep (u, v) lies dug by a port's ditches: their depth along their floors, rising up their sides to nothing at the rim.
  function ditchAt(ditches, u, v) {
    let dug = 0;
    for (const { pts, half, depth } of ditches)
      for (let i = 0; i + 1 < pts.length; i++) {
        const [au, av] = pts[i],
          [bu, bv] = pts[i + 1],
          du = bu - au,
          dv = bv - av,
          t = clamp(((u - au) * du + (v - av) * dv) / (du * du + dv * dv || 1), 0, 1),
          off = Math.hypot(u - au - du * t, v - av - dv * t);
        if (off < half) dug = Math.max(dug, depth * sstep(half, half * 0.55, off));
      }
    return dug;
  }

  // A town's frame with no cleft in its plan, made once.
  const uncut = new Map();
  function uncutAt(frame, x, z, height = 0) {
    if (!uncut.has(frame)) uncut.set(frame, { ...frame, plan: { ...frame.plan, cleft: undefined } });
    const kept = { ...site, riverWater: site.riverWater };
    site.riverWater = -Infinity;
    const ground = groundAt(uncut.get(frame), x, z, height);
    Object.assign(site, kept);
    return ground;
  }
  return { groundAt, uncutAt };
}
