/**
 * Planned-town house-spec synthesis and far-block assembly: turns surveyed town lots into full house specifications
 * (storeys, render, brick, domes, wind towers, roof rooms, drying shades, sleeping galleries, frontage profiles,
 * party-wall heights, outside stairs and foundation depths), emits matching distant instanced blocks, registers box
 * colliders, and supports standalone placed houses. A district is a dry land's flat-roofed courtyard quarter, or, where
 * its style names `pitched`, a wet land's quarter of gabled and hipped houses under tile or slate. Worker-safe.
 * @module
 */

import { mulberry32, pickR as defaultPick } from '../math/random.js';
import { dim } from '../math/color.js';
import { clamp } from '../math/scalar.js';
import { C as defaultColor } from './primitives.js';
import { galleryParts as defaultGalleryParts, WIND_TOWER_HEIGHT } from './house-kit-courtyard-roof.js';
import { HOUSE } from './town-plan.js';
import { PITCHED_DEFAULTS } from './town-pitched.js';
import { burnHouse } from './town-burned.js';
import { builtDomeForm } from './house-kit-dome.js';
import { ROUND_TOWER, TOWN_HOUSE_METRICS } from './house-kit-frame.js';
import { ROOF_ROOM } from './window-dress.js';

export { TOWN_HOUSE_METRICS };

const STOREY = TOWN_HOUSE_METRICS.storey; // nominal storey height in metres
const PARAPET = TOWN_HOUSE_METRICS.parapet; // rooftop parapet height in metres
const EAVES_OVERHANG = 0.8; // metres a far pitched roof reaches past its walls, front and back together
const HIP_OVERHANG = 1.1; // and a far hipped roof
const CHIMNEY_WIDTH = 0.8; // metres across a far chimney stack
const TOWER_SHARE = TOWN_HOUSE_METRICS.towerShare; // a square tower's body is this share of its footprint
const TOWER_LIFT = TOWN_HOUSE_METRICS.towerLift; // and stands this many metres above its spec's height
const ROUND_SHARE = 0.45; // a round house's radius is this share of its lot's shorter side
const ROUND_MIN = 6; // metres: a lot narrower than this is never given a round house

const DEFAULT_COMMON = {
  brick: [0xa8875f, 0x9c7b55, 0xb39169],
  domes: [0x2f6f80, 0xd8d0bc, 0xc8b898],
  marketShade: [0xd4c298, 0xb88761, 0xc1af85],
};

const DEFAULT_STYLES = {
  default: {
    style: 'courtyard',
    render: [0xd8c7a2, 0xcdb48a, 0xe0d2b4],
    storeys: [2, 3],
    bare: 0.1,
    court: 0.25,
    wind: 0.3,
    dome: 0.1,
    stair: 0.25,
    screens: 0.45,
    buttress: 0.15,
    awning: 0.45,
    crenel: 0.2,
    shops: 0.4,
    lit: 0.3,
  },
};

/**
 * Creates a courtyard-town house-spec and far-block builder bound to district style tables and world collider hooks.
 * @param {object} [options] - District style definitions, form tag, and helper callbacks.
 * @param {Record<string, object>} [options.styles] - Map of district id to house-style probabilities and palettes. A style
 * with `pitched` (an object, {@link PITCHED_DEFAULTS} filling what it leaves out) lays gabled and hipped houses of the house
 * kit's `gable`, `hip` and `dome` forms, `style` naming the house kit's style for them, `render` their walls and `storeys`
 * their storeys; it draws from the town's random stream only on its own lots, so a courtyard district keeps its stream.
 * A style with `burned` (`{ share }`, or `true`) is a district fire went through (`burnHouse`, town-burned.js). A town kit `K`
 * with a `domeLook` (house-kit-dome.js's BUILT_DOME keys) gives it to every domed house raised in it that has no `domeLook`
 * of its own, whose roof dome is then a built dome, near and far.
 * @param {object} [options.common] - Shared fallback palettes (`{ brick, domes, marketShade }`).
 * @param {string} [options.form='courtyard'] - House-kit `form` key written onto generated specs.
 * @param {string} [options.defaultDistrict='default'] - Fallback district key for standalone houses with no district.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array element picker.
 * @param {(space: object, x: number, z: number, hx: number, hz: number, rot: number) => void} [options.addBox] - Box collider hook.
 * @param {Function} [options.galleryParts] - Roof sleeping-gallery solid parts helper (`galleryParts`).
 * @param {(spec: object, part: number, floor: number) => number[] | null} [options.dressOf] - A far wall's window dressing (the kit's
 * `farDress`), `part` 0 the main block or front wing, 1 the back, 2 the +x, 3 the -x wing, ROOF_ROOM.part the room on the roof
 * (window-dress.js), `floor` metres from the wall's foot to the house's (the room's) floor; none, the facade's own grid.
 * @returns {{
 *   shapeHouse: Function,
 *   dressFrontage: Function,
 *   dressRoof: Function,
 *   covers: Function,
 *   farHouse: Function,
 *   raiseHouse: Function,
 *   placeHouse: Function,
 *   standingHouse: Function,
 *   raiseHouses: Function,
 * }}
 */
export function createTownHouses({
  styles = DEFAULT_STYLES,
  common = DEFAULT_COMMON,
  form = 'courtyard',
  defaultDistrict = 'default',
  color = defaultColor,
  pick = defaultPick,
  addBox = () => {},
  galleryParts = defaultGalleryParts,
  dressOf = () => null,
} = {}) {
  function styleOf(id) {
    return styles[id] ?? styles[defaultDistrict] ?? DEFAULT_STYLES.default;
  }

  // A gabled, hipped or domed house of a pitched district, its far version and near build agreeing on every choice.
  function shapePitched(lot, style, rng) {
    const p = { ...PITCHED_DEFAULTS, ...style.pitched };
    const { w, d } = lot;
    const [n0, n1] = style.storeys;
    const street = lot.faces === 'street';
    let n = n0 + ((rng() * (n1 - n0 + 1)) | 0);
    if (street && rng() < 0.3) n = Math.min(n1, n + 1);
    const choice = rng();
    const side = Math.min(w, d);
    const flatTo = p.dome + p.flat;
    const roundTo = flatTo + p.round;
    const form =
      choice < p.dome && side > p.domeOver
        ? 'dome'
        : choice >= p.dome && choice < flatTo
          ? 'flat'
          : choice >= flatTo && choice < roundTo && side >= ROUND_MIN
            ? 'roundhouse'
            : choice < roundTo + p.hip || side > p.hipOver
              ? 'hip'
              : 'gable';
    if (form === 'roundhouse') n = Math.min(n, 2);
    const cap = form === 'roundhouse' ? (rng() < p.roundDome ? 'dome' : 'cone') : undefined; // drawn on round lots only
    const domed = form === 'dome' || cap === 'dome';
    const stone =
      p.stoneDome > 0 && (form === 'dome' ? choice < p.dome * p.stoneDome : cap === 'dome' && choice - flatTo < p.round * p.stoneDome);
    const domes = style.domes ?? common.domes;
    const turn = form === 'gable' && rng() < p.turn;
    const span = turn ? d : w;
    const rubble = n <= 2 && rng() < p.rubble;
    const s = {
      w,
      d,
      n,
      h: n * STOREY * (0.95 + rng() * 0.1),
      style: style.style,
      form,
      pitched: true,
      turn,
      rise: (form === 'hip' ? 2.6 + rng() * 1.4 : clamp(span * (0.42 + rng() * 0.22), 1.9, 5.2)) * p.pitch,
      col: color(pick(rng, rubble ? p.rubbleWalls : style.render), 0.05, rng),
      rc: color(pick(rng, domed ? (stone ? (style.stoneDomes ?? domes) : domes) : p.roofs), 0.08, rng),
      rubble,
      timber: !rubble && n > 1 && rng() < p.timber,
      shop: street && rng() < style.shops,
      litP: style.lit,
      doorK: (rng() * 4) | 0,
      stair: -1,
    };
    if (cap) Object.assign(s, { cap, r: side * ROUND_SHARE });
    if (stone) s.domeStone = true;
    if (form === 'gable' && rng() < p.chimney) {
      // a stack on a party wall, or part-way along the ridge
      const onParty = rng() < 0.6;
      const end = rng() < 0.5 ? -1 : 1;
      const along = (rng() < 0.5 ? -1 : 1) * (0.1 + rng() * 0.16);
      s.chim = true;
      s.chimAt = turn
        ? [onParty ? end * (w / 2 - 0.55) : (rng() - 0.5) * 0.6 * w, along * d]
        : [onParty ? end * (w / 2 - 0.5) : along * w, (rng() - 0.5) * 0.6 * d];
    }
    return s;
  }

  function shapeHouse(lot, rng) {
    const style = styleOf(lot.district);
    if (style.pitched) return shapePitched(lot, style, rng);
    const { w, d } = lot;
    const [n0, n1] = style.storeys;
    const street = lot.faces === 'street';
    let n = n0 + ((rng() * (n1 - n0 + 1)) | 0);
    if (street && rng() < 0.4) n = Math.min(n1 + 1, n + 1);
    if (lot.court) n = Math.max(2, n);
    const s = {
      w,
      d,
      n,
      h: n * STOREY * (0.95 + rng() * 0.1),
      style: style.style,
      form,
      col: color(pick(rng, style.render), 0.05, rng),
      brick: color(pick(rng, style.brick ?? common.brick), 0.07, rng),
      fired: style.fired,
      rc: color(pick(rng, style.domes ?? common.domes), 0.06, rng),
      bare: rng() < style.bare ? 0.55 + rng() * 0.45 : rng() * style.bare,
      screens: style.screens,
      buttress: style.buttress,
      crenel: rng() < style.crenel,
      awning: style.awning,
      shop: street && rng() < style.shops,
      litP: style.lit,
      doorK: (rng() * 4) | 0,
      stair: -1,
      ...(style.mud && { mud: true }),
    };
    if (lot.court) s.court = [Math.max(4.5, w - 7.5 - rng() * 2), Math.max(4.5, d - 7.5 - rng() * 2)];
    const halfW = w / 2;
    const halfD = d / 2;
    const side = rng() < 0.5 ? -1 : 1;
    if (!s.court && rng() < 0.55 && w > 6 && d > 7) {
      const uw = Math.min(w * 0.5, 3 + rng() * 2.5);
      const ud = Math.min(d * 0.45, 2.8 + rng() * 2);
      s.up = [side * (halfW - uw / 2 - 0.4), -halfD + ud / 2 + 0.4, uw, ud, 2.4 + rng() * 0.4];
    }
    if (rng() < style.wind) {
      const base = s.up && rng() < 0.5 ? s.up[4] : 0;
      const x = base ? s.up[0] : -side * (halfW - 1.4);
      const z = base ? s.up[1] : s.court ? -halfD + 1.6 : halfD * (rng() - 0.5);
      s.wind = [x, z, base];
      s.windH = WIND_TOWER_HEIGHT + rng() * 1.6;
    }
    if (rng() < style.dome) {
      const r = Math.min(2.6 + rng() * 1.6, (s.court ? (d - s.court[1]) / 2 : Math.min(w, d) * 0.45) - 0.4);
      if (r > 1.6) {
        const z = s.court ? halfD - (d - s.court[1]) / 4 : 0;
        const x = s.court ? 0 : s.up ? -s.up[0] : 0;
        if (!s.wind || Math.hypot(s.wind[0] - x, s.wind[1] - z) > r + 2) s.dome = [x, z, r, 0.15];
      }
    }
    return s;
  }

  function dressFrontage(s, frontage, opensOnMarket = false) {
    if (!frontage) return;
    const { w, d, n } = s;
    const storey = s.h / n;
    if (frontage === 'tower') {
      s.n = Math.max(n, w < 8 ? 4 : 3);
      s.screens = 0.78;
      s.crenel = false;
    } else if (frontage === 'pavilion') {
      s.n = Math.min(n, 2);
      if (!s.court && w > 7 && s.up) {
        s.up = s.wind = null;
        s.dome = [0, 0, Math.min(w, d) * 0.37, 0.1];
      }
    } else {
      s.wind = s.dome = null;
      s.crenel = false;
      if (frontage === 'terrace') {
        s.n = Math.min(n, 3);
        s.screens = 0.82;
        s.shop = false;
        if (!s.court) s.up = [0, -d * 0.18, w * 0.76, d * 0.5, 2.9];
      } else if (frontage === 'loft') {
        s.n = Math.min(n, 2);
        s.shop = false;
        s.loadingBay = true;
        if (!s.court) s.up = [0, 0, Math.min(w - 0.8, Math.max(3.4, w * 0.46)), d * 0.76, 2.65];
      } else if (frontage === 'yard') {
        s.n = Math.min(n, s.court || w < 6.5 ? 2 : 1);
        s.shop = false;
        if (s.up) s.up = [0, -d * 0.25, w * 0.62, d * 0.36, 2.4];
      } else if (frontage === 'bazaar') {
        s.n = Math.min(n, 2);
        s.shop = opensOnMarket;
        if (!s.court) {
          s.up = null;
          const canvas = common.marketShade;
          s.shade = { z: d * 0.12, w: w * 0.86, d: d * 0.58, col: color(canvas[s.doorK % canvas.length]) };
        }
      }
    }
    s.h = storey * s.n;
  }

  // Uses the house's own seed so changing roof treatment never shifts the town's main random stream.
  function dressRoof(s, roofs) {
    if (!roofs || !s.up || s.court || s.wind || s.dome || s.shade) return;
    const rng = mulberry32(s.seed);
    const choice = rng();
    if (choice >= roofs.drying + roofs.gallery) return;
    const side = s.stair === 2 ? -1 : s.stair === 3 ? 1 : rng() < 0.5 ? -1 : 1;
    const w = Math.min(s.w - 2.2, 3.8 + rng() * 2.4);
    const d = Math.min(s.d - 2, 2.9 + rng() * 1.5);
    const x = side * ((s.w - w) / 2 - 0.65);
    const z = -(s.d - d) / 2 + 0.7 + rng() * 0.45;
    if (choice < roofs.drying) {
      s.shade = { x, z, w, d, col: color(pick(rng, roofs.canvas)) };
    } else {
      s.gallery = { x, z, w, d, h: 2.35 + rng() * 0.45, cap: color(pick(rng, roofs.capping)) };
    }
    s.up = null;
  }

  function covers(lot, specs) {
    return lot.around.map(([code, other], k) =>
      k === 1 && lot.blankBack
        ? specs[lot.index].h + 0.4
        : code === HOUSE && other >= 0 && specs[other] && !specs[other].cap
          ? Math.min(specs[other].h, specs[lot.index].h) + 0.4
          : 0,
    );
  }

  // The far version of a pitched house: its walls to the eaves, and its gabled roof with the gable ends in the walls' colour,
  // its hipped roof, or its dome; a chimney stack where it has one; a round house's drum under its dome or cone. A square tower (the house kit's `tower`: a body four
  // fifths of its footprint, three metres taller, under a pyramid roof) for a hold placed with `placeHouse`, and a round tower
  // (the house kit's `round`) for a spec of that form, its drum dressed as the near tower's windows.
  function farPitched(town, s, x, y, z, rot) {
    const base = y - 1.8 - (s.found || 0);
    if (s.form === 'tower') {
      const tw = s.w * TOWER_SHARE;
      const td = s.d * TOWER_SHARE;
      const top = y + s.h + TOWER_LIFT;
      return [
        town.add('box', x, base, z, tw, top - base, td, rot, s.col, 0, 0, 0, dressOf(s, 0, y - base)),
        town.add('pyr', x, top, z, tw + HIP_OVERHANG, s.rise, td + HIP_OVERHANG, rot, s.rc),
      ];
    }
    if (s.form === 'round') {
      // a round tower (the house kit's): its drum of sixteen facets, dressed as the windows its near build turns round it, under
      // its cone
      const across = s.w * 2 * ROUND_TOWER.radius,
        top = y + s.h + ROUND_TOWER.lift;
      return [
        town.add('cyl16', x, base, z, across, top - base, across, rot, dim(s.col, 0.86), 0, 0, 0, dressOf(s, 0, y - base)),
        town.add('cone', x, top, z, across + HIP_OVERHANG, s.rise, across + HIP_OVERHANG, rot, s.rc),
      ];
    }
    if (s.cap) {
      const r2 = s.r * 2;
      return [
        town.add('cyl', x, base, z, r2, s.h + 1.8 + (s.found || 0), r2, rot, s.col),
        s.cap === 'dome'
          ? town.add('dome', x, y + s.h, z, r2, r2 * 0.9, r2, rot, s.rc)
          : town.add('cone', x, y + s.h, z, r2 + HIP_OVERHANG, s.rise, r2 + HIP_OVERHANG, rot, s.rc),
      ];
    }
    const ids = [town.add('box', x, base, z, s.w, s.h + 1.8 + (s.found || 0), s.d, rot, s.col, 0, 0, 0, dressOf(s, 0, y - base))];
    if (s.form === 'flat') return ids; // a flat-roofed house standing among pitched ones (a row of shops): its walls are all of it far
    if (s.form === 'dome') {
      const r = Math.min(s.w, s.d) * 0.46;
      ids.push(town.add('dome', x, y + s.h, z, r * 2, r * 2, r * 2, rot, s.rc));
    } else if (s.form === 'hip' || s.form === 'shack') {
      ids.push(town.add('pyr', x, y + s.h, z, s.w + HIP_OVERHANG, s.rise, s.d + HIP_OVERHANG, rot, s.rc));
    } else {
      const ry = s.turn ? rot + Math.PI / 2 : rot;
      const span = s.turn ? s.d : s.w;
      const len = s.turn ? s.w : s.d;
      ids.push(
        town.add('eaves', x, y + s.h, z, span + EAVES_OVERHANG, s.rise, len + EAVES_OVERHANG, ry, s.rc),
        town.add('gable', x, y + s.h, z, span, s.rise - 0.05, len, ry, s.col),
      );
    }
    if (s.chim) {
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      const [lx, lz] = s.chimAt;
      const stack = [s.col[0] * 0.62, s.col[1] * 0.58, s.col[2] * 0.55];
      ids.push(
        town.add('box', x + lx * c + lz * sn, y + s.h - 0.3, z - lx * sn + lz * c, CHIMNEY_WIDTH, s.rise + 1.2, CHIMNEY_WIDTH, rot, stack),
      );
    }
    return ids;
  }

  function farHouse(town, s, x, y, z, rot) {
    if (s.pitched) return farPitched(town, s, x, y, z, rot);
    const ids = [];
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const at = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
    const base = y - 1.8 - (s.found || 0);
    const tall = s.h + PARAPET + 1.8 + (s.found || 0);
    const body = s.bare > 0.5 ? s.brick : s.col;
    if (s.court) {
      const [cw, cd] = s.court;
      const fw = (s.d - cd) / 2;
      const sw = (s.w - cw) / 2;
      for (const sg of [-1, 1]) {
        const [fx, fz] = at(0, (sg * (s.d - fw)) / 2);
        const [wx, wz] = at((sg * (s.w - sw)) / 2, 0);
        ids.push(town.add('box', fx, base, fz, s.w, tall, fw, rot, body, 0, 0, 0, dressOf(s, sg > 0 ? 0 : 1, y - base))); // front, back
        ids.push(town.add('box', wx, base, wz, sw, tall, cd, rot, body, 0, 0, 0, dressOf(s, sg > 0 ? 2 : 3, y - base))); // +x, -x
      }
    } else ids.push(town.add('box', x, base, z, s.w, tall, s.d, rot, body, 0, 0, 0, dressOf(s, 0, y - base)));
    if (s.up) {
      const [ux, uz, uw, ud, uh] = s.up;
      const [px, pz] = at(ux, uz);
      ids.push(town.add('box', px, y + s.h, pz, uw, uh + ROOF_ROOM.parapet, ud, rot, s.col, 0, 0, 0, dressOf(s, ROOF_ROOM.part, 0)));
    }
    if (s.shade) {
      const [px, pz] = at(s.shade.x ?? 0, s.shade.z);
      ids.push(town.add('box', px, y + s.h + 2.4, pz, s.shade.w, 0.16, s.shade.d, rot, s.shade.col));
    }
    if (s.gallery) {
      galleryParts(s.gallery, s.col, (lx, by, lz, w, h, d, col) => {
        const [px, pz] = at(lx, lz);
        ids.push(town.add('box', px, y + s.h + by, pz, w, h, d, rot, col));
      });
    }
    if (s.wind) {
      const [wx, wz, wb] = s.wind;
      const [px, pz] = at(wx, wz);
      ids.push(town.add('box', px, y + s.h + wb, pz, 1.9, (s.windH ?? WIND_TOWER_HEIGHT) + 0.4, 1.9, rot, s.col));
    }
    if (s.dome) {
      const [dx, dz, r, db, ownDrum = 0.75] = s.dome;
      // a built dome (a town's `domeLook`) stands far on the drum and at the rise its near build has
      const form = s.domeLook ? builtDomeForm(s.domeLook, r, ownDrum) : null,
        drum = form ? form.drum : ownDrum,
        rise = form ? form.rise : 1;
      const [px, pz] = at(dx, dz);
      ids.push(
        town.add('cyl', px, y + s.h + db, pz, r * 2.1, drum + 0.15, r * 2.1, rot, s.col),
        town.add('dome', px, y + s.h + db + drum + 0.12, pz, r * 2, r * 2 * rise, r * 2, rot, s.rc),
      );
    }
    return ids;
  }

  function raiseHouse(K, town, quarter, s) {
    if (s.dome && K.domeLook) s.domeLook ??= K.domeLook; // its roof dome a built dome, in its town's look unless it has its own
    quarter.add(s, farHouse(town, s, s.x, s.y, s.z, s.rot));
    const half = s.cap ? s.r : null; // a round house's drum: its square half-size (the colliders are boxes)
    addBox(K.sp, s.x, s.z, half ?? s.w / 2, half ?? s.d / 2, s.rot);
  }

  function standingHouse(rng, o, x, y, z, rot) {
    const style = styleOf(o.district ?? defaultDistrict);
    return {
      style: style.style,
      form,
      col: color(pick(rng, style.render), 0.04, rng),
      brick: color(pick(rng, style.brick ?? common.brick), 0.06, rng),
      fired: style.fired,
      rc: color(pick(rng, style.domes ?? common.domes), 0.05, rng),
      bare: rng() * style.bare,
      screens: style.screens,
      buttress: style.buttress,
      crenel: rng() < style.crenel,
      awning: style.awning,
      shop: false,
      litP: style.lit,
      doorK: (rng() * 4) | 0,
      stair: -1,
      x,
      y,
      z,
      rot,
      party: [0, 0, 0],
      found: 1.4,
      seed: (rng() * 1e9) | 0,
      ...o,
      h: o.n * STOREY * (o.tall ?? 1),
    };
  }

  function placeHouse(K, rng, u, v, o) {
    const [x, z] = K.f.world(u, v);
    const spec = standingHouse(rng, o, x, K.Y(u, v), z, K.f.yaw);
    dressFrontage(spec, o.frontage);
    raiseHouse(K, K.town, K.quarter, spec);
  }

  function raiseHouses(K, rng, lots, town, quarter) {
    const specs = lots.map((lot, i) => {
      lot.index = i;
      const s = shapeHouse(lot, rng);
      if (!s.pitched) dressFrontage(s, lot.frontage, lot.faces === 'souk' || lot.faces === 'street');
      return s;
    });
    const houses = [];
    const courts = [];
    lots.forEach((lot, i) => {
      const s = specs[i];
      const style = styleOf(lot.district);
      // Always advance the random stream for seed and stair choice even when a lot stays open.
      s.seed = (rng() * 1e9) | 0;
      const addStair = s.stair < 0 && !s.court && rng() < style.stair;
      if (lot.open) return;
      const [x, z] = K.f.world(lot.u, lot.v);
      const front = K.Y(lot.u + lot.du * (lot.d / 2), lot.v + lot.dv * (lot.d / 2));
      const low = Math.min(
        ...[-1, 1].flatMap(a =>
          [-1, 1].map(b =>
            K.G(lot.u - lot.dv * a * (lot.w / 2) + lot.du * b * (lot.d / 2), lot.v + lot.du * a * (lot.w / 2) + lot.dv * b * (lot.d / 2)),
          ),
        ),
      );
      const dir = K.f.world(lot.u + lot.du, lot.v + lot.dv);
      const rot = Math.atan2(dir[0] - x, dir[1] - z);
      const [, cover1, cover2, cover3] = covers(lot, specs);
      Object.assign(s, {
        x,
        y: front,
        z,
        rot,
        party: [cover1, cover2, cover3],
        found: Math.max(0, front - low) + 0.3,
      });
      if (addStair) s.stair = !cover2 ? 2 : !cover3 ? 3 : -1;
      houses.push(s);
      dressRoof(s, style.roofs);
      if (style.burned) burnHouse(s, style.burned);
      raiseHouse(K, town, quarter, s);
      if (s.court) courts.push({ u: lot.u, v: lot.v, y: front, w: s.court[0], d: s.court[1], rot, rich: style.rich });
    });
    return { houses, courts };
  }

  return { shapeHouse, dressFrontage, dressRoof, covers, farHouse, raiseHouse, placeHouse, standingHouse, raiseHouses };
}
