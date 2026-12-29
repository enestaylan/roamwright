/**
 * The body of a vehicle of today as two parts: `bodywork`, a skin of sheet metal cut into its panels, panes and lamps, with a cabin on it or
 * with windows of its own, and `cargoBox`, a closed box on a frame. On their joints stand the wheels, the lamps, mirrors and plates
 * (`vehicle-fittings.js`) and the seats (`vehicle-inside.js`). All are written into the meshes that `buildVehicle` hands them. Worker-safe.
 *
 * ```js
 * const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
 * const { roof } = cargoBox(into, { long: 2.4, wide: 1.7, low: 0.5, high: 2.2 });
 * ```
 *
 * @level part
 * @need the body of a car, a van or a bus, or a closed box to carry goods in
 * @module
 */

import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { jointOn } from './part-stuffs.js';
import { bodyCurves, bodyShell, cabinShell } from './vehicle-body.js';
import { boxDrawing } from './vehicle-box-drawings.js';
import { carDrawing } from './vehicle-drawings.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { addBar, addBox, addPad } from './vehicle-parts.js';

const { paint, dark, trim, bright, window: clear, lens, redLens, headlamp, taillamp, bowl, pane } = VEHICLE_FACE;

const NONE = 9, // metres: no gap near
  EDGE = 0.045, // metres by which wheels and wells stand in from the skin, both sides together for the wheels
  UNDER = 0.02,
  FINER = [1, 2.6, 6, 12, 40]; // how much longer the edges beside a cut are, by level of detail

/**
 * What parts of a vehicle of today are written into.
 * @typedef {object} VehicleInto
 * @property {import('./vehicle-mesh.js').VehicleMesh} mesh All one sees from outside.
 * @property {import('./vehicle-mesh.js').VehicleMesh} glass The panes and lenses one sees through, near by only.
 * @property {number} level The level of detail, 0 near to 4 farthest off.
 */

// Cuts a shell and lays its pieces; near by its panes and lenses once more, for one to see through.
function layShell(mesh, glass, shell, { cuts, seams, pieceOf, uneven = false }, lay, level) {
  for (const { far, fine, until, from = 0, ends } of cuts)
    if (level >= from && Math.min(level, 3) <= until) shell.cut(p => far(p, 1), fine && fine * FINER[level], ends);
  const gap = (p, half) => {
    if (level > 1) return NONE;
    let least = NONE;
    for (const { far, beyond } of seams) least = Math.min(least, Math.hypot(far(p, half), beyond ? Math.max(0, beyond(p)) : 0));
    return least;
  };
  if (level < 2) for (const half of uneven ? [1, -1] : [1]) shell.part(p => gap(p, half));
  shell.emit(mesh, (p, side, half) => pieceOf(p, side, level, half), { uneven, lay, mark: (p, half) => [gap(p, half), p.x, p.y] });
  if (level > 0) return;
  const clearPane = { face: clear, sink: 0.007 },
    clearLens = { face: lens },
    red = { face: redLens };
  shell.emit(
    glass,
    (p, side, half) => {
      const { face } = pieceOf(p, side, 0, half) ?? {};
      return face === pane ? clearPane : face === bowl || face === headlamp ? clearLens : face === taillamp ? red : null;
    },
    { uneven, lay, mark: (p, half) => [gap(p, half), p.x, p.y] },
  );
}

// The places of a pair of wheels for each axle, metres behind the front, `outer` metres from the middle to a wheel's outer face.
const wheelJoints = (told, front, axles, outer, more) =>
  axles.flatMap((axle, i) =>
    [1, -1].map(side => ({ ...jointOn(told, [side * outer, 0, front - axle]), side, steers: i === 0, ...more(i) })),
  );

/**
 * A body of sheet metal: what is cut into its skin makes a hatchback or a bus of it.
 *
 * `form` is its shape (`BodyForm`, vehicle-body.js), `cabin` what stands on it with the windows (`CabinForm`); without one the body is a box
 * with the windows in its own skin. `drawn` is what is cut into it: for a car the numbers of vehicle-drawings.js, for a box those of
 * vehicle-box-drawings.js. `long`, `wide` and `high` stretch it, with all that is drawn on it, to so many metres. `ahead` is how far its
 * front lies before the middle of the vehicle: half its length if not said, and on another part's joint its front stands there. `track` is
 * how far apart the outer faces of two wheels are, `hidden` whether they run under the skin on rails, `twin` whether those behind are twins.
 *
 * Its joints: `wheels`, one for each, `skin` for lamps, mirrors and plates, `inside` for seats, `roof`, `front` and `back`.
 */
export const bodywork = definePart(
  'bodywork',
  {
    form: [null],
    cabin: [null],
    drawn: [{}],
    long: [null, 0.5, 40, 'm'],
    wide: [null, 0.3, 6, 'm'],
    high: [null, 0.3, 8, 'm'],
    ahead: [null, -30, 30, 'm'],
    track: [null, 0.2, 6, 'm'],
    hidden: [false],
    twin: [false],
  },
  ({ mesh, glass, level }, told) => {
    const { form, cabin: cabinForm, drawn, at, hidden } = told,
      body = bodyShell(form, level),
      cabin = cabinForm && cabinShell(cabinForm, form, level),
      curves = bodyCurves(form),
      tall = form.deck.reduce((most, [, y]) => Math.max(most, y), 0),
      top = cabinForm ? cabinForm.roof.reduce((most, [, y]) => Math.max(most, y), 0) : tall,
      stretch = [(told.wide ?? form.width) / form.width, (told.high ?? top) / top, (told.long ?? form.length) / form.length],
      front = told.ahead ?? (at ? 0 : (form.length * stretch[2]) / 2),
      lay = (p, half, sink = 0) => {
        const n = sink ? body.normal(p) : null;
        return n ? [(p.x - n[0] * sink) * half, p.y - n[1] * sink, front - p.s - n[2] * sink] : [p.x * half, p.y, front - p.s];
      },
      drawing = cabin ? carDrawing({ form, drawn, cabin: cabinForm }, curves, cabin) : boxDrawing({ form, drawn }, curves);
    // the skin, and all that is found on it, is stretched from its front backwards
    let skin = at;
    if (stretch.some(times => times !== 1)) {
      skin = new Matrix4().makeScale(...stretch).setPosition(0, 0, front * (1 - stretch[2]));
      if (at) skin.premultiply(at);
    }
    const before = mesh.frame;
    mesh.frame = glass.frame = skin;
    layShell(mesh, glass, body, drawing.body, (p, half) => lay(p, half), level);
    if (cabin) layShell(mesh, glass, cabin, drawing.cabin, (p, half) => lay(p, half), level);
    mesh.frame = glass.frame = before;

    const wide = form.width * stretch[0],
      radius = form.radius * stretch[1],
      axles = form.axles.map(axle => axle * stretch[2]),
      end = front - form.length * stretch[2],
      outer = (told.track ?? wide - EDGE) / 2;
    return {
      wheels: wheelJoints(told, front, axles, outer, i => ({
        radius,
        arch: form.arch,
        steers: i === 0 && !hidden,
        well: hidden ? 0 : wide / 2 - EDGE,
        dish: told.twin && i > 0 ? 0.3 : undefined,
      })),
      skin: { at: skin, body, cabin, lay, front, form, drawn },
      inside: {
        ...jointOn(told, [0, 0, 0]),
        front,
        wide,
        axles,
        radius,
        covered: hidden,
        // where the mirror hangs behind the windscreen
        hang() {
          const { s, y } = cabin ? cabin.point(0, 0.72, -1) : body.find('front', p => [p.x, p.y - 1.86]);
          return { s: s * stretch[2], y: y * stretch[1] };
        },
      },
      roof: jointOn(told, [0, top * stretch[1], (front + end) / 2], wide, form.length * stretch[2]),
      front: jointOn(told, [0, 0, front], wide),
      back: jointOn(told, [0, 0, end], wide),
    };
  },
);

// The rails along the edges of a box, and the guard under its rear.
function layEdges(mesh, { x, from, wide, low, high, long }) {
  const w = wide / 2 - 0.004;
  for (const side of [1, -1]) {
    for (const z of [from - 0.006, from - long + 0.006])
      addBar(mesh, [x + side * w, low, z], [x + side * w, high, z], { thick: 0.024, face: bright, round: 6 });
    addBar(mesh, [x + side * w, high, from], [x + side * w, high, from - long], { thick: 0.024, face: bright, round: 6 });
  }
}

// What shuts the two doors of a box: a pair of rods on each from its sill to its roof, held in keepers, with a lever; hinges down both posts.
function layRods(mesh, { x, back, wide, low, high }) {
  const half = wide / 2 - 0.06,
    [foot, top] = [low + 0.08, high - 0.05];
  for (const side of [1, -1]) {
    for (const share of [0.16, 0.62]) {
      const at = x + side * half * share,
        lever = low + 0.34 * (high - low);
      addBar(mesh, [at, foot, back - 0.028], [at, top, back - 0.028], { thick: 0.014, face: bright, round: 5 });
      for (const v of [foot + 0.03, foot + (top - foot) * 0.36, foot + (top - foot) * 0.68, top - 0.05])
        addBox(mesh, [at - 0.035, v, back - 0.046], [at + 0.035, v + 0.05, back + 0.004], bright);
      addBar(mesh, [at, lever, back - 0.045], [at + side * 0.3, lever + 0.03, back - 0.045], { thick: 0.012, face: trim, round: 5 });
    }
    for (let k = 0; k < 4; k++) {
      const v = foot + 0.12 + ((top - foot - 0.3) * k) / 3;
      addBox(mesh, [x + side * half - 0.07, v, back - 0.018], [x + side * half + 0.05, v + 0.07, back + 0.004], trim);
    }
  }
}

// What its firm has painted on a box, in the colour of the cab: a band round it, two bars that lean and a disc on each flank, a band and a disc on the doors.
function layLivery(mesh, { x, from, wide, low, high, long }) {
  const off = 0.004,
    v = share => low + (high - low) * share,
    flank = (side, corners) => {
      const [a, b, c, d] = corners.map(([behind, up]) => [x + side * (wide / 2 + off), v(up), from - long * behind]);
      mesh.grid(side > 0 ? [[c, d], [a, b]] : [[a, b], [c, d]], () => paint); // prettier-ignore
    },
    disc = (place, size, flip) => {
      const round = Array.from({ length: 19 }, (_, i) => (i / 18) * Math.PI * 2);
      mesh.grid([round.map(() => place(0, 0)), round.map(turn => place(Math.cos(turn) * size, Math.sin(turn) * size))], () => paint, flip); // prettier-ignore
    },
    back = from - long - off;
  for (const side of [1, -1]) {
    flank(side, [[0.985, 0.13], [0.985, 0.24], [0.015, 0.13], [0.015, 0.24]]); // prettier-ignore
    for (const at of [0.62, 0.71]) flank(side, [[at + 0.055, 0.24], [at + 0.175, 0.94], [at, 0.24], [at + 0.12, 0.94]]); // prettier-ignore
    disc((along, up) => [x + side * (wide / 2 + off), v(0.6) + up, from - long * 0.3 + along], (high - low) * 0.21, side > 0);
    const [near, far] = [0.05, wide / 2 - 0.13].map(across => x + side * across);
    mesh.grid(side > 0 ? [[[far, v(0.24), back], [near, v(0.24), back]], [[far, v(0.13), back], [near, v(0.13), back]]] : [[[near, v(0.24), back], [far, v(0.24), back]], [[near, v(0.13), back], [far, v(0.13), back]]], () => paint); // prettier-ignore
  }
  disc((along, up) => [x + wide * 0.235 + along, v(0.62) + up, back], (high - low) * 0.13, true);
}

/**
 * A closed box to carry goods in, on a frame: a lorry's load, or a carrier's. It stands on the `front` of a body or of a chassis, `from` metres
 * behind it. `low` is the height of its floor over the road and `high` that of its roof. `axles` are metres behind that front, `guards` the
 * rails, tanks and bar that keep people from under a heavy one, with the rods that shut its doors. `livery` paints a firm's band and disc on it, in the colour of the cab.
 *
 * Its joints: `wheels`, `skin`, `roof` and `back`.
 */
export const cargoBox = definePart(
  'cargoBox',
  {
    from: [0, 0, 30, 'm'],
    long: [2, 0.4, 20, 'm'],
    wide: [1.6, 0.3, 4, 'm'],
    low: [0.6, 0.1, 3, 'm'],
    high: [1.8, 0.3, 6, 'm'],
    axles: [[]],
    guards: [false],
    livery: [false],
  },
  ({ mesh, glass, level }, told) => {
    const { from: gap, long, wide, low, high, axles, guards, livery, at } = told,
      flat = {
        face: [[0, 0]],
        bow: 0,
      },
      form = {
        length: long,
        width: wide,
        foot: [[0, low]],
        deck: [[0, high]],
        crown: [[0, UNDER]],
        front: flat,
        rear: flat,
        round: [0.025, 0.025, 0.025],
        axles: [],
        radius: 0,
        arch: 0,
      },
      [across, up, down] = [wide / 2 - 0.06, high - 0.06, low + 0.12],
      drawn = {
        second: NONE,
        skirt: 0.09,
        blind: true,
        // two doors at the rear
        rearSeams: [
          [
            [0, down],
            [across, down],
            [across, up],
            [0, up],
          ],
        ],
        middleSeam: down,
      },
      plain = Math.max(1, level),
      shell = bodyShell(form, plain),
      under = [Math.min(0.42, wide * 0.3), Math.min(0.34, low * 0.4)];
    let skin = null;
    mesh.at(at, ([x, y, front]) => {
      const from = front - gap,
        lay = (p, half) => [x + p.x * half, y + p.y, from - p.s];
      skin = { at: mesh.frame, body: shell, cabin: null, lay, front: from, form, drawn };
      layShell(mesh, glass, shell, boxDrawing({ form, drawn }, bodyCurves(form)).body, lay, plain);
      addBox(mesh, [x - under[0], y + low - under[1], from - long + 0.25], [x + under[0], y + low, Math.max(from, front - 0.9)], dark);
      const box = { x, from, back: from - long, wide, low: y + low, high: y + high, long };
      if (livery && level < 4) layLivery(mesh, box);
      if (level > 1) return;
      if (guards) layRods(mesh, box);
      if (guards)
        for (const side of [1, -1]) {
          const out = side * (wide / 2 - 0.06);
          for (const h of [0.5, 0.78]) addBox(mesh, [out - 0.015, h, from - 2.55], [out + 0.015, h + 0.09, from - 0.55], trim);
          addPad(mesh, { at: [side * 0.72, 0.74, from - 1.1], size: [0.5, 0.48, 1], round: 0.06, face: dark, few: true });
        }
      layEdges(mesh, box);
      if (guards) addBox(mesh, [-1.05, 0.42, from - long + 0.1], [1.05, 0.54, from - long + 0.16], trim);
    });
    return {
      wheels: wheelJoints(told, 0, axles, (wide - EDGE) / 2, () => ({ steers: false, well: wide / 2 - EDGE })),
      skin,
      roof: jointOn(told, [0, high, -gap - long / 2], wide, long),
      back: jointOn(told, [0, 0, -gap - long], wide),
    };
  },
);
