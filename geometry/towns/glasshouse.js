/**
 * A glasshouse, as a nursery, a park's gardeners or a botanic garden have: one or more gabled spans side by side on a low foot of concrete, with thin bars between the panes, timber or
 * iron at the eaves, the ridges and half-way up, and vents hung at the top that stand open. The frame is faces of the town; the panes are told as panels, which `createSheetGlass`
 * (rendering/towns/sheet-glass.js) draws, so that one sees what grows inside. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   { panes, solids, beds } = buildGlasshouse(faces, { at: [40, -12], turn: 0.1, spans: 2, long: 28 });
 * scene.add(cityMesh(faces, kit.outside), createSheetGlass(panes, { uniforms }));
 * ```
 *
 * @level part
 * @need a glasshouse, a greenhouse, a hothouse or a nursery one sees into
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { tellUnknown } from '../../runtime/kinds/check-options.js';

/** How it is made unless it is told otherwise; metres and sRGB. */
export const GLASSHOUSE = Object.freeze({
  spans: 2, // gables side by side
  span: 6.3, // one of them, across
  long: 24,
  eave: 2.5, // to the eaves
  rise: 1.7, // from there to a ridge
  foot: 0.4, // of concrete under the glass
  bar: 0.62, // from one bar to the next
  half: 0.018, // half of a bar
  vent: 3.8, // from one open vent to the next along the two sides, 0 for none
  open: 0.5, // radians that they stand open
  bars: 0xdadcd8,
  frame: 0x977a58, // of the timber at the eaves, the ridges and half-way up
  stone: 0xa39c90,
  wear: 0.6,
});

const SUNK = 0.5, // metres of its foot in the ground
  VENT = { wide: 1.24, high: 0.95 };

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {Partial<typeof GLASSHOUSE> & { at: number[], turn?: number, y?: number }} form Its form; `at` its middle, `[x, z]`, `turn` how far its long side is turned from the x axis, radians, `y`
 *   the ground it stands on.
 * @returns {{ panes: import('./mesh-fence.js').MeshPanel[], solids: { points: number[][], y0: number, y1: number }[], beds: number[][] }} Its glass, what one cannot walk through (`addHouses`), and
 *   places for what grows inside, `[x, z]`, in rows between the paths.
 */
export function buildGlasshouse(faces, form) {
  const known = [...Object.keys(GLASSHOUSE), 'at', 'turn', 'y'],
    slip = Object.keys(form).find(key => !known.includes(key));
  if (slip) throw new TypeError(`buildGlasshouse: ${tellUnknown('option', slip, known)}`);
  const {
      at,
      turn = 0,
      y = 0,
      spans,
      span,
      long,
      eave,
      rise,
      foot,
      bar,
      half,
      vent,
      open,
      bars,
      frame,
      stone,
      wear,
    } = {
      ...GLASSHOUSE,
      ...form,
    },
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    wide = spans * span,
    [u0, u1, w0, w1] = [-long / 2, long / 2, -wide / 2, wide / 2],
    out = ([u, up, w]) => [at[0] + u * cos - w * sin, y + up, at[1] + u * sin + w * cos],
    panes = [],
    pane = (a, b, c, d) => panes.push({ foot: [out(a), out(b)], top: [out(c), out(d)] }),
    count = Math.max(2, Math.round(long / bar)),
    alongAt = i => u0 + (long * i) / count,
    ridgeOf = k => w0 + span * (k + 0.5);
  faces.place({ x: at[0], y, z: at[1], ax: cos, az: sin, nx: -sin, nz: cos });

  // its foot
  faces.use(SURFACE.concrete, C(stone), wear);
  for (const w of [w0, w1]) faces.slab([u0 - 0.08, u1 + 0.08], [-SUNK, foot], [w - 0.08, w + 0.08], SIDE.all - SIDE.bottom);
  for (const u of [u0, u1]) faces.slab([u - 0.08, u + 0.08], [-SUNK, foot], [w0 + 0.08, w1 - 0.08], SIDE.all - SIDE.bottom);

  // what carries the glass
  faces.use(SURFACE.wood, C(frame), wear);
  const beam = (a, b, thick = 0.05) => faces.bar(a, b, thick),
    middle = foot + (eave - foot) * 0.52;
  for (const w of [w0, w1]) {
    for (const up of [foot + 0.03, middle]) beam([u0, up, w], [u1, up, w], 0.028);
    beam([u0, eave, w], [u1, eave, w], 0.07);
  }
  for (let k = 0; k < spans; k++) {
    beam([u0, eave + rise, ridgeOf(k)], [u1, eave + rise, ridgeOf(k)]);
    if (k) beam([u0, eave, w0 + span * k], [u1, eave, w0 + span * k], 0.07); // the gutter between two of them
    for (const [side, u] of [u0, u1].entries()) {
      const [left, right] = [w0 + span * k, w0 + span * (k + 1)];
      for (const w of [left, right]) {
        beam([u, eave, w], [u, eave + rise, ridgeOf(k)], 0.04);
        if (side || w > w0) beam([u, foot, w], [u, eave, w], 0.045);
      }
      for (const up of [foot + 0.03, middle, eave]) beam([u, up, left], [u, up, right], 0.028);
    }
  }
  beam([u0, foot, w0], [u0, eave, w0], 0.045);

  // the bars, and the panes between them
  faces.use(SURFACE.metal, C(bars), wear * 0.6);
  const vents = [];
  if (vent) for (let u = u0 + vent * 0.6; u + VENT.wide < u1 - 0.3; u += vent) vents.push([u, u + VENT.wide]);
  for (const w of [w0, w1]) {
    for (let i = 1; i < count; i++) {
      const u = alongAt(i),
        isCut = vents.some(([from, to]) => u > from && u < to);
      beam([u, foot, w], [u, isCut ? eave - VENT.high : eave, w], half);
    }
    let from = u0;
    for (const [a, b] of [...vents, [u1, u1]]) {
      if (a > from) pane([from, foot, w], [a, foot, w], [from, eave, w], [a, eave, w]);
      if (b > a) pane([a, foot, w], [b, foot, w], [a, eave - VENT.high, w], [b, eave - VENT.high, w]);
      from = b;
    }
    // a vent hangs from the eaves and stands out at its foot
    const side = Math.sign(w),
      [drop, stands] = [Math.cos(open) * VENT.high, Math.sin(open) * VENT.high];
    for (const [a, b] of vents) {
      const [top, low, off] = [eave - 0.07, eave - 0.07 - drop, w + side * (0.05 + stands)];
      pane([a, low, off], [b, low, off], [a, top, w + side * 0.05], [b, top, w + side * 0.05]);
      for (const u of [a, (a + b) / 2, b]) beam([u, low, off], [u, top, w + side * 0.05], 0.022);
      beam([a, low, off], [b, low, off], 0.024);
    }
  }
  for (let k = 0; k < spans; k++) {
    const ridge = ridgeOf(k);
    for (const w of [w0 + span * k, w0 + span * (k + 1)]) {
      for (let i = 0; i <= count; i++) beam([alongAt(i), eave, w], [alongAt(i), eave + rise, ridge], half);
      const across = (w + ridge) / 2;
      beam([u0, eave + rise / 2, across], [u1, eave + rise / 2, across], half);
      pane([u0, eave, w], [u1, eave, w], [u0, eave + rise, ridge], [u1, eave + rise, ridge]);
      for (const u of [u0, u1]) {
        pane([u, foot, w], [u, foot, ridge], [u, eave, w], [u, eave + rise, ridge]);
        for (let i = 1; i * bar < span / 2; i++) {
          const at0 = w + Math.sign(ridge - w) * i * bar;
          beam([u, foot, at0], [u, eave + (rise * i * bar) / (span / 2), at0], half);
        }
      }
    }
  }

  // what grows in it stands in rows to both sides of a path down each span
  const beds = [];
  for (let k = 0; k < spans; k++)
    for (const off of [-0.3, 0.3])
      for (let u = u0 + 0.9; u < u1 - 0.7; u += 1.15) {
        const [x, , z] = out([u, 0, ridgeOf(k) + off * span]);
        beds.push([x, z]);
      }
  const corners = [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map(([u, w]) => { const [x, , z] = out([u, 0, w]); return [x, z]; }); // prettier-ignore
  return { panes, solids: [{ points: corners, y0: y - SUNK, y1: y + eave + rise }], beds };
}
