/**
 * The gate of an estate, a hospital, a campus or a works of today: the porter's hut with glass on all sides, and the wall that bears the name in letters of steel on a board. Each is a
 * fitting, made by its name with `buildFitting` (street-fittings.js); between them stand the `boom` and the posts there are. Worker-safe.
 *
 * @level part
 * @module
 */
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layWriting, textWidth } from './sign-letters.js';

const FIR = [[0, 1], [0.24, 0.7], [0.12, 0.7], [0.36, 0.42], [0.18, 0.42], [0.46, 0.14], [0.07, 0.14], [0.07, 0]]; // prettier-ignore

// A fir of steel in outline: layer under layer, each wider, over a short trunk.
function layFir(faces, { u, v, high, out }) {
  for (let i = 0; i + 1 < FIR.length; i++) {
    const [[w0, v0], [w1, v1]] = [FIR[i], FIR[i + 1]];
    if (v0 === v1) continue;
    faces.face([[-w1, v1], [w1, v1], [-w0, v0], [w0, v0]].map(([across, up]) => [u + across * high, v + up * high, out])); // prettier-ignore
  }
}

/** The parts of a gate, by the `kind` that `buildFitting` knows them by; each is made in the frame it is placed in and looks out of it. */
export const ESTATE_GATE = Object.freeze({
  /** The hut a porter sits in: `wide` and `deep` metres, `high` to its eaves; panels of `colour` under the sill, glass over it in a frame of `frame`, an overhanging `roof`. Set `foundation`, `glass` and `handle` independently. */
  porterHut(
    faces,
    {
      wide = 2.4,
      deep = 2.2,
      high = 2.45,
      colour = 0xe9e7e1,
      frame = 0x6b4a34,
      roof = 0x8b8780,
      foundation = 0xa9a59b,
      glass = 0x2c3a42,
      handle = 0xb9bcbc,
    },
  ) {
    const [half, front] = [wide / 2, deep / 2],
      [sill, head] = [0.95, high - 0.3];
    faces.use(SURFACE.concrete, C(foundation), 0.5);
    faces.slab([-half - 0.12, half + 0.12], [-0.4, 0.1], [-front - 0.12, front + 0.12], SIDE.all);
    faces.use(SURFACE.paint, C(colour), 0.35, GLOSS);
    faces.slab([-half, half], [0.1, sill], [-front, front], SIDE.all);
    faces.slab([-half, half], [head, high], [-front, front], SIDE.all);
    faces.use(SURFACE.paint, C(glass), 0.1, GLOSS);
    faces.slab([-half + 0.05, half - 0.05], [sill, head], [-front + 0.05, front - 0.05], SIDE.all); // its glass, dark by day
    faces.use(SURFACE.paint, C(frame), 0.3, GLOSS);
    const posts = (from, to, place) => {
      const count = Math.max(2, Math.round((to - from) / 0.75) + 1);
      for (let i = 0; i < count; i++) place(from + ((to - from) * i) / (count - 1));
    };
    for (const end of [-1, 1]) {
      posts(-half + 0.03, half - 0.03, u =>
        faces.slab([u - 0.03, u + 0.03], [sill, head], [end * front - 0.035, end * front + 0.015], SIDE.all),
      );
      posts(-front + 0.03, front - 0.03, out =>
        faces.slab([end * half - 0.035, end * half + 0.015], [sill, head], [out - 0.03, out + 0.03], SIDE.all),
      );
    }
    faces.slab([-half - 0.03, half + 0.03], [sill - 0.03, sill + 0.03], [-front - 0.03, front + 0.03], SIDE.all);
    faces.slab([half, half + 0.02], [0.14, head - 0.05], [-0.42, 0.42], SIDE.all); // the door, at its end
    faces.use(SURFACE.metal, C(handle), 0.3, GLOSS);
    faces.bar([half + 0.05, 1.05, 0.3], [half + 0.05, 1.05, 0.16], 0.014);
    faces.use(SURFACE.metal, C(roof), 0.5);
    faces.slab([-half - 0.32, half + 0.32], [high, high + 0.16], [-front - 0.32, front + 0.32], SIDE.all);
  },
  /**
   * The wall with the name: `long` metres, `high` and `thick`, of `stuff` (a name of `SURFACE`) in `colour`, under a coping; on it a pale board with `text` in letters of steel, capitals
   * as `layWriting` draws them, a fir before them with `badge: 'fir'`; and `rail` metres of bars over it, 0 for none. The `coping` and `bars` have their own colours.
   */
  nameWall(
    faces,
    {
      text = '',
      long = 6.4,
      high = 1.1,
      thick = 0.36,
      stuff = 'brick',
      colour = 0x6e3630,
      board = 0xd5dade,
      letters = 0x8f979c,
      coping = 0xa39d94,
      bars = 0xaeb1b0,
      badge = null,
      rail = 1.5,
    },
  ) {
    const [half, depth] = [long / 2, thick / 2];
    faces.use(SURFACE[stuff], C(colour), 0.45);
    faces.slab([-half, half], [-0.5, high], [-depth, depth], SIDE.all);
    faces.use(SURFACE.concrete, C(coping), 0.5);
    faces.slab([-half - 0.03, half + 0.03], [high, high + 0.07], [-depth - 0.04, depth + 0.04], SIDE.all);
    if (rail) {
      faces.use(SURFACE.metal, C(bars), 0.4);
      const count = Math.round(long / 0.16);
      for (let i = 0; i <= count; i++) {
        const u = -half + 0.05 + ((long - 0.1) * i) / count,
          isPost = i % 14 === 0;
        faces.bar([u, high, 0], [u, high + rail + (isPost ? 0.12 : 0), 0], isPost ? 0.03 : 0.01);
      }
      for (const v of [high + 0.16, high + rail - 0.14]) faces.bar([-half, v, 0], [half, v, 0], 0.016);
    }
    if (!text) return;
    const [foot, top] = [high * 0.12, high * 0.94],
      size = (top - foot) * 0.46,
      sign = badge === 'fir' ? size * 1.7 : 0,
      whole = textWidth(text) * size + sign * 1.25,
      scale = Math.min(1, (long * 0.82) / whole),
      start = (-whole * scale) / 2,
      face = depth + 0.05;
    faces.use(SURFACE.metal, C(board), 0.25, GLOSS);
    faces.slab([-whole * scale * 0.5 - size * 0.5, whole * scale * 0.5 + size * 0.5], [foot, top], [depth, face], SIDE.all);
    faces.use(SURFACE.metal, C(letters), 0.2, GLOSS);
    const middle = (foot + top) / 2;
    if (sign) layFir(faces, { u: start + sign * scale * 0.5, v: middle - sign * scale * 0.5, high: sign * scale, out: face + 0.02 });
    layWriting(faces, text, {
      u: start + sign * scale * 1.25,
      v: middle - (size * scale) / 2,
      high: size * scale,
      out: face + 0.02,
      pen: 0.17,
    });
  },
});
