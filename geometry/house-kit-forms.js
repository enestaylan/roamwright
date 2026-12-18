// The forms of a house kit's buildings: the gabled house, the hipped and corniced bodies, the flat-roofed house, the round
// and square towers, the low round house, the domed building and the ruin. Worker-safe.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { clamp, TAU } from '../math/scalar.js';
import { C, TRS } from './primitives.js';
import { facePut, ROUND_TOWER, TOWN_HOUSE_METRICS } from './house-kit-frame.js';
import { kitSoot } from './house-kit-marks.js';
import { createLonghouseForm } from './house-kit-longhouse.js';
import { createRoundHouseForm } from './house-kit-round-house.js';
import { DRUM_WINDOW_LIGHT } from './window-dress.js';

/**
 * A round tower's drum.
 * @param {object} s - The house's spec.
 * @returns {{ r: number, h: number, n: number }} Its radius and height in metres, and its storeys.
 */
export const roundTower = s => {
  const h = s.h + ROUND_TOWER.lift;
  return { r: s.w * ROUND_TOWER.radius, h, n: Math.max(ROUND_TOWER.leastStoreys, Math.round(h / ROUND_TOWER.storey)) };
};
/**
 * A round tower's openings, drawn from its house's stream as its near build lays them: the facet its lowest ring of windows
 * starts from, its door's colour and whether it has a canopy, and for each storey's four windows (a storey at a time) whether
 * it stands and its light (window-dress.js's DRUM_WINDOW_LIGHT). Its far version draws the same plan from a stream of its
 * own (house-kit.js's farDress), so it shows the windows the near tower builds; both read it here, so neither can drift from
 * the other's draws.
 * @param {object} house - The house's values (house-kit.js's houseOf): its stream `R`, its style, its share of lit windows.
 * @param {number} n - The tower's storeys.
 * @returns {{ first: number, door: { colour: number[], canopy: boolean }, lights: number[] }} `first`, the facet 0..15;
 *   `lights`, `n * 4` numbers.
 */
export function roundTowerOpenings(house, n) {
  const rand = house.R,
    lights = [],
    first = (rand() * ROUND_TOWER.facets) | 0,
    door = { colour: C(house.st.door, 0.2, rand), canopy: rand() < 0.3 };
  for (let i = 0; i < n; i++)
    for (let q = 0; q < 4; q++) {
      // the door takes the first place on the ground storey; each of that storey's other windows stands by half
      if (i === 0 && (q === 0 || rand() >= 0.5)) lights.push(DRUM_WINDOW_LIGHT.none);
      else
        lights.push(
          rand() < house.litP
            ? DRUM_WINDOW_LIGHT.dark + 1 + ((rand() * ROUND_TOWER.lights) | 0) // three lamplights, as its two bits in the far dressing hold
            : DRUM_WINDOW_LIGHT.dark,
        );
    }
  return { first, door, lights };
}
/**
 * The house kit's built-in forms, bound to its parts. Each is called as form(kit, house, spec, bodyOptions), where `house`
 * holds the house's values (its random stream `R`, its style `st`, its colours) and `spec` is the house's spec.
 * @param {object} o
 * @param {object} o.U - The unit shapes.
 * @param {Function} o.kitPush - The kit frame's push.
 * @param {Function} o.kitPop - The kit frame's pop.
 * @param {object} o.palette - The house palette.
 * @param {object} o.openings - The kit's openings (`createHouseKitOpenings`).
 * @param {object} o.roofs - The kit's roofs (`createHouseKitRoofs`).
 * @param {Function} o.kitBody - The kit's body (`createHouseKitBody`).
 * @param {object} o.domes - The kit's domes (`createKitDome`): a built dome where a style gives `dome`.
 * @returns {object} The forms by name: `gable` (the default: a body under a pitched roof, its ridge across the front unless
 * `turn`; a style's `yardClutter` stacks logs and a barrel by it), `hip` (a pyramid roof and two chimneys), `body` (a corniced
 * body, its roof left to the caller), `flat` (a parapet, and a roof room with washing unless the style's roof is `bareRoof`),
 * `round` (a round stone tower), `roundhouse` (a low round house under a dome or cone: `house-kit-round-house.js`), `longhouse`
 * (a pitched timber-and-stone long hall with overhanging eaves and hanging slot: `house-kit-longhouse.js`), `shack`
 * (a single-storey woven-reed or wattle hut on a timber-banked sill under a layered reed-thatch hip roof, with no stone
 * masonry or chimneys), `tower` (a square tower with a corbelled parapet), `dome` (a domed building) and `ruin` (broken walls,
 * fallen beams and rubble: genHouse builds it for any spec whose `ruin` is under 1). A form whose walls are a kitBody says how
 * it lays it: its `bodyOf(spec, bodyOptions)` gives the body's `w`, `d`, `h` (metres) and kitBody options `o`, which the house
 * kit's far dressing reads (house-kit.js's farDress). A round tower's is read through its `drumOf(spec)`: the drum's radius,
 * height and storeys (the round tower above).
 */
export function createHouseKitForms({ U, kitPush, kitPop, palette, openings, roofs, kitBody, domes }) {
  const { windowLight: WARM, black: BLACK, cloths: CLOTHS } = palette,
    { kitBarrel, kitDoor, kitWindow } = openings,
    { kitChimney, kitFinial, kitGable } = roofs;
  function kitRound(kit, house, s) {
    const { r, h, n } = roundTower(s),
      sh = h / n,
      ap = r * Math.cos(Math.PI / ROUND_TOWER.facets),
      sc = dim(s.col, 0.86),
      plan = roundTowerOpenings(house, n);
    kit.stone.add(U.cyl16, house.plinth, TRS(0, -2.4, 0, r * 2 + 0.3, 3.1, r * 2 + 0.3));
    kit.stone.add(U.cyl16, sc, TRS(0, 0, 0, r * 2, h, r * 2));
    for (let i = 1; i < n; i++) kit.stone.add(U.cyl16, house.trim, TRS(0, i * sh - 0.1, 0, r * 2 + 0.16, 0.2, r * 2 + 0.16));
    kit.stone.add(U.cyl16, house.trim, TRS(0, h - 0.5, 0, r * 2 + 0.5, 0.5, r * 2 + 0.5));
    for (let i = 0; i < n; i++)
      for (let q = 0; q < 4; q++) {
        // a storey's windows a quarter turn apart, each odd storey's ring two facets on from the one below it
        const facet = (plan.first + q * (ROUND_TOWER.facets / 4) + (i % 2) * ROUND_TOWER.stagger) % ROUND_TOWER.facets;
        kitPush(0, 0, 0, ((facet + 0.5) * TAU) / ROUND_TOWER.facets);
        const put = facePut(0, 0, ap),
          light = plan.lights[i * 4 + q];
        if (i === 0 && q === 0) kitDoor(kit, house, put, 0, { w: 0.85, colour: plan.door.colour, canopy: plan.door.canopy });
        else if (light !== DRUM_WINDOW_LIGHT.none)
          kitWindow(kit, put, 0, i * sh + 1.0, Math.min(0.62, r * 0.3), Math.min(1.3, sh - 1.6), {
            frame: house.frame,
            lit: light === DRUM_WINDOW_LIGHT.dark ? null : WARM[light - DRUM_WINDOW_LIGHT.dark - 1],
            sill: house.trim,
            lintel: house.trim,
          });
        kitPop();
      }
    kit.wood.add(U.cyl16, house.tim, TRS(0, h, 0, r * 2 + 1.1, 0.12, r * 2 + 1.1));
    kit.roof.add(U.cone16, s.rc, TRS(0, h + 0.12, 0, r * 2 + 1.1, s.rise, r * 2 + 1.1));
    kitFinial(kit, h + s.rise);
  }
  kitRound.drumOf = roundTower;
  // A ruin: a plinth, four broken walls whose tops step down course by course, fallen beams and rubble round it.
  function kitRuin(kit, house, s) {
    const { R: rand } = house,
      w = s.w,
      d = s.d,
      h = s.h,
      th = 0.55,
      sc = s.col;
    kit.stone.box(0, -1.7, 0, w + 0.2, 1.85, d + 0.2, house.plinth);
    for (let f = 0; f < 4; f++) {
      const fw = f < 2 ? w : d - th * 2,
        ns = Math.max(2, Math.round(fw / 2.2)),
        sw = fw / ns,
        put = facePut(f, w / 2 - th, d / 2 - th);
      for (let k = 0; k < ns; k++) {
        // a broken wall gives way course by course: sound to some height, then stepping back toward one end, so its top rakes down in steps
        const hh = h * (0.35 + 0.65 * rand()) * (rand() < 0.15 ? 0.25 : 1),
          u = (k + 0.5 - ns / 2) * sw,
          c = dim(sc, 0.82 + rand() * 0.36),
          W0 = sw + 0.02;
        const hb = hh * (0.5 + 0.2 * rand()),
          side = (k + f) % 2 ? 1 : -1,
          cut = 0.45 + 0.45 * rand(),
          nC = Math.max(1, Math.round((hh - hb) / 0.38)),
          ch = (hh - hb) / nC;
        put(kit.stone, U.box, c, u, 0, th / 2, W0, hb, th);
        for (let j = 0; j < nC; j++) {
          const ww = clamp(W0 * (1 - (cut * (j + 1)) / nC) + (rand() - 0.5) * 0.35, 0.3, W0);
          put(
            kit.stone,
            U.box,
            dim(c, 0.92 + rand() * 0.14),
            u - (side * (W0 - ww)) / 2,
            hb + j * ch,
            th / 2 + (rand() - 0.5) * 0.05,
            ww,
            ch + 0.01,
            th,
          );
        }
        if (hb > 2.9 && rand() < 0.65) {
          const wh = Math.min(1.3, hb - 1.75);
          put(kit.cloth, U.quad, BLACK, u, 1.0, th + 0.02, 0.8, wh, 1);
          put(kit.stone, U.boxF, dim(c, 1.2), u, 0.86, th + 0.06, 1.1, 0.12, 0.14);
          kitSoot(kit, put, u, 1.0 + wh, 1.3, Math.min(1.8, hb - 1.0 - wh + 0.4), u * 0.37 + f * 0.21 + hh * 0.13, th);
        }
        if (rand() < 0.35) put(kit.stone, U.rock, c, u + side * W0 * 0.28, hb - 0.25, th / 2, 0.8, 0.55, th * 1.4);
      }
    }
    const nb = 2 + ((rand() * 3) | 0);
    for (let q = 0; q < nb; q++)
      kit.wood.add(
        U.box,
        C(0x1c1714, 0.25, rand),
        TRS(
          (rand() - 0.5) * w * 0.6,
          0.15,
          (rand() - 0.5) * d * 0.6,
          0.22,
          2.4 + rand() * Math.min(w, d) * 0.6,
          0.22,
          rand() * 6,
          0.5 + rand() * 0.9,
          (rand() - 0.5) * 0.8,
        ),
      );
    for (let q = 0; q < 6; q++)
      kit.stone.add(
        U.rock,
        dim(sc, 0.8 + rand() * 0.4),
        TRS(
          (rand() - 0.5) * (w + 2.5),
          -0.2,
          (rand() - 0.5) * (d + 2.5),
          0.6 + rand() * 1.3,
          0.4 + rand() * 0.8,
          0.6 + rand() * 1.3,
          rand() * 6,
          rand(),
          rand(),
        ),
      );
  }
  // A square tower: a plain body, a corbelled parapet, a pyramid roof and its finial. A spec's `skip` leaves out that share of
  // its windows on every face (a tower of few openings rather than rows of them).
  function kitTower(kit, house, s) {
    const { w: tw, d: td, h: th, o } = towerBody(s);
    kitBody(kit, house, tw, td, th, o);
    kit.stone.box(0, th - 0.8, 0, tw + 0.44, 0.8, td + 0.44, house.trim);
    const nk = Math.max(3, Math.round(tw / 0.9));
    for (let k = 0; k <= nk; k++)
      for (const sg of [-1, 1]) {
        kit.stone.box((k / nk - 0.5) * tw, th - 1.15, sg * (td / 2 + 0.1), 0.24, 0.36, 0.3, house.trim);
        kit.stone.box(sg * (tw / 2 + 0.1), th - 1.15, (k / nk - 0.5) * td, 0.3, 0.36, 0.24, house.trim);
      }
    kit.wood.box(0, th, 0, tw + 1.2, 0.12, td + 1.2, house.tim);
    kit.roof.add(U.pyr, s.rc, TRS(0, th + 0.12, 0, tw + 1.2, s.rise, td + 1.2));
    kitFinial(kit, th + s.rise);
  }

  // A square tower's body: four fifths of its footprint, three metres taller than the spec, plain, with few side windows.
  function towerBody(s) {
    const o = { plain: true, sideSkip: 0.15, skip: s.skip, n: s.n, party: s.party, found: s.found };
    const { towerShare, towerLift } = TOWN_HOUSE_METRICS;
    return { w: s.w * towerShare, d: s.d * towerShare, h: s.h + towerLift, o };
  }
  kitTower.bodyOf = towerBody;

  // A domed building: a plain body, a drum with windows, the dome and its finial. A style with a `dome` (BUILT_DOME's keys)
  // builds it as a built dome instead (house-kit-dome.js): its drum, gores of lead sheet (or stone, for a spec's `domeStone`)
  // and a lantern. Either way the dome is round, as wide as the shorter side allows and centred on the roof.
  function kitDomed(kit, house, s) {
    const { R: rand } = house;
    const { w, d, h } = s;
    kitBody(kit, house, w, d, h, domedBody(s).o);
    const m = Math.min(w, d) * 0.92;
    kit.stone.box(0, h - 0.05, 0, w + 0.4, 0.3, d + 0.4, house.trim);
    kit.wall.box(0, h + 0.25, 0, w - 0.3, 0.4, d - 0.3, s.col);
    if (house.st.dome || s.domeUnfinished) {
      domes.builtDome(kit, house, s, {
        r: m * 0.47,
        y: h + 0.45,
        look: house.st.dome ?? {},
        colour: s.rc,
        stone: !!s.domeStone,
        unfinished: s.domeUnfinished,
      });
      return;
    }
    kit.stone.add(U.cyl16, house.trim, TRS(0, h + 0.6, 0, m * 0.98, 1.0, m * 0.98));
    for (let q = 0; q < 8; q++) {
      kitPush(0, 0, 0, ((q * 2 + 0.5) * TAU) / 16);
      facePut(0, 0, m * 0.49 * Math.cos(Math.PI / 16))(
        kit.glass,
        U.quad,
        rand() < house.litP ? WARM[0] : BLACK,
        0,
        h + 0.8,
        0.03,
        m * 0.1,
        0.6,
        1,
      );
      kitPop();
    }
    kit.stone.add(U.cyl16, house.trim, TRS(0, h + 1.6, 0, m * 1.04, 0.14, m * 1.04));
    kit.cloth.add(U.dome16, s.rc, TRS(0, h + 1.74, 0, m, m, m));
    kitFinial(kit, h + 1.7 + m / 2, 1.2);
  }

  // A domed building's body: the spec's footprint and height, plain.
  function domedBody(s) {
    return { w: s.w, d: s.d, h: s.h, o: { plain: true, party: s.party, found: s.found } };
  }
  kitDomed.bodyOf = domedBody;
  // The body of a house whose walls are the spec's footprint and height, laid with the spec's own body options.
  const specBody = (s, opts) => ({ w: s.w, d: s.d, h: s.h, o: opts });

  // A body with a cornice, and for form hip (`roofed`) a pyramid roof with two chimneys.
  function kitHipped(kit, house, s, opts, roofed) {
    const { w, d, h } = s;
    const b = kitBody(kit, house, w, d, h, opts);
    kit.stone.box(0, h - 0.1, 0, b.hw * 2 + 0.5, 0.34, b.hd * 2 + 0.5, house.trim);
    if (roofed) {
      kit.roof.add(U.pyr, s.rc, TRS(0, h + 0.24, 0, b.hw * 2 + 1.1, s.rise, b.hd * 2 + 1.1));
      for (const sg of [-1, 1]) kitChimney(kit, house, sg * w * 0.28, 0, h + s.rise * 0.3, h + s.rise * 0.72 + 1.0);
    }
  }

  // A flat-roofed house: a parapet round the roof and, unless its style's roof is bare (a ruin's), a room on the roof, washing on a line and pots.
  function kitFlatRoofed(kit, house, s, opts) {
    const { R: rand, st } = house;
    const { w, d, h } = s;
    const b = kitBody(kit, house, w, d, h, opts),
      hw = b.hw,
      hd = b.hd;
    for (const sg of [1, -1]) {
      kit.wall.box(0, h, sg * (hd - 0.15), hw * 2, 0.8, 0.3, s.col);
      kit.wall.box(sg * (hw - 0.15), h, 0, 0.3, 0.8, hd * 2 - 0.6, s.col);
      kit.stone.box(0, h + 0.8, sg * (hd - 0.15), hw * 2 + 0.1, 0.1, 0.42, house.trim);
      kit.stone.box(sg * (hw - 0.15), h + 0.8, 0, 0.42, 0.1, hd * 2 + 0.1, house.trim);
    }
    if (!st.bareRoof) {
      const hx = (rand() < 0.5 ? -1 : 1) * hw * 0.42,
        hz = (rand() < 0.5 ? -1 : 1) * hd * 0.36,
        uw = hw * 0.84,
        ud = hd * 0.8;
      kit.wall.box(hx, h, hz, uw, 2.1, ud, s.col2 || s.col);
      kit.roof.add(U.box, s.rc, TRS(hx, h + 2.1, hz, uw + 0.5, 0.12, ud + 0.5, 0, 0.1));
      kitPush(hx, h, hz, hx > 0 ? -Math.PI / 2 : Math.PI / 2);
      facePut(0, 0, uw / 2)(kit.wood, U.boxF, C(st.door, 0.2, rand), 0, 0, 0.03, 0.8, 1.8, 0.06);
      kitPop();
      const lx = -hx,
        nl = 3 + ((rand() * 3) | 0);
      for (const sg of [-1, 1]) kit.wood.add(U.cyl6, house.tim, TRS(lx, h, sg * hd * 0.62, 0.07, 1.95, 0.07));
      kit.cloth.box(lx, h + 1.84, 0, 0.025, 0.025, hd * 1.24, [0.03, 0.03, 0.03]);
      for (let q = 0; q < nl; q++) {
        const ch = 0.5 + rand() * 0.5;
        kit.cloth.box(
          lx,
          h + 1.84 - ch,
          (((q + 0.5 - nl / 2) * hd * 1.0) / nl) * 1.1,
          0.03,
          ch,
          0.42 + rand() * 0.2,
          C(pickR(rand, CLOTHS), 0.12, rand),
        );
      }
      for (let q = 0; q < 3; q++) {
        const px = (rand() - 0.5) * hw * 1.4,
          pz = -hz + (rand() - 0.5) * 1.5;
        kit.cloth.add(U.taper, [0.3, 0.13, 0.07], TRS(px, h, pz, 0.36, 0.34, 0.36, 0, Math.PI));
        kit.cloth.add(U.sph, [0.07, 0.17, 0.05], TRS(px, h + 0.42, pz, 0.5, 0.5, 0.5));
      }
    }
  }

  // A gabled house; one of a style with a cluttered yard (`yardClutter`) with logs stacked by its side, a barrel at the door and a stovepipe.
  function kitGabled(kit, house, s, opts) {
    const { R: rand, st } = house;
    const { w, d, h } = s;
    const b = kitBody(kit, house, w, d, h, opts),
      turn = s.turn;
    kitGable(kit, house, 0, h, 0, turn ? b.hw * 2 : b.hd * 2, turn ? b.hd * 2 : b.hw * 2, s.rise, turn ? 0 : Math.PI / 2, s.rc, s.col, {
      full: true,
      chimney: s.chim,
      chimAt: s.chimAt ? (turn ? s.chimAt : [-s.chimAt[1], s.chimAt[0]]) : null,
      timber: b.timber,
      gmat: house.rubble && !b.timber ? kit.rubble : st.material === 'wood' ? kit.wood : kit.wall,
    });
    if (st.yardClutter) {
      const put = facePut(2, w / 2, d / 2);
      if (rand() < 0.6)
        for (let q = 0; q < 9; q++)
          put(
            kit.wood,
            U.cyl6,
            C(0x6a5540, 0.2, rand),
            -d * 0.2 + (q % 3) * 0.3,
            0.02 + ((q / 3) | 0) * 0.26,
            0.5,
            0.28,
            0.9,
            0.28,
            0,
            Math.PI / 2,
          );
      if (rand() < 0.6) kitBarrel(kit, facePut(0, w / 2, d / 2), w * 0.3, 0.5, 0.9, rand);
      if (!s.chim) kit.cloth.add(U.cyl6, [0.03, 0.03, 0.03], TRS(w * 0.2, h, d * 0.15, 0.16, s.rise + 0.7, 0.16));
    }
  }

  // A woven-reed shack: timber corner posts, vertical bundled-reed walls bound with horizontal withies over a low banked earth-and-timber sill,
  // a simple low wooden doorway on the front face, and a thick layered reed-thatch hip roof with overhanging eaves (no stone masonry or chimneys).
  function kitShack(kit, house, s, opts) {
    const { R: rand } = house;
    const { w, d, h } = s;
    const fd = opts?.found || 0;
    const hw = w / 2,
      hd = d / 2;
    const sill = 0.52; // low banked earth-and-pole base under the reed panels, keeping sloping ground sealed without a stone plinth
    const wallH = Math.max(0.8, h - sill);
    const doorW = Math.min(0.86, w * 0.28),
      doorH = Math.min(1.66, wallH - 0.18);
    const baseCol = dim(s.col, 0.48),
      backCol = dim(s.col, 0.72),
      poleCol = dim(s.col, 0.54),
      withyCol = dim(s.col, 0.62),
      doorCol = dim(house.tim, 0.52);

    // Dark banked earth-and-timber base skirt reaching below grade on slopes, and a shadowed reed backing inside the outer bundles.
    kit.wood.box(0, -1.8 - fd, 0, w + 0.08, 1.8 + fd + sill, d + 0.08, baseCol);
    kit.wood.box(0, sill - 0.02, 0, w - 0.04, wallH + 0.02, d - 0.04, backCol);

    // Rough timber corner posts and top eaves wall-plates.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        kit.wood.add(U.cyl6, poleCol, TRS(sx * (hw - 0.02), -0.4 - fd, sz * (hd - 0.02), 0.14, h + 0.42 + fd, 0.14));
      }
    }
    for (const sz of [-1, 1]) kit.wood.box(0, h - 0.1, sz * hw * 0 + sz * hd, w + 0.08, 0.1, 0.1, poleCol);
    for (const sx of [-1, 1]) kit.wood.box(sx * hw, h - 0.1, 0, 0.1, 0.1, d + 0.08, poleCol);

    // Vertical bundled reeds along all four faces, varied in weathered straw/reed tone, leaving the front doorway clear.
    const reedStep = 0.16;
    const nx = Math.max(6, Math.round((w - 0.24) / reedStep));
    for (const sz of [-1, 1]) {
      const z = sz * (hd + 0.015);
      for (let i = 0; i < nx; i++) {
        const x = -hw + 0.12 + ((i + 0.5) / nx) * (w - 0.24);
        const inDoor = sz > 0 && Math.abs(x) < doorW * 0.52;
        const y0 = inDoor ? sill + doorH : sill;
        const rh = h - y0;
        if (rh < 0.12) continue;
        const shade = 0.84 + ((i * 37 + (sz > 0 ? 11 : 3)) % 7) * 0.048 + (rand() - 0.5) * 0.06;
        const dia = 0.095 + ((i + (sz > 0 ? 1 : 0)) % 3) * 0.014;
        kit.wood.add(U.cyl6, dim(s.col, shade), TRS(x, y0, z, dia, rh, dia));
      }
      // Horizontal lashed withies binding the reed panels.
      for (const frac of [0.18, 0.52, 0.84]) {
        const y = sill + wallH * frac;
        if (sz > 0 && y < sill + doorH + 0.04) {
          const span = (w - doorW) / 2 - 0.1;
          if (span > 0.2) {
            for (const sx of [-1, 1]) kit.wood.box(sx * (doorW / 2 + span / 2 + 0.04), y, sz * (hd + 0.05), span, 0.055, 0.045, withyCol);
          }
        } else {
          kit.wood.box(0, y, sz * (hd + 0.05), w - 0.08, 0.055, 0.045, withyCol);
        }
      }
    }
    const nz = Math.max(6, Math.round((d - 0.24) / reedStep));
    for (const sx of [-1, 1]) {
      const x = sx * (hw + 0.015);
      for (let i = 0; i < nz; i++) {
        const z = -hd + 0.12 + ((i + 0.5) / nz) * (d - 0.24);
        const shade = 0.84 + ((i * 29 + (sx > 0 ? 5 : 13)) % 7) * 0.048 + (rand() - 0.5) * 0.06;
        const dia = 0.095 + ((i + (sx > 0 ? 1 : 0)) % 3) * 0.014;
        kit.wood.add(U.cyl6, dim(s.col, shade), TRS(x, sill, z, dia, wallH, dia));
      }
      for (const frac of [0.18, 0.52, 0.84]) {
        kit.wood.box(sx * (hw + 0.05), sill + wallH * frac, 0, 0.045, 0.055, d - 0.08, withyCol);
      }
    }

    // Simple low timber doorway on the front (+z) face, framed by poles with a dark recessed plank-and-hide leaf.
    kit.wood.box(0, sill, hd - 0.01, doorW - 0.06, doorH, 0.06, doorCol);
    for (const sx of [-1, 1]) kit.wood.box(sx * (doorW / 2 + 0.04), sill, hd + 0.03, 0.08, doorH + 0.06, 0.1, poleCol);
    kit.wood.box(0, sill + doorH + 0.01, hd + 0.04, doorW + 0.22, 0.09, 0.12, poleCol);

    // Layered reed-thatch hipped roof in weathered straw/reed tones with overhanging eaves and lashed wind-poles.
    const rise = s.rise;
    const tiers = [
      { y: h - 0.14, pad: 0.96, rh: rise * 0.52, col: dim(s.rc, 0.8) },
      { y: h + rise * 0.12, pad: 0.62, rh: rise * 0.68, col: dim(s.rc, 0.94) },
      { y: h + rise * 0.32, pad: 0.24, rh: rise * 0.68, col: dim(s.rc, 1.05) },
    ];
    for (const t of tiers) {
      kit.wood.add(U.pyr, t.col, TRS(0, t.y, 0, w + t.pad, t.rh, d + t.pad));
    }
    // Ridge cap and lashed wind-poles across the thatch peak.
    const ridgeLen = Math.max(0.55, Math.abs(w - d) * 0.65 + 0.4);
    kit.wood.box(0, h + rise - 0.06, 0, w >= d ? ridgeLen : 0.12, 0.11, w >= d ? 0.12 : ridgeLen, poleCol);
  }

  const kitHip = (kit, house, s, opts) => kitHipped(kit, house, s, opts, true),
    kitCorniced = (kit, house, s, opts) => kitHipped(kit, house, s, opts, false);
  for (const form of [kitGabled, kitHip, kitCorniced, kitFlatRoofed]) form.bodyOf = specBody;
  return {
    gable: kitGabled,
    hip: kitHip,
    body: kitCorniced,
    flat: kitFlatRoofed,
    round: kitRound,
    roundhouse: createRoundHouseForm({ U, kitPush, kitPop, palette, openings, roofs, domes }),
    longhouse: createLonghouseForm({ U, palette, openings }),
    shack: kitShack,
    tower: kitTower,
    dome: kitDomed,
    ruin: kitRuin,
  };
}
