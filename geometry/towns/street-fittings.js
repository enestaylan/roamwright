/**
 * What stands on the pavements of a town of today: lamps, traffic lights, trees in their pits, signs, bins, benches, bollards,
 * hydrants, letter boxes, cabinets, stands for bicycles, and the stops of trams and buses. {@link planFittings} says what stands where, {@link buildFitting} makes it
 * of faces. Worker-safe.
 *
 * ```js
 * import { CityFaces, OPEN_SKY } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces();
 * const kerb = { kind: 'cabinet', x: 0, y: 0, z: 2, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, kerb);
 * buildFitting(faces, { ...kerb, x: 3, wide: 0.85, deep: 0.42, high: 1, colour: 0xd6dadc });
 * buildFitting(faces, { ...kerb, x: 6, wide: 1.6, deep: 0.8, high: 2.1, colour: 0x35546b });
 * const marker = { ...kerb, kind: 'bollard', z: 5 };
 * buildFitting(faces, { ...marker, form: 'ball' });
 * buildFitting(faces, { ...marker, x: 2, form: 'dome', wide: 0.65 });
 * buildFitting(faces, { ...marker, x: 4, form: 'drum', surface: 'metal', high: 1 });
 * const light = { ...kerb, kind: 'floodlight', z: 7 };
 * buildFitting(faces, light);
 * buildFitting(faces, { ...light, x: 2, lamps: 2, spread: 0.32 });
 * buildFitting(faces, { ...light, x: 5, lamps: 4, wide: 0.22, apart: 0.42, lean: 1 });
 * buildFitting(faces, { kind: 'lamp', twin: true, up: 10, arm: 3, bow: 0.6, coat: 0xc3c4c6, view: OPEN_SKY, x: 10, y: 0, z: 0, ax: 1, az: 0, pick: 0.6 });
 * buildFitting(faces, { kind: 'lightMast', heads: 6, up: 18, x: 15, y: 0, z: 0, ax: 1, az: 0, pick: 0.5 });
 * buildFitting(faces, { kind: 'islandSign', fork: true, x: 18, y: 0, z: 0, ax: 1, az: 0, pick: 0.5 });
 * buildFitting(faces, { kind: 'globe', globes: 2, up: 4, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3 });
 * buildFitting(faces, { kind: 'pillar', posters: 12, colour: 0x8e3b2e, x: 4, y: 0, z: 0, ax: 1, az: 0, pick: 0.7 });
 * ```
 *
 * @level place
 * @need a street lamp, a globe lamp, a road sign, a direction board, a bench, a bin, a bollard, a hydrant, a floodlight at a monument, a flagpole, a pillar of posters, a glazed notice board, a niche for a house's bins, a roof over parked cars, swings and a slide or a line of washing, for a street, a yard, a square, a park or a campus
 * @module
 */

import { layRound } from '../builder/city-round.js';
import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { buildStreetCart } from './street-cart.js';
import { beside, sectionAt } from './street-plan.js';
import { STREET_LEVELS } from './street-kinds.js';
import { stoneBench } from './stone-bench.js';
import { bags, board, bowls, cones, container, demijohns, pots, rack, scooters, stool } from './doorstep-things.js';
import { gully, lid, litter } from './underfoot-things.js';
import { coil, crates, drums, nets, ring } from './quay-things.js';
import { buildParasol } from './parasol.js';
import { LANE_FITTINGS } from './lane-fittings.js';
import { SQUARE_FITTINGS } from './square-fittings.js';
import { YARD_FITTINGS } from './yard-fittings.js';
import { ROAD_LAMPS } from './road-lamps.js';
import { ROAD_SIGNS } from './road-signs.js';
import { STREET_IRON } from './street-iron.js';
import { AVENUE_THINGS } from './avenue-things.js';
import { buildStop, STOP_FORM } from './street-stop.js';
import { buildTableSet } from './pavement-tables.js';
import { buildTallSign } from './tall-sign.js';

const IRON = C(0x2b2f31),
  STEEL = C(0x8d9091),
  GALVANISED = C(0x6f7474),
  WOOD = C(0x8a6a48),
  WARM = [1, 0.78, 0.5];

/** How far from the face of the kerb things stand, metres: lamps and signs, and the middle of a tree's pit. */
export const FITTING_SETBACK = Object.freeze({ post: 0.55, tree: 0.95, front: 0.55 });
const LAMP = { post: 8.2, arm: 1.7, inset: 0.26, lens: 0.095, low: 4.4, bracket: 3.9, reach: 0.75 };

/**
 * One thing on a pavement.
 * @typedef {object} Fitting
 * @property {string} kind What it is: `lamp`, `lantern`, `signal`, `sign`, `bin`, `bench`, `bollard`, `hydrant`, `letters`, `cabinet`,
 *   `bicycles` or `pit` (a tree's: `half` from its middle to its rim, {@link geometry/towns/lane-fittings!PIT_HALF} unless told; `lean` how much it rises for a metre along its street and for one out of it, where the paving slopes); and, where a world puts one: `cart` with its `form` ({@link geometry/towns/cart-forms!CART_FORMS}), `bracket`
 *   (a lantern on an arm out of a wall `up` metres over the street), `tables`, `parasol`, `stop` or `tallSign`, with what `buildTableSet`, `buildParasol`, `buildStop`
 *   or `buildTallSign` take besides; and what stands in a square (square-fittings.js): `globe`, `bowl`, `postBin`, `lightMast`, `floodlight`, `floodMast`, `flagpole`, `pillar`, `noticeBoard` or `planter`;
 *   beside a road ({@link geometry/towns/road-lamps!ROAD_LAMPS}, {@link geometry/towns/road-signs!ROAD_SIGNS}), on an avenue ({@link geometry/towns/avenue-things!AVENUE_THINGS}) and flat in its ground ({@link geometry/towns/street-iron!STREET_IRON}) what those tables name.
 * @property {number} x Where it stands, metres; `y` its foot, `z` with `x`.
 * @property {number} ax The way along the street with the road before it; `az` with it, of length one.
 * @property {{gap: number, rise: number}} [view] Distance and height of the houses opposite in metres. Use OPEN_SKY in the open.
 * @property {number} [coat] Paint on the lamp or signal pole and arms, sRGB. Omit for bare metal.
 * @property {number} [up] Height in metres of a lamp post (8.2), or where a bracket hangs.
 * @property {number} [arm] How far a street lamp reaches from its pole, in metres (1.7).
 * @property {number} [housing] Paint on the signal heads and their curved shades, sRGB.
 * @property {number} [button] Colour of a crossing push button, sRGB. Omit for no button.
 * @property {boolean} [figures] Standing and striding figures in the pedestrian lenses.
 * @property {'walk'|'drive'} [only] Fit just the crossing or the traffic head. Omit for both.
 * @property {number} [side] On a signal, which side of the street, 1 or −1. Its walk head faces across the street.
 * @property {number} [end] On a signal, 0 for the first end of the street, 1 for the last.
 * @property {number} [armRise=0.27] Rise of a straight bracket from the mast to the head, metres.
 * @property {number} [bow] Metres the arm sweeps up from its foot to the head. Omit for a straight arm.
 * @property {boolean} [twin] A second lamp on the other side of the pole, over the opposite carriageway.
 * @property {number} [colour] Finish of a cabinet, sRGB. Its optional `wide`, `deep` and `high` are as in {@link cabinetSize}.
 * @property {number} leg The number of its street in the plan.
 * @property {number} pick 0 to 1: which of its forms and colours it has.
 * @property {number} [colour] sRGB, of what can be told: the boards of a `bench`.
 */

// Places things along one side of a street: `put(kind, s, inset)` sets one at s metres, its middle `inset` metres from the kerb.
function sideOf(leg, index, side, heightAt, random) {
  const { half, walks } = leg,
    walk = walks[side > 0 ? 0 : 1];
  return {
    walk,
    put(kind, s, inset) {
      const section = sectionAt(leg.way, s),
        [x, z] = beside(section, side * (half + inset)),
        rise = STREET_LEVELS.kerb + ((STREET_LEVELS.houses - STREET_LEVELS.kerb) * inset) / walk,
        // a thing looks out over the road: the way along it has the road to its right
        [lx, lz] = section.left,
        long = Math.hypot(lx, lz) * -side,
        out = [lx / long, lz / long];
      return { kind, x, y: heightAt(section.x, section.z) + rise, z, ax: out[1], az: -out[0], leg: index, s, side, pick: random() };
    },
  };
}

function alongSide(leg, index, side, { heightAt, random, items, trees, stands }) {
  const { put, walk } = sideOf(leg, index, side, heightAt, random),
    { post, tree, front } = FITTING_SETBACK,
    from = leg.crossings[0] ? leg.crossings[0][1] + 1.4 : leg.cut[0] + 1.5,
    to = leg.crossings[1] ? leg.crossings[1][0] - 1.4 : leg.way.length - leg.cut[1] - 1.5,
    lamp = leg.lanes > 1 ? 'lamp' : 'lantern',
    lampPlaces = [],
    held = [];
  for (const { s, long = 0, inset = 1, ...stand } of stands) {
    items.push({ ...put(stand.kind, s, inset), long, ...stand });
    held.push([s - long / 2 - 1, s + long / 2 + 1]);
  }
  const holder = s => held.find(([begins, ends]) => s > begins && s < ends);
  // the row on one side starts at the first corner, the one across the way at the other: each crossing is lit, and the lamps are staggered
  for (let at = 1.5; at < to - from; at += leg.lamps) {
    let s = side > 0 ? from + at : to - at;
    const inWay = holder(s);
    if (inWay) s = s - inWay[0] < inWay[1] - s ? inWay[0] : inWay[1];
    items.push(put(lamp, s, post));
    lampPlaces.push(s);
  }
  const clear = s => !holder(s) && lampPlaces.every(place => Math.abs(place - s) > 2.2);
  if (leg.trees && walk > 2.8) {
    for (let s = from + 2 + random() * 3; s < to - 1; s += leg.trees * (0.9 + random() * 0.2)) {
      if (!clear(s) || random() < 0.07) continue; // here and there one is missing, or never took
      const place = put('pit', s, tree);
      items.push(place);
      if (random() > 0.05) trees.push(place);
      lampPlaces.push(s);
    }
  }
  const scatter = (kind, every, inset, chance) => {
    for (let s = from + 3 + random() * every; s < to - 1; s += every * (0.7 + random() * 0.6)) {
      if (random() < chance && clear(s)) {
        items.push(put(kind, s, inset));
        lampPlaces.push(s);
      }
    }
  };
  if (leg.lanes === 1) {
    for (let s = from + 0.5; s < to; s += 2.2) if (clear(s)) items.push(put('bollard', s, 0.35));
    return;
  }
  scatter('bin', 38, post, 0.8);
  scatter('sign', 30, post, 0.75);
  scatter('hydrant', 70, post, 0.6);
  scatter('bicycles', 44, 0.95, 0.5);
  if (walk > 3.4) scatter('bench', 34, 1.05, 0.5);
  scatter('letters', 120, post, 0.5);
  scatter('cabinet', 60, walk - front, 0.4);
}

/**
 * The posts of the traffic lights alone, for a plan whose streets a world furnishes itself: two at every crossing of a junction that has lights.
 *
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} plan The plan.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.seed=0] The same seed gives the same posts.
 * @param {(x: number, z: number) => boolean} [o.isStand] Whether a place is a pavement, where a map's kerbs are not quite the plan's: a post in the road moves back from it.
 * @returns {Fitting[]} Items for `createSignalLamps`, and rows for `placeThings`.
 */
export function signalPosts(plan, { heightAt, seed = 0, isStand = () => true }) {
  const items = [],
    random = mulberry32(seed + 17);
  plan.nodes.forEach(node => {
    if (node.legs.length < 3 || !node.legs.some(({ leg }) => plan.legs[leg].signals)) return;
    node.legs.forEach(({ leg, reversed }) => {
      const street = plan.legs[leg],
        span = street.crossings[reversed ? 1 : 0];
      if (!span) return;
      const s = reversed ? span[0] - 0.9 : span[1] + 0.9;
      for (const side of [1, -1]) {
        const { put } = sideOf(street, leg, side, heightAt, random);
        let signal = put('signal', s, 0.45);
        for (let back = 0.8; back < 4 && !isStand(signal.x, signal.z); back += 0.35)
          signal = put('signal', s + (reversed ? -0.3 : 0.3) * back, back);
        signal.end = reversed ? 1 : 0;
        // over a broad street a second head hangs on an arm, on the side its traffic comes on
        if (street.lanes > 2 && side === (reversed ? -1 : 1)) signal.arm = street.parking + street.laneWidth * 1.1;
        items.push(signal);
      }
    });
  });
  return items;
}

/**
 * Decides what stands on the pavements of a plan.
 *
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} plan The plan.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt The ground's height, metres, as the streets were laid by.
 * @param {number} [options.seed=0] The same seed gives the same things in the same places.
 * @param {{ kind: string, leg: number, side: number, s: number, long?: number, inset?: number }[]} [options.stands=[]] What a world puts there first, the rest
 *   round it: at `s` metres along a street of the plan, on its left (`side` 1) or its right (-1), `long` along the kerb and its middle `inset` metres from
 *   it, with whatever else that kind of thing takes: the stops of `roundStops` (motion/towns/street-rounds.js).
 * @returns {{ items: Fitting[], trees: Fitting[] }} `items`: everything to be built, tree pits among them. `trees`: the pits a tree
 *   stands in, for the world to plant.
 */
export function planFittings(plan, { heightAt, seed = 0, stands = [] }) {
  const items = [],
    trees = [];
  plan.legs.forEach((leg, index) => {
    for (const side of [1, -1]) {
      const random = mulberry32(seed + index * 7919 + (side > 0 ? 0 : 104729));
      const theirs = stands.filter(stand => stand.leg === index && stand.side === side);
      alongSide(leg, index, side, { heightAt, random, items, trees, stands: theirs });
    }
  });
  items.push(...signalPosts(plan, { heightAt, seed }));
  return { items, trees };
}

function lampPost(faces, { pick, coat, up = LAMP.post, arm = LAMP.arm, twin = false, bow = 0, armRise = 0.27 }) {
  const surface = coat === undefined ? SURFACE.metal : SURFACE.paint,
    paint = coat === undefined ? (pick < 0.5 ? GALVANISED : STEEL) : C(coat),
    head = up + 0.12,
    // Opposing arms meet at the cap. A single straight bracket bolts to the side.
    cap = bow || twin ? head - (bow || armRise) : up;
  faces.use(surface, paint, 0.5);
  faces.turned([0, 0, 0], [[0.11, 0], [0.1, 0.9], [0.085, 0.91], [0.05, cap], [0, cap]], { sides: 10 }); // prettier-ignore
  for (const side of twin ? [1, -1] : [1]) {
    faces.use(surface, paint, 0.5);
    const sections = bow ? 6 : 1,
      point = t => [0, head - (bow ? bow * (1 - t) ** 2 : armRise * (1 - t)), side * (arm - 0.5) * t];
    for (let i = 0; i < sections; i++) faces.bar(point(i / sections), point((i + 1) / sections), 0.032);
    const centre = side * (arm - LAMP.inset);
    faces.use(SURFACE.metal, IRON, 0.3);
    faces.slab([-0.16, 0.16], [up + 0.1, up + 0.19], [centre - 0.36, centre + 0.36], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.lamp, WARM, 0);
    faces.slab([-0.13, 0.13], [up + LAMP.lens, up + 0.12], [centre - 0.32, centre + 0.32], SIDE.bottom);
  }
}

function lantern(faces) {
  const { low } = LAMP;
  faces.use(SURFACE.metal, IRON, 0.35);
  faces.drum([0, 0, 0], 0.5, [0.13, 0.1], 8, false);
  faces.drum([0, 0.5, 0], low - 0.5, [0.06, 0.045], 8, false);
  faces.drum([0, low - 0.05, 0], 0.06, [0.05, 0.17], 8, false);
  faces.drum([0, low + 0.4, 0], 0.13, [0.23, 0.05], 8);
  faces.use(SURFACE.lamp, WARM, 0);
  faces.drum([0, low, 0], 0.4, [0.13, 0.19], 8);
}

// An iron arm out of a wall with a lantern under its end; its place is at the foot of the wall.
function bracket(faces, { up = LAMP.bracket }) {
  const { reach } = LAMP;
  faces.use(SURFACE.metal, IRON, 0.4);
  faces.slab([-0.05, 0.05], [up - 0.3, up + 0.32], [0, 0.03], SIDE.all);
  faces.bar([0, up + 0.22, 0.02], [0, up + 0.22, reach + 0.04], 0.018);
  faces.bar([0, up - 0.22, 0.02], [0, up + 0.2, reach * 0.62], 0.012);
  faces.bar([0, up + 0.22, reach], [0, up + 0.08, reach], 0.012);
  faces.drum([0, up, reach], 0.1, [0.17, 0.04], 6);
  faces.drum([0, up - 0.38, reach], 0.03, [0.09, 0.1], 6);
  // from below one sees its foot
  faces.turned([0, up - 0.38, reach], [[0, 0], [0.09, 0]], { sides: 6 }); // prettier-ignore
  faces.use(SURFACE.lamp, WARM, 0);
  faces.drum([0, up - 0.35, reach], 0.35, [0.1, 0.15], 6, false);
}

// The heads of a signal post: what looks along the street at who drives up to it, over the road on an arm where that is broad, and what
// looks over the crossing at who waits on the other side. Each lens is `[along, up, out]` from the post and what it stands for.
function signalHeads({ side = 1, end, arm = 0, only, up = 3.35 }) {
  const toward = (end ? -1 : 1) * side,
    heads = [{ who: 'drive', out: 0, up: up - 0.34, toward }];
  if (arm) heads.push({ who: 'drive', out: arm, up: 5.95, toward });
  return [
    ...heads.map(head => ({
      ...head,
      lenses: [0, 1, 2].map(shows => ({ shows, at: [toward * 0.275, head.up - shows * 0.29, head.out] })),
    })),
    {
      who: 'walk',
      out: 0,
      up: up - 0.52,
      toward,
      lenses: [
        { shows: 0, at: [-toward * 0.09, up - 0.38, 0.255] },
        { shows: 2, at: [-toward * 0.09, up - 0.64, 0.255] },
      ],
    },
  ].filter(head => !only || head.who === only);
}
const LENS_COLOURS = { 0: C(0xd3301f), 1: C(0xd8901c), 2: C(0x24a060) };

function signalPost(faces, item) {
  const { arm = 0, up: height = 3.35, coat, housing, button } = item,
    paint = housing == null ? IRON : C(housing);
  faces.use(SURFACE.metal, coat == null ? IRON : C(coat), 0.3);
  faces.drum([0, -0.08, 0], (arm ? 5.8 : height) + 0.08, arm ? [0.1, 0.075] : [0.06, 0.055], 8);
  if (arm) faces.bar([0, 5.72, 0], [0, 6.05, arm + 0.12], 0.045);
  if (button != null && item.only !== 'drive') {
    faces.use(SURFACE.paint, C(button), 0.24);
    faces.slab([-0.06, 0.06], [1.08, 1.26], [0.035, 0.13], SIDE.all);
    faces.use(SURFACE.metal, STEEL, 0.31);
    layRound(
      faces,
      [0, 1.17, 0.13],
      [0, 0, 1],
      [
        [0.042, 0],
        [0.038, 0.014],
        [0, 0.016],
      ],
      12,
    );
  }
  for (const { who, out, up, toward, lenses } of signalHeads(item)) {
    const drives = who === 'drive',
      span = (from, to) => (from < to ? [from, to] : [to, from]),
      [across, deep, high] = drives
        ? [span(toward * 0.05, toward * 0.26), [out - 0.15, out + 0.15], [up - 0.75, up + 0.17]]
        : [
            [-toward * 0.09 - 0.13, -toward * 0.09 + 0.13],
            [0.046, 0.24],
            [up - 0.27, up + 0.29],
          ];
    faces.use(SURFACE.metal, paint, 0.2);
    faces.slab(across, high, deep, SIDE.all);
    for (const {
      shows,
      at: [u, v, lens],
    } of lenses) {
      faces.use(
        SURFACE.paint,
        LENS_COLOURS[shows].map(n => n * 0.1),
        0,
      );
      const normal = drives ? [toward, 0, 0] : [0, 0, 1];
      layRound(
        faces,
        [u, v, lens],
        normal,
        [
          [0.105, -0.016],
          [0, -0.004],
        ],
        16,
      );
      faces.use(SURFACE.metal, paint, 0.2);
      // The shade projects farthest at the crown, leaving the lamp visible from below.
      const rim = (i, front) => {
        const angle = (Math.PI * i) / 8,
          x = Math.cos(angle) * 0.11,
          y = Math.sin(angle) * 0.11,
          reach = front ? 0.045 + y * (drives ? 0.91 : 0.44) : -0.016;
        return [u + normal[0] * reach + normal[2] * x, v + y, lens + normal[2] * reach - normal[0] * x];
      };
      for (let i = 0; i < 8; i++) {
        const a = rim(i, false),
          b = rim(i + 1, false),
          c = rim(i, true),
          d = rim(i + 1, true);
        faces.face([a, b, c, d]);
        faces.face([b, a, d, c]);
      }
    }
  }
}

/**
 * Where the lenses of a traffic light are, for what lights them.
 *
 * @param {Fitting} item A `signal`.
 * @returns {Array<{ who: 'drive' | 'walk', lenses: Array<{ shows: number, x: number, y: number, z: number, nx: number, nz: number }> }>} Its
 *   heads, for who drives and for who crosses; each lens with what it stands for (0 stop, 1 amber, 2 go), its middle in metres and
 *   the way it looks.
 */
export function signalLenses(item) {
  const { x, y, z, ax, az } = item;
  return signalHeads(item).map(({ who, toward, lenses }) => ({
    who,
    lenses: lenses.map(({ shows, at: [u, v, out] }) => ({
      shows,
      x: x + ax * u - az * out,
      y: y + v,
      z: z + az * u + ax * out,
      nx: who === 'drive' ? ax * toward : -az,
      nz: who === 'drive' ? az * toward : ax,
    })),
  }));
}
/** The radius of a lens of a traffic light, metres. */
export const LENS_RADIUS = 0.088;

// A plate without words: a shape and its colours say what kind of sign it is.
function signPost(faces, { pick }) {
  faces.use(SURFACE.metal, GALVANISED, 0.5);
  faces.drum([0, 0, 0], 2.7, [0.03, 0.03], 6);
  const [ground, bar] = [
      [C(0x2c5a94), C(0xe6e6e0)],
      [C(0xe8e6de), C(0xa83428)],
      [C(0xb03a2c), C(0xe8e6de)],
      [C(0x2f6b4a), C(0xe6e6e0)],
    ][Math.floor(pick * 4)],
    turn = pick * 13 - Math.floor(pick * 13) < 0.5;
  const plate = (colour, half, low, high, lift) => {
    faces.use(SURFACE.paint, colour, 0.25);
    if (turn) faces.slab([-half, half], [low, high], [lift ? 0.04 : 0.035, 0.05 + lift], SIDE.all);
    else faces.slab([-0.05 - lift, lift ? -0.04 : -0.035], [low, high], [-half, half], SIDE.all);
  };
  plate(ground, 0.23, 2.1, 2.65, 0);
  plate(bar, 0.15, 2.32, 2.42, 0.008);
  if (pick > 0.6) plate(C(0xd8d6cc), 0.2, 1.72, 2.02, 0);
}

// `colour` is its boards'
function bench(faces, { colour }) {
  faces.use(SURFACE.metal, IRON, 0.4);
  for (const u of [-0.75, 0.75]) {
    faces.slab([u - 0.03, u + 0.03], [0, 0.42], [-0.24, -0.18], SIDE.all);
    faces.slab([u - 0.03, u + 0.03], [0, 0.42], [0.16, 0.22], SIDE.all);
    faces.bar([u, 0.42, 0.2], [u, 0.82, 0.32], 0.025);
  }
  faces.use(SURFACE.wood, colour === undefined ? WOOD : C(colour), 0.6);
  for (let i = 0; i < 4; i++) faces.slab([-0.95, 0.95], [0.42, 0.46], [-0.25 + i * 0.12, -0.15 + i * 0.12], SIDE.all);
  for (let i = 0; i < 3; i++) faces.slab([-0.95, 0.95], [0.54 + i * 0.12, 0.62 + i * 0.12], [0.22 + i * 0.03, 0.25 + i * 0.03], SIDE.all);
}

/**
 * Where the hoops of a row of stands for bicycles are.
 *
 * @param {Fitting} item The row, of the kind `bicycles`.
 * @returns {number[]} Metres along the street from its middle.
 */
export function bicycleStands({ pick }) {
  const count = 2 + Math.floor(pick * 4);
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * 0.85);
}

function bicycles(faces, item) {
  faces.use(SURFACE.metal, STEEL, 0.4);
  for (const u of bicycleStands(item)) {
    faces.bar([u, 0, -0.35], [u, 0.8, -0.35], 0.024);
    faces.bar([u, 0, 0.35], [u, 0.8, 0.35], 0.024);
    faces.bar([u, 0.8, -0.37], [u, 0.8, 0.37], 0.024);
  }
}

/**
 * Outside dimensions of a street cabinet, including its cap and concrete foot. Its doors face the road.
 * @param {{ wide?: number, deep?: number, high?: number }} [item] Metres across, from back to front and above the pavement.
 * @returns {{ wide: number, deep: number, high: number }}
 */
export const cabinetSize = ({ wide = 1.24, deep = 0.48, high = 1.33 } = {}) => ({ wide, deep, high });

const BUILDERS = {
  ...SQUARE_FITTINGS,
  ...YARD_FITTINGS,
  ...LANE_FITTINGS,
  ...STREET_IRON,
  ...AVENUE_THINGS,
  ...ROAD_LAMPS,
  ...ROAD_SIGNS,
  lid,
  gully,
  litter,
  lamp: lampPost,
  lantern,
  signal: signalPost,
  sign: signPost,
  bench,
  bicycles,
  bracket,
  stop: buildStop,
  tallSign: buildTallSign,
  wedgeBench: stoneBench,
  tables: (faces, { ax, az, ...set }) => buildTableSet(faces, { ...set, turn: Math.atan2(az, ax) }),
  parasol: (faces, { ax, az, ...cloth }) => buildParasol(faces, { ...cloth, turn: Math.atan2(az, ax) }),
  cart: (faces, { x, y, z, ax, az, pick, form = 'grill' }) =>
    buildStreetCart(faces, form, { x, y, z, turn: Math.atan2(-az, ax), seed: Math.floor(pick * 997) }),
  ...{ crates, nets, coil, drums, ring },
  ...{ bags, board, bowls, cones, container, demijohns, pots, rack, scooters, stool },
  bin(faces, { pick }) {
    faces.use(SURFACE.metal, pick < 0.5 ? C(0x2f3f38) : IRON, 0.6);
    faces.drum([0, 0.06, 0], 0.8, [0.23, 0.26], 10, false);
    faces.drum([0, 0.98, 0], 0.09, [0.28, 0.12], 10);
    for (const u of [-0.2, 0.2]) faces.bar([u, 0.8, 0], [u, 1, 0], 0.015);
    faces.use(SURFACE.paint, C(0x1c1d1d), 0.8);
    faces.drum([0, 0.7, 0], 0.02, [0.24, 0.24], 10);
  },
  hydrant(faces, { pick }) {
    faces.use(SURFACE.paint, pick < 0.7 ? C(0xa8382a) : C(0xc89a3a), 0.6);
    faces.drum([0, 0, 0], 0.62, [0.13, 0.11], 8);
    faces.drum([0, 0.62, 0], 0.13, [0.14, 0.05], 8);
    faces.slab([-0.2, 0.2], [0.4, 0.52], [-0.05, 0.05], SIDE.all);
    faces.slab([-0.07, 0.07], [0.36, 0.5], [0, 0.18], SIDE.all);
  },
  letters(faces, { pick }) {
    faces.use(SURFACE.paint, pick < 0.5 ? C(0x9e2b24) : C(0x27466e), 0.4);
    faces.slab([-0.25, 0.25], [0.2, 1.25], [-0.22, 0.22], SIDE.all);
    faces.slab([-0.22, 0.22], [1.25, 1.36], [-0.17, 0.17], SIDE.all);
    faces.use(SURFACE.paint, C(0x151515), 0.2);
    faces.slab([-0.16, 0.16], [1.08, 1.12], [0.1, 0.225], SIDE.front);
    for (const u of [-0.2, 0.2])
      for (const out of [-0.17, 0.17]) faces.slab([u - 0.03, u + 0.03], [0, 0.2], [out - 0.03, out + 0.03], SIDE.all);
  },
  cabinet(faces, item) {
    const { wide, deep, high } = cabinetSize(item),
      half = wide / 2,
      side = deep / 2,
      lip = Math.min(0.04, side / 4, half / 4, high / 10),
      front = side - lip,
      foot = Math.min(0.1, high / 8),
      lid = high - foot / 2,
      middle = (lid + foot) / 2,
      handle = Math.min(0.08, high / 10, half / 3);
    faces.use(SURFACE.concrete, C(0x8f8d86), 0.7);
    faces.slab([-half, half], [0, foot], [-side, side], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.metal, C(item.colour ?? (item.pick < 0.5 ? 0x5d6a5c : 0x8e8f89)), 0.75);
    faces.slab([lip - half, half - lip], [foot, lid], [-front, front], SIDE.all - SIDE.top - SIDE.bottom);
    faces.slab([-half, half], [lid, high], [-side, side], SIDE.all);
    faces.use(SURFACE.metal, C(0x3b403b), 0.6);
    faces.slab([-lip / 4, lip / 4], [foot + lip, lid - lip], [front, front + lip * 0.15], SIDE.front);
    faces.slab([handle * 0.75, handle * 1.25], [middle - handle, middle + handle], [front, front + lip / 2], SIDE.noBack);
  },
};

/** The kinds of thing {@link buildFitting} can make. */
export const FITTING_KINDS = Object.freeze(Object.keys(BUILDERS));

/**
 * Builds one thing on a pavement.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What its faces are added to; its frame is changed.
 * @param {Fitting} item What and where, from {@link planFittings} or placed by a world.
 */
export function buildFitting(faces, item) {
  const build = BUILDERS[item.kind];
  if (!build) throw new RangeError(`Unknown thing on a pavement "${item.kind}". Expected one of: ${FITTING_KINDS.join(', ')}`);
  faces.place({ x: item.x, y: item.y, z: item.z, ax: item.ax, az: item.az, nx: -item.az, nz: item.ax }, item.view ?? { gap: 16, rise: 12 });
  faces.seed = Math.floor(item.pick * 255);
  build(faces, item);
}

/**
 * Where the light of a lamp comes from.
 *
 * @param {Fitting} item A `lamp`, a `lantern`, a `bracket` or a `stop`.
 * @param {number} [side=1] For a twin lamp, −1 gives the second head.
 * @returns {{ x: number, y: number, z: number }} The place, metres.
 */
export function lampLight(item, side = 1) {
  if (item.kind === 'bracket') {
    const { up = LAMP.bracket } = item;
    return { x: item.x - item.az * LAMP.reach, y: item.y + up - 0.2, z: item.z + item.ax * LAMP.reach };
  }
  if (item.kind === 'stop') return { x: item.x, y: item.y + (item.high ?? STOP_FORM.high), z: item.z };
  if (item.kind === 'lantern') return { x: item.x, y: item.y + LAMP.low + 0.2, z: item.z };
  const reach = side * ((item.arm ?? LAMP.arm) - LAMP.inset);
  return { x: item.x - item.az * reach, y: item.y + (item.up ?? LAMP.post) + LAMP.lens, z: item.z + item.ax * reach };
}
