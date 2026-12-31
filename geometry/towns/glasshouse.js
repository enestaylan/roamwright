/**
 * A glasshouse, as a nursery, a park's gardeners or a botanic garden have: one or more gabled spans side by side on a low foot of concrete, with thin bars between the panes, timber or
 * iron at the eaves, the ridges and half-way up, and vents hung at the top that stand open. The frame is faces of the town; the panes are told as panels, which `createSheetGlass`
 * (rendering/towns/sheet-glass.js) draws, so that one sees what grows inside. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   form = { at: [40, -12], turn: 0.1, spans: 2, long: 28 },
 *   { panes, solids } = buildGlasshouse(faces, form),
 *   rows = glasshouseBeds(form); // where plants grow in it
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
  sunk: 0.5, // of that foot in the ground: more where the land falls along it
  bar: 0.62, // from one bar to the next
  half: 0.018, // half of a bar
  vent: 3.8, // from one open vent to the next along the two sides, 0 for none
  open: 0.5, // radians that they stand open
  bars: 0xdadcd8,
  frame: 0x977a58, // of the timber at the eaves, the ridges and half-way up
  stone: 0xa39c90,
  wear: 0.6,
});

const VENT = { wide: 1.24, high: 0.95 };

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {Partial<typeof GLASSHOUSE> & { at: number[], turn?: number, y?: number }} form Its form; `at` its middle, `[x, z]`, `turn` how far its long side is turned from the x axis, radians, `y`
 *   the ground it stands on.
 * @returns {{ panes: import('./mesh-fence.js').MeshPanel[], solids: { points: number[][], y0: number, y1: number }[] }} Its glass, and what one cannot walk through (`addHouses`).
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
      sunk,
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
    [left, right, back, front] = [-long / 2, long / 2, -wide / 2, wide / 2],
    out = ([u, up, w]) => [at[0] + u * cos - w * sin, y + up, at[1] + u * sin + w * cos],
    panes = [],
    pane = (a, b, c, d) => panes.push({ foot: [out(a), out(b)], top: [out(c), out(d)] }),
    count = Math.max(2, Math.round(long / bar)),
    alongAt = i => left + (long * i) / count,
    ridgeOf = k => back + span * (k + 0.5);
  faces.place({ x: at[0], y, z: at[1], ax: cos, az: sin, nx: -sin, nz: cos });

  // its foot
  faces.use(SURFACE.concrete, C(stone), wear);
  for (const w of [back, front]) faces.slab([left - 0.08, right + 0.08], [-sunk, foot], [w - 0.08, w + 0.08], SIDE.all - SIDE.bottom);
  for (const u of [left, right]) faces.slab([u - 0.08, u + 0.08], [-sunk, foot], [back + 0.08, front - 0.08], SIDE.all - SIDE.bottom);

  // what carries the glass
  faces.use(SURFACE.wood, C(frame), wear);
  const beam = (a, b, thick = 0.05) => faces.bar(a, b, thick),
    middle = foot + (eave - foot) * 0.52;
  for (const w of [back, front]) {
    for (const up of [foot + 0.03, middle]) beam([left, up, w], [right, up, w], 0.028);
    beam([left, eave, w], [right, eave, w], 0.07);
  }
  for (let k = 0; k < spans; k++) {
    beam([left, eave + rise, ridgeOf(k)], [right, eave + rise, ridgeOf(k)]);
    if (k) beam([left, eave, back + span * k], [right, eave, back + span * k], 0.07); // the gutter between two of them
    for (const [side, u] of [left, right].entries()) {
      const [near, far] = [back + span * k, back + span * (k + 1)];
      for (const w of [near, far]) {
        beam([u, eave, w], [u, eave + rise, ridgeOf(k)], 0.04);
        if (side || w > back) beam([u, foot, w], [u, eave, w], 0.045);
      }
      for (const up of [foot + 0.03, middle, eave]) beam([u, up, near], [u, up, far], 0.028);
    }
  }
  beam([left, foot, back], [left, eave, back], 0.045);

  // the bars, and the panes between them
  faces.use(SURFACE.metal, C(bars), wear * 0.6);
  const vents = [];
  if (vent) for (let u = left + vent * 0.6; u + VENT.wide < right - 0.3; u += vent) vents.push([u, u + VENT.wide]);
  for (const side of [back, front]) {
    for (let i = 1; i < count; i++) {
      const u = alongAt(i),
        isCut = vents.some(([from, to]) => u > from && u < to);
      beam([u, foot, side], [u, isCut ? eave - VENT.high : eave, side], half);
    }
    let from = left;
    for (const [a, b] of [...vents, [right, right]]) {
      if (a > from) pane([from, foot, side], [a, foot, side], [from, eave, side], [a, eave, side]);
      if (b > a) pane([a, foot, side], [b, foot, side], [a, eave - VENT.high, side], [b, eave - VENT.high, side]);
      from = b;
    }
    // a vent hangs from the eaves and stands out at its foot
    const hand = Math.sign(side),
      [drop, stands] = [Math.cos(open) * VENT.high, Math.sin(open) * VENT.high];
    for (const [a, b] of vents) {
      const [top, low, off] = [eave - 0.07, eave - 0.07 - drop, side + hand * (0.05 + stands)];
      pane([a, low, off], [b, low, off], [a, top, side + hand * 0.05], [b, top, side + hand * 0.05]);
      for (const u of [a, (a + b) / 2, b]) beam([u, low, off], [u, top, side + hand * 0.05], 0.022);
      beam([a, low, off], [b, low, off], 0.024);
    }
  }
  for (let k = 0; k < spans; k++) {
    const ridge = ridgeOf(k);
    for (const w of [back + span * k, back + span * (k + 1)]) {
      for (let i = 0; i <= count; i++) beam([alongAt(i), eave, w], [alongAt(i), eave + rise, ridge], half);
      const across = (w + ridge) / 2;
      beam([left, eave + rise / 2, across], [right, eave + rise / 2, across], half);
      pane([left, eave, w], [right, eave, w], [left, eave + rise, ridge], [right, eave + rise, ridge]);
      for (const u of [left, right]) {
        pane([u, foot, w], [u, foot, ridge], [u, eave, w], [u, eave + rise, ridge]);
        for (let i = 1; i * bar < span / 2; i++) {
          const at0 = w + Math.sign(ridge - w) * i * bar;
          beam([u, foot, at0], [u, eave + (rise * i * bar) / (span / 2), at0], half);
        }
      }
    }
  }

  const corners = [[left, back], [right, back], [right, front], [left, front]].map(([u, w]) => { const [x, , z] = out([u, 0, w]); return [x, z]; }); // prettier-ignore
  return { panes, solids: [{ points: corners, y0: y - sunk, y1: y + eave + rise }] };
}

/**
 * Where plants grow in one: rows to both sides of a path down each span. Told apart from the house, so that all that grows in a place can be set out before anything is built.
 *
 * @param {Partial<typeof GLASSHOUSE> & { at: number[], turn?: number }} form As {@link buildGlasshouse} takes it.
 * @returns {number[][]} `[x, z]` each.
 */
export function glasshouseBeds(form) {
  const { at, turn = 0, spans, span, long } = { ...GLASSHOUSE, ...form },
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    beds = [];
  for (let k = 0; k < spans; k++)
    for (const off of [-0.3, 0.3])
      for (let u = 0.9 - long / 2; u < long / 2 - 0.7; u += 1.15) {
        const w = span * (k + 0.5 + off - spans / 2);
        beds.push([at[0] + u * cos - w * sin, at[1] + u * sin + w * cos]);
      }
  return beds;
}
