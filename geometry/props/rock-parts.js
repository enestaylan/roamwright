/**
 * Loose rock to be had by the piece: one stone as large and as worn as it is told, and stones strewn, heaped or laid in a ring. What made a
 * stone (`made`) gives it its shape: `broken`, `block`, `slab`, `field`, `boulder`, `river` or `wind`.
 *
 * ```js
 * const { top } = stone(into, { wide: 1.6, high: 0.9, made: 'boulder', stone: 0x7c776d });
 * stone(into, { wide: 2.4, high: 6, deep: 2.2, made: 'block', wear: 0.5, relief: 0.08 }); // a standing stone, eaten by the weather
 * stones(into, { wide: 12, deep: 5, count: 80, groundAt });
 * ```
 *
 * @level part
 * @need a boulder, a slab, a standing stone, or loose stones strewn, heaped or in a ring
 * @module
 */
import * as THREE from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { brokenSize } from '../stones/broken-rock.js';
import { C, TRS } from '../builder/primitives.js';
import { STONE_KINDS, stoneBody } from '../stones/stone-body.js';
import { enterStone } from '../stones/stone-family.js';
import { gravelStone, stoneShape } from '../stones/stones.js';
import { weatheredBody } from '../shapes/weathered-body.js';
import { standAt, within } from './craft.js';

const STONE = 0x8a8173,
  PLAINER = [{}, { chips: 1, stepped: 0 }, { chips: 0, stepped: 0, breaks: 4, skin: 4 }], // near, across a clearing, far
  FINENESS = [11, 6, 2], // of a stone with relief, likewise
  ROUND = 2.4, // how square a stone with relief is when it is worn quite round
  GRAVEL = 0.22, // metres: a strewn stone smaller than this is a piece of gravel
  BARS = 0.55, // metres: one larger than this is walked round
  FAMILIES = 5,
  STREWN_SKIN = 14; // small faces round a strewn stone: about 70 triangles with its breaks

const kindOfStone = made => {
  if (!STONE_KINDS[made]) throw new Error(`There is no stone made "${made}". It may be ${Object.keys(STONE_KINDS).join(', ')}.`);
  return STONE_KINDS[made];
};

// What has settled where a stone looks up, over the colours its body has beside its own (three numbers a corner), thinner towards its flanks.
function grown({ position, normal, color }, moss, stone, mossy) {
  const over = 1 - mossy;
  for (let i = 0; i < normal.length; i += 9) {
    const up = (normal[i + 1] + normal[i + 4] + normal[i + 7]) / 3, // face by face, so that its edge is ragged
      high = position[i + 1] + position[i + 4] + position[i + 7];
    if (up < over + 0.25 * Math.sin(position[i] * 23 + position[i + 2] * 17) || high < -0.6) continue;
    for (let k = i; k < i + 9; k++) color[k] = (0.85 + 0.15 * color[k]) * (moss[k % 3] / Math.max(stone[k % 3], 1e-3));
  }
}

/** One stone, its long side along x, lying or standing as its sizes say, its foot in the ground. Joint: `top`. */
export const stone = definePart(
  'stone',
  {
    wide: [1, 0.02, 40, 'm'],
    high: [null, 0.01, 40, 'm'], // over the ground; as its kind is, if not said
    deep: [null, 0.01, 40, 'm'],
    made: ['boulder'],
    sunk: [0.12, 0, 0.9], // the share of it that is in the ground
    wear: [null, 0, 1], // how round its edges are; as its kind's, if not said
    relief: [0, 0, 0.3], // how deep the weather has eaten hollows into its faces, a share of its least breadth: for one of many metres, whose breaks
    // would be flat walls. At 0 it is a cut stone, with its breaks and chips
    lean: [0, -1.2, 1.2, 'radians'], // towards its front
    soil: [0.25, 0, 1], // how far the ground has browned its foot
    stone: [STONE],
    mottled: [0.06, 0, 0.5], // how far its colour may be from that
    moss: [null], // the colour of what lies on it, moss or snow, if anything does
    mossy: [0.5, 0, 1], // how much of its upper side that has taken
    stuff: ['rock'],
  },
  (into, own) => {
    const { wide, made, sunk, lean, soil, relief, mottled, mossy, stuff, detail, seed } = own,
      kind = kindOfStone(made),
      over = own.high ?? (wide * kind.high) / kind.long,
      deep = own.deep ?? (wide * kind.deep) / kind.long,
      whole = over / (1 - sunk),
      size = Math.max(wide, whole, deep),
      chance = mulberry32(seed),
      wear = own.wear ?? kind.wear,
      sizes = { long: wide / size, high: whole / size, deep: deep / size, soil },
      { position, normal, color } = relief
        ? weatheredBody(chance, { ...sizes, square: lerp(kind.square, ROUND, wear), relief, fineness: FINENESS[detail] })
        : stoneBody(chance, {
            ...kind,
            ...PLAINER[detail],
            ...(detail && kind.skin > 10 ? { skin: Math.round(kind.skin / (1 + detail * 2)) } : null),
            ...(detail > 1 ? { breaks: Math.min(4, kind.breaks) } : null),
            ...sizes,
            wear,
            foot: -whole / size / 2,
          }),
      shape = new THREE.BufferGeometry();
    if (own.moss !== null && mossy) grown({ position, normal, color }, C(own.moss), C(own.stone), mossy);
    for (const [name, values] of Object.entries({ position, normal, color }))
      shape.setAttribute(name, new THREE.BufferAttribute(values, 3));
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox,
      scale = over / ((max.y - min.y) * (1 - sunk));
    enterStone(shape, made);
    within(into, stuff, own, builder =>
      builder.add(shape, C(own.stone, mottled, chance), TRS(0, -min.y * scale - (over * sunk) / (1 - sunk), 0, size, scale, size, 0, lean)),
    );
    return { top: standAt(own, [0, over, Math.sin(lean) * over], wide * 0.6, deep * 0.6) };
  },
);

const shapes = new Map(); // a family of stones is shaped once, whoever strews them
function family(made, seed, plain) {
  const key = made + plain + (seed % FAMILIES);
  if (!shapes.has(key)) {
    const options = { seed: 31 + (seed % FAMILIES) * 7, family: 4, stands: 0 };
    shapes.set(
      key,
      plain
        ? gravelStone(made === 'river' ? 'river' : 'broken', options)
        : stoneShape(made, { ...options, form: { ...PLAINER[1], skin: Math.min(STREWN_SKIN, STONE_KINDS[made].skin) } }),
    );
  }
  return shapes.get(key);
}

/**
 * Stones by the dozen, many small to few large: strewn over the ground, heaped, or in a ring. Joints: `places`, where each stands that is
 * large enough to be walked round, as wide as it is, and of a heap its `top`.
 */
export const stones = definePart(
  'stones',
  {
    wide: [3, 0.05, 400, 'm'],
    deep: [null, 0.05, 400, 'm'], // as wide, if not said
    lay: ['strewn'], // or 'heaped', 'ring'
    count: [24, 1, 6000],
    least: [0.12, 0.01, 10, 'm'],
    most: [0.6, 0.01, 20, 'm'],
    few: [2.3, 0.05, 6], // how much rarer the large ones are: 2.3 as rock breaks in a fall; the less, the more large ones there are among them
    high: [0.8, 0, 20, 'm'], // how high a heap is at its middle
    tall: [1, 0.05, 6], // how high each stands beside its breadth: shingle lies at 0.4
    made: ['broken'],
    sunk: [0.18, 0, 0.8], // the share of each that is in the ground
    stone: [STONE], // a colour, or a list of them
    mottled: [0.12, 0, 0.5],
    middle: [0.5, 0.1, 3], // how they are spread: 0.5 evenly, over it more of them towards the middle
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
    keeps: [null], // `(x, z) => 1`: how large a stone may be there beside what it would be; none where it is 0
    rolled: [1, 0.1, 10, 'times'], // how large those at its edge are beside those in the middle: what falls from a cliff rolls the further, the larger it is
    bare: [0, 0, 0.98], // the share of its breadth in the middle that none lies on: what was thrown out round a crater
    stuff: ['rock'],
  },
  (into, own) => {
    const { wide, lay, bare, rolled, stuff, count, least, few, high, made, sunk, mottled, middle, keeps, detail, seed } = own,
      groundAt = own.groundAt === true ? into.groundAt : own.groundAt,
      deep = own.deep ?? wide,
      most = Math.max(own.most, least * 1.01),
      tones = [own.stone].flat(),
      chance = mulberry32(seed),
      at = own.at ?? new THREE.Matrix4(),
      level = at.elements[13],
      spot = new THREE.Vector3(),
      places = [];
    kindOfStone(made);
    within(into, stuff, { bone: own.bone }, builder => {
      for (let i = 0; i < count; i++) {
        const a = lay === 'ring' ? ((i + 0.3 * chance()) / count) * TAU : chance() * TAU,
          out = lay === 'ring' ? 1 : bare + (1 - bare) * chance() ** middle,
          turn = chance() * TAU,
          tall = own.tall * (0.75 + 0.5 * chance()),
          leans = [chance() - 0.5, chance() - 0.5],
          drawn = lay === 'ring' ? lerp(least, most, chance()) : brokenSize(chance, least, most, few);
        spot.set((Math.sin(a) * out * wide) / 2, 0, (Math.cos(a) * out * deep) / 2).applyMatrix4(at);
        const { x, z } = spot,
          size = drawn * lerp(1, rolled, out) * (keeps ? keeps(x, z) : 1);
        if (!(size > least * 0.2)) continue;
        const ground = groundAt ? groundAt(x, z) : level,
          // in a heap a large stone lies low, and one over another
          up = lay === 'heaped' ? high * Math.max(0, 1 - out ** 1.4) * chance() ** (0.6 + size / most) : 0,
          tilt = lay === 'heaped' ? 0.9 : 0.35,
          plain = size < GRAVEL || detail > 1;
        builder.add(
          family(made, seed, plain),
          C(tones.length > 1 ? pickR(chance, tones) : tones[0], mottled, chance),
          TRS(x, ground + up - size * tall * sunk, z, size, size * tall, size, turn, leans[0] * tilt, leans[1] * tilt),
        );
        if (size > BARS) places.push(standAt({ bone: own.bone }, [x, ground + up, z], size, size));
      }
    });
    return { places, ...(lay === 'heaped' && { top: standAt(own, [0, high * 0.9, 0]) }) };
  },
);
