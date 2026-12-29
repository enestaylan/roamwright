/**
 * A palm, near and far: a trunk clad in the feet of its old fronds, a head of arching fronds in leaflets, the dead ones hanging under
 * it, and its fruit. Worker-safe: plain arithmetic.
 *
 * ```js
 * const { near, far } = growPalm(7, DATE_PALM_FORMS[2]); // an old one, tall and leaning
 * const palm = partsGeometry(near);
 * ```
 *
 * @level whole
 * @need a date palm with its fronds and fruit, near and far
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { BARKS } from './bark-atlas.js';
import { shapeParts } from './foliage.js';
import { LEAF_CARD_TILES } from './leaf-tiles.js';
import { leafCardCode, writeLeafCard } from './leaf-cards.js';
import { C } from '../builder/primitives.js';
import { rootFlare, skinLimb } from './tree-wood.js';

const GOLDEN = 2.39996,
  FROND = LEAF_CARD_TILES.frond;

/**
 * The date palm: the default form of {@link growPalm}. Fronds of 3 to 5.5 m and leaflets of 20 to 40 cm (NParks; BMC Plant
 * Biology 2022), a trunk as stout above as below; a tended palm keeps fewer fronds than the 100 and more of a wild one.
 */
export const DATE_PALM = Object.freeze({
  height: 7.6, // metres of trunk
  lean: 0.7, // metres its head stands off its foot, towards +x
  girth: 0.27, // the trunk's radius under its cladding
  trunk: 0x8b7257,
  boots: 44, // feet of old fronds still standing out under the head
  bootColour: 0xa98d66,
  fronds: 46,
  rise: [1.42, -0.42], // radians up from level, of the youngest frond and of the oldest
  bend: [0.55, 1.35], // radians a frond turns down along its length, youngest and oldest
  length: [3.0, 4.3], // metres, youngest and longest
  leaflet: 0.44, // metres, the longest leaflets
  greens: [0x74875a, 0x6b8052, 0x7d8f60, 0x64794c],
  old: 0x9a8f5c, // what the oldest green fronds turn to
  skirt: 13, // dead fronds hanging against the trunk
  dead: 0xa38a5e,
  fruit: 4, // bunches
  fruitColour: 0xb06a2c,
  far: { every: 3, spans: 3, wide: 1.25 },
});

/** The palms of a grove: one in its prime, a younger one still in its skirt, and an old one, tall, leaning and stripped. */
export const DATE_PALM_FORMS = Object.freeze([
  DATE_PALM,
  { ...DATE_PALM, height: 5.4, lean: 0.25, fronds: 42, skirt: 22, boots: 40, fruit: 2 },
  { ...DATE_PALM, height: 9.6, lean: 1.5, girth: 0.25, fronds: 40, skirt: 6, boots: 36 },
]);

// The rib of a frond as points from its foot out: it rises, bends over by its weight and hangs.
function ribOf(foot, { turn, rise, bend, length, twist }, spans) {
  const path = [foot];
  for (let k = 0; k < spans; k++) {
    const t = (k + 0.5) / spans,
      pitch = rise - bend * Math.pow(t, 1.25),
      way = turn + twist * t,
      from = path[k],
      run = length / spans;
    path.push([
      from[0] + Math.cos(way) * Math.cos(pitch) * run,
      from[1] + Math.sin(pitch) * run,
      from[2] + Math.sin(way) * Math.cos(pitch) * run,
    ]);
  }
  return path;
}

// Where the feet of the frond tile's leaflets begin along it, and the share of it they take: they sweep forward, so a strip runs on
// past its span under the next one's.
const FEET = 0.04,
  FEET_SHARE = 0.58;

// The leaflets down both sides of a rib: a strip of the atlas's frond tile to each span and side, its foot along the rib.
function leafletStrips(parts, path, { leaflet, fold, colour, shade }) {
  const spans = path.length - 1,
    lies = path.map((p, k) => {
      const along = unit([0, 1, 2].map(a => path[Math.min(spans, k + 1)][a] - path[Math.max(0, k - 1)][a])),
        level = unit(cross(along, [0, 1, 0]));
      return { p, level, up: cross(level, along) };
    });
  // a place on the rib, in spans from its foot: past its end it runs straight on
  const lieAt = x => {
    const k = clamp(Math.floor(x), 0, spans - 1),
      t = x - k,
      mix = name => lies[k][name].map((v, a) => v + (lies[k + 1][name][a] - v) * (name === 'p' ? t : clamp(t, 0, 1)));
    return { p: mix('p'), level: unit(mix('level')), up: unit(mix('up')), t: x / spans };
  };
  const corner = (lie, side, out, long) => {
    const lift = fold - clamp(lie.t, 0, 1) * 0.5,
      across = Math.cos(lift) * long * out * side,
      over = Math.sin(lift) * long * out;
    return lie.p.map((v, a) => v + lie.level[a] * across + lie.up[a] * over);
  };
  for (let k = 0; k < spans; k++)
    for (const side of [-1, 1]) {
      const start = k ? k : 0.3, // the frond's foot bears none
        run = k + 1 - start,
        a = lieAt(start - (FEET / FEET_SHARE) * run),
        b = lieAt(start + ((1 - FEET) / FEET_SHARE) * run),
        t = (k + 0.5) / spans,
        long = leaflet * Math.pow(Math.sin(Math.PI * clamp(0.2 + 0.7 * t, 0, 1)), 0.6) * (1 - 0.3 * t * t),
        corners = [corner(a, side, -0.06, long), corner(b, side, -0.06, long), corner(b, side, 1, long), corner(a, side, 1, long)],
        normal = unit(a.up.map((v, i) => v + a.level[i] * side * 0.35 + (i === 1 ? 0.35 : 0)));
      for (const j of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
        const tone = shade * (j > 1 ? 1.12 : 0.86) * lerp(0.86, 1.1, t);
        parts.p.push(...corners[j]);
        parts.n.push(...normal);
        parts.c.push(colour[0] * tone, colour[1] * tone, colour[2] * tone);
        parts.l.push(leafCardCode(FROND, j));
        parts.b?.push(0, 0, 0);
      }
    }
}

const plain = colour => (x, y, z, out) => {
  for (let a = 0; a < 3; a++) out[a] = colour[a];
};

/**
 * Grows a palm, its foot at the origin: the same seed gives the same palm, near and far from one form.
 * @param {number} seed - The palm's own seed.
 * @param {typeof DATE_PALM} [form=DATE_PALM] - The palm's form.
 * @returns {{near: object, far: object}} Parts for `partsGeometry`.
 */
export function growPalm(seed, form = DATE_PALM) {
  const random = mulberry32(seed >>> 0),
    near = shapeParts(),
    far = shapeParts(),
    light = { wood: shapeParts(), kept: [] }, // its lighter wood (foliage.js): the same fronds on plainer ribs and stubs
    { height, lean, girth, fronds } = form,
    sway = (random() - 0.5) * 0.5,
    at = t => [lean * t * t, height * t, sway * Math.sin(Math.PI * t) * 0.6],
    trunk = { rank: 0, from: 0, path: [[0, -0.4, 0]], radii: [girth * 1.25] },
    earth = C(form.trunk),
    tint = (x, y, z, out) => {
      const k = lerp(0.78, 1.08, clamp(y / height, 0, 1));
      for (let a = 0; a < 3; a++) out[a] = earth[a] * k;
    },
    skin = { tint, bark: BARKS.palm };
  for (let k = 0; k <= 9; k++) {
    const t = k / 9;
    trunk.path.push(at(t));
    // a foot matted with roots, a trunk that keeps its girth, a head swollen by the feet of its fronds
    trunk.radii.push(girth * (1 + 0.45 * Math.exp(-t * 14) + 0.28 * Math.pow(t, 6)) * lerp(0.96, 1.04, random()));
  }
  const head = at(1);
  trunk.path.push([head[0], head[1] + 0.35, head[2]]);
  trunk.radii.push(girth * 0.5);
  const { swell } = rootFlare({ girth, roots: 9, flare: 0.22 }, random);
  skinLimb(near, trunk, { ...skin, sides: 14, swell });
  skinLimb(light.wood, trunk, { ...skin, sides: 8, swell });
  const kept = list => list.filter((_, k) => k % 3 === 1 || !k || k === list.length - 1);
  skinLimb(far, { ...trunk, path: kept(trunk.path), radii: kept(trunk.radii) }, { ...skin, sides: 6 });

  // The feet of fronds cut or fallen, in the spiral they grew in, standing out more the nearer they are to the head.
  const boot = C(form.bootColour);
  for (let k = 0; k < form.boots; k++) {
    const t = 1 - (k / form.boots) * 0.3,
      turn = k * GOLDEN,
      from = at(t),
      long = lerp(0.36, 0.12, k / form.boots) * lerp(0.75, 1.2, random()),
      out = girth * 0.86,
      way = [Math.cos(turn), Math.sin(turn)],
      foot = [from[0] + way[0] * out, from[1] - 0.1, from[2] + way[1] * out],
      stub = {
        path: [foot, [foot[0] + way[0] * long * 0.6, foot[1] + long, foot[2] + way[1] * long * 0.6]],
        radii: [0.085, 0.05],
        from: 0,
      },
      husk = { tint: plain(boot.map(v => v * lerp(0.6, 1.05, random()))), bark: BARKS.fibrous };
    skinLimb(near, stub, { ...husk, sides: 4, snapped: true });
    skinLimb(light.wood, stub, { ...husk, sides: 3 });
  }

  const greens = form.greens.map(hex => C(hex)),
    old = C(form.old),
    dead = C(form.dead),
    rib = (parts, path, stout, colour, sides) =>
      skinLimb(
        parts,
        { path, radii: path.map((_, k) => stout * lerp(1, 0.22, k / (path.length - 1))), from: 0 },
        { sides, tint: plain(colour), bark: BARKS.bare },
      );
  const { spans, wide, every } = form.far;
  const frond = (lie, colour, shade, k) => {
    const foot = [head[0] + Math.cos(lie.turn) * girth * 0.7, head[1] + lie.up, head[2] + Math.sin(lie.turn) * girth * 0.7],
      stalk = colour.map((v, a) => v * [1.35, 1.2, 1.1][a] * shade),
      path = ribOf(foot, lie, 8);
    rib(near, path, 0.03, stalk, 3);
    const half = path.filter((_, i) => i % 2 === 0);
    rib(light.wood, half, 0.03, stalk, 3);
    const leaflets = near.l.length;
    leafletStrips(near, path, { leaflet: form.leaflet * lie.full, fold: lie.fold, colour, shade });
    light.kept.push([leaflets, near.l.length]);
    const plainPath = ribOf(foot, lie, spans);
    leafletStrips(far, plainPath, { leaflet: form.leaflet * lie.full * wide, fold: lie.fold, colour, shade });
    if (k % every)
      rib(
        far,
        plainPath,
        0.045,
        colour.map(v => v * shade),
        3,
      ); // seen from its side a frond is its rib
  };
  for (let k = 0; k < fronds; k++) {
    const age = (k + 0.5) / fronds, // 0 the heart's spear, 1 the lowest
      colour = greens[k % greens.length].map((v, a) => lerp(v, old[a], Math.pow(age, 5) * 0.75));
    frond(
      {
        turn: k * GOLDEN + (random() - 0.5) * 0.3,
        rise: lerp(form.rise[0], form.rise[1], Math.pow(age, 0.85)) + (random() - 0.5) * 0.2,
        bend: lerp(form.bend[0], form.bend[1], age) * lerp(0.8, 1.2, random()),
        length: lerp(form.length[0], form.length[1], Math.min(1, age * 2.6)) * lerp(0.9, 1.08, random()),
        twist: (random() - 0.5) * 0.35,
        up: lerp(0.32, -0.25, age),
        fold: lerp(0.65, -0.1, age), // young leaflets stand in a V, old ones lie open and droop
        full: lerp(0.75, 1.05, Math.min(1, age * 3)),
      },
      colour,
      lerp(1.08, 0.74, age),
      k,
    );
  }
  for (let k = 0; k < form.skirt; k++)
    frond(
      {
        turn: k * GOLDEN + random() * 0.6,
        rise: lerp(-0.75, -1.15, random()),
        bend: lerp(0.25, 0.6, random()),
        length: form.length[0] * lerp(0.65, 0.95, random()),
        twist: (random() - 0.5) * 0.6,
        up: -0.35 - random() * 0.3,
        fold: -0.7,
        full: 0.8,
      },
      dead,
      lerp(0.7, 1.05, random()),
      k,
    );
  const fruit = near.l.length;
  bunches(near, form, head, random);
  light.kept.push([fruit, near.l.length]);
  near.light = light;
  return { near, far };
}

// Bunches of fruit on arching stalks under the head.
function bunches(parts, form, head, random) {
  const colour = C(form.fruitColour);
  for (let k = 0; k < form.fruit; k++) {
    const turn = k * GOLDEN + random(),
      way = [Math.cos(turn), Math.sin(turn)],
      out = form.girth + lerp(0.35, 0.6, random()),
      place = (reach, y) => [head[0] + way[0] * reach, head[1] + y, head[2] + way[1] * reach],
      path = [place(form.girth * 0.6, 0), place(out * 0.75, 0.15), place(out, -0.25), place(out * 1.05, -0.7)];
    skinLimb(
      parts,
      { path, radii: [0.022, 0.02, 0.016, 0.012], from: 0 },
      { sides: 3, tint: plain(colour.map(v => v * 1.4)), bark: BARKS.bare },
    );
    for (let j = 0; j < 5; j++) {
      const face = unit([Math.cos(j * 1.26), 0.2, Math.sin(j * 1.26)]),
        middle = place(out * 1.05, -0.85 - (j % 2) * 0.12);
      writeLeafCard(parts, middle, face, unit(cross(face, [face[2], 0, -face[0]])), 0.5, face, LEAF_CARD_TILES.round, (p, c) => {
        const shade = lerp(0.65, 1.15, clamp((p[1] - middle[1]) * 2 + 0.5, 0, 1));
        for (let a = 0; a < 3; a++) c[a] = colour[a] * shade;
      });
    }
  }
}
