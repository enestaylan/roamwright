/**
 * Planned-town house-spec synthesis and far-block assembly: turns surveyed town lots into full house specifications
 * (storeys, render, brick, domes, wind towers, roof rooms, drying shades, sleeping galleries, frontage profiles,
 * party-wall heights, outside stairs and foundation depths), emits matching distant instanced blocks, registers box
 * colliders, and supports standalone placed houses. A district is a dry land's flat-roofed courtyard quarter, or, where
 * its style names `pitched`, a wet land's quarter of gabled and hipped houses under tile or slate. Worker-safe.
 *
 * ```js
 * const houses = createTownHouses({ houseKit: createHouseKit({ shapes: createUnitShapes() }) });
 * const spec = houses.shapeHouse({ w: 10, d: 12, faces: 'street', district: 'default' }, mulberry32(9)); // for the house kit's `genHouse`
 * ```
 *
 * @level place
 * @need whole houses for the plots of a town: storeys, colours, domes and roof rooms
 * @module
 */

import { mulberry32, pickR as defaultPick } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { C as defaultColor } from '../builder/primitives.js';
import { galleryParts as defaultGalleryParts, WIND_TOWER_HEIGHT } from './house-kit-courtyard-roof.js';
import { HOUSE } from './town-plan.js';
import { farPitched, NO_KIT, PITCHED_DEFAULTS } from './town-pitched.js';
import { burnHouse } from './town-burned.js';
import { builtDomeForm } from './house-kit-dome.js';
import { TOWN_HOUSE_METRICS } from './house-kit-frame.js';
import { ROOF_ROOM } from './window-dress.js';

const STOREY = TOWN_HOUSE_METRICS.storey; // nominal storey height in metres
const PARAPET = TOWN_HOUSE_METRICS.parapet; // rooftop parapet height in metres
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
 * with `pitched` (an object, {@link geometry/towns/town-pitched!PITCHED_DEFAULTS | PITCHED_DEFAULTS} filling what it leaves out) lays gabled and hipped houses of the house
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
 * @param {object} [options.houseKit] - The house kit (`createHouseKit`) that builds these houses near: their far walls show the windows it
 * lays, and a kind of the world's own stands far and is solid as it is built. None, the facade's own grid of windows.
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
  houseKit = NO_KIT,
} = {}) {
  const { farDress: dressOf, farShape, footprint } = houseKit;
  function styleOf(id) {
    return styles[id] ?? styles[defaultDistrict] ?? DEFAULT_STYLES.default;
  }

  // A gabled, hipped or domed house of a pitched district, its far version and near build agreeing on every choice.
  function shapePitched(lot, style, rng) {
    const pitched = { ...PITCHED_DEFAULTS, ...style.pitched };
    const { w: width, d: depth } = lot;
    const [n0, n1] = style.storeys;
    const street = lot.faces === 'street';
    let n = n0 + ((rng() * (n1 - n0 + 1)) | 0);
    if (street && rng() < 0.3) n = Math.min(n1, n + 1);
    const choice = rng();
    const side = Math.min(width, depth);
    const flatTo = pitched.dome + pitched.flat;
    const roundTo = flatTo + pitched.round;
    const form =
      choice < pitched.dome && side > pitched.domeOver
        ? 'dome'
        : choice >= pitched.dome && choice < flatTo
          ? 'flat'
          : choice >= flatTo && choice < roundTo && side >= ROUND_MIN
            ? 'roundhouse'
            : choice < roundTo + pitched.hip || side > pitched.hipOver
              ? 'hip'
              : 'gable';
    if (form === 'roundhouse') n = Math.min(n, 2);
    const cap = form === 'roundhouse' ? (rng() < pitched.roundDome ? 'dome' : 'cone') : undefined; // drawn on round lots only
    const domed = form === 'dome' || cap === 'dome';
    const stone =
      pitched.stoneDome > 0 &&
      (form === 'dome' ? choice < pitched.dome * pitched.stoneDome : cap === 'dome' && choice - flatTo < pitched.round * pitched.stoneDome);
    const domes = style.domes ?? common.domes;
    const turn = form === 'gable' && rng() < pitched.turn;
    const span = turn ? depth : width;
    const rubble = n <= 2 && rng() < pitched.rubble;
    const spec = {
      w: width,
      d: depth,
      n,
      h: n * STOREY * (0.95 + rng() * 0.1),
      style: style.style,
      form,
      pitched: true,
      turn,
      rise: (form === 'hip' ? 2.6 + rng() * 1.4 : clamp(span * (0.42 + rng() * 0.22), 1.9, 5.2)) * pitched.pitch,
      col: color(pick(rng, rubble ? pitched.rubbleWalls : style.render), 0.05, rng),
      rc: color(pick(rng, domed ? (stone ? (style.stoneDomes ?? domes) : domes) : pitched.roofs), 0.08, rng),
      rubble,
      timber: !rubble && n > 1 && rng() < pitched.timber,
      shop: street && rng() < style.shops,
      litP: style.lit,
      doorK: (rng() * 4) | 0,
      stair: -1,
    };
    if (cap) Object.assign(spec, { cap, r: side * ROUND_SHARE });
    if (stone) spec.domeStone = true;
    if (form === 'gable' && rng() < pitched.chimney) {
      // a stack on a party wall, or part-way along the ridge
      const onParty = rng() < 0.6;
      const end = rng() < 0.5 ? -1 : 1;
      const along = (rng() < 0.5 ? -1 : 1) * (0.1 + rng() * 0.16);
      spec.chim = true;
      spec.chimAt = turn
        ? [onParty ? end * (width / 2 - 0.55) : (rng() - 0.5) * 0.6 * width, along * depth]
        : [onParty ? end * (width / 2 - 0.5) : along * width, (rng() - 0.5) * 0.6 * depth];
    }
    return spec;
  }

  function shapeHouse(lot, rng) {
    const style = styleOf(lot.district);
    if (style.pitched) return shapePitched(lot, style, rng);
    const { w: width, d: depth } = lot;
    const [n0, n1] = style.storeys;
    const street = lot.faces === 'street';
    let n = n0 + ((rng() * (n1 - n0 + 1)) | 0);
    if (street && rng() < 0.4) n = Math.min(n1 + 1, n + 1);
    if (lot.court) n = Math.max(2, n);
    const spec = {
      w: width,
      d: depth,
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
    if (lot.court) spec.court = [Math.max(4.5, width - 7.5 - rng() * 2), Math.max(4.5, depth - 7.5 - rng() * 2)];
    const halfW = width / 2;
    const halfD = depth / 2;
    const side = rng() < 0.5 ? -1 : 1;
    if (!spec.court && rng() < 0.55 && width > 6 && depth > 7) {
      const uw = Math.min(width * 0.5, 3 + rng() * 2.5);
      const ud = Math.min(depth * 0.45, 2.8 + rng() * 2);
      spec.up = [side * (halfW - uw / 2 - 0.4), -halfD + ud / 2 + 0.4, uw, ud, 2.4 + rng() * 0.4];
    }
    if (rng() < style.wind) {
      const base = spec.up && rng() < 0.5 ? spec.up[4] : 0;
      const x = base ? spec.up[0] : -side * (halfW - 1.4);
      const z = base ? spec.up[1] : spec.court ? -halfD + 1.6 : halfD * (rng() - 0.5);
      spec.wind = [x, z, base];
      spec.windH = WIND_TOWER_HEIGHT + rng() * 1.6;
    }
    if (rng() < style.dome) {
      const r = Math.min(2.6 + rng() * 1.6, (spec.court ? (depth - spec.court[1]) / 2 : Math.min(width, depth) * 0.45) - 0.4);
      if (r > 1.6) {
        const z = spec.court ? halfD - (depth - spec.court[1]) / 4 : 0;
        const x = spec.court ? 0 : spec.up ? -spec.up[0] : 0;
        if (!spec.wind || Math.hypot(spec.wind[0] - x, spec.wind[1] - z) > r + 2) spec.dome = [x, z, r, 0.15];
      }
    }
    return spec;
  }

  function dressFrontage(spec, frontage, opensOnMarket = false) {
    if (!frontage) return;
    const { w: width, d: depth, n } = spec;
    const storey = spec.h / n;
    if (frontage === 'tower') {
      spec.n = Math.max(n, width < 8 ? 4 : 3);
      spec.screens = 0.78;
      spec.crenel = false;
    } else if (frontage === 'pavilion') {
      spec.n = Math.min(n, 2);
      if (!spec.court && width > 7 && spec.up) {
        spec.up = spec.wind = null;
        spec.dome = [0, 0, Math.min(width, depth) * 0.37, 0.1];
      }
    } else {
      spec.wind = spec.dome = null;
      spec.crenel = false;
      if (frontage === 'terrace') {
        spec.n = Math.min(n, 3);
        spec.screens = 0.82;
        spec.shop = false;
        if (!spec.court) spec.up = [0, -depth * 0.18, width * 0.76, depth * 0.5, 2.9];
      } else if (frontage === 'loft') {
        spec.n = Math.min(n, 2);
        spec.shop = false;
        spec.loadingBay = true;
        if (!spec.court) spec.up = [0, 0, Math.min(width - 0.8, Math.max(3.4, width * 0.46)), depth * 0.76, 2.65];
      } else if (frontage === 'yard') {
        spec.n = Math.min(n, spec.court || width < 6.5 ? 2 : 1);
        spec.shop = false;
        if (spec.up) spec.up = [0, -depth * 0.25, width * 0.62, depth * 0.36, 2.4];
      } else if (frontage === 'bazaar') {
        spec.n = Math.min(n, 2);
        spec.shop = opensOnMarket;
        if (!spec.court) {
          spec.up = null;
          const canvas = common.marketShade;
          spec.shade = { z: depth * 0.12, w: width * 0.86, d: depth * 0.58, col: color(canvas[spec.doorK % canvas.length]) };
        }
      }
    }
    spec.h = storey * spec.n;
  }

  // Uses the house's own seed so changing roof treatment never shifts the town's main random stream.
  function dressRoof(spec, roofs) {
    if (!roofs || !spec.up || spec.court || spec.wind || spec.dome || spec.shade) return;
    const rng = mulberry32(spec.seed);
    const choice = rng();
    if (choice >= roofs.drying + roofs.gallery) return;
    const side = spec.stair === 2 ? -1 : spec.stair === 3 ? 1 : rng() < 0.5 ? -1 : 1;
    const w = Math.min(spec.w - 2.2, 3.8 + rng() * 2.4);
    const d = Math.min(spec.d - 2, 2.9 + rng() * 1.5);
    const x = side * ((spec.w - w) / 2 - 0.65);
    const z = -(spec.d - d) / 2 + 0.7 + rng() * 0.45;
    if (choice < roofs.drying) {
      spec.shade = { x, z, w, d, col: color(pick(rng, roofs.canvas)) };
    } else {
      spec.gallery = { x, z, w, d, h: 2.35 + rng() * 0.45, cap: color(pick(rng, roofs.capping)) };
    }
    spec.up = null;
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

  function farHouse(town, spec, x, y, z, rot) {
    if (spec.pitched) return farPitched(town, spec, { x, y, z, rot }, houseKit);
    const own = farShape(town, spec, { x, y, z, rot });
    if (own) return own;
    const ids = [];
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const at = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
    const base = y - 1.8 - (spec.found || 0);
    const tall = spec.h + PARAPET + 1.8 + (spec.found || 0);
    const body = spec.bare > 0.5 ? spec.brick : spec.col;
    if (spec.court) {
      const [cw, cd] = spec.court;
      const fw = (spec.d - cd) / 2;
      const sw = (spec.w - cw) / 2;
      for (const sg of [-1, 1]) {
        const [fx, fz] = at(0, (sg * (spec.d - fw)) / 2);
        const [wx, wz] = at((sg * (spec.w - sw)) / 2, 0);
        ids.push(town.add('box', fx, base, fz, spec.w, tall, fw, rot, body, 0, 0, 0, dressOf(spec, sg > 0 ? 0 : 1, y - base))); // front, back
        ids.push(town.add('box', wx, base, wz, sw, tall, cd, rot, body, 0, 0, 0, dressOf(spec, sg > 0 ? 2 : 3, y - base))); // +x, -x
      }
    } else ids.push(town.add('box', x, base, z, spec.w, tall, spec.d, rot, body, 0, 0, 0, dressOf(spec, 0, y - base)));
    if (spec.up) {
      const [ux, uz, uw, ud, uh] = spec.up;
      const [px, pz] = at(ux, uz);
      ids.push(
        town.add('box', px, y + spec.h, pz, uw, uh + ROOF_ROOM.parapet, ud, rot, spec.col, 0, 0, 0, dressOf(spec, ROOF_ROOM.part, 0)),
      );
    }
    if (spec.shade) {
      const [px, pz] = at(spec.shade.x ?? 0, spec.shade.z);
      ids.push(town.add('box', px, y + spec.h + 2.4, pz, spec.shade.w, 0.16, spec.shade.d, rot, spec.shade.col));
    }
    if (spec.gallery) {
      galleryParts(spec.gallery, spec.col, (lx, by, lz, w, h, d, col) => {
        const [px, pz] = at(lx, lz);
        ids.push(town.add('box', px, y + spec.h + by, pz, w, h, d, rot, col));
      });
    }
    if (spec.wind) {
      const [wx, wz, wb] = spec.wind;
      const [px, pz] = at(wx, wz);
      ids.push(town.add('box', px, y + spec.h + wb, pz, 1.9, (spec.windH ?? WIND_TOWER_HEIGHT) + 0.4, 1.9, rot, spec.col));
    }
    if (spec.dome) {
      const [dx, dz, r, db, ownDrum = 0.75] = spec.dome;
      // a built dome (a town's `domeLook`) stands far on the drum and at the rise its near build has
      const form = spec.domeLook ? builtDomeForm(spec.domeLook, r, ownDrum) : null,
        drum = form ? form.drum : ownDrum,
        rise = form ? form.rise : 1;
      const [px, pz] = at(dx, dz);
      ids.push(
        town.add('cyl', px, y + spec.h + db, pz, r * 2.1, drum + 0.15, r * 2.1, rot, spec.col),
        town.add('dome', px, y + spec.h + db + drum + 0.12, pz, r * 2, r * 2 * rise, r * 2, rot, spec.rc),
      );
    }
    return ids;
  }

  function raiseHouse(K, town, quarter, s) {
    if (s.dome && K.domeLook) s.domeLook ??= K.domeLook; // its roof dome a built dome, in its town's look unless it has its own
    quarter.add(s, farHouse(town, s, s.x, s.y, s.z, s.rot));
    const { wide, deep } = footprint(s); // the colliders are boxes, round a drum too
    addBox(K.sp, s.x, s.z, wide / 2, deep / 2, s.rot);
  }

  function standingHouse(rng, options, x, y, z, rot) {
    const style = styleOf(options.district ?? defaultDistrict);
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
      ...options,
      h: options.n * STOREY * (options.tall ?? 1),
    };
  }

  function placeHouse(K, rng, u, v, o) {
    const [x, z] = K.f.world(u, v);
    const spec = standingHouse(rng, o, x, K.Y(u, v), z, K.f.yaw);
    dressFrontage(spec, o.frontage);
    raiseHouse(K, K.town, K.quarter, spec);
  }

  function raiseHouses(kit, rng, lots, town, quarter) {
    const specs = lots.map((lot, i) => {
      lot.index = i;
      const s = shapeHouse(lot, rng);
      if (!s.pitched) dressFrontage(s, lot.frontage, lot.faces === 'souk' || lot.faces === 'street');
      return s;
    });
    const houses = [];
    const courts = [];
    lots.forEach((lot, i) => {
      const spec = specs[i];
      const style = styleOf(lot.district);
      // Always advance the random stream for seed and stair choice even when a lot stays open.
      spec.seed = (rng() * 1e9) | 0;
      const addStair = spec.stair < 0 && !spec.court && rng() < style.stair;
      if (lot.open) return;
      const [x, z] = kit.f.world(lot.u, lot.v);
      const front = kit.Y(lot.u + lot.du * (lot.d / 2), lot.v + lot.dv * (lot.d / 2));
      const low = Math.min(
        ...[-1, 1].flatMap(a =>
          [-1, 1].map(b =>
            kit.G(lot.u - lot.dv * a * (lot.w / 2) + lot.du * b * (lot.d / 2), lot.v + lot.du * a * (lot.w / 2) + lot.dv * b * (lot.d / 2)),
          ),
        ),
      );
      const dir = kit.f.world(lot.u + lot.du, lot.v + lot.dv);
      const rot = Math.atan2(dir[0] - x, dir[1] - z);
      const [, cover1, cover2, cover3] = covers(lot, specs);
      Object.assign(spec, {
        x,
        y: front,
        z,
        rot,
        party: [cover1, cover2, cover3],
        found: Math.max(0, front - low) + 0.3,
      });
      if (addStair) spec.stair = !cover2 ? 2 : !cover3 ? 3 : -1;
      houses.push(spec);
      dressRoof(spec, style.roofs);
      if (style.burned) burnHouse(spec, style.burned);
      raiseHouse(kit, town, quarter, spec);
      if (spec.court) courts.push({ u: lot.u, v: lot.v, y: front, w: spec.court[0], d: spec.court[1], rot, rich: style.rich });
    });
    return { houses, courts };
  }

  return { shapeHouse, dressFrontage, dressRoof, covers, farHouse, raiseHouse, placeHouse, standingHouse, raiseHouses };
}
