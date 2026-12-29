/**
 * What children climb on in a playground of steel and plastic: towers with a deck between bright posts, a ladder or a ramp up to them, a net of chains, bars to swing along from one to the
 * next and a slide down; and a toy house to sit in. Told in the frame's own metres from its middle, so that one row stands it anywhere. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   { panels, solids } = buildPlayFrame(faces, { at: [12, -4], turn: 0.4, sides: ['ladder', 'net'] });
 * buildToyHouse(faces, { at: [17, -2], turn: 1.2 });
 * scene.add(cityMesh(faces, kit.outside), createWireMesh(panels, { weave: 'square', colour: 0xf2f2ee }));
 * ```
 *
 * @level part
 * @need a climbing frame, a playground's tower with its net, ladder and slide, or a toy house
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { tellUnknown } from '../../runtime/kinds/check-options.js';

/** The frame unless told otherwise; metres and sRGB. */
export const PLAY_FRAME = Object.freeze({
  deck: 1.15, // how high its decks lie
  side: 1.2, // of a tower
  bridge: 3.4, // from one tower to the other, 0 for one alone
  sides: Object.freeze(['ladder', 'net']), // what leads up to the first tower: at its end, and at its front
  slide: true, // down from the second tower, or from the only one
  posts: 0xe0b51f,
  plates: 0x2b63a8,
  bars: 0xeeeee8,
  chute: 0x3f3f9c,
  wear: 0.35,
});
/** The toy house unless told otherwise. */
export const TOY_HOUSE = Object.freeze({ wide: 1.3, deep: 1.1, high: 1.15, walls: 0x2f7a4c, roof: 0xc23a48, trim: 0xe3a233, wear: 0.4 });

const POST = { half: 0.05, over: 1.35, sunk: 0.4 },
  WAYS = ['ladder', 'net', 'ramp'];

function readForm(who, given, usual) {
  const known = [...Object.keys(usual), 'at', 'turn', 'y'],
    slip = Object.keys(given).find(key => !known.includes(key));
  if (slip) throw new TypeError(`${who}: ${tellUnknown('option', slip, known)}`);
  return { turn: 0, y: 0, ...usual, ...given };
}

// Stands the faces in the frame of a thing at `at`, and tells where a place of it lies in the world.
function standAt(faces, { at: [x, z], turn, y }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  faces.place({ x, y, z, ax: cos, az: sin, nx: -sin, nz: cos });
  return ([u, up, w]) => [x + u * cos - w * sin, y + up, z + u * sin + w * cos];
}
const solidOf = (out, [u0, u1], [w0, w1], [from, to]) => ({
  points: [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map(([u, w]) => { const [x, , z] = out([u, 0, w]); return [x, z]; }), // prettier-ignore
  y0: out([0, from, 0])[1],
  y1: out([0, to, 0])[1],
});

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {Partial<typeof PLAY_FRAME> & { at: number[], turn?: number, y?: number }} form Its form; `at` the middle of its first tower, `[x, z]`, `turn` how far the way from one tower to the next is
 *   turned from the x axis, radians, `y` the ground.
 * @returns {{ panels: import('./mesh-fence.js').MeshPanel[], solids: { points: number[][], y0: number, y1: number, floor?: boolean }[] }} The white mesh at the back of its decks for `createWireMesh`, and
 *   what bars the way, for `addHouses`.
 */
export function buildPlayFrame(faces, form) {
  const told = readForm('buildPlayFrame', form, PLAY_FRAME),
    { deck, side, bridge, sides, slide, posts, plates, bars, chute, wear } = told,
    odd = sides.find(way => !WAYS.includes(way));
  if (odd) throw new TypeError(`buildPlayFrame: ${tellUnknown('way up', odd, WAYS)}`);
  const out = standAt(faces, told),
    half = side / 2,
    top = deck + POST.over,
    middles = bridge ? [0, bridge] : [0],
    panels = [],
    solids = [];

  for (const middle of middles) {
    faces.use(SURFACE.paint, C(posts), wear);
    for (const u of [middle - half, middle + half])
      for (const w of [-half, half])
        faces.slab([u - POST.half, u + POST.half], [-POST.sunk, top], [w - POST.half, w + POST.half], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(plates), wear);
    faces.slab([middle - half, middle + half], [deck - 0.07, deck], [-half, half], SIDE.all);
    // rails before the mesh at its back
    faces.use(SURFACE.metal, C(bars), wear);
    for (const up of [deck + 0.12, top - 0.18]) faces.bar([middle - half, up, -half], [middle + half, up, -half], 0.02);
    panels.push({ foot: [out([middle - half, deck + 0.12, -half]), out([middle + half, deck + 0.12, -half])], top: [out([middle - half, top - 0.18, -half]), out([middle + half, top - 0.18, -half])] }); // prettier-ignore
    solids.push({ ...solidOf(out, [middle - half, middle + half], [-half, half], [0, deck]), floor: true });
  }

  // bars overhead from one tower to the next, to go along hand over hand
  if (bridge) {
    const [from, to] = [half, bridge - half];
    faces.use(SURFACE.metal, C(bars), wear);
    for (const w of [-0.3, 0.3]) faces.bar([from, top - 0.08, w], [to, top - 0.08, w], 0.028);
    for (let u = from + 0.3; u < to - 0.1; u += 0.34) faces.bar([u, top - 0.08, -0.3], [u, top - 0.08, 0.3], 0.016);
  }

  // the ways up: `at` is a place on its slope, so far out from the tower and so high
  const reach = { ladder: 0.35, net: 1.5, ramp: 1.9 };
  sides.forEach((way, i) => {
    const at = i ? (along, high, off) => [off, high, half + along] : (along, high, off) => [-half - along, high, off],
      long = reach[way],
      steps = way === 'ramp' ? 9 : 5;
    faces.use(way === 'ramp' ? SURFACE.paint : SURFACE.metal, C(way === 'ramp' ? plates : posts), wear);
    for (const off of [-half + 0.1, half - 0.1]) faces.bar(at(long, 0, off), at(0, deck, off), way === 'net' ? 0.014 : 0.03);
    for (let k = way === 'net' ? 0 : 1; k < steps; k++) {
      const share = k / steps;
      faces.bar(
        at(long * (1 - share), deck * share, -half + 0.1),
        at(long * (1 - share), deck * share, half - 0.1),
        way === 'ramp' ? 0.045 : 0.014,
      );
    }
    if (way === 'net') for (let off = -half + 0.35; off < half - 0.2; off += 0.25) faces.bar(at(long, 0, off), at(0, deck, off), 0.011);
  });

  if (slide) {
    // a chute between two cheeks, flat for a step where it ends
    const from = middles.at(-1) + half,
      long = deck * 1.7,
      points = [[from, deck], [from + 0.2, deck - 0.02], [from + long, 0.24], [from + long + 0.45, 0.18]]; // prettier-ignore
    faces.use(SURFACE.paint, C(chute), wear * 0.6);
    for (let i = 0; i + 1 < points.length; i++) {
      const [[u0, y0], [u1, y1]] = [points[i], points[i + 1]];
      faces.face([[u0, y0, 0.27], [u1, y1, 0.27], [u0, y0, -0.27], [u1, y1, -0.27]]); // prettier-ignore
      faces.face([[u0, y0 - 0.03, -0.27], [u1, y1 - 0.03, -0.27], [u0, y0 - 0.03, 0.27], [u1, y1 - 0.03, 0.27]]); // prettier-ignore
      for (const w of [-0.29, 0.29]) faces.bar([u0, y0 + 0.08, w], [u1, y1 + 0.08, w], 0.045);
    }
    faces.use(SURFACE.metal, C(bars), wear);
    for (const w of [-0.26, 0.26]) faces.bar([from + long + 0.3, -0.2, w], [from + long + 0.3, 0.2, w], 0.02);
    solids.push(solidOf(out, [from, from + long * 0.7], [-0.3, 0.3], [0, deck * 0.7]));
  }
  return { panels, solids };
}

/**
 * A house of coloured plastic boards for children to sit in, with a door they walk through and windows without glass.
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {Partial<typeof TOY_HOUSE> & { at: number[], turn?: number, y?: number }} form Its form; `at` its middle, `[x, z]`, `turn` how far its front is turned from the x axis, radians, `y` the ground.
 * @returns {{ solids: { points: number[][], y0: number, y1: number }[] }} What bars the way.
 */
export function buildToyHouse(faces, form) {
  const told = readForm('buildToyHouse', form, TOY_HOUSE),
    { wide, deep, high, walls, roof, trim, wear } = told,
    out = standAt(faces, told),
    [side, front] = [wide / 2, deep / 2],
    thick = 0.05,
    slab = (across, up, along) => faces.slab(across, up, along, SIDE.all);
  faces.use(SURFACE.wood, C(walls), wear);
  // each long wall has an opening from 0.35 to 0.85 of its height, the front's reaching the ground
  for (const [from, sill] of [
    [front - thick, 0],
    [-front, high * 0.35],
  ]) {
    // prettier-ignore
    const across = [from, from + thick];
    slab([-side, -0.24], [-0.1, high], across);
    slab([0.24, side], [-0.1, high], across);
    slab([-0.24, 0.24], [high * 0.86, high], across);
    if (sill) slab([-0.24, 0.24], [-0.1, sill], across);
  }
  for (const from of [-side, side - thick]) slab([from, from + thick], [-0.1, high], [-front + thick, front - thick]);
  faces.use(SURFACE.paint, C(trim), wear);
  for (const off of [-0.27, 0.23]) slab([off, off + 0.04], [0, high * 0.86], [front, front + 0.02]);
  slab([-0.3, 0.3], [high * 0.86, high * 0.86 + 0.05], [front, front + 0.02]);
  // its roof, whose gables look to both sides
  faces.use(SURFACE.wood, C(roof), wear * 0.7);
  const [eave, ridge, over] = [high - 0.05, high + deep * 0.42, 0.13];
  for (const hand of [-1, 1]) {
    const low = [eave - over * 0.8, hand * (front + over)];
    const corners = [[-side - over, ...low], [side + over, ...low], [-side - over, ridge, 0], [side + over, ridge, 0]]; // prettier-ignore
    const [a, b, c, d] = hand > 0 ? corners : [corners[1], corners[0], corners[3], corners[2]];
    faces.face([a, b, c, d]);
    faces.face([b, a, d, c].map(([x, y, z]) => [x, y - 0.04, z]));
  }
  faces.use(SURFACE.wood, C(walls), wear);
  for (const from of [-side, side]) {
    const [near, far] = from < 0 ? [-front, front] : [front, -front];
    faces.face([[from, high, near], [from, high, far], [from, ridge - 0.04, 0], [from, ridge - 0.04, 0]]); // prettier-ignore
    faces.face([[from, high, far], [from, high, near], [from, ridge - 0.04, 0], [from, ridge - 0.04, 0]]); // prettier-ignore
  }
  return { solids: [solidOf(out, [-side, side], [-front, front], [0, high])] };
}
