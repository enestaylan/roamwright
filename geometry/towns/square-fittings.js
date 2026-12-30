/**
 * What stands in a square, a park and on a campus: globe lamps with one globe, a pair or a cluster, bowls that light the trees over them, bins on a post or between two, floodlights on the ground and on masts, bare
 * flagpoles, a pillar pasted with posters, a glazed notice board, a stone box of clipped balls, the boom before a car park. `buildFitting` (street-fittings.js) makes each by its name.
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const IRON = 0x24272a,
  LIT = [1, 0.93, 0.8],
  WHITES = [0xe9e6da, 0xdfe3e6, 0xefece2, 0xe6e2cf], // of the notes
  INKS = [0xc79a3a, 0xa8483a, 0x3b5f86, 0x4a7a5c, 0xc77d48, 0x2c2f36, 0x7a5a86, 0x5e8f9c], // of the posters and of what is printed
  SHEET = 0.005, // metres from one paper to the one over it, and half as much to its print
  POSTERS = 0.4; // the share of papers that are posters; the others are notes

const ball = (radius, rows = 8) =>
  Array.from({ length: rows + 1 }, (_, i) => [radius * Math.sin((i / rows) * Math.PI), -radius * Math.cos((i / rows) * Math.PI)]);

// What is printed on a paper from (0, 0) to (1, 1): a poster has a picture (a sky, a hill, a sun or a figure), its name and two rows; a note a heading and rows of words.
function printed(random, isPoster) {
  const ink = () => INKS[Math.floor(random() * INKS.length)],
    rows = (from, to, count, colour) =>
      Array.from({ length: count }, (_, i) => {
        const v = from - ((from - to) * i) / count;
        return {
          u: [0.12, 0.12 + 0.76 * (i === count - 1 ? 0.5 : 0.78 + 0.22 * random())],
          v: [v - ((from - to) / count) * 0.42, v],
          colour,
        };
      });
  if (!isPoster) return [{ u: [0.12, 0.5 + 0.38 * random()], v: [0.85, 0.92], colour: random() < 0.4 ? ink() : 0x34363a }, ...rows(0.77, 0.12, 5 + Math.floor(random() * 4), 0x8b8c8e)]; // prettier-ignore
  const [land, figure, foot] = [ink(), ink(), 0.36 + 0.1 * random()],
    [at, half] = [0.3 + 0.4 * random(), 0.09 + 0.08 * random()];
  return [
    { u: [0.06, 0.94], v: [foot, foot + 0.14 + 0.1 * random()], colour: land },
    { u: [at - half, at + half], v: [foot + 0.26, foot + 0.26 + half * 1.5], colour: figure },
    { u: [0.1, 0.62 + 0.28 * random()], v: [foot - 0.13, foot - 0.04], colour: 0xf1eee4 },
    ...rows(foot - 0.18, 0.06, 2, 0xd8d5ca),
  ];
}

// Papers side by side and over one another on an upright face, each on the lowest level that none of those under it has: `where` places a block over it.
function pasted(random, { wide, from, to, papers }, where) {
  const { min, sqrt } = Math,
    each = sqrt((wide * (to - from)) / papers),
    done = [];
  for (let i = 0; i < papers; i++) {
    const half = min(wide * 0.9, each * (0.55 + 0.5 * random())) / 2,
      tall = min((to - from) * 0.45, half * (1.25 + 0.35 * random())),
      u = (random() - 0.5) * (wide - 2 * half),
      v = from + tall + random() * (to - from - 2 * tall),
      under = done
        .filter(other => Math.abs(other.u - u) < other.half + half && Math.abs(other.v - v) < other.tall + tall)
        .map(({ level }) => level);
    let level = 0;
    while (under.includes(level)) level++;
    done.push({ u, v, half, tall, level });
    const isPoster = random() < POSTERS,
      tones = isPoster ? INKS : WHITES,
      layer = 0.004 + SHEET * level;
    where({ u: [u - half, u + half], v: [v - tall, v + tall], layer, colour: C(tones[Math.floor(random() * tones.length)]) });
    for (const { u: across, v: up, colour } of printed(random, isPoster))
      where({
        u: across.map(at => u - half + 2 * half * at),
        v: up.map(at => v - tall + 2 * tall * at),
        layer: layer + SHEET / 2,
        colour: C(colour),
      });
  }
}

// The turned parts of the lamp with a bowl, `[radius, height]`: metres, and of the bowl and its lens in shares of its radius. Two points close together where an edge is worn soft.
const BOWL_FOOT = [[0.176, 0.02], [0.18, 0.026], [0.18, 0.13], [0.172, 0.15], [0.14, 0.18], [0.118, 0.24], [0.1, 0.33], [0.086, 0.42], [0.098, 0.435], [0.104, 0.455], [0.104, 0.475], [0.098, 0.492], [0.066, 0.51], [0.056, 0.54]], // prettier-ignore
  COLLAR = [[0.05, 0], [0.072, 0.006], [0.08, 0.018], [0.082, 0.03], [0.08, 0.042], [0.072, 0.054], [0.05, 0.06]], // prettier-ignore
  BOWL_SHELL = [[0.05, 0], [0.09, 0.03], [0.2, 0.09], [0.31, 0.165], [0.43, 0.265], [0.56, 0.4], [0.69, 0.565], [0.79, 0.73], [0.88, 0.94], [0.94, 1.1], [0.97, 1.2], [1.01, 1.21], [1.03, 1.23], [1.035, 1.255], [1.02, 1.285], [0.98, 1.3], [0.93, 1.295], [0.9, 1.27], [0.86, 1.18]], // prettier-ignore
  BOWL_LENS = [[0.9, 0], [0.86, 0.09], [0.78, 0.18], [0.66, 0.265], [0.5, 0.34], [0.32, 0.39], [0.15, 0.415], [0, 0.42]]; // prettier-ignore

// A round plate on the ground, `radius` metres, with the four bolts that hold it: each a nut on a washer, the thread standing out of it.
function boltedPlate(faces, radius) {
  faces.turned([0, 0, 0], [[radius, 0], [radius, 0.014], [radius - 0.005, 0.02], [0.05, 0.02]], { sides: 28 }); // prettier-ignore
  for (const [x, z] of [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ]) {
    const at = [(x * (radius - 0.017)) / Math.SQRT2, 0.02, (z * (radius - 0.017)) / Math.SQRT2];
    faces.turned(at, [[0.0125, 0], [0.0125, 0.012], [0.006, 0.013], [0.006, 0.024], [0, 0.025]], { sides: 6 }); // prettier-ignore
  }
}

// Outside dimensions also set the ground that a broad bollard takes up.
const BOLLARDS = {
  capped: { high: 0.43, wide: 0.48, surface: 'paint', colour: 0xe2dfd6 },
  post: { high: 0.91, wide: 0.15, surface: 'metal', colour: 0x2b2f31 },
  ball: { high: 0.48, wide: 0.42, surface: 'concrete', colour: 0xd9d5c8 },
  dome: { high: 0.36, wide: 0.5, surface: 'stone', colour: 0xddd6be },
  drum: { high: 0.75, wide: 0.24, surface: 'stone', colour: 0xb9b4a8 },
};

/**
 * A bollard's dimensions and finish, with the defaults of its form.
 * @param {{ form?: 'post' | 'capped' | 'ball' | 'dome' | 'drum', wide?: number, high?: number, surface?: string, colour?: number }} [row] Metres, a surface and an sRGB colour.
 * @returns {{ wide: number, high: number, surface: string, colour: number }}
 */
export function bollardSize({ form = 'post', wide, high, surface, colour } = {}) {
  if (!Object.hasOwn(BOLLARDS, form)) throw new Error(`A bollard has no form "${form}". It is one of ${Object.keys(BOLLARDS).join(', ')}.`);
  const own = BOLLARDS[form];
  return { wide: wide ?? own.wide, high: high ?? own.high, surface: surface ?? own.surface, colour: colour ?? own.colour };
}

// The pole's two drums leave a sharp lip under its cap. The others are turned from one piece.
function buildBollard(faces, row) {
  const { form = 'post', wear = 0.5 } = row,
    { high, wide, surface, colour } = bollardSize(row),
    radius = wide / 2;
  faces.use(SURFACE[surface], C(colour), wear);
  if (form === 'capped') {
    const neck = high * (26 / 43),
      lip = high * (7 / 43);
    faces.drum([0, 0, 0], neck, [radius * (16 / 24), radius * (13 / 24)], 10);
    faces.use(SURFACE.paint, C(row.cap ?? colour), wear);
    faces.drum([0, neck, 0], lip, [radius, radius * (23 / 24)], 12);
    faces.drum([0, neck + lip, 0], high - neck - lip, [radius * (23 / 24), radius / 4], 12);
    return;
  }
  if (form === 'post') {
    const neck = high * (82 / 91);
    faces.drum([0, 0, 0], neck, [radius * (13 / 15), radius * (10 / 15)], 8);
    faces.drum([0, neck, 0], high - neck, [radius, radius * 0.4], 8);
    return;
  }
  let profile;
  if (form === 'ball') {
    // Leave room for the plinth even when the ball is pressed low.
    const rise = Math.min(radius, high / 2);
    profile = [[radius * 0.62, 0], [radius * 0.62, high - rise * 1.86], ...ball(1, 12).filter(([, up]) => up > -0.8).map(([out, up]) => [radius * out, high - rise + up * rise])]; // prettier-ignore
  } else if (form === 'dome') {
    profile = [[radius * 0.94, 0], ...Array.from({ length: 7 }, (_, i) => [radius * Math.cos(i * Math.PI / 12), high * (0.3 + 0.7 * Math.sin(i * Math.PI / 12))])]; // prettier-ignore
  } else {
    const round = Math.min(radius, high);
    profile = [[radius, 0], [radius, high - round * 0.5], [radius * 0.86, high - round * 0.18], [radius * 0.5, high], [0, high]]; // prettier-ignore
  }
  faces.turned([0, 0, 0], profile, { sides: 20 });
}

// The yoke turns with its lamp. Its pivot runs through the middle of the casing.
function floodlamp(faces, { wide, lean, colour }, middle, aside, base) {
  const [cos, sin] = [Math.cos(aside), Math.sin(aside)],
    set = (u, v, out) => [middle + u * cos + out * sin, base + v, out * cos - u * sin],
    [back, tall, thick] = [Math.sin(lean), Math.cos(lean), wide * 0.32],
    half = wide / 2,
    high = wide * 0.72,
    pivot = wide * 0.56,
    at = (u, up, out) =>
      set(u, pivot + (up - high / 2) * tall + (out + thick / 2) * back, (out + thick / 2) * tall - (up - high / 2) * back),
    side = (a, b, c, d) => faces.face([a, b, c, d]),
    arm = half + 0.012;
  faces.use(SURFACE.metal, C(colour), 0.5);
  faces.bar(set(-arm, 0.01, 0), set(arm, 0.01, 0), 0.012);
  for (const u of [-arm, arm]) {
    faces.bar(set(u, 0.01, 0), set(u, pivot, 0), 0.011);
    faces.bar(set(u, pivot, 0), set(u * 0.8, pivot, 0), 0.014);
  }
  side(at(-half, 0, -thick), at(half, 0, -thick), at(-half, 0, 0), at(half, 0, 0));
  side(at(half, 0, -thick), at(-half, 0, -thick), at(half, high, -thick), at(-half, high, -thick));
  side(at(-half, 0, -thick), at(-half, 0, 0), at(-half, high, -thick), at(-half, high, 0));
  side(at(half, 0, 0), at(half, 0, -thick), at(half, high, 0), at(half, high, -thick));
  side(at(-half, high, 0), at(half, high, 0), at(-half, high, -thick), at(half, high, -thick));
  side(at(-half, 0, 0), at(half, 0, 0), at(-half, high, 0), at(half, high, 0));
  faces.use(SURFACE.lamp, LIT, 0);
  const rim = wide * 0.06;
  side(at(-half + rim, rim, 0.003), at(half - rim, rim, 0.003), at(-half + rim, high - rim, 0.003), at(half - rim, high - rim, 0.003)); // prettier-ignore
}

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const SQUARE_FITTINGS = Object.freeze({
  /** The boom before a car park, down across the way: `long` metres from its box, lifted by `open` radians, in bands of `stripeColour` and `colour`. `box` is the colour of what it turns on. */
  boom(faces, { long = 4.2, open = 0, colour = 0xb23428, stripeColour = 0xe8e6e0, box = 0xd9a92e }) {
    const at = 0.92, // metres over the ground
      along = s => [0.24 + s * Math.cos(open), at + s * Math.sin(open), 0],
      bands = Math.max(2, Math.round(long / 0.5));
    faces.use(SURFACE.metal, C(box), 0.35, GLOSS);
    faces.slab([-0.18, 0.18], [0, 1.08], [-0.15, 0.15], SIDE.all);
    faces.use(SURFACE.metal, C(IRON), 0.4);
    faces.slab([-0.2, 0.2], [1.08, 1.12], [-0.17, 0.17], SIDE.all);
    faces.bar([-0.5, at - 0.26 * Math.sin(open), 0], along(0), 0.05); // the weight at its short end
    for (let i = 0; i < bands; i++) {
      faces.use(SURFACE.metal, C(i % 2 ? colour : stripeColour), 0.3, GLOSS);
      faces.bar(along((i * long) / bands), along(((i + 1) * long) / bands), 0.035);
    }
    if (open) return;
    faces.use(SURFACE.metal, C(IRON), 0.4);
    faces.slab([long + 0.1, long + 0.17], [0, at + 0.04], [-0.05, 0.05], SIDE.all); // the fork it lies in
  },
  /** `globes` in a ring or one on the post, `up` metres to their middle, `round` one's radius, `colour` of the post. */
  globe(faces, { globes = 1, up = 3.12, round = 0.24, colour = IRON }) {
    const reach = globes > 1 ? Math.max(round + 0.2, (round + 0.03) / Math.sin(Math.PI / globes)) : 0,
      cups = Array.from({ length: globes }, (_, i) => {
        const turn = (i * Math.PI * 2) / globes;
        return [Math.cos(turn) * reach, Math.sin(turn) * reach];
      }),
      top = globes > 1 ? up - round - 0.28 : up - round + 0.02;
    faces.use(SURFACE.metal, C(colour), 0.3, GLOSS);
    faces.turned([0, 0, 0], [[0.13, 0], [0.13, 0.05], [0.105, 0.09], [0.105, 0.34], [0.05, 0.46], [0.04, 0.5], [0.032, top]]); // prettier-ignore
    for (const [x, z] of cups) {
      if (reach) {
        const elbow = [x * 0.75, top + 0.02, z * 0.75];
        faces.bar([0, top - 0.05, 0], elbow, 0.018);
        faces.bar(elbow, [x, up - round, z], 0.018);
      }
      faces.turned([x, up - round, z], [[0.05, -0.05], [0.1, 0], [0.1, 0.045], [0.07, 0.06]]); // prettier-ignore
    }
    faces.use(SURFACE.lamp, LIT, 0);
    const glass = ball(round, 9);
    for (const [x, z] of cups) faces.turned([x, up, z], glass);
  },
  /**
   * A post with a bowl that throws its light up: `up` metres to its rim, `round` the bowl's radius, `deep` how deep it is against a round one (a flat dish at 0.35); with `flutes` its shaft is a cast one, so many ribs round it, with
   * rings where its lengths meet. It stands on a plate with four bolts, and a lens of milk glass lies in its bowl.
   */
  bowl(faces, { up = 3.5, round = 0.36, deep = 1, flutes = 0, colour = IRON }) {
    const neck = up - round * 1.35 * deep;
    faces.use(SURFACE.metal, C(colour), 0.35, GLOSS);
    boltedPlate(faces, 0.21);
    faces.turned([0, 0, 0], BOWL_FOOT, { sides: 28 });
    faces.turned([0, 0, 0], [[0.056, 0.5], [0.051, neck / 2], [0.044, neck]], { sides: 20 }); // prettier-ignore
    for (let i = 0; i < flutes; i++) {
      const angle = (i / flutes) * Math.PI * 2,
        [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      faces.bar([sin * 0.057, 0.52, cos * 0.057], [sin * 0.045, neck - 0.04, cos * 0.045], 0.0085);
    }
    for (const v of flutes ? [1.05, neck - 0.05] : [neck - 0.05]) faces.turned([0, v, 0], COLLAR, { sides: 24 });
    // the bowl is cast thin, with a bead under its rim
    faces.turned(
      [0, up - round * 1.3 * deep, 0],
      BOWL_SHELL.map(([r, v]) => [Math.max(0.045, r * round), v * round * deep]),
      { sides: 40 },
    );
    faces.use(SURFACE.lamp, LIT, 0);
    faces.turned(
      [0, up - round * 0.02, 0],
      BOWL_LENS.map(([r, v]) => [r * round, v * round * deep]),
      { sides: 32 },
    );
  },
  /** A bin that hangs before a post, open at the top, a bag's edge over its rim, of `bagColour`. */
  postBin(faces, { colour = 0x2f5a3c, bagColour = 0x23262a }) {
    faces.use(SURFACE.metal, C(IRON), 0.4);
    faces.drum([0, 0, -0.06], 1.12, [0.03, 0.03]);
    for (const v of [0.5, 0.88]) faces.slab([-0.03, 0.03], [v, v + 0.03], [-0.05, 0.04], SIDE.all);
    faces.use(SURFACE.metal, C(colour), 0.65);
    faces.turned([0, 0.42, 0.2], [[0, 0], [0.14, 0], [0.155, 0.02], [0.18, 0.54], [0.192, 0.55], [0.192, 0.57], [0.17, 0.57]]); // prettier-ignore
    faces.use(SURFACE.paint, C(bagColour), 0.1);
    faces.turned([0, 0.42, 0.2], [[0.198, 0.5], [0.2, 0.565], [0.186, 0.585], [0.165, 0.55], [0.13, 0.34], [0, 0.3]]); // prettier-ignore
  },
  /** A box of sheet metal between two posts, open at the top: `size` `[wide, deep, high]` of the box, `foot` metres under it. */
  boxBin(faces, { colour = 0x24473a, size: [wide, deep, high] = [0.6, 0.34, 0.56], foot = 0.34 }) {
    const [half, out, thin, top] = [wide / 2, deep / 2, 0.008, foot + high];
    faces.use(SURFACE.metal, C(colour), 0.45);
    for (const u of [-half - 0.03, half + 0.03]) faces.slab([u - 0.02, u + 0.02], [0, top + 0.08], [-0.02, 0.02], SIDE.all);
    faces.slab([-half, half], [foot, foot + 0.03], [-out, out], SIDE.all);
    for (const o of [-out, out - 2 * thin]) faces.slab([-half, half], [foot + 0.03, top], [o, o + 2 * thin], SIDE.all);
    for (const u of [-half, half - 2 * thin]) faces.slab([u, u + 2 * thin], [foot + 0.03, top], [2 * thin - out, out - 2 * thin], SIDE.all);
  },
  /** A crown of `heads` floodlights on a tapering mast, `up` metres high. `reach` to the centre of each fitting, `wide` across it. */
  lightMast(faces, { up = 18, heads = 6, reach = 0.86, wide = 0.48, coat = IRON, lean = -0.62 }) {
    const { frame, view } = faces,
      steel = C(coat);
    faces.use(SURFACE.metal, steel, 0.36);
    faces.turned(
      [0, -0.1, 0],
      [
        [0.34, 0],
        [0.34, 0.19],
        [0.23, 0.22],
        [0.105, up],
        [0.14, up],
        [0.14, up + 0.24],
        [0, up + 0.26],
      ],
    );
    for (let i = 0; i < heads; i++) {
      const angle = Math.atan2(frame.az, frame.ax) + (Math.PI * 2 * i) / heads,
        ax = Math.cos(angle),
        az = Math.sin(angle),
        nx = -az,
        nz = ax;
      faces.place({ ...frame, ax, az, nx, nz }, view).use(SURFACE.metal, steel, 0.3);
      faces.bar([0, up, 0], [0, up, reach + 0.08], 0.045);
      faces.place({ x: frame.x + reach * nx, y: frame.y + up + 0.045, z: frame.z + reach * nz, ax, az, nx, nz }, view);
      SQUARE_FITTINGS.floodlight(faces, { wide, lean });
    }
    faces.place(frame, view);
  },
  /**
   * What keeps wheels off a pavement, by its `form`: a `post` of iron with a cap, a `ball` on a low foot, a `dome` that sits on the ground, or a straight `drum` with
   * a rounded top. `high` and `wide` metres; `surface` a word of `SURFACE`.
   */
  bollard: buildBollard,
  /**
   * One or several floodlights on a common foot. The heads lean back by `lean` radians. Each successive head
   * turns `spread` radians farther round the vertical. Their pivots stand `apart` metres apart.
   */
  floodlight(faces, { wide = 0.34, lean = 0.55, colour = IRON, lamps = 1, spread = 0, apart = wide * 1.35 }) {
    const half = (apart * (lamps - 1)) / 2;
    faces.use(SURFACE.metal, C(colour), 0.5);
    faces.slab([-wide * 0.4, wide * 0.4], [0, 0.02], [-0.09, 0.09], SIDE.all);
    if (lamps > 1) faces.slab([-half - 0.03, half + 0.03], [0.019, 0.05], [-0.025, 0.025], SIDE.all);
    for (let i = 0; i < lamps; i++) {
      const place = i - (lamps - 1) / 2;
      floodlamp(faces, { wide, lean, colour }, place * apart, place * spread, lamps > 1 ? 0.05 : 0.02);
    }
  },
  /** A mast beside a playing court or a yard, `up` metres high: `lamps` heads two and two in a square basket at its top, turned down to what lies along its frame, `lean` radians under the level; its foot of concrete is of `footColour`. */
  floodMast(faces, { up = 11, lamps = 4, lean = 0.75, colour = 0x9da29f, footColour = 0x9a968c }) {
    faces.use(SURFACE.concrete, C(footColour), 0.6);
    faces.drum([0, -0.3, 0], 0.38, [0.24, 0.24]);
    faces.use(SURFACE.metal, C(colour), 0.45);
    faces.turned([0, 0.08, 0], [[0.16, 0], [0.16, 0.02], [0.085, 0.03], [0.08, up * 0.5], [0.05, up - 0.4]], { sides: 12 }); // prettier-ignore
    const rows = Math.max(1, Math.ceil(lamps / 2)),
      [half, low, over] = [0.5, up - 0.3, up - 0.3 + 0.5 * rows];
    for (const u of [-0.32, 0.32]) {
      for (const v of [low, over]) faces.bar([u, v, -half], [u, v, half], 0.02);
      for (const out of [-half, half]) faces.bar([u, low, out], [u, over, out], 0.02);
    }
    for (const v of [low, over]) for (const out of [-half, half]) faces.bar([-0.32, v, out], [0.32, v, out], 0.02);
    faces.bar([0, low - 0.15, 0], [0, over, 0], 0.045);
    const [down, along] = [Math.sin(lean), Math.cos(lean)];
    for (let i = 0; i < lamps; i++) {
      const [mid, side] = [low + 0.25 + 0.5 * Math.floor(i / 2), i % 2 ? 0.25 : -0.25],
        // `front` metres on the way it looks, `high` over its middle and `aside`
        at = (front, high, aside) => [0.08 + front * along + high * down, mid - front * down + high * along, side + aside],
        [w, h] = [0.19, 0.15],
        ring = [[-h, w], [-h, -w], [h, -w], [h, w]]; // prettier-ignore
      faces.use(SURFACE.metal, C(IRON), 0.5);
      ring.forEach(([v, o], k) => {
        const [v1, o1] = ring[(k + 1) % 4];
        faces.face([at(0, v * 0.6, o * 0.6), at(0, v1 * 0.6, o1 * 0.6), at(0.2, v, o), at(0.2, v1, o1)]);
      });
      faces.face([at(0, -h * 0.6, -w * 0.6), at(0, -h * 0.6, w * 0.6), at(0, h * 0.6, -w * 0.6), at(0, h * 0.6, w * 0.6)]);
      faces.use(SURFACE.lamp, LIT, 0);
      faces.face([at(0.19, -h, w * 0.98), at(0.19, -h, -w * 0.98), at(0.19, h, w * 0.98), at(0.19, h, -w * 0.98)]);
    }
  },
  /** A bare pole with its ball and its line, of `lineColour`. */
  flagpole(faces, { up = 8.4, colour = 0xd8dadb, lineColour = 0xc9c6bb }) {
    faces.use(SURFACE.metal, C(colour), 0.12);
    faces.turned([0, 0, 0], [[0.1, 0], [0.1, 0.03], [0.062, 0.06], [0.058, up * 0.4], [0.034, up - 0.08], [0.02, up - 0.05]]); // prettier-ignore
    faces.turned([0, up, 0], ball(0.06, 6));
    faces.slab([-0.02, 0.02], [1.1, 1.3], [0.06, 0.09], SIDE.all);
    faces.use(SURFACE.cloth, C(lineColour), 0.5);
    for (const u of [-0.014, 0.014]) faces.bar([u, 1.16, 0.095], [u * 0.6, up - 0.12, 0.05], 0.0035);
  },
  /** A round pillar pasted with `posters`; `round` its radius, `up` its height, `footColour` of the concrete it stands on. */
  pillar(faces, { pick, posters = 14, round = 0.6, up = 3, colour = 0x8e3b2e, footColour = 0x8c8a84 }) {
    const sides = 24,
      random = mulberry32(Math.floor(pick * 9973) + 1);
    faces.use(SURFACE.concrete, C(footColour), 0.6);
    faces.turned(
      [0, 0, 0],
      [
        [round + 0.06, 0],
        [round + 0.06, 0.16],
        [round, 0.2],
      ],
      { sides },
    );
    faces.use(SURFACE.paint, C(colour), 0.5);
    faces.turned([0, 0, 0], [[round, 0.2], [round, up - 0.3], [round + 0.1, up - 0.22], [round + 0.1, up - 0.12], [round * 0.6, up], [0, up + 0.12]], { sides }); // prettier-ignore
    pasted(
      random,
      { wide: 2 * Math.PI * round, from: 0.45, to: up - 0.42, papers: posters },
      ({ u: [u0, u1], v: [v0, v1], layer, colour: paper }) => {
        const r = round + layer + 0.002,
          steps = Math.max(2, Math.ceil((u1 - u0) / 0.12)),
          on = (k, v) => {
            const turn = (u0 + ((u1 - u0) * k) / steps) / round;
            return [Math.sin(turn) * r, v, Math.cos(turn) * r];
          };
        faces.use(SURFACE.paint, paper, 0.35);
        for (let k = 0; k < steps; k++) faces.face([on(k, v0), on(k + 1, v0), on(k, v1), on(k + 1, v1)]);
      },
    );
  },
  /** Papers behind glass on two posts under a narrow roof; `wide` and `papers`, `feltColour` of what they are pinned to. */
  noticeBoard(faces, { pick, wide = 1.6, papers = 9, colour = 0x5f6468, feltColour = 0x4d5a48 }) {
    const half = wide / 2,
      random = mulberry32(Math.floor(pick * 9973) + 7);
    faces.use(SURFACE.metal, C(colour), 0.4);
    for (const u of [-half, half]) faces.slab([u - 0.03, u + 0.03], [0, 2.1], [-0.03, 0.03], SIDE.all);
    faces.slab([-half + 0.03, half - 0.03], [0.85, 2.02], [-0.045, 0.01], SIDE.all);
    faces.slab([-half - 0.08, half + 0.08], [2.1, 2.14], [-0.1, 0.16], SIDE.all);
    for (const v of [0.85, 1.98]) faces.slab([-half + 0.03, half - 0.03], [v, v + 0.04], [0.01, 0.05], SIDE.all);
    faces.use(SURFACE.cloth, C(feltColour), 0.4);
    faces.panel(-half + 0.03, 0.89, half - 0.03, 1.98, 0.018);
    pasted(random, { wide: wide - 0.16, from: 0.95, to: 1.93, papers }, ({ u, v, layer, colour: paper }) => {
      faces.use(SURFACE.paint, paper, 0.15);
      faces.panel(u[0], v[0], u[1], v[1], 0.018 + layer);
    });
  },
  /** A box of stone with earth in it, `balls` of clipped box and `poles` standing in it; `wide`, `deep` and `high`; `soilColour`, `leafColour`, `poleColour`. */
  planter(
    faces,
    {
      wide = 3.4,
      deep = 1.6,
      high = 1.1,
      colour = 0xcdbfa4,
      balls = 0,
      poles = 0,
      up = 8.4,
      soilColour = 0x4a3b2c,
      leafColour = 0x35502a,
      poleColour = 0xd8dadb,
      pick,
    },
  ) {
    const [u, out] = [wide / 2, deep / 2],
      rim = 0.16;
    faces.use(SURFACE.stone, C(colour), 0.4);
    faces.slab([-u, u], [0, high - 0.1], [-out, out], SIDE.all - SIDE.top - SIDE.bottom);
    for (const [a, b] of [[-out - 0.03, -out + rim], [out - rim, out + 0.03]]) faces.slab([-u - 0.03, u + 0.03], [high - 0.1, high], [a, b], SIDE.all); // prettier-ignore
    for (const [a, b] of [[-u - 0.03, -u + rim], [u - rim, u + 0.03]]) faces.slab([a, b], [high - 0.1, high], [-out + rim, out - rim], SIDE.all); // prettier-ignore
    faces.use(SURFACE.soil, C(soilColour), 0.6);
    faces.slab([-u + rim, u - rim], [high - 0.12, high - 0.07], [-out + rim, out - rim], SIDE.top);
    const random = mulberry32(Math.floor(pick * 9973) + 3);
    faces.use(SURFACE.grass, C(leafColour), 0.2);
    for (let i = 0; i < balls; i++) {
      const round = Math.min(out - rim * 0.6, u / balls) * (0.62 + 0.16 * random());
      faces.turned([-u + (wide * (i + 0.5)) / balls, high - 0.1 + round * 0.86, 0], ball(round, 8));
    }
    for (let i = 0; i < poles; i++) {
      const at = -u + (wide * (i + 0.5)) / poles;
      faces.use(SURFACE.metal, C(poleColour), 0.12);
      faces.turned(
        [at, high - 0.1, 0],
        [
          [0.09, 0],
          [0.09, 0.08],
          [0.06, 0.1],
          [0.056, up * 0.4],
          [0.034, up],
        ],
      );
      faces.turned([at, high - 0.06 + up, 0], ball(0.06, 6));
    }
  },
});
