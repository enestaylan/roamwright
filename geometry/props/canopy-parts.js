/**
 * The roof over an entrance: a slab, a slope, folded concrete, a barrel or the quarter-round of an awning, of any stuff or of glass on ribs, held by
 * posts, by rods from the wall or by nothing to be seen, with lamps in its underside and a face for the name of the house.
 *
 * ```js
 * import { entranceCanopy } from 'roamwright/geometry/props/canopy-parts.js';
 *
 * const { face, lamps } = entranceCanopy(into, { wide: 7, deep: 3, high: 3.1, posts: 3, shape: 'folded', of: 'stone' });
 * entranceCanopy(into, { wide: 2.2, deep: 1.1, shape: 'sloped', held: 'rods', glazed: true }); // a pane over a side door
 * entranceCanopy(into, { wide: 2.4, deep: 1.6, high: 2.2, shape: 'sloped', rise: 0.6, of: 'wood', color: 0x5a4330, posts: 2, post: 'square', broad: 0.14, thick: 0.06 }); // a farmhouse porch
 * entranceCanopy(into, { held: 'posts', deep: 4, shape: 'arched' }); // a free-standing shelter
 * ```
 *
 * @level part
 * @need a roof over a door or an entrance: a flat, folded, arched or glass canopy, on posts or hung from the wall
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from '../props/craft.js';
import { writeShared } from '../props/shared-corners.js';
import { timber } from '../props/timber.js';
import { turned } from '../props/turned.js';

const PANE = 0.012, // metres of glass
  RIB = 0.05,
  SOFFIT = 0.72, // how bright an underside of the same paint is beside the face
  LAMP = 0.09; // metres: half the breadth of a lamp let into the soffit

/**
 * How each shape's underside runs: metres over its lowest line, from `u` across it (-1 to 1) and `v` out from the wall (0 to 1); in how many pieces it is
 * drawn each way; and whether light runs round it or breaks at each edge.
 * @type {Object<string, { at: (u: number, v: number, rise: number, folds: number) => number, across: (folds: number) => number, out: number, smooth: boolean }>}
 */
const SHAPES = {
  flat: { at: () => 0, across: () => 1, out: 1, smooth: false },
  sloped: { at: (u, v, rise) => rise * (1 - v), across: () => 1, out: 1, smooth: false },
  folded: {
    at: (u, v, rise, folds) => rise * (1 - Math.abs(((((u + 1) / 2) * folds * 2) % 2) - 1)),
    across: folds => folds * 2,
    out: 1,
    smooth: false,
  },
  arched: { at: (u, v, rise) => rise * Math.sqrt(Math.max(0, 1 - u * u)), across: () => 14, out: 1, smooth: true },
  awning: { at: (u, v, rise) => rise * Math.sqrt(Math.max(0, 1 - v * v)), across: () => 1, out: 9, smooth: true },
};

// Along a round the pieces are taken evenly by its angle, or its steep end would be one flat piece.
const evenly = (i, count, round) => (round ? Math.sin(((i / count) * Math.PI) / 2) : i / count);

/**
 * The canopy. Its joint is the foot of the wall under its middle, +z the way out. Joints: `face`, the middle of its front edge, for letters; `lamps`, the
 * middle of each lamp in its underside; `posts`, the foot of each; `slab`, the solid of a flat roof with its clearance; `top`, over its middle.
 */
export const entranceCanopy = definePart(
  'entranceCanopy',
  {
    wide: [4, 0.4, 80, 'm'],
    deep: [2.2, 0.3, 40, 'm'],
    high: [2.8, 1, 30, 'm'], // of its lowest underside
    shape: ['flat'], // or 'sloped', 'folded', 'arched', 'awning'
    rise: [0.45, 0, 20, 'm'], // how far a shape that is not flat goes up from there
    folds: [4, 1, 60],
    thick: [0.22, 0.01, 4, 'm'], // of its edge
    glazed: [false], // panes on ribs in place of a solid roof
    every: [0.9, 0.2, 10, 'm'], // from one rib to the next
    panels: [1, 1, 200], // pieces of the fascia, joined by standing seams
    soffit: ['plain'], // or 'slats', 'coffers'
    slatPitch: [0.12, 0.04, 2, 'm'], // centre to centre, fitted to a whole number across the depth
    of: ['stone'], // or 'iron', 'wood', 'cloth'
    color: [0xc9c6bf],
    under: [null], // the colour of its underside; null, its own, in shade
    posts: [0, 0, 60], // in a row along its front
    rows: [1, 1, 12], // of them, from the front back
    post: ['round'], // or 'square'
    broad: [0.28, 0.02, 4, 'm'], // of a post
    inset: [0.35, 0, 10, 'm'], // of the posts, from its front and its sides
    held: ['wall'], // or 'rods' above, 'brackets' below, 'posts' without a wall
    metal: [0x4a4d50], // of ribs, rods and brackets
    lamps: [0, 0, 60],
    light: [0xfff2dc],
  },
  (into, own) => {
    const {
        wide,
        deep,
        high,
        shape,
        rise,
        folds,
        thick,
        glazed,
        every,
        soffit,
        of,
        color,
        post,
        broad,
        inset,
        held,
        metal,
        light,
        detail,
      } = own,
      free = held === 'posts',
      posts = free ? Math.max(2, own.posts) : own.posts,
      rows = free ? Math.max(2, own.rows) : own.rows,
      form = SHAPES[shape];
    if (!form) throw new Error(`A canopy is ${Object.keys(SHAPES).join(', ')}, not "${shape}"`);
    const across = form.smooth && detail ? Math.ceil(form.across(folds) / 2) : form.across(folds),
      out = form.smooth && detail ? Math.ceil(form.out / 2) : form.out,
      // both halves of a barrel are taken from its crown down
      shareX = i => (shape === 'arched' ? Math.sin((i / across - 0.5) * Math.PI) : (i / across) * 2 - 1),
      shareZ = i => evenly(i, out, shape === 'awning'),
      height = (u, v) => high + form.at(u, v, rise, folds),
      paint = C(color),
      shaded = C(own.under ?? color).map(value => value * (own.under === null ? SOFFIT : 1)),
      body = glazed ? PANE : thick;
    within(into, glazed ? 'clear' : of, own, builder => {
      const corners = [],
        triangles = [],
        quad = (four, normal, tone) => {
          const at = corners.length;
          four.forEach((point, i) => corners.push([...point, ...(normal[i]?.length ? normal[i] : normal), tone]));
          triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
        },
        point = (i, k, up) => [(shareX(i) * wide) / 2, height(shareX(i), shareZ(k)) + up, shareZ(k) * deep],
        // the way the sheet faces at a corner, from its neighbours to either side
        facing = (i, k) => {
          const [left, right, near, far] = [
              point(Math.max(0, i - 1), k, 0),
              point(Math.min(across, i + 1), k, 0),
              point(i, Math.max(0, k - 1), 0),
              point(i, Math.min(out, k + 1), 0),
            ],
            [ax, ay] = [right[0] - left[0], right[1] - left[1]],
            [by, bz] = [far[1] - near[1], far[2] - near[2]],
            normal = [-ay * bz, ax * bz, -ax * by],
            long = Math.hypot(...normal) || 1;
          return normal.map(value => value / long);
        },
        flatly = (a, b, c) => {
          const [u, v] = [b, c].map(p => p.map((value, axis) => value - a[axis])),
            normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
            long = Math.hypot(...normal) || 1;
          return normal.map(value => value / long);
        };
      for (let i = 0; i < across; i++)
        for (let k = 0; k < out; k++) {
          const four = up => [point(i, k, up), point(i, k + 1, up), point(i + 1, k + 1, up), point(i + 1, k, up)],
            over = four(body),
            below = four(0).reverse(),
            smooth = [facing(i, k), facing(i, k + 1), facing(i + 1, k + 1), facing(i + 1, k)];
          quad(over, form.smooth ? smooth : flatly(...over), 1);
          quad(below, form.smooth ? smooth.map(n => n.map(value => -value)).reverse() : flatly(...below), glazed ? 1 : shaded);
        }
      // its edges: before, behind and at both sides
      for (let i = 0; i < across; i++) {
        quad([point(i, out, 0), point(i + 1, out, 0), point(i + 1, out, body), point(i, out, body)], [0, 0, 1], 0.94);
        quad([point(i + 1, 0, 0), point(i, 0, 0), point(i, 0, body), point(i + 1, 0, body)], [0, 0, -1], 0.8);
      }
      for (let k = 0; k < out; k++) {
        quad([point(across, k + 1, 0), point(across, k, 0), point(across, k, body), point(across, k + 1, body)], [1, 0, 0], 0.88);
        quad([point(0, k, 0), point(0, k + 1, 0), point(0, k + 1, body), point(0, k, body)], [-1, 0, 0], 0.88);
      }
      writeShared(builder, corners, triangles, paint);
    });
    const steel = C(metal),
      ribs = Math.max(1, Math.round(wide / every)),
      bar = (builder, from, to, breadth, depth, tint = steel, more) =>
        timber(builder, from, to, { wide: breadth, thick: depth, ease: detail ? 0 : 0.003, step: Infinity, end: 1, ...more }, tint);
    if (own.panels > 1 && !detail && !glazed)
      within(into, of, own, builder => {
        for (let i = 1; i < own.panels; i++) {
          const u = (2 * i) / own.panels - 1,
            x = (u * wide) / 2,
            y = height(u, 1);
          bar(builder, [x, y, deep], [x, y + body, deep], 0.024, 0.018, steel);
        }
      });
    if (glazed)
      within(into, 'iron', own, builder => {
        for (let i = 0; i <= ribs; i++) {
          const x = ((i / ribs) * 2 - 1) * (wide / 2 - RIB / 2),
            u = (x * 2) / wide;
          for (let k = 0; k < out; k++)
            bar(
              builder,
              [x, height(u, shareZ(k)) - 0.04, shareZ(k) * deep],
              [x, height(u, shareZ(k + 1)) - 0.04, shareZ(k + 1) * deep],
              RIB,
              0.08,
            );
        }
        for (let i = 0; i < across; i++)
          for (const v of [0, 1])
            bar(
              builder,
              [(shareX(i) * wide) / 2, height(shareX(i), v) - 0.05, v * deep],
              [(shareX(i + 1) * wide) / 2, height(shareX(i + 1), v) - 0.05, v * deep],
              0.06,
              0.1,
              steel,
              { across: [0, 0, 1] },
            );
      });
    // an awning is closed at its ends down to its lowest line
    if (shape === 'awning' && !glazed)
      within(into, of, own, builder => {
        for (const side of [-1, 1]) {
          const line = Array.from({ length: out + 1 }, (_, k) => [(side * wide) / 2, height(side, shareZ(k)), shareZ(k) * deep]),
            corners = [[(side * wide) / 2, high, 0], ...line].map(place => [...place, side, 0, 0, 0.86]),
            triangles = [];
          for (let k = 1; k < line.length; k++) triangles.push(...(side > 0 ? [0, k, k + 1] : [0, k + 1, k]));
          writeShared(builder, corners, triangles, paint);
        }
      });
    if (soffit !== 'plain' && !glazed && !detail)
      within(into, soffit === 'slats' ? 'wood' : of, own, builder => {
        if (soffit === 'slats') {
          const slats = Math.max(1, Math.round(deep / own.slatPitch)),
            breadth = Math.min((deep / slats) * 0.9, own.slatPitch * (0.085 / 0.12));
          for (let i = 0; i < slats; i++) {
            const v = (i + 0.5) / slats;
            for (let a = 0; a < across; a++)
              bar(
                builder,
                [(shareX(a) * wide) / 2 + 0.02, height(shareX(a), v) - 0.02, v * deep],
                [(shareX(a + 1) * wide) / 2 - 0.02, height(shareX(a + 1), v) - 0.02, v * deep],
                breadth,
                0.035,
                shaded,
                { across: [0, 0, 1] },
              );
          }
          return;
        }
        // coffers: beams both ways under it
        const [nx, nz] = [Math.max(1, Math.round(wide / every)), Math.max(1, Math.round(deep / every))];
        for (let i = 0; i <= nx; i++) {
          const x = ((i / nx) * 2 - 1) * (wide / 2 - 0.06);
          bar(builder, [x, high - 0.08, 0], [x, high - 0.08, deep], 0.12, 0.16, shaded);
        }
        for (let k = 0; k <= nz; k++) {
          const z = 0.06 + (k / nz) * (deep - 0.12);
          bar(builder, [-wide / 2, high - 0.08, z], [wide / 2, high - 0.08, z], 0.12, 0.16, shaded, { across: [0, 0, 1] });
        }
      });
    const feet = [];
    for (let row = 0; row < (posts ? rows : 0); row++)
      for (let i = 0; i < posts; i++) {
        const x = posts > 1 ? ((i / (posts - 1)) * 2 - 1) * (wide / 2 - inset) : 0,
          // Only a porch can leave its back span to the wall.
          z = deep - inset - (free ? (row * (deep - 2 * inset)) / (rows - 1) : (row * (deep - inset * 1.5)) / rows),
          top = height((x * 2) / wide, z / deep) + 0.02,
          foot = standAt(own, [x, 0, z], broad, broad, { high: top });
        within(into, of === 'cloth' ? 'iron' : of, { ...own, at: foot.at }, builder => {
          if (post === 'round')
            turned(
              builder,
              [
                [broad / 2, 0, 0.82],
                [broad / 2, top],
              ],
              { sides: detail ? 8 : 20 },
              paint,
            );
          else bar(builder, [0, 0, 0], [0, top, 0], broad, broad, paint, { tones: [0.82, 1] });
        });
        feet.push(foot);
      }
    if (!free && held !== 'wall')
      within(into, 'iron', own, builder => {
        const holds = Math.max(2, Math.round(wide / 2.5) + 1);
        for (let i = 0; i < holds; i++) {
          const x = ((i / (holds - 1)) * 2 - 1) * (wide / 2 - 0.12),
            u = (x * 2) / wide;
          if (held === 'rods')
            bar(builder, [x, height(u, 0) + body + deep * 0.6, 0], [x, height(u, 0.82) + body, deep * 0.82], 0.022, 0.022);
          else {
            bar(builder, [x, high - deep * 0.5, 0.02], [x, height(u, 0) - 0.02, 0.02], 0.05, 0.05);
            bar(builder, [x, high - deep * 0.45, 0.04], [x, height(u, 0.75) - 0.03, deep * 0.75], 0.04, 0.05);
          }
        }
      });
    const lampJoints = [];
    if (own.lamps)
      within(into, 'glow', own, builder => {
        const many = Math.max(1, Math.round(deep / 2.4)),
          each = Math.ceil(own.lamps / many);
        for (let i = 0; i < own.lamps; i++) {
          const u = (((i % each) + 0.5) / each) * 2 - 1,
            v = (Math.floor(i / each) + 0.5) / many,
            place = [(u * wide) / 2, height(u, v) - (soffit === 'plain' ? 0.006 : 0.05), v * deep];
          builder.box(place[0], place[1], place[2], LAMP * 2, 0.008, LAMP * 2, C(light));
          lampJoints.push(standAt(own, place));
        }
      });
    return {
      face: standAt(own, [0, height(0, 1) + body / 2, deep], wide, undefined, { high: body }),
      top: standAt(own, [0, height(0, 0.5) + body, deep / 2], wide, deep),
      lamps: lampJoints,
      posts: feet,
      slab: shape === 'flat' ? { ...standAt(own, [0, high, deep / 2], wide, deep, { high: body }), under: high } : [],
    };
  },
);
