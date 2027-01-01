/**
 * The lamps of roads and car parks: a mast with arms radiating from it, straight or bent over like a neck, each with a flat head; a low post under a dish; a post with a coloured band and a lit
 * head, as new squares have them; a louvred bollard for a garden path. Kinds of `buildFitting` (street-fittings.js). Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { roadLampLights } from 'roamwright/geometry/towns/road-lamps.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   here = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...here, kind: 'roadLamp', x: 0 }); // one bent arm out over the road
 * buildFitting(faces, { ...here, kind: 'roadLamp', x: 10, arms: 2, up: 10, bend: 'straight' }); // on a median
 * buildFitting(faces, { ...here, kind: 'roadLamp', x: 14, arms: 3, bend: 'straight', concrete: true }); // on a roundabout
 * buildFitting(faces, { ...here, kind: 'bollardLamp', up: 0.85, colour: 0x2e3236, x: 17 });
 * buildFitting(faces, { ...here, kind: 'dishLamp', x: 20, twin: true, arm: 0.65 });
 * buildFitting(faces, { ...here, kind: 'bandLamp', x: 30, colour: 0xa8322c });
 * const [light] = roadLampLights({ ...here, kind: 'roadLamp', x: 0 }); // where it shines from, over the lane
 * ```
 *
 * @level part
 * @need a street lamp with one or more arms, a mast on a median, a lamp for a car park or a path
 * @module
 */
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const LIT = [1, 0.93, 0.8],
  IRON = 0x24272a,
  BOLLARD = 0.8, // metres to the cap, with the glass centred a tenth of a metre below it
  DISH_ARM = 0.65, // metres to either side of a twin post
  BENT = 7, // pieces a bent arm is of
  ROUND = 8; // faces round a head

/** What a road's lamp has that does not say, metres: `up` to its head, `arm` how far out over the road that is. */
export const ROAD_LAMP = Object.freeze({ up: 8, arm: 1.7, arms: 1, bend: 'neck', colour: 0xa3a19b, headColour: 0xbcbebb });

// The first head looks out over the road. Keep opposite heads exactly opposite.
function directions({ ax, az }, arms) {
  return Array.from({ length: arms }, (_, i) => {
    if (!i) return { ax, az };
    if (i * 2 === arms) return { ax: -ax, az: -az };
    const turn = (i * 2 * Math.PI) / arms,
      c = Math.cos(turn),
      s = Math.sin(turn);
    return { ax: ax * c - az * s, az: az * c + ax * s };
  });
}

/**
 * Where the light of such a lamp comes from.
 *
 * @param {{ x: number, y: number, z: number, ax: number, az: number, kind: string, up?: number, arm?: number, arms?: number, twin?: boolean }} item As `buildFitting` takes it.
 * @returns {{ x: number, y: number, z: number }[]} One place for each head, metres.
 */
export function roadLampLights({
  x,
  y,
  z,
  ax,
  az,
  kind,
  up,
  twin,
  arm = kind === 'dishLamp' ? DISH_ARM : ROAD_LAMP.arm,
  arms = ROAD_LAMP.arms,
}) {
  if (kind === 'bollardLamp') return [{ x, y: y + (up ?? BOLLARD) - 0.1, z }];
  if (kind === 'dishLamp' && twin) return [-arm, arm].map(offset => ({ x: x - az * offset, y: y + (up ?? 4), z: z + ax * offset }));
  if (kind !== 'roadLamp') return [{ x, y: y + (up ?? 4), z }];
  return directions({ ax, az }, arms).map(({ ax, az }) => ({ x: x - az * arm, y: y + (up ?? ROAD_LAMP.up), z: z + ax * arm }));
}

// A head: a flat body like a drop, broad in its middle, from where the arm ends outward. Its glass lies in its belly.
function head(faces, { up, from, colour }) {
  const LONG = 0.62,
    parts = [[0, 0.035, 0.03], [0.12, 0.07, 0.05], [0.34, 0.13, 0.07], [0.6, 0.15, 0.075], [0.84, 0.115, 0.055], [0.97, 0.05, 0.025], [1, 0.01, 0.006]], // prettier-ignore
    at = ([share, wide, high], turn) => {
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      return [sin * wide, up + 0.02 + Math.max(-0.35, cos) * high, from + share * LONG];
    },
    looks = ([, wide, high], turn) => {
      const [u, v] = [Math.sin(turn) / wide, Math.cos(turn) / high],
        long = Math.hypot(u, v);
      return [u / long, v / long, 0];
    };
  faces.use(SURFACE.paint, C(colour), 0.35, GLOSS);
  for (let i = 0; i + 1 < parts.length; i++)
    for (let k = 0; k < ROUND; k++) {
      const [a, b] = [(k / ROUND) * Math.PI * 2, ((k + 1) / ROUND) * Math.PI * 2],
        [near, far] = [parts[i + 1], parts[i]];
      faces.face([at(near, a), at(near, b), at(far, a), at(far, b)], null, [looks(near, a), looks(near, b), looks(far, a), looks(far, b)]);
    }
  faces.use(SURFACE.lamp, LIT, 0);
  const [z0, z1] = [from + LONG * 0.3, from + LONG * 0.84],
    low = up - 0.012;
  faces.face([[-0.09, low, z0], [0.09, low, z0], [-0.09, low, z1], [0.09, low, z1]]); // prettier-ignore
}

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const ROAD_LAMPS = Object.freeze({
  /** A mast with `arms` evenly spaced heads `up` metres over the ground, `arm` metres out; `bend` 'neck' for an arm bent over from the mast, 'straight' for one that rises a little. Set `concrete` to stand them on a tapered cast shaft with a steel collar. */
  roadLamp(faces, item) {
    const { up, arm, arms, bend, colour, headColour, concrete } = { ...ROAD_LAMP, ...item },
      isNeck = bend === 'neck',
      top = isNeck ? up - Math.min(1.1, arm * 0.62) : up - 0.12;
    if (concrete) {
      faces.use(SURFACE.concrete, C(colour), 0.55);
      faces.turned(
        [0, 0, 0],
        [
          [0.157, 0],
          [0.095, top - 0.12],
          [0.091, top],
        ],
        { sides: 14 },
      );
      faces.use(SURFACE.metal, C(headColour), 0.4);
      faces.turned(
        [0, top - 0.13, 0],
        [
          [0.097, 0],
          [0.098, 0.025],
          [0.098, 0.17],
          [0.094, 0.18],
          [0, 0.18],
        ],
        { sides: 14 },
      );
    } else {
      faces.use(SURFACE.paint, C(colour), 0.5);
      faces.slab([-0.17, 0.17], [0, 0.025], [-0.17, 0.17], SIDE.all - SIDE.bottom);
      faces.turned([0, 0, 0], [[0.105, 0.02], [0.1, 1.15], [0.082, 1.22], [0.05, top]], { sides: 10 }); // prettier-ignore
      faces.slab([0.09, 0.106], [0.5, 0.85], [-0.05, 0.05], SIDE.all); // the little door to its wires
    }
    const { frame, view } = faces;
    for (const { ax, az } of directions(frame, arms)) {
      faces.place({ ...frame, ax, az, nx: -az, nz: ax }, view);
      const reach = arm - 0.3,
        points = isNeck
          ? Array.from({ length: BENT + 1 }, (_, i) => {
              const turn = (i / BENT) * Math.PI * 0.5;
              return [0, top + (up - top) * Math.sin(turn), reach * (1 - Math.cos(turn))];
            })
          : [[0, top - 0.02, 0], [0, up + 0.02, reach]]; // prettier-ignore
      faces.use(SURFACE.paint, C(colour), 0.5);
      for (let i = 0; i + 1 < points.length; i++) faces.bar(points[i], points[i + 1], 0.034);
      head(faces, { up, from: reach - 0.06, colour: headColour });
    }
    faces.place(frame, view);
  },
  /** A path light, `up` metres to its cap. Three sloping rings shade the glass from above. */
  bollardLamp(faces, { up = BOLLARD, colour = IRON }) {
    const high = up - 0.1;
    faces.use(SURFACE.paint, C(colour), 0.34, GLOSS);
    faces.turned([0, 0, 0], [[0.084, 0], [0.084, 0.017], [0.062, 0.028], [0.056, high - 0.09], [0.079, high - 0.08], [0.079, high - 0.073], [0.05, high - 0.073]], { sides: 16 }); // prettier-ignore
    for (const offset of [-0.035, 0, 0.035]) {
      faces.turned([0, high + offset, 0], [[0.05, 0], [0.086, -0.012], [0.086, -0.005], [0.05, 0.008]], { sides: 16 }); // prettier-ignore
    }
    faces.turned([0, high, 0], [[0.05, 0.068], [0.083, 0.068], [0.083, 0.078], [0.064, 0.092], [0, 0.1]], { sides: 16 }); // prettier-ignore
    faces.use(SURFACE.lamp, LIT, 0);
    faces.turned(
      [0, high, 0],
      [
        [0.05, -0.073],
        [0.05, 0.068],
      ],
      { sides: 16 },
    );
  },
  /** A post with a flat dish over a glass, `up` metres to its rim and `round` the dish's radius. With `twin`, each dish is `arm` metres from the post. */
  dishLamp(faces, { up = 4, round = 0.36, twin = false, arm = DISH_ARM, colour = 0x7f8280, dishColour = colour }) {
    faces.use(SURFACE.paint, C(colour), 0.45, GLOSS);
    faces.turned([0, 0, 0], [[0.1, 0], [0.1, 0.03], [0.062, 0.05], [0.058, 0.9], [0.04, 0.96], [0.036, up - 0.28]], { sides: 10 }); // prettier-ignore
    if (twin) faces.bar([0, up - 0.29, -arm], [0, up - 0.29, arm], 0.035);
    for (const offset of twin ? [-arm, arm] : [0]) {
      if (offset) faces.use(SURFACE.paint, C(colour), 0.45, GLOSS);
      for (const turn of [0, 1, 2]) {
        const [sin, cos] = [Math.sin((turn * Math.PI * 2) / 3), Math.cos((turn * Math.PI * 2) / 3)];
        faces.bar([sin * 0.03, up - 0.3, offset + cos * 0.03], [sin * 0.13, up + 0.01, offset + cos * 0.13], 0.008);
      }
      faces.use(SURFACE.paint, C(dishColour), 0.45, GLOSS);
      faces.turned([0, up, offset], [[round * 0.94, -0.012], [round, 0], [round * 0.97, 0.014], [round * 0.5, 0.075], [0.05, 0.12], [0, 0.125]], { sides: 20 }); // prettier-ignore
      faces.turned([0, up, offset], [[0, 0.04], [round * 0.5, 0.03], [round * 0.94, -0.012]], { sides: 20 }); // prettier-ignore
      faces.use(SURFACE.lamp, LIT, 0);
      faces.turned([0, up - 0.26, offset], [[0.05, 0], [0.085, 0.03], [0.095, 0.2], [0.06, 0.26]], { sides: 12 }); // prettier-ignore
    }
  },
  /** A square post, `up` metres high and `wide` broad, with a band of white glass round it that is its light: `band` metres of it, `cap` metres under its top. */
  bandLamp(faces, { up = 5.2, colour = 0xa8322c, wide = 0.16, band = 0.46, cap = 0.42 }) {
    const half = wide / 2,
      glass = half - 0.006;
    faces.use(SURFACE.metal, C(IRON), 0.4);
    faces.slab([-half - 0.05, half + 0.05], [0, 0.03], [-half - 0.05, half + 0.05], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(colour), 0.25, GLOSS);
    faces.slab([-half, half], [0.03, up - cap - band], [-half, half], SIDE.all - SIDE.bottom);
    faces.slab([-half, half], [up - cap, up], [-half, half], SIDE.all);
    faces.use(SURFACE.lamp, LIT, 0);
    faces.slab([-glass, glass], [up - cap - band, up - cap], [-glass, glass], SIDE.all - SIDE.bottom - SIDE.top);
  },
});
