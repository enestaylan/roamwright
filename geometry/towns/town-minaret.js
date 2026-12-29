/**
 * Slender towers for a town's skyline: a minaret (a square foot, a round shaft ringed by balconies, an onion or needle cap), a
 * needle spire on a drum, and a square tower under such a spire. Each is a list of parts in the tower's own frame, its foot's
 * middle at the origin, so a world sends the same list to its near builder (each part a unit shape of `createUnitShapes`, or
 * the house kit's `minaret` build) and the parts marked `far` to its town's far set (`TOWN_PARTS`), placed with
 * {@link partsAt}. Worker-safe: no Three.js.
 *
 * ```js
 * const far = { add: (kind, x, y, z, wide, high, deep, turn, colour) => [kind, x, y, z] }; // a town's far parts take one so
 * const outline = layFarTower(far, { form: 'minaret', height: 40, balconies: [0.6, 0.8] }, { x: 30, y: 0, z: -10 }, hex => new THREE.Color(hex).toArray());
 * ```
 *
 * @level whole
 * @need a minaret, a spire or a square tower in a town's skyline
 * @module
 */
import { DRESS_LAYOUT, packFarDress } from './window-dress.js';

/**
 * One part of a tower: a unit shape's name (`box`, `cyl`, `cone` or `dome`, each standing on its foot), its foot's middle, its
 * size in metres (a dome's `sy` is twice its rise, as the unit hemisphere is half a unit high), its turn about the vertical,
 * its colour (sRGB hex) and whether it draws the tower's outline from afar.
 * @typedef {{ kind: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, col: number,
 *   far: boolean, dress?: number[] }} TowerPart
 */

/**
 * A minaret's defaults: its height and shaft radius in metres; the shares of its height its square foot and its cap's foot
 * stand at; the shares its balconies stand at, one ring each; the cap's form (`onion` or `needle`); and its stone, cap and
 * trim colours (sRGB hex).
 */
export const MINARET = Object.freeze({
  height: 20,
  radius: 1.1,
  foot: 0.14,
  capFoot: 0.8,
  balconies: Object.freeze([0.6]),
  cap: 'onion',
  stone: 0xd8ccb0,
  capColor: 0xcfc4ac,
  trim: 0xb9ad95,
});

/** A balcony ring's parts: the stepped corbel under it, the floor and the parapet, as metres and shares of the shaft's radius. */
const BALCONY = { corbel: 0.35, corbelWidth: 1.25, floor: 0.3, floorWidth: 1.65, parapet: 0.9, parapetWidth: 1.55 };
/** Share of the shaft's radius the shaft above the lowest balcony keeps. */
const UPPER_SHAFT = 0.8;
/** A needle spire's drum, cornice and finial as shares of its height, and the cornice's reach as a share of its radius. */
const SPIRE = { drum: 0.2, cornice: 0.05, corniceWidth: 1.15, finial: 0.06 };
/** An onion cap's neck, bulb and tip as shares of its height, and its bulb's width as a share of the shaft below it. */
const ONION = { neck: 0.12, bulb: 0.5, bulbWidth: 1.45 };

/**
 * A tower's wall dressing far: every face covered whole, no windows and no door (window-dress.js), so its walls draw as the near
 * build's plain stone and not as a house's storeys of windows. Laid out as a courtyard house's walls, the one dressing with
 * neither string courses nor quoins (an undressed wall, all zeros, draws the facade's own grid of windows and a door).
 * Given to each part that draws as a wall (a box or a drum).
 */
export const TOWER_DRESS = Object.freeze(packFarDress({ key: 0, layout: DRESS_LAYOUT.courtyard, blank: 15 }));

/**
 * A part standing on its foot at (0, y, 0), round about the vertical.
 * @param {string} kind - Unit shape.
 * @param {number} y - Foot height.
 * @param {number} width - Width across (both ways).
 * @param {number} height - Height (a dome's `sy` is twice it).
 * @param {number} col - Colour.
 * @param {boolean} far - Whether it draws the outline from afar.
 * @returns {TowerPart} The part.
 */
function upright(kind, y, width, height, col, far) {
  const sy = kind === 'dome' ? height * 2 : height,
    part = { kind, x: 0, y, z: 0, sx: width, sy, sz: width, ry: 0, col, far };
  if (kind === 'box' || kind === 'cyl') part.dress = TOWER_DRESS;
  return part;
}

/**
 * A needle spire on a drum: a round drum, a cornice ringing its top, a tall cone and a slim finial, `height` metres in all.
 * @param {object} [o] - The spire.
 * @param {number} [o.radius] - Radius of the drum and the cone's foot, metres (1).
 * @param {number} [o.height] - Height from the drum's foot to the finial's tip, metres (8).
 * @param {number} [o.stone] - Drum and cornice colour (sRGB hex).
 * @param {number} [o.capColor] - Cone and finial colour (sRGB hex).
 * @returns {TowerPart[]} The parts, the drum's foot at the origin; the drum and the cone are `far`.
 */
export function spireCap({ radius = 1, height = 8, stone = MINARET.stone, capColor = MINARET.capColor } = {}) {
  const drum = height * SPIRE.drum,
    cornice = height * SPIRE.cornice,
    finial = height * SPIRE.finial,
    cone = height - drum - cornice - finial;
  return [
    upright('cyl', 0, radius * 2, drum, stone, true),
    upright('cyl', drum, radius * 2 * SPIRE.corniceWidth, cornice, stone, false),
    upright('cone', drum + cornice, radius * 2, cone, capColor, true),
    upright('cyl', height - finial, radius * 0.16, finial, capColor, false),
  ];
}

/**
 * An onion cap: a short neck, a bulb wider than the shaft and a tip drawn up to a point, `height` metres in all.
 * @param {number} radius - Radius of the shaft it caps, metres.
 * @param {number} height - Height of the cap, metres.
 * @param {number} stone - Neck colour.
 * @param {number} capColor - Bulb and tip colour.
 * @returns {TowerPart[]} The parts, the neck's foot at the origin.
 */
function onionCap(radius, height, stone, capColor) {
  const neck = height * ONION.neck,
    bulb = height * ONION.bulb,
    width = radius * 2 * ONION.bulbWidth;
  // The bulb is a dome set on a short cylinder of its own width, so it swells out over the neck before it closes.
  const belly = bulb * 0.35;
  return [
    upright('cyl', 0, radius * 2, neck, stone, false),
    upright('cyl', neck, width, belly, capColor, true),
    upright('dome', neck + belly, width, bulb - belly, capColor, true),
    upright('cone', neck + bulb * 0.9, width * 0.42, height - neck - bulb * 0.9, capColor, true),
  ];
}

/**
 * A minaret: a square foot, a round shaft, a ring of balcony (corbel, floor and parapet) at each of `balconies`, a narrower
 * shaft above the lowest, and an onion or needle cap, `height` metres from its foot to its tip.
 * @param {object} [o] - The minaret, over {@link MINARET}.
 * @param {number} [o.height] - Height, metres.
 * @param {number} [o.radius] - Shaft radius, metres.
 * @param {number} [o.foot] - Share of the height the square foot reaches.
 * @param {number} [o.capFoot] - Share of the height the cap stands on.
 * @param {number[]} [o.balconies] - Shares of the height each balcony's floor stands at, rising, each between the foot and
 *   the cap.
 * @param {'onion'|'needle'} [o.cap] - The cap's form.
 * @param {number} [o.stone] - Foot, shaft and neck colour (sRGB hex).
 * @param {number} [o.capColor] - Cap colour (sRGB hex).
 * @param {number} [o.trim] - Balcony colour (sRGB hex).
 * @returns {TowerPart[]} The parts, the foot's middle at the origin; the foot, the shafts, the balconies' parapets and the cap's
 *   outline are `far`.
 */
export function minaretParts(o = {}) {
  const { height, radius, foot, capFoot, balconies, cap, stone, capColor, trim } = { ...MINARET, ...o };
  const footTop = height * foot,
    capY = height * capFoot,
    parts = [upright('box', 0, radius * 2.3, footTop, stone, true)];
  let y = footTop,
    shaft = radius;
  for (const share of balconies) {
    const floorY = height * share,
      corbelY = floorY - BALCONY.corbel;
    parts.push(
      upright('cyl', y, shaft * 2, corbelY - y, stone, true),
      upright('cyl', corbelY, radius * 2 * BALCONY.corbelWidth, BALCONY.corbel, trim, false),
      upright('cyl', floorY, radius * 2 * BALCONY.floorWidth, BALCONY.floor, trim, false),
      upright('cyl', floorY + BALCONY.floor, radius * 2 * BALCONY.parapetWidth, BALCONY.parapet, trim, true),
    );
    y = floorY + BALCONY.floor + BALCONY.parapet;
    shaft = radius * UPPER_SHAFT;
  }
  parts.push(upright('cyl', y, shaft * 2, capY - y, stone, true));
  const top =
    cap === 'needle'
      ? spireCap({ radius: shaft, height: height - capY, stone, capColor })
      : onionCap(shaft, height - capY, stone, capColor);
  for (const part of top) parts.push({ ...part, y: part.y + capY });
  return parts;
}

/**
 * A spire tower's defaults: its square shaft's width and height in metres, how far its cornice reaches out as a share of the
 * shaft's width, and its needle's height in metres.
 */
export const SPIRE_TOWER = Object.freeze({ width: 3.4, shaft: 14, cornice: 0.12, needle: 9 });

/**
 * A spire tower: a plain square shaft, a cornice round its head, and a needle spire on a drum over it (see {@link spireCap}),
 * `shaft + needle` metres in all.
 * @param {object} [o] - The tower, over {@link SPIRE_TOWER}.
 * @param {number} [o.width] - The shaft's width, metres.
 * @param {number} [o.shaft] - The shaft's height, metres.
 * @param {number} [o.cornice] - How far the cornice reaches out, a share of the shaft's width.
 * @param {number} [o.needle] - The needle spire's height over the shaft, metres.
 * @param {number} [o.stone] - Shaft, cornice and drum colour (sRGB hex).
 * @param {number} [o.capColor] - Needle colour (sRGB hex).
 * @returns {TowerPart[]} The parts, the shaft's foot at the origin; the shaft and the spire's drum and cone are `far`.
 */
export function spireTower(o = {}) {
  const { width, shaft, cornice, needle, stone = MINARET.stone, capColor = MINARET.capColor } = { ...SPIRE_TOWER, ...o };
  const lip = width * (1 + cornice);
  const parts = [upright('box', 0, width, shaft, stone, true), upright('box', shaft - 0.5, lip, 0.5, stone, false)];
  for (const part of spireCap({ radius: width * 0.38, height: needle, stone, capColor })) parts.push({ ...part, y: part.y + shaft });
  return parts;
}

/**
 * A slender tower's parts by its form: a minaret ({@link minaretParts}) or a spire tower ({@link spireTower}).
 * @param {{ form?: 'minaret'|'spire' }} [o] - The tower: its `form` (`minaret` by default) and that form's own options.
 * @returns {TowerPart[]} The parts, the foot's middle at the origin.
 */
export function towerParts({ form = 'minaret', ...o } = {}) {
  return form === 'spire' ? spireTower(o) : minaretParts(o);
}

/**
 * Tower parts set in the world: each turned by `turn` about the vertical through the tower's foot, then moved to (x, y, z).
 * @param {TowerPart[]} parts - Parts in the tower's frame.
 * @param {number} x - The foot's middle, east.
 * @param {number} y - The foot's height.
 * @param {number} z - The foot's middle, south.
 * @param {number} [turn] - Radians about the vertical, as a unit shape's own turn (0).
 * @returns {TowerPart[]} New parts in the world's frame.
 */
export function partsAt(parts, x, y, z, turn = 0) {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return parts.map(p => ({ ...p, x: x + p.x * c + p.z * s, y: y + p.y, z: z - p.x * s + p.z * c, ry: p.ry + turn }));
}

/**
 * Lays a tower's outline among a town's far parts, where it stands: those of its parts marked `far`.
 * @param {{ add: Function }} town - The town's far set: `add(kind, x, y, z, sx, sy, sz, turn, color, 0, 0, 0, dress)`, its answer the part's id.
 * @param {object} shape - The tower, as {@link towerParts} takes it.
 * @param {{ x: number, y: number, z: number, turn?: number }} stand - Its foot's middle, metres, and its turn, radians.
 * @param {(hex: number) => number[]} color - Linear colour of an sRGB hex.
 * @returns {Array} What the set gave back for each: to hide them once the tower is built in detail.
 */
export function layFarTower(town, shape, { x, y, z, turn = 0 }, color) {
  const far = towerParts(shape).filter(part => part.far);
  return partsAt(far, x, y, z, turn).map(p => town.add(p.kind, p.x, p.y, p.z, p.sx, p.sy, p.sz, p.ry, color(p.col), 0, 0, 0, p.dress));
}
