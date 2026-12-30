/**
 * What a shopping centre, a station or a stadium wears before its walls: a glass gable on dark steel over its entrance, a screen of steel mesh on crossed struts, the frame of a sign on its roof, a badge of
 * petals. Each stands at its joint, x along it and its front to +z.
 *
 * ```js
 * import { gableCanopy } from 'roamwright/geometry/props/steel-front-parts.js';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * gableCanopy(into, { wide: 16, deep: 6, eaves: 8.5, rise: 2.8 });
 * buildThing(into, 'roofSign', { wide: 20, first: { text: 'NORTH' }, second: { text: 'GATE' } }); // letters on a black board on its legs
 * ```
 *
 * @level part
 * @need a glazed gable over an entrance, a mesh or truss facade, a sign on a roof, a flower badge
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { addSheet, writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';

const DARK = 0x24282b;

// Flat pieces of one stuff and colour: each four corners in their order round it, and the way it looks.
const sheets = (into, stuff, own, shade, write) =>
  within(into, stuff, own, builder => {
    const [corners, triangles] = [[], []];
    write((points, normal, tone = 1) => addSheet(corners, triangles, points, normal, tone));
    writeShared(builder, corners, triangles, C(shade));
  });

/**
 * A glass roof of two slopes that reaches out over an entrance: posts at its front corners, a truss from post to post, rafters with panes between them, some of them blinds, and glazed cheeks down to a height.
 * Its back is on the wall behind the joint. Joints: `front`, the middle of the ground under its edge, `ridge`, and `bars`, what one walks round.
 */
export const gableCanopy = definePart(
  'gableCanopy',
  {
    wide: [14, 2, 60, 'm'],
    deep: [6, 0.8, 30, 'm'], // out from the wall
    eaves: [8, 2, 30, 'm'],
    rise: [2.6, 0.2, 15, 'm'], // from its eaves to its ridge
    across: [5, 1, 30], // panes from the eaves to the ridge
    along: [4, 1, 30], // and from the wall to its edge
    cheeks: [3.6, 0, 30, 'm'], // from which height up its sides are glazed; as high as its eaves for open ones
    post: [0.42, 0.05, 1.5, 'm'],
    bar: [0.07, 0.01, 0.4, 'm'],
    blinds: [0.16, 0, 1], // the share of its panes that are boarded
    parapet: [0.9, 0, 4, 'm'], // of glass along its front edge, over the roof
    gable: [null], // the colours of the panes in the gable of the wall behind it; none if not told
    color: [DARK],
    blind: [0xe4e4df],
    glass: [0xc4d2d0],
  },
  (into, own) => {
    const { wide, deep, eaves, rise, across, along, post, bar, blinds, parapet, gable, color, blind, glass, seed, detail } = own,
      cheeks = Math.min(eaves, own.cheeks),
      half = wide / 2,
      chance = mulberry32(seed),
      heightAt = x => eaves + rise * (1 - Math.abs(x) / half),
      columns = Array.from({ length: across * 2 + 1 }, (_, i) => -half + (i / (across * 2)) * wide),
      rows = Array.from({ length: along + 1 }, (_, i) => (i / along) * deep),
      size = Math.hypot(rise, half),
      up = s => [(s * rise) / size, half / size, 0];
    within(into, 'iron', own, builder => {
      const { plate, casing } = metalBench(builder, own, color),
        beam = (from, to, thick, high = thick) => plate(from, to, thick, high, { ease: 0 });
      for (const s of [-1, 1]) {
        casing([s * half - post / 2, 0, deep - post], [s * half + post / 2, eaves + 0.1, deep]);
        // the beam along its eaves, the front one along the slope, and the truss under that
        beam([s * half, eaves, 0], [s * half, eaves, deep], bar * 2.4, bar * 3.4);
        beam([s * half, eaves, deep - 0.1], [0, eaves + rise, deep - 0.1], bar * 2.6, bar * 3.6);
        beam([s * half, eaves, 0.06], [0, eaves + rise, 0.06], bar * 1.6, bar * 2);
        for (const z of rows.slice(1, -1)) beam([s * half, heightAt(half) - bar, z], [0, heightAt(0) - bar, z], bar, bar * 1.6);
      }
      beam([-half, eaves - 0.12, deep - 0.1], [half, eaves - 0.12, deep - 0.1], bar * 1.4);
      if (detail < 2)
        for (const [i, x] of columns.slice(1, -1).entries()) {
          beam([x, heightAt(x) - bar * 0.4, 0], [x, heightAt(x) - bar * 0.4, deep], bar * 0.8);
          beam([x, eaves - 0.12, deep - 0.1], [x, heightAt(x), deep - 0.1], bar * 0.9);
          const next = columns[i + 2];
          beam([x, eaves - 0.12, deep - 0.1], [next, heightAt(next), deep - 0.1], bar * 0.7);
        }
      // the cheeks, in bars
      if (cheeks < eaves)
        for (const s of [-1, 1]) {
          const tall = Math.max(1, Math.round((eaves - cheeks) / 1.3)),
            broad = Math.max(1, Math.round(deep / 1.1));
          for (let i = 0; i <= tall; i++) {
            const y = cheeks + ((eaves - cheeks) * i) / tall;
            beam([s * half, y, 0], [s * half, y, deep - post / 2], bar * (i ? 0.8 : 1.6));
          }
          for (let i = 0; i <= broad; i++) beam([s * half, cheeks, (deep - post) * (i / broad)], [s * half, eaves, (deep - post) * (i / broad)], bar * 0.8); // prettier-ignore
        }
      if (parapet)
        for (const x of columns.filter((_, i) => i % 2 === 0)) beam([x, heightAt(x), deep], [x, heightAt(x) + parapet, deep], bar * 0.6);
    });
    const [clear, boards] = [[], []];
    for (let i = 0; i + 1 < columns.length; i++)
      for (let j = 0; j + 1 < rows.length; j++) {
        const [a, b, z0, z1] = [columns[i] + bar / 3, columns[i + 1] - bar / 3, rows[j] + bar / 3, rows[j + 1] - bar / 3];
        (chance() < blinds ? boards : clear).push([[a, heightAt(a), z1], [b, heightAt(b), z1], [b, heightAt(b), z0], [a, heightAt(a), z0]]); // prettier-ignore
      }
    const bothSides = (put, points, normal) => {
      put(points, normal);
      put(points.toReversed(), normal.map(value => -value)); // prettier-ignore
    };
    if (boards.length) sheets(into, 'iron', own, blind, put => boards.forEach(points => bothSides(put, points, up(Math.sign(points[0][0] + points[1][0]))))); // prettier-ignore
    sheets(into, 'clear', own, glass, put => {
      for (const points of clear) bothSides(put, points, up(Math.sign(points[0][0] + points[1][0])));
      if (cheeks < eaves)
        for (const s of [-1, 1]) bothSides(put, [[s * half, cheeks, deep - post], [s * half, cheeks, 0], [s * half, eaves, 0], [s * half, eaves, deep - post]], [1, 0, 0]); // prettier-ignore
      if (parapet)
        for (const s of [-1, 1]) {
          const [from, to] = s < 0 ? [-half, 0] : [0, half];
          bothSides(put, [[from, heightAt(from), deep], [to, heightAt(to), deep], [to, heightAt(to) + parapet, deep], [from, heightAt(from) + parapet, deep]], [0, 0, 1]); // prettier-ignore
        }
    });
    if (gable) {
      // squares as they come, cut by the slope
      const many = Math.max(1, Math.round(rise / (wide / columns.length)));
      columns.slice(0, -1).forEach((left, i) => {
        const right = columns[i + 1],
          [low, high] = [heightAt(left), heightAt(right)].map(top => top - bar * 2),
          each = (Math.max(low, high) - eaves) / many;
        for (let row = 0; row < many; row++) {
          const [y0, y1] = [eaves + row * each + bar / 2, eaves + (row + 1) * each - bar / 2],
            [a, b] = [Math.min(y1, low), Math.min(y1, high)];
          if (Math.max(a, b) <= y0 + 0.05) continue;
          sheets(
            into,
            'tinted',
            own,
            gable[Math.floor(chance() * gable.length)],
            put =>
            bothSides(put, [[left + bar / 2, y0, 0.03], [right - bar / 2, y0, 0.03], [right - bar / 2, Math.max(y0, b), 0.03], [left + bar / 2, Math.max(y0, a), 0.03]], [0, 0, 1]), // prettier-ignore
          );
        }
      });
    }
    return {
      front: standAt(own, [0, 0, deep], wide - post * 2),
      ridge: standAt(own, [0, eaves + rise, deep], undefined, deep),
      bars: [-1, 1].map(s => standAt(own, [s * half, 0, deep - post / 2], post, post, { high: eaves })),
    };
  },
);

/**
 * A screen that hides the wall over a row of shops: pleated steel mesh in panels, behind crossed struts between two chords, with stars here and there. It hangs from its foot at the joint, the wall behind it.
 * Joints: `face`, the middle of it, and `top`.
 */
export const meshScreen = definePart(
  'meshScreen',
  {
    wide: [24, 1, 300, 'm'],
    high: [5, 0.5, 30, 'm'],
    out: [0.9, 0.1, 5, 'm'], // how far the struts stand before the wall
    each: [3, 0.5, 12, 'm'], // the breadth of a panel, and of a bay of the struts
    pleat: [0.16, 0.03, 1, 'm'],
    strut: [0.1, 0.02, 0.5, 'm'],
    stars: [0, 0, 200],
    star: [0.7, 0.1, 5, 'm'],
    mesh: [0x9a9a96],
    color: [0x3b3e40],
    gold: [0xc9a659],
  },
  (into, own) => {
    const { wide, high, out, each, strut, stars, star, mesh, color, gold, seed, detail } = own,
      chance = mulberry32(seed),
      half = wide / 2,
      bays = Math.max(1, Math.round(wide / each)),
      at = Array.from({ length: bays + 1 }, (_, i) => -half + (i / bays) * wide),
      back = out * 0.35;
    // each panel leans a little otherwise than the next, as mesh in its frame does
    sheets(into, 'iron', own, mesh, put => {
      for (let i = 0; i < bays; i++) {
        const [from, to] = [at[i] + 0.04, at[i + 1] - 0.04],
          many = Math.max(1, Math.round((to - from) / (own.pleat * [1, 3, 9][detail]))),
          tone = 0.93 + 0.12 * chance();
        for (let k = 0; k < many; k++) {
          const [a, b] = [from + ((to - from) * k) / many, from + ((to - from) * (k + 1)) / many],
            deepAt = n => back + (n % 2 ? 0.035 : 0),
            slant = k % 2 ? 0.4 : -0.4;
          put([[a, 0.06, deepAt(k)], [b, 0.06, deepAt(k + 1)], [b, high - 0.06, deepAt(k + 1)], [a, high - 0.06, deepAt(k)]], [slant, 0, 0.92], tone); // prettier-ignore
        }
      }
    });
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, color),
        beam = (from, to, thick = strut) => plate(from, to, thick, thick, { ease: 0 });
      const foot = strut * 0.7; // the lower chord lies on the joint
      for (const y of [foot, high]) beam([-half, y, out], [half, y, out], strut * 1.4);
      for (const [i, x] of at.entries()) {
        beam([x, foot, out], [x, high, out], strut * 0.8);
        for (const y of [foot, high]) beam([x, y, 0], [x, y, out], strut * 0.7);
        if (i === bays) break;
        // no bay is braced quite as the one before it
        const next = at[i + 1],
          lean = 0.18 * (chance() - 0.5) * each;
        beam(...(i % 2 ? [[x, foot, out], [next, high, out]] : [[x, high, out], [next, foot, out]]), strut * 0.9); // prettier-ignore
        if (detail < 2 && chance() < 0.6) beam([(x + next) / 2 + lean, foot, out], [(x + next) / 2 - lean * 2, high, out], strut * 0.7);
      }
    });
    if (stars)
      sheets(into, 'polished', own, gold, put => {
        for (let i = 0; i < stars; i++) {
          const x = -half + ((i + 0.2 + 0.6 * chance()) / stars) * wide,
            y = high * (0.2 + 0.6 * chance()),
            size = (star / 2) * (0.7 + 0.6 * chance()),
            turn = chance(),
            tip = k => {
              const angle = turn + (k * Math.PI) / 5,
                far = k % 2 ? size * 0.42 : size;
              return [x + Math.sin(angle) * far, y + Math.cos(angle) * far, out + 0.09];
            };
          for (let k = 0; k < 10; k += 2) put([[x, y, out + 0.13], tip(k + 1), tip(k), tip(k + 9)], [0, 0, 1]);
        }
      });
    return { face: standAt(own, [0, high / 2, out + 0.12], wide, undefined, { high }), top: standAt(own, [0, high, out], wide) };
  },
);

/** A board on legs over a roof, for letters of two colours side by side. Its legs stand at the joint. Joints: `first` and `second`, the foot of the letters to either side of `parting`, and `top`. */
export const roofSignFrame = definePart(
  'roofSignFrame',
  {
    wide: [18, 1, 80, 'm'],
    high: [2.6, 0.3, 15, 'm'],
    legs: [1.2, 0, 15, 'm'],
    deep: [1.4, 0.1, 8, 'm'], // how far back the legs are braced
    parting: [0.54, 0.05, 0.95], // where the second word begins, from the left
    margin: [0.7, 0, 5, 'm'],
    color: [0x17191a],
    steel: [0x7d8285],
  },
  (into, own) => {
    const { wide, high, legs, deep, parting, margin, color, steel } = own,
      half = wide / 2;
    within(into, 'iron', own, builder => metalBench(builder, own, color).casing([-half, legs, -0.08], [half, legs + high, 0.08]));
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, steel),
        many = Math.max(2, Math.round(wide / 3)),
        beam = (from, to) => plate(from, to, 0.09, 0.09, { ease: 0 });
      for (let i = 0; i < many; i++) {
        const x = -half + 0.4 + (i / (many - 1)) * (wide - 0.8);
        beam([x, 0, -0.14], [x, legs + high * 0.9, -0.14]);
        beam([x, 0.03, -deep], [x, legs + high * 0.75, -0.14]);
        beam([x, 0.05, -deep], [x, 0.05, -0.14]);
      }
      for (const y of [legs + high * 0.25, legs + high * 0.75]) beam([-half + 0.4, y, -0.14], [half - 0.4, y, -0.14]);
    });
    const cut = -half + wide * parting,
      foot = legs + high * 0.24,
      word = (from, to) => standAt(own, [(from + to) / 2, foot, 0.081], to - from, undefined, { high: high * 0.52 });
    return {
      first: word(-half + margin, cut - margin * 0.4),
      second: word(cut + margin * 0.4, half - margin),
      top: standAt(own, [cut, legs + high, 0], wide),
    };
  },
);

/** A flower of petals, each of its own colour, flat on what is behind it; `spin` bends them all one way, as a paper windmill. Its middle is at the joint. */
export const petalBadge = definePart(
  'petalBadge',
  {
    wide: [2, 0.05, 20, 'm'],
    broad: [0.42, 0.1, 1.2, 'times'], // a petal's breadth beside its length
    spin: [0.35, -1.5, 1.5, 'rad'],
    turn: [0.6, -3.2, 3.2, 'rad'],
    thick: [0.08, 0.004, 1, 'm'],
    colors: [[0xd2462f, 0x2f7fb8, 0xe8b93a, 0x3f9a5c]],
    edge: [0x3a3c3e],
  },
  (into, own) => {
    const { wide, broad, spin, turn, thick, colors, edge, detail } = own,
      long = wide / 2,
      pieces = [9, 6, 4][detail];
    // both edges of a petal from its foot to its tip, `more` metres wider all round
    const sideOf = (share, angle, more) => {
      const far = (0.08 + 0.92 * share) * long + (share > 0.98 ? more : 0),
        half = Math.sin(Math.PI * Math.pow(share, 0.75)) * broad * long * 0.5 + more * (share < 0.98 ? 1 : 0.2),
        bent = angle + spin * share * share,
        middle = [Math.sin(bent) * far, Math.cos(bent) * far],
        aside = [Math.cos(bent) * half, -Math.sin(bent) * half];
      return [-1, 1].map(s => [middle[0] + s * aside[0], middle[1] + s * aside[1]]);
    };
    const petal = (put, angle, more, z) => {
      for (let i = 0; i < pieces; i++) {
        const [[ax, ay], [bx, by]] = sideOf(i / pieces, angle, more),
          [[cx, cy], [dx, dy]] = sideOf((i + 1) / pieces, angle, more);
        put([[ax, ay, z], [bx, by, z], [dx, dy, z], [cx, cy, z]], [0, 0, 1], 1 - 0.14 * (1 - i / pieces)); // prettier-ignore
        put([[bx, by, -z], [ax, ay, -z], [cx, cy, -z], [dx, dy, -z]], [0, 0, -1]); // prettier-ignore
      }
    };
    colors.forEach((shade, i) => {
      const angle = turn + (i / colors.length) * Math.PI * 2;
      sheets(into, 'iron', own, edge, put => petal(put, angle, long * 0.045, thick / 2));
      sheets(into, 'polished', own, shade, put => petal(put, angle, 0, thick / 2 + 0.012));
    });
    return { face: standAt(own, [0, 0, thick / 2 + 0.02], wide) };
  },
);
