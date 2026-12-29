/**
 * A pitched district's defaults and the far version of its houses, apart from the town's houses (town-houses.js) that read them.
 * Worker-safe.
 *
 * ```js
 * const { hip } = PITCHED_DEFAULTS; // how often a roof is hipped, unless a district says so
 * ```
 *
 * @level place
 * @need houses with gabled roofs that keep their look far away
 * @module
 */

import { farCharredRoof } from './house-kit-charred.js';
import { BARE_WALLS } from './window-dress.js';
import { farRoundTower, TOWN_HOUSE_METRICS } from './house-kit-frame.js';

const EAVES_OVERHANG = 0.8; // metres a far pitched roof reaches past its walls, front and back together
const HIP_OVERHANG = 1.1; // and a far hipped roof
const PARAPET = 0.9; // metres a flat roof's parapet stands above it, with its coping (flatRoof)
const CHIMNEY_WIDTH = 0.8; // metres across a far chimney stack
const TOWER_SHARE = TOWN_HOUSE_METRICS.towerShare; // a square tower's body is this share of its footprint
const TOWER_LIFT = TOWN_HOUSE_METRICS.towerLift; // and stands this many metres above its spec's height

/**
 * A pitched district's defaults (a style's `pitched` fills what it leaves out): the share of hipped houses, of gabled houses
 * whose ridge runs along the street (`turn`), of domed buildings, of flat-roofed houses (`flat`), of low round houses
 * (`round`: a drum of one or two storeys, the house kit's `roundhouse`, under a dome for `roundDome` of them, else a cone),
 * of houses with a chimney, of framed upper storeys and of unplastered rubble walls; the footprints (metres, the shorter
 * side) over which a house may be domed (`domeOver`) and is always hipped (`hipOver`); the roof colours (sRGB hex: weathered
 * tile and slate) and the rubble stone's. Every share is read from one draw, dome first, then flat, round and hip, so a
 * district leaving the newer shares at 0 lays the same houses as before they were added. `stoneDome` is the share of domes
 * (on domed and round houses) laid in stone rather than lead sheet, read from the same draw: a stone dome's spec has
 * `domeStone` and its colour from the style's `stoneDomes` (else its `domes`). `pitch` scales every hipped, gabled and coned
 * roof's rise (1: a lowland roof; a higher figure, the steeper roofs of a land of heavy snow or rain); it draws no number, so a
 * district at 1 lays the same houses as before it was added.
 */
export const PITCHED_DEFAULTS = Object.freeze({
  hip: 0.15,
  turn: 0.6,
  dome: 0,
  flat: 0,
  round: 0,
  roundDome: 0.5,
  chimney: 0.7,
  timber: 0.35,
  rubble: 0.2,
  stoneDome: 0,
  domeOver: 7,
  hipOver: 11,
  pitch: 1,
  roofs: [0x9c5a44, 0x8a5440, 0xa86a50, 0x5f6266, 0x6b6e72],
  rubbleWalls: [0x8e8778, 0x9a9284, 0x878070],
});

/** What stands in for a house kit where a town has none: a facade's own grid of windows, and no kinds but the engine's. */
export const NO_KIT = Object.freeze({
  farDress: () => null,
  farShape: () => null,
  farDome: () => null,
  builtInForm: ({ form }) => form,
  footprint: ({ cap, r, w, d }) => ({ wide: cap ? r * 2 : w, deep: cap ? r * 2 : d }),
});

/**
 * The far version of a pitched house: its walls to the eaves, and its gabled roof with the gable ends in the walls' colour, its
 * hipped roof, its parapet round a flat one, or its dome on the drum its style builds, none for a `body`, whose roof is left to the world; a chimney stack where it has one; a round house's drum under its dome or cone; a square tower (the
 * house kit's `tower`: a body four fifths of its footprint, three metres taller, under a pyramid roof) or a round one (its
 * `round`, house-kit-frame.js's farRoundTower) for a spec of that form; and what a fire left of a burned one (house-kit-charred.js).
 * @param {{add: Function}} town - Takes the distant blocks: `add(kind, x, y, z, sx, sy, sz, rot, color, ...)` returns a block's id.
 * @param {object} spec - The house's spec.
 * @param {{x: number, y: number, z: number, rot: number}} place - Its middle at the ground, and `rot`, its rotation about the vertical in radians.
 * @param {{ farDress: Function, farShape: Function, farDome: Function, builtInForm: Function }} [houseKit] - The house kit (`createHouseKit`),
 *   for the windows of its walls, the domes its styles build and a world's own kinds.
 * @returns {Array<*>} The blocks' ids.
 */
export function farPitched(town, spec, { x, y, z, rot }, { farDress: dressOf, farShape, farDome, builtInForm } = NO_KIT) {
  const own = farShape(town, spec, { x, y, z, rot }); // a kind made of parts has a far shape of its own
  if (own) return own;
  const base = y - 1.8 - (spec.found || 0),
    form = builtInForm(spec);
  if (form === 'tower') {
    const tw = spec.w * TOWER_SHARE;
    const td = spec.d * TOWER_SHARE;
    const top = y + spec.h + TOWER_LIFT;
    return [
      town.add('box', x, base, z, tw, top - base, td, rot, spec.col, 0, 0, 0, dressOf(spec, 0, y - base)),
      ...(spec.charred
        ? farCharredRoof(town, spec, { x, y: top, z, w: tw, d: td, rot })
        : [town.add('pyr', x, top, z, tw + HIP_OVERHANG, spec.rise, td + HIP_OVERHANG, rot, spec.rc)]),
    ];
  }
  if (form === 'round')
    return farRoundTower((...block) => town.add(...block), {
      spec,
      x,
      base,
      y,
      z,
      turn: rot,
      dress: dressOf(spec, 0, y - base),
      overhang: HIP_OVERHANG,
    });
  if (spec.cap) {
    const r2 = spec.r * 2;
    return [
      town.add('cyl', x, base, z, r2, spec.h + 1.8 + (spec.found || 0), r2, rot, spec.col),
      spec.cap === 'dome'
        ? town.add('dome', x, y + spec.h, z, r2, r2 * 0.9, r2, rot, spec.rc)
        : town.add('cone', x, y + spec.h, z, r2 + HIP_OVERHANG, spec.rise, r2 + HIP_OVERHANG, rot, spec.rc),
    ];
  }
  const ids = [
    town.add('box', x, base, z, spec.w, spec.h + 1.8 + (spec.found || 0), spec.d, rot, spec.col, 0, 0, 0, dressOf(spec, 0, y - base)),
  ];
  const gutted = spec.ruin < 1; // a burned shell
  if (spec.charred || gutted) return ids.concat(farCharredRoof(town, spec, { x, y: y + spec.h, z, w: spec.w, d: spec.d, rot }, !gutted));
  if (form === 'flat') {
    // its parapet, so that the detailed house dissolves in over a shape as high as its own
    ids.push(town.add('box', x, y + spec.h, z, spec.w, PARAPET, spec.d, rot, spec.col, 0, 0, 0, BARE_WALLS, null));
    return ids;
  }
  if (form === 'body') return ids; // its roof is the world's own
  const built = form === 'dome' && farDome(spec);
  if (built) {
    for (const { shape, y: up, wide, high, deep, color, dress, afar = shape } of built)
      ids.push(town.add(shape, x, y + spec.h + up, z, wide, high, deep, rot, color, 0, 0, 0, dress, afar));
  } else if (form === 'dome') {
    const r = Math.min(spec.w, spec.d) * 0.46;
    ids.push(town.add('dome', x, y + spec.h, z, r * 2, r * 2, r * 2, rot, spec.rc));
  } else if (form === 'hip') {
    ids.push(town.add('pyr', x, y + spec.h, z, spec.w + HIP_OVERHANG, spec.rise, spec.d + HIP_OVERHANG, rot, spec.rc));
  } else {
    const ry = spec.turn ? rot + Math.PI / 2 : rot;
    const span = spec.turn ? spec.d : spec.w;
    const len = spec.turn ? spec.w : spec.d;
    ids.push(
      town.add('eaves', x, y + spec.h, z, span + EAVES_OVERHANG, spec.rise, len + EAVES_OVERHANG, ry, spec.rc),
      town.add('gable', x, y + spec.h, z, span, spec.rise - 0.05, len, ry, spec.col),
    );
  }
  if (spec.chim) {
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const [lx, lz] = spec.chimAt;
    const stack = [spec.col[0] * 0.62, spec.col[1] * 0.58, spec.col[2] * 0.55];
    ids.push(
      town.add(
        'box',
        x + lx * c + lz * sn,
        y + spec.h - 0.3,
        z - lx * sn + lz * c,
        CHIMNEY_WIDTH,
        spec.rise + 1.2,
        CHIMNEY_WIDTH,
        rot,
        stack,
      ),
    );
  }
  return ids;
}
