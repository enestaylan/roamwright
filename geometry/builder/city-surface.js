/**
 * Builds the faces of a town of today: walls, panes, kerbs, roads. Every face has four corners and says what it is made of, how many
 * metres along and up it each corner lies, how worn it is and how much of the sky it sees, and the materials that draw them
 * (`rendering/towns/city-material.js`, `rendering/towns/city-glass.js`) work out bricks, joints, dirt, rooms and reflections from that. So one
 * draw holds brick, stone, concrete, render, metal and asphalt together. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces(),
 *   { frame, length } = wallFrame([0, 0], [8, 0], 0); // from one corner of the house to the next
 * faces.place(frame).use(SURFACE.travertinePanels, [0.72, 0.64, 0.51], 0.15); // aligned panels of vein-cut stone, their colour and wear
 * faces.panel(0, 0, length, 3); // three metres high
 * faces.use(SURFACE.mottledTravertine, [0.8, 0.74, 0.68], 0.1).panel(0, 3, length, 6); // long staggered slabs with open pores
 * faces.use(SURFACE.parquet, [0.55, 0.38, 0.22], 0.15, tileSeed(0.19)); // a floor of lacquered boards 19 cm broad
 * faces.use(SURFACE.terrazzo, [0.22, 0.22, 0.23], 0.12); // continuous polished stone chips, dulled by foot traffic
 * faces.use(SURFACE.grass, [0.22, 0.16, 0.09], 0.5, GRASS_LITTER.needles); // a pine wood's floor
 * ```
 *
 * @level matter
 * @need a wall of brick, granite, slate, setts, pantiles or any other stuff of a town
 * @module
 */

import { roomier } from '../../math/numbers/array-room.js';
import { boxOf, sphereOf } from '../meshes/geometry-view.js';
import { sidesFor } from '../meshes/round-sides.js';
import { wornSides } from '../meshes/worn-sides.js';

/** The seed of `metal` that is under gloss paint, as lamp posts and railings are: black that still has the sky on it. */
export const GLOSS = 254;

/** The seeds of `precast` that lay it as planks of granite (`plankSeed`): from the `first` on, with up to `most` bars in a hundred. */
export const PLANKS = Object.freeze({ first: 100, most: 60 });

/**
 * The seed that lays `precast` as long thin planks of sawn granite, among them bars of dark basalt and of white stone, as the squares of new campuses have them. Metres along
 * run across the planks, which are 0.3 m broad and about 1.2 m long.
 *
 * @param {object} [o]
 * @param {number} [o.strewn=0.3] How much of it is bars, two thirds of them dark, 0 to 0.6.
 * @param {boolean} [o.seams=false] Whether an open seam runs through all strips every 2.4 m; without, no two strips begin at one place.
 * @returns {number} For `faces.use('precast', ...)` or the `seed` of an area laid (`GROUND_FIELDS`).
 */
export const plankSeed = ({ strewn = 0.3, seams = false } = {}) =>
  PLANKS.first + Math.round(Math.min(PLANKS.most, Math.max(0, strewn * 100))) + (seams ? PLANKS.most + 1 : 0);

/** What a face can be made of, as the number its corners carry; `rendering/towns/city-material.js` draws each. */
export const SURFACE = Object.freeze({
  paint: 0,
  brick: 1,
  stone: 2,
  concrete: 3,
  render: 4,
  metal: 5,
  asphalt: 6,
  flags: 7, // slabs of stone in rows; square tiles with seed 3 or 4, mixed grey slabs with 5, paired light and dark half-metre squares with 6; from a seed of ten on square ones, as many centimetres a side, a floor's stoneware in dark joints. Damp, worn joints gather moss
  setts: 8, // in rows; small cubes in arcs where the seed is 2, in plain rows where it is 3, in configurable patterns where it is 4 to 8 (`SETT_FANS`)
  granite: 9,
  terrazzo: 39, // ground and polished chips in a continuous bed
  marking: 10, // paint on a road; its seed says how bright the road under it is (`markSeed`)
  felt: 11,
  slate: 12,
  wood: 13,
  soil: 14,
  panel: 15,
  grass: 16,
  gravel: 17,
  lamp: 18, // dark by day, alight in its own colour by night; its wear is how much it is dimmed
  signal: 19, // alight by day and by night; in a room its wear is how much the night takes from it: glass with the sky behind it (`SKY_GLASS`)
  quay: 20, // a wall in water: its metres up are counted from the water's level
  cloth: 21,
  tile: 22, // glazed and square: a pool's, a kitchen's, a washroom's; its seed is the side of one in centimetres, ten where it is under two; from thirty they are nearly of one shade
  steel: 23, // bright sheet that has been rubbed one way: a counter, a flue, a can; dull and dented as it wears
  pantiles: 24, // a sloping roof's hollow tiles: metres along are along its eaves, metres up run up its slope
  rubble: 25, // stones as they came from the hill, no two of one size, in wide joints of lime: old towers, terraces, a town's old wall
  precast: 26, // long cast slabs side by side in strips, each strip begun elsewhere, some darker, some with a coin of steel in them; a square's paving. With a seed of `plankSeed` planks of sawn granite with bars strewn in
  grate: 27, // a grid of flat steel bars over a shaft: metres along run along its bars
  chequer: 28, // sheet steel with raised lozenges, rubbed bright: cellar doors, covers, ramps
  drain: 30, // cast slabs with cross slots: seed is width in centimetres, metres along are across the drain
  travertinePanels: 34, // vein-cut panels a metre wide, shallow and deep courses with flush joints
  cladding: 35, // smooth sheets hung on a wall in line with dark open joints, of three breadths and two heights; its seed is their module in centimetres, 60 to 180
  parquet: 40, // narrow boards end to end under a lacquer, a gymnasium's floor or laminate: metres up run along them; its seed is the breadth of one in centimetres, seven where it is under two
  veneer: 31, // sheets of thin wood on board, varnished: wainscots, cupboards, doors; metres up run along its grain
  travertine: 32, // sawn slabs in courses, hardly a shade between them, the stone's level beds and pits in each; on a floor the same slabs, larger
  mottledTravertine: 36, // long slabs with dark, porous beds interleaved with tight, pale ones
  tactile: 33, // 30 cm paving with warning studs, or with seed many ribs running along the walk
  seamed: 37, // sheet metal in long trays with standing seams between them, or boards with a groove: metres along run across them; its seed is a tray's breadth in centimetres, fifty where it is under ten
  gutter: 29, // the road along a kerb, metres along being across it with the kerb at 0: grit, damp and what the wind has blown there
  slabPanels: 38, // thin slabs of stone or cast panels hung before a wall; its seed is the size of one (`slabSeed`)
});

/** The wear of `signal` for glass in a roof as seen from the room under it: the day shines through it, and by night hardly the glow of a town. */
export const SKY_GLASS = 0.96;

const SLAB_UNIT = 0.3; // metres

/**
 * The seed that tells `SURFACE.slabPanels` how large its slabs are. Low broad ones lie in courses, each begun elsewhere; upright ones stand side by side, their heads at no one height;
 * panels over two metres both ways stand in line.
 *
 * @param {number[]} size `[wide, high]`, metres, taken to the next 30 cm, 4.5 at the most.
 * @returns {number} 17 to 255.
 */
export function slabSeed(size) {
  const [wide, high] = size.map(metres => Math.max(1, Math.min(15, Math.round(metres / SLAB_UNIT))));
  return wide * 16 + high;
}

/**
 * The seed of a stuff told in words: of `slabPanels` it is the size of its slabs, which it must have, of tile the width of one tile, of parquet that of one board (`tile`, 7 cm unless told), of anything else what it was given.
 *
 * @param {{ surface?: string, slab?: number[] | null, tile?: number }} stuff Its name in {@link SURFACE}, and `[wide, high]` of its slabs, 1.2 by 0.6 metres unless told, or the side of a tile in metres.
 * @param {number} [seed=0] 0 to 255.
 * @returns {number} 0 to 255.
 */
export const stuffSeed = ({ surface, slab, tile }, seed = 0) =>
  surface === 'tile'
    ? tileSeed(tile)
    : surface === 'parquet'
      ? tileSeed(tile ?? 0.07)
      : surface === 'slabPanels'
        ? slabSeed(slab ?? [1.2, 0.6])
        : seed;
/** A solid corner carries its surface in six bits and its two worn sides (`wornSides`) in the remaining bits. */
export const SURFACES = 64;

/**
 * Metres that the edge of each surface, by its number, is worn round by when it is neither new nor ruined; none where nothing has an edge to wear, as
 * a painted line or a lawn.
 */
export const WORN_BY = Object.freeze(
  Object.entries({
    ...{ paint: 0.004, metal: 0.003, steel: 0.003, chequer: 0.003, panel: 0.004, tile: 0.003, wood: 0.005, slate: 0.005, cloth: 0.006 },
    ...{
      brick: 0.007,
      pantiles: 0.008,
      precast: 0.01,
      concrete: 0.012,
      flags: 0.012,
      render: 0.013,
      stone: 0.014,
      travertine: 0.014,
      mottledTravertine: 0.014,
      setts: 0.014,
    },
    ...{ granite: 0.016, quay: 0.022, rubble: 0.026 },
  }).reduce((all, [name, metres]) => all.with(SURFACE[name], metres), new Array(SURFACES).fill(0)),
);

/**
 * What lies behind a pane, as the number its corners carry; `rendering/towns/city-glass.js` draws each. A `hall` is full of light all evening, as a
 * museum's rooms or a restaurant's are; a `school` has pale rooms behind blinds of cloth and of slats, each drawn its own way, and lamps that burn by day in some.
 * From `front` on it is no room but a whole front seen from afar, whose number tells how large its windows are (`frontKind`, geometry/towns/city-far-front.js).
 */
export const ROOM = Object.freeze({
  home: 0,
  office: 1,
  shop: 2,
  curtain: 3,
  stair: 4,
  lobby: 5,
  store: 6,
  rail: 7,
  hall: 8,
  school: 9,
  front: 31,
});

/** How many sizes of window a front from afar can tell apart, each way: they fill the numbers that `ROOM` leaves. */
export const FRONT_STEPS = 15;

/** The faces of a {@link CityFaces.slab} that can be left out, added together. */
export const SIDE = Object.freeze({ front: 1, back: 2, left: 4, right: 8, top: 16, bottom: 32, all: 63, noBack: 61 });

const FIRST_FACES = 128;
const CORNERS = 4;
const DRIP_FADES = 2.2; // metres under a ledge over which the dirt washed off it fades out

/**
 * On tiled faces the material reads the seed as a length. Keep the joints at the same spacing round corners.
 * @param {number} [tile=0.1] Side of a square tile, metres.
 * @returns {number} Centimetres in one byte, as `faces.use(SURFACE.tile, colour, wear, tileSeed(0.15))` takes them.
 */
export function tileSeed(tile = 0.1) {
  return Math.max(2, Math.min(255, Math.round(tile * 100)));
}

/** Seeds of `grass` with fallen `leaves` or paired pine `needles`. They lie in drifts and thin out where feet pass. */
export const GRASS_LITTER = Object.freeze({ leaves: 251, needles: 252 });

/**
 * Seed of `covered` turf that is worn down to the very earth its cover names there: pale tan on one hill, red on another. With any other seed the
 * trodden places of every lawn show one and the same grey-brown earth.
 */
export const OWN_EARTH = 253;

/** Seed for `granite` on an area's edge: one coping stone per side of the outline, its joints following the mitres. */
export const COPING = 249;

/** The seed of `granite` that is laid as kerbs: single stones with open joints, some chipped, and no soot at their foot. */
export const KERB_STONES = 250;

/** The share of the sky an open place sees. */
export const OPEN_SKY = Object.freeze({ gap: 1, rise: -1e3 });

/**
 * The share of its sky that a point of a wall sees over what stands opposite.
 *
 * @param {{ gap: number, rise: number, eave?: { top: number, out: number } }} view How far off the houses opposite stand and how high they rise,
 *   with the height and projection of an eave where one stands above the point, metres.
 * @param {number} height How high the point is, metres.
 * @returns {number} 0 to 1.
 */
export function skyShare({ gap, rise, eave }, height) {
  const over = rise - height,
    open = over <= 0 ? 1 : 1 - over / Math.hypot(over, gap);
  if (!eave || height > eave.top || eave.out <= 0) return open;
  const below = Math.min(1, (eave.top - height) / (2 * eave.out));
  return open * (0.2 + 0.8 * below);
}

const share = value => Math.max(0, Math.min(255, Math.round(value * 255)));

/**
 * Collects four-cornered faces in typed arrays. A wall is built in its own frame: `u` metres along it, `v` metres up from its foot and
 * `out` metres out of it. Set the frame ({@link CityFaces.place}), then what the faces are made of ({@link CityFaces.use}), then add.
 */
export class CityFaces {
  /**
   * Begins empty, its frame at the origin and looking along +z.
   *
   * @param {object} [o]
   * @param {boolean} [o.panes=false] Its faces are panes of glass, which say {@link ROOM} in place of a surface and have no edges to wear.
   */
  constructor({ panes = false } = {}) {
    this.panes = panes;
    this.faces = 0;
    this.position = new Float32Array(FIRST_FACES * CORNERS * 3);
    this.normal = new Int8Array(FIRST_FACES * CORNERS * 4);
    this.paint = new Uint8Array(FIRST_FACES * CORNERS * 4);
    this.along = new Float32Array(FIRST_FACES * CORNERS * 2);
    this.kind = new Uint8Array(FIRST_FACES * CORNERS * 4);
    this.frame = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };
    this.view = OPEN_SKY;
    this.shade = 1; // how much of its sky is left to a face in a recess or under a slab
    this.drip = 0; // how dirty the top of the next upright face is, from the ledge above it
    /**
     * What each corner of the next panels says in place of the dirt and the sky it sees, by its place `(u, v)`: of a wall indoors, how high over the floor it is, 0 to 1 for as high as the
     * material reads it, and how much light comes to it.
     *
     * @type {((u: number, v: number) => number[]) | null}
     */
    this.seen = null;
    this.colour = [0.5, 0.5, 0.5];
    this.wear = 0.3;
    this.surface = SURFACE.paint;
    this.seed = 0;
  }

  /**
   * Sets the frame the next faces are given in.
   *
   * @param {{ x: number, y: number, z: number, ax: number, az: number, nx: number, nz: number }} frame Where its foot begins, the way
   *   along it and the way out of it, on the ground plan and of length one.
   * @param {{ gap: number, rise: number }} [view] What stands opposite ({@link skyShare}); the open sky if not given.
   * @returns {CityFaces} This.
   */
  place(frame, view = OPEN_SKY) {
    this.frame = frame;
    this.view = view;
    return this;
  }

  /**
   * Makes the faces added last smaller or larger about a point, what is on them with them.
   *
   * @param {number} first How many faces (`faces`) there were before the first of them.
   * @param {{ x: number, y: number, z: number }} about The point that stays, metres.
   * @param {number} by How large they become, of what they are.
   * @returns {CityFaces} This.
   */
  scaleFrom(first, { x, y, z }, by) {
    const { position, along } = this,
      [from, to] = [first * CORNERS, this.faces * CORNERS],
      still = [x, y, z];
    for (let i = from * 3; i < to * 3; i++) position[i] = still[i % 3] + (position[i] - still[i % 3]) * by;
    for (let i = from * 2; i < to * 2; i++) along[i] *= by;
    return this;
  }

  /**
   * Sets what the next faces are made of.
   *
   * @param {number} surface One of {@link SURFACE}.
   * @param {number[]} colour Linear red, green and blue, 0 to 1.
   * @param {number} [wear=0.3] How old and dirty, 0 to 1.
   * @param {number} [seed] 0 to 255: faces of another seed have other stains; kept if not given.
   * @returns {CityFaces} This.
   */
  use(surface, colour, wear = 0.3, seed = this.seed) {
    this.surface = surface;
    this.colour = colour;
    this.wear = wear;
    this.seed = seed;
    return this;
  }

  /**
   * Makes room for one more face.
   *
   * @returns {number} The number of its first corner.
   */
  claim() {
    if ((this.faces + 1) * CORNERS * 3 > this.position.length) {
      const room = this.faces * 2 * CORNERS;
      this.position = roomier(this.position, room * 3);
      this.normal = roomier(this.normal, room * 4);
      this.paint = roomier(this.paint, room * 4);
      this.along = roomier(this.along, room * 2);
      this.kind = roomier(this.kind, room * 4);
    }
    return this.faces++ * CORNERS;
  }

  /**
   * Writes one corner with what the face is made of.
   *
   * @param {number} corner Its number.
   * @param {number[]} point `[x, y, z]` in the world, metres.
   * @param {number[]} normal The way the face looks.
   * @param {number[]} along Metres along and up the face there: what its bricks are counted by.
   * @param {number[]} seen `[drip, sky]`: how dirty from a ledge above, and the share of the sky it sees, 0 to 1.
   */
  corner(corner, point, normal, along, seen) {
    this.position.set(point, corner * 3);
    const at = corner * 4;
    this.normal[at] = Math.round(normal[0] * 127);
    this.normal[at + 1] = Math.round(normal[1] * 127);
    this.normal[at + 2] = Math.round(normal[2] * 127);
    this.paint[at] = share(this.colour[0]);
    this.paint[at + 1] = share(this.colour[1]);
    this.paint[at + 2] = share(this.colour[2]);
    this.paint[at + 3] = share(this.wear);
    this.along.set(along, corner * 2);
    this.kind[at] = this.surface;
    this.kind[at + 1] = this.seed & 255;
    this.kind[at + 2] = share(seen[0]);
    this.kind[at + 3] = share(seen[1]);
  }

  /**
   * A point of the frame in the world.
   *
   * @param {number} u Metres along.
   * @param {number} v Metres up.
   * @param {number} out Metres out.
   * @returns {number[]} `[x, y, z]`.
   */
  point(u, v, out) {
    const { x, y, z, ax, az, nx, nz } = this.frame;
    return [x + ax * u + nx * out, y + v, z + az * u + nz * out];
  }

  /**
   * A face with its corners given in the frame: lower left, lower right, upper left, upper right as seen by who looks at it.
   *
   * @param {number[][]} corners Four `[u, v, out]`, metres.
   * @param {number[][]} [along] Metres along and up the face at each; worked out from the corners if not given.
   * @param {number[][]} [looks] The way a rounded thing looks at each corner, `[u, v, out]`, so that light runs over its faces as over one; flat if not given.
   */
  face(corners, along = null, looks = null) {
    const { ax, az, nx, nz } = this.frame,
      [a, b, c] = corners,
      first = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      second = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      nu = first[1] * second[2] - first[2] * second[1],
      nv = first[2] * second[0] - first[0] * second[2],
      no = first[0] * second[1] - first[1] * second[0],
      long = Math.hypot(nu, nv, no) || 1,
      normal = [(ax * nu + nx * no) / long, nv / long, (az * nu + nz * no) / long],
      flat = Math.abs(nv / long) > 0.7,
      sideways = Math.abs(nu / long) > 0.7,
      start = this.claim();
    corners.forEach((corner, i) => {
      const metres = along?.[i] ?? (flat ? [corner[0], corner[2]] : sideways ? [corner[2], corner[1]] : [corner[0], corner[1]]);
      let own = normal;
      if (looks) {
        const [u, v, out] = looks[i],
          far = Math.hypot(u, v, out) || 1;
        own = [(ax * u + nx * out) / far, v / far, (az * u + nz * out) / far];
      }
      this.corner(start + i, this.point(corner[0], corner[1], corner[2]), own, metres, [
        i > 1 ? this.drip : 0,
        skyShare(this.view, corner[1]) * this.shade,
      ]);
    });
  }

  /**
   * An upright face that looks out of the wall. Where `drip` is set its top is dirty from the ledge above, less so lower down.
   *
   * @param {number} u0 Its left edge.
   * @param {number} v0 Its foot.
   * @param {number} u1 Its right edge.
   * @param {number} v1 Its top.
   * @param {number} [out=0] How far out of the wall it stands.
   */
  panel(u0, v0, u1, v1, out = 0) {
    if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
    const { seen } = this,
      { nx, nz } = this.frame,
      normal = [nx, 0, nz],
      low = skyShare(this.view, v0) * this.shade,
      high = skyShare(this.view, v1) * this.shade,
      start = this.claim(),
      lowDrip = Math.max(0, this.drip - (v1 - v0) / DRIP_FADES);
    this.corner(start, this.point(u0, v0, out), normal, [u0, v0], seen?.(u0, v0) ?? [lowDrip, low]);
    this.corner(start + 1, this.point(u1, v0, out), normal, [u1, v0], seen?.(u1, v0) ?? [lowDrip, low]);
    this.corner(start + 2, this.point(u0, v1, out), normal, [u0, v1], seen?.(u0, v1) ?? [this.drip, high]);
    this.corner(start + 3, this.point(u1, v1, out), normal, [u1, v1], seen?.(u1, v1) ?? [this.drip, high]);
  }

  /**
   * A block square to the wall, without the faces nobody sees.
   *
   * @param {number[]} across Its left and right, metres along the wall.
   * @param {number[]} up Its foot and top.
   * @param {number[]} deep Its back and front, metres out of the wall.
   * @param {number} [sides] Which faces it has ({@link SIDE}); all but the back if not given.
   */
  slab([u0, u1], [v0, v1], [rear, front], sides = SIDE.noBack) {
    if (sides & SIDE.front) this.panel(u0, v0, u1, v1, front);
    const { drip } = this;
    this.drip = 0;
    if (sides & SIDE.left)
      this.face([
        [u0, v0, rear],
        [u0, v0, front],
        [u0, v1, rear],
        [u0, v1, front],
      ]);
    if (sides & SIDE.right)
      this.face([
        [u1, v0, front],
        [u1, v0, rear],
        [u1, v1, front],
        [u1, v1, rear],
      ]);
    if (sides & SIDE.top)
      this.face([
        [u0, v1, front],
        [u1, v1, front],
        [u0, v1, rear],
        [u1, v1, rear],
      ]);
    if (sides & SIDE.bottom)
      this.face([
        [u0, v0, rear],
        [u1, v0, rear],
        [u0, v0, front],
        [u1, v0, front],
      ]);
    if (sides & SIDE.back)
      this.face([
        [u1, v0, rear],
        [u0, v0, rear],
        [u1, v1, rear],
        [u0, v1, rear],
      ]);
    this.drip = drip;
  }

  /**
   * The four faces round a hole in a wall, looking into it: a window's jambs, head and sill, or a loggia's.
   *
   * @param {number[]} across The hole's left and right.
   * @param {number[]} up Its foot and top.
   * @param {number[]} deep Its back and its front, metres out of the wall.
   * @param {number} [sides] Which of them are wanted ({@link SIDE}), `left` the jamb on the left: not the sill where a slab of its own lies on it, in the same plane, nor one where the hole goes on.
   */
  recess([u0, u1], [v0, v1], [rear, front], sides = SIDE.all) {
    if (sides & SIDE.left)
      this.face([
        [u0, v0, front],
        [u0, v0, rear],
        [u0, v1, front],
        [u0, v1, rear],
      ]);
    if (sides & SIDE.right)
      this.face([
        [u1, v0, rear],
        [u1, v0, front],
        [u1, v1, rear],
        [u1, v1, front],
      ]);
    if (sides & SIDE.bottom)
      this.face([
        [u0, v0, front],
        [u1, v0, front],
        [u0, v0, rear],
        [u1, v0, rear],
      ]);
    if (sides & SIDE.top)
      this.face([
        [u0, v1, rear],
        [u1, v1, rear],
        [u0, v1, front],
        [u1, v1, front],
      ]);
  }

  /**
   * A square bar between two points of the frame: a rail, a tie, the leg of a tank.
   *
   * @param {number[]} from `[u, v, out]`.
   * @param {number[]} to `[u, v, out]`.
   * @param {number} half Half its thickness, metres.
   */
  bar(from, to, half) {
    const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
      long = Math.hypot(...way) || 1,
      upright = Math.abs(way[1]) / long > 0.9,
      other = upright ? [1, 0, 0] : [0, 1, 0],
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      unit = v => v.map(n => n / (Math.hypot(...v) || 1)),
      side = unit(cross(other, way)),
      top = unit(cross(way, side)),
      ring = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([s, t]) => side.map((n, i) => (n * s + top[i] * t) * half));
    for (let i = 0; i < 4; i++) {
      const here = ring[i],
        next = ring[(i + 1) % 4];
      this.face(
        [from.map((n, k) => n + here[k]), from.map((n, k) => n + next[k]), to.map((n, k) => n + here[k]), to.map((n, k) => n + next[k])],
        [
          [0, 0],
          [half * 2, 0],
          [0, long],
          [half * 2, long],
        ],
      );
    }
  }

  /**
   * An upright round post or drum in the frame.
   *
   * @param {number[]} foot `[u, v, out]` of its middle.
   * @param {number} height Metres.
   * @param {number[]} radii At its foot and its top, metres.
   * @param {object} [o]
   * @param {number} [o.sides] How many faces go round it: as many as it needs to look round from near ({@link geometry/meshes/round-sides!sidesFor | sidesFor}), if not given.
   * @param {boolean} [o.capped=true] Whether it is closed on top (with a cone of flat faces to its middle).
   */
  drum([u, v, out], height, [low, high], { sides = sidesFor(Math.max(low, high)), capped = true } = {}) {
    for (let i = 0; i < sides; i++) {
      const from = (i / sides) * Math.PI * 2,
        to = ((i + 1) / sides) * Math.PI * 2,
        at = (angle, radius, up) => [u + Math.sin(angle) * radius, up, out + Math.cos(angle) * radius],
        round = low * from,
        next = low * to,
        look = angle => [Math.sin(angle) * height, low - high, Math.cos(angle) * height]; // lit as one round thing
      this.face(
        [at(from, low, v), at(to, low, v), at(from, high, v + height), at(to, high, v + height)],
        [
          [round, 0],
          [next, 0],
          [round, height],
          [next, height],
        ],
        [look(from), look(to), look(from), look(to)],
      );
      if (capped && high > 0.01)
        this.face([at(from, high, v + height), at(to, high, v + height), [u, v + height, out], [u, v + height, out]]);
    }
  }

  /**
   * A body turned about an upright line: a dome, a half dome, a spire, a baluster. Its faces are shaded as one round surface.
   *
   * @param {number[]} foot `[u, v, out]`: the middle, from which the profile's heights are counted.
   * @param {number[][]} profile From its foot to its top, `[radius, height]` in metres.
   * @param {object} [o]
   * @param {number} [o.sides] How many faces go round the whole of it; as {@link CityFaces.drum}'s.
   * @param {number[]} [o.arc=[0, 1]] The part of a turn it has; 0 looks out of the wall, a quarter along it.
   * @param {(turn: number, at: number) => number} [o.drip] How dirty it is at a share of the turn and a point of the profile, 0 to 1: under a sill, a spout.
   */
  turned([u, v, out], profile, { sides = sidesFor(Math.max(...profile.map(([radius]) => radius))), arc = [0, 1], drip = null } = {}) {
    const { ax, az, nx, nz } = this.frame,
      count = Math.max(1, Math.round(sides * (arc[1] - arc[0]))),
      widest = Math.max(...profile.map(([radius]) => radius)),
      // the way the profile looks at each of its points, `[out, up]`: across the two pieces that meet there
      looks = profile.map((_, i) => {
        const [r0, y0] = profile[Math.max(0, i - 1)],
          [r1, y1] = profile[Math.min(profile.length - 1, i + 1)],
          long = Math.hypot(r1 - r0, y1 - y0) || 1;
        return [(y1 - y0) / long, (r0 - r1) / long];
      }),
      climbed = profile.map(() => 0);
    for (let i = 1; i < profile.length; i++)
      climbed[i] = climbed[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    for (let k = 0; k < count; k++)
      for (let i = 0; i + 1 < profile.length; i++) {
        const start = this.claim();
        [
          [k, i],
          [k + 1, i],
          [k, i + 1],
          [k + 1, i + 1],
        ].forEach(([side, at], corner) => {
          const angle = (arc[0] + ((arc[1] - arc[0]) * side) / count) * Math.PI * 2,
            [sin, cos] = [Math.sin(angle), Math.cos(angle)],
            [radius, height] = profile[at],
            [level, up] = looks[at];
          this.corner(
            start + corner,
            this.point(u + sin * radius, v + height, out + cos * radius),
            [(ax * sin + nx * cos) * level, up, (az * sin + nz * cos) * level],
            [angle * widest, climbed[at]],
            [drip ? drip(angle / (Math.PI * 2), at) : 0, skyShare(this.view, v + height) * this.shade],
          );
        });
      }
  }

  /**
   * A level or sloping face of the ground with its corners in the world, looking up.
   *
   * @param {number[][]} corners Four `[x, y, z]`: near left, near right, far left, far right.
   * @param {number[][]} along Metres along and across at each: what its slabs and wheel tracks are counted by.
   * @param {number} [sky=1] The share of the sky it sees.
   */
  ground(corners, along, sky = 1) {
    const start = this.claim();
    corners.forEach((point, i) => this.corner(start + i, point, [0, 1, 0], along[i], [this.drip, sky]));
  }

  /**
   * What was collected, as arrays that fit, with the sphere and the box round them.
   *
   * @returns {{ position: Float32Array, normal: Int8Array, paint: Uint8Array, along: Float32Array, kind: Uint8Array,
   *   sphere: number[], box: number[], faces: number, panes: boolean }} Four corners to a face; the sphere is `[x, y, z, radius]`, the box as `boxOf` gives it.
   *   Panes use the whole kind byte for the room or distant front. Solids share it with the worn sides.
   */
  parts() {
    const corners = this.faces * CORNERS,
      position = placesOf(this.position.slice(0, corners * 3)),
      box = boxOf(position),
      normal = this.normal.slice(0, corners * 4),
      kind = this.kind.slice(0, corners * 4);
    if (!this.panes) {
      const sides = wornSides(position, this.faces, { normal, takes: face => WORN_BY[kind[face * CORNERS * 4]] > 0 });
      sides.forEach((mark, corner) => (kind[corner * 4] += mark * SURFACES));
    }
    return {
      position,
      normal,
      paint: this.paint.slice(0, corners * 4),
      along: this.along.slice(0, corners * 2),
      kind,
      sphere: sphereOf(position, box),
      box,
      faces: this.faces,
      panes: this.panes,
    };
  }
}

// Corners that all lie somewhere. A place that is no number leaves its face undrawn without a word, so it is told where the face is laid.
function placesOf(position) {
  let sum = 0;
  for (let i = 0; i < position.length; i++) sum += position[i];
  if (Number.isFinite(sum)) return position;
  const corner = Math.floor(position.findIndex(value => !Number.isFinite(value)) / 3),
    first = corner - (corner % CORNERS),
    face = Array.from({ length: CORNERS }, (_, i) => `[${[...position.subarray((first + i) * 3, (first + i) * 3 + 3)]}]`);
  throw new RangeError(`A face of a town lies at no place: ${face.join(' ')}`);
}

const PER_FACE = { position: 12, normal: 16, paint: 16, along: 8, kind: 16 };

/**
 * Takes faces apart into those of the kinds asked for and the others, for what is drawn with a material of its own: a street's shop windows and its
 * other panes, the plaster and the brick.
 *
 * @param {ReturnType<CityFaces['parts']>} parts The faces.
 * @param {number[]} kinds Numbers of `SURFACE`, or of `ROOM` for panes.
 * @returns {ReturnType<CityFaces['parts']>[]} `[those, the others]`, each with the sphere and box of all; `parts` itself where all are of one side.
 */
export function facesApart(parts, kinds) {
  const isAsked = Array.from({ length: parts.faces }, (_, i) => {
      const kind = parts.kind[i * PER_FACE.kind];
      return kinds.includes(parts.panes ? kind : kind % SURFACES);
    }),
    asked = isAsked.filter(Boolean).length;
  return [true, false].map(side => {
    const faces = side ? asked : parts.faces - asked;
    if (faces === parts.faces) return parts;
    const taken = { sphere: parts.sphere, box: parts.box, faces, panes: parts.panes };
    for (const [name, size] of Object.entries(PER_FACE)) {
      const to = (taken[name] = new parts[name].constructor(faces * size));
      let at = 0;
      for (let i = 0; i < parts.faces && at < to.length; i++) {
        if (isAsked[i] !== side) continue;
        to.set(parts[name].subarray(i * size, (i + 1) * size), at);
        at += size;
      }
    }
    return taken;
  });
}

/**
 * Lays what follows in a part of a house's dress: its stuff, its colour and its wear.
 *
 * @param {{ walls: CityFaces, dress: object }} work The house at hand: its faces, and what each part of it wears.
 * @param {string} part Which part of the dress.
 * @param {number} [wear=work.dress.wear] How worn it is, 0 to 1.
 */
export const wearPart = ({ walls, dress }, part, wear = dress.wear) => walls.use(dress[part].surface, dress[part].colour, wear, dress.seed);

/**
 * The frame of a wall that runs from one point of the ground plan to another, its outside to the right.
 *
 * @param {number[]} from `[x, z]`, metres.
 * @param {number[]} to `[x, z]`.
 * @param {number} y The height of its foot in the world.
 * @returns {{ frame: object, length: number }} The frame as {@link CityFaces.place} takes it, and the wall's length.
 */
export function wallFrame(from, to, y) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1e-9,
    ax = (to[0] - from[0]) / length,
    az = (to[1] - from[1]) / length;
  return { frame: { x: from[0], y, z: from[1], ax, az, nx: -az, nz: ax }, length };
}
