/**
 * A walled town's ruling compound, built inside `plan.keep` of a town frame in the form the plan names (`keep.form`, see
 * `raiseKeep`; a world adds forms of its own by name): a city's palace (domed hall behind a gateway,
 * wings, a fountain court and palms), a garrison's dark stone keep (a cluster of towers in a plain curtain), and a small
 * port's fort (one corner tower, barracks, a well and trough, lamps at the doors and two watch fires). Every piece goes
 * through the caller's town-house placer and wall, gateway and prop builders, so a world keeps its own houses and colours.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [], keep: { u: 0, v: 100, w: 90, d: 80, col: 0xd0c0a0, dome: 0x5080a0 } },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const houses = createTownHouses({ houseKit: createHouseKit({ shapes: createUnitShapes() }) }),
 *   placed = [];
 * const { palaceHouse } = createTownPalace({
 *   ...{ placeHouse: (kit, random, u, v, spec) => placed.push({ u, v, ...spec }), pick: pickR, props: {} },
 *   palette: { fired: [0xb08050, 0xa07048], domes: [0x5080a0], timber: [0x604020] },
 * });
 * palaceHouse(town, mulberry32(3), 0, 10, { w: 30, d: 20, n: 2 }); // one of its halls, ten metres behind the keep's middle
 * ```
 *
 * @level place
 * @need a palace, a keep or a fort for whoever rules a town
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { doorAlong, middleDoor } from './house-kit-courtyard.js';
import { C as defaultColor } from '../builder/primitives.js';

const WALL_H = 12,
  TALL = 1.12,
  HALL_DOME = 9.5,
  HALL_DRUM = 3.2,
  HALL = { dv: 6, w: 40, d: 30, n: 3, eaves: 11.5 };
const KEEP_WALL_H = 10;
const FORT_WALL_H = 7.5,
  DOOR_LAMP = { y: 2.6, side: 1.6 },
  FORT_FIRE = [2.5, 8];

/**
 * Binds the palace, keep and fort builders to a world's house placer, walls, gateway, fountain, props and palette. Each
 * builder takes the town kit `K` (with `K.p.keep` `{ u, v, w, d, col, form?, dome?, tower? }`, `K.p.wall`, `K.f.yaw`, `K.Y`,
 * `K.solid` and `K.doors`) and a seeded random generator `R`; the draws come in a fixed order, so a town is the same on
 * every build.
 * @param {object} options - World bindings.
 * @param {(K: object, R: () => number, u: number, v: number, o: object) => void} options.placeHouse - Town-house placer.
 * @param {(K: object, u: number, v: number, w: number, d: number, h: number, col: number) => void} options.courtWall -
 *   Builds a square curtain wall round a court.
 * @param {(kit: object, rot: number, ...colors: unknown[]) => void} options.gateway - Builds a gateway in a set-down kit.
 * @param {(K: object, u: number, v: number, y: number, rot: number) => void} options.noteGateway - Records a gateway's
 *   pass and colliders.
 * @param {(K: object, R: () => number, u: number, v: number) => void} options.fountain - Builds a court fountain.
 * @param {(K: object, R: () => number, u: number, v: number, rot: number, build: Function) => void} options.setDown -
 *   Sets a prop or kit builder down on the ground.
 * @param {{ standard: Function, trough: Function, well: Function }} options.props - Banner standard, trough and well.
 * @param {(id: string, points: number[][]) => void} options.outlinePath - Records an outline path.
 * @param {{ fired: number[], domes: number[], timber: number[] }} options.palette - Fired brick, dome and timber colours.
 * @param {<T>(R: () => number, list: T[]) => T} options.pick - Seeded picker.
 * @param {(hex: number, jitter?: number, R?: () => number) => unknown} [options.color] - Colour factory.
 * @param {{ palace?: string, fort?: string }} [options.districts] - House districts of the palace and the fort.
 * @returns {{ raiseKeep: Function, townPalace: Function, townKeep: Function, townFort: Function, palaceHouse: Function,
 *   hallOutline: Function }} The builder that raises the form a plan names, the three compound builders, the palace's house placer and the great hall's outline.
 */
export function createTownPalace({
  placeHouse,
  courtWall,
  gateway,
  noteGateway,
  fountain,
  setDown,
  props,
  outlinePath,
  palette,
  pick,
  color: colourOf = defaultColor,
  districts = {},
}) {
  const palaceDistrict = districts.palace ?? 'estates',
    fortDistrict = districts.fort ?? 'port';

  /**
   * Places one palace house at an offset from the keep's middle, in the palace's render, brick and dome colours. In a town
   * whose kit has a `domeLook` its domes are built in that look but never as a house's low saucer: a palace tower's dome too
   * stands full on its drum.
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {number} du - Offset across the keep.
   * @param {number} dv - Offset along the keep.
   * @param {object} options - House options that override the palace's.
   */
  function palaceHouse(kit, random, du, dv, options) {
    const k = kit.p.keep;
    placeHouse(kit, random, k.u + du, k.v + dv, {
      district: palaceDistrict,
      col: colourOf(k.col, 0.03, random),
      brick: colourOf(pick(random, palette.fired), 0.05, random),
      rc: colourOf(k.dome, 0.05, random),
      bare: 0,
      screens: 0.9,
      buttress: 0,
      crenel: true,
      awning: 0.15,
      litP: 0.55,
      found: 1.6,
      tall: TALL,
      ...(kit.domeLook && { domeLook: { ...kit.domeLook, saucer: null } }),
      ...options,
    });
  }

  /**
   * Builds a city's palace: walled court, domed great hall behind a gateway, side wings and corner towers, a back range,
   * a fountain and rows of palms (pushed to `palms` as `[u, v, scale]`).
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {Array<number[]>} palms - Palm list the court's palms are added to.
   */
  function townPalace(kit, random, palms) {
    const k = kit.p.keep,
      halfDeep = k.d / 2,
      halfWide = k.w / 2;
    courtWall(kit, k.u, k.v, k.w, k.d, WALL_H, colourOf(kit.p.wall));
    palaceHouse(kit, random, 0, HALL.dv, { w: HALL.w, d: HALL.d, n: HALL.n, dome: [0, 0, HALL_DOME, 0.15, HALL_DRUM] });
    const portal = k.v + HALL.dv - HALL.d / 2;
    setDown(kit, random, k.u, portal, 0, kit =>
      gateway(
        kit,
        0,
        colourOf(pick(random, palette.fired), 0.04, random),
        colourOf(k.col, 0.03, random),
        colourOf(palette.domes[0], 0.05, random),
        colourOf(pick(random, palette.timber), 0.05, random),
        true,
      ),
    );
    noteGateway(kit, k.u, portal, kit.Y(k.u, portal), 0);
    for (const s of [-1, 1]) {
      palaceHouse(kit, random, s * 31, 6, { w: 18, d: 34, n: 2, wind: [0, 10, 0], windH: 4.8 });
      palaceHouse(kit, random, s * (halfWide - 8), -halfDeep + 8, { watchTower: true, w: 7.5, d: 7.5, n: 6, dome: [0, 0, 2.6, 0.15] });
      palaceHouse(kit, random, s * 7.5, -halfDeep + 3.6, { watchTower: true, w: 6, d: 5, n: 5 });
      setDown(kit, random, k.u + s * 13, k.v - halfDeep - 4, 0, props.standard);
    }
    palaceHouse(kit, random, 0, halfDeep - 10, { w: k.w - 14, d: 12, n: 2, wind: [-20, 0, 0], windH: 4.2, up: [18, 0, 8, 6, 2.6] });
    fountain(kit, random, k.u, k.v - halfDeep + 20);
    for (let dv = -halfDeep + 9; dv < -12; dv += 7)
      for (const du of [-24, -13, 13, 24]) palms.push([k.u + du, k.v + dv, 0.95 + random() * 0.3]);
  }

  /**
   * Builds a garrison's keep of its own dark stone: a plain curtain round a cluster of towers set at odd angles.
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   */
  function townKeep(kit, random) {
    const k = kit.p.keep,
      halfDeep = k.d / 2,
      stone = colourOf(k.col),
      part = (du, dv, options) =>
        placeHouse(kit, random, k.u + du, k.v + dv, {
          col: colourOf(k.col, 0.06, random),
          brick: colourOf(k.col, 0.08, random),
          fired: [k.col],
          rc: colourOf(k.col, 0.05, random),
          bare: 0.85,
          screens: 0.25,
          buttress: 0.5,
          crenel: true,
          awning: 0,
          litP: 0.6,
          found: 1.8,
          tall: 1.08,
          ...options,
          rot: kit.f.yaw + (options.rot ?? 0),
        });
    courtWall(kit, k.u, k.v, k.w, k.d, KEEP_WALL_H, stone);
    part(0, 3, { watchTower: true, w: 17, d: 16, n: 6, buttress: 1 });
    part(-17, -9, { watchTower: true, w: 10, d: 11, n: 4, rot: 0.17 });
    part(16, 12, { watchTower: true, w: 9, d: 10, n: 9, rot: -0.11, buttress: 1 });
    part(14, -13, { w: 18, d: 12, n: 2, rot: 0.05 });
    part(-3, halfDeep - 7, { w: k.w - 12, d: 8, n: 2 });
    for (const s of [-1, 1]) part(s * 5.5, -halfDeep + 3.4, { watchTower: true, w: 5, d: 5, n: 4 });
  }

  function litPart(K, k, part, lamps, du, dv, o) {
    const doorK = middleDoor(o.w),
      u = k.u + du + doorAlong(o.w, doorK),
      y = K.Y(k.u + du, k.v + dv) + DOOR_LAMP.y;
    part(du, dv, { ...o, doorK });
    for (const s of [-1, 1]) lamps.push([u + s * DOOR_LAMP.side, k.v + dv - o.d / 2, y, 0, 0]);
  }

  /**
   * Builds a small port's fort: a low curtain, a corner tower on side `fort.tower` (1 or -1), barracks, a gate tower, a
   * well, trough and standard, with lamps beside the lit doors and two watch fires pushed to `kit.doors`. Its gate faces −v.
   * By default the fort is the town's own keep (`kit.p.keep`); a plan may also stand forts of its own anywhere in the town's
   * frame, outside its walls as well as in, each its own `fort` (an outlying garrison post on the town's approaches).
   * @param {object} kit - Town kit.
   * @param {() => number} random - Seeded random generator.
   * @param {{ u: number, v: number, w: number, d: number, col: number, dome: number, tower?: number, wall?: number }} [fort] -
   *   The fort's middle (u, v) and size in the town's frame, its walls' and roofs' colours, its tower's side and its curtain's
   *   colour (the town wall's when not given).
   */
  function townFort(kit, random, fort = kit.p.keep) {
    const k = fort,
      halfWide = k.w / 2,
      halfDeep = k.d / 2,
      side = k.tower ?? 1,
      part = (du, dv, options) =>
        placeHouse(kit, random, k.u + du, k.v + dv, {
          district: fortDistrict,
          col: colourOf(k.col, 0.05, random),
          rc: colourOf(k.dome, 0.05, random),
          bare: 0.35,
          screens: 0.2,
          buttress: 0.6,
          crenel: true,
          awning: 0.1,
          litP: 0.5,
          found: 1.6,
          ...options,
        });
    courtWall(kit, k.u, k.v, k.w, k.d, FORT_WALL_H, colourOf(k.wall ?? kit.p.wall));
    const lamps = [];
    litPart(kit, k, part, lamps, side * (halfWide - 8.5), halfDeep - 8.5, {
      watchTower: true,
      w: 11,
      d: 11,
      n: 4,
      tall: 1.08,
      buttress: 1,
    });
    litPart(kit, k, part, lamps, -side * 5, halfDeep - 5.5, { w: k.w - 26, d: 7, n: 2, stair: 2 });
    part(-side * (halfWide - 5), -2, { w: 6.5, d: k.d - 24, n: 1, awning: 0.6 });
    part(0, -halfDeep + 3.6, { watchTower: true, w: 9, d: 5.5, n: 3, crenel: true });
    setDown(kit, random, k.u + side * 4, k.v - 2, random() * TAU, props.well);
    setDown(kit, random, k.u + side * 7.5, k.v - 0.5, 0, props.trough);
    setDown(kit, random, k.u - side * 2, k.v - halfDeep + 10, 0, props.standard);
    kit.solid(k.u + side * 4, k.v - 2, 1.6, 1.6);
    kit.doors.push({ lamps, fires: [-1, 1].map(s => [k.u - side * 2 + s * FORT_FIRE[0], k.v - halfDeep + FORT_FIRE[1]]) });
  }

  /**
   * Records the outline of a palace's great hall, at its foot and at its eaves, for a town frame `f` (`f.plan.keep`,
   * `f.world(u, v)`), so the hall can be marked as a place to enter.
   * @param {string} id - Outline id.
   * @param {object} f - Town frame.
   * @param {(x: number, z: number) => number} ground - Ground height in world space.
   */
  function hallOutline(id, f, ground) {
    const k = f.plan.keep,
      corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [-1, -1],
      ].map(([a, b]) => f.world(k.u + (a * HALL.w) / 2, k.v + HALL.dv + (b * HALL.d) / 2)),
      [mx, mz] = f.world(k.u, k.v + HALL.dv),
      y = ground(mx, mz);
    for (const up of [0.4, HALL.eaves])
      outlinePath(
        id,
        corners.map(([x, z]) => [x, y + up, z]),
      );
  }

  const builtIn = { palace: townPalace, keep: townKeep, fort: (K, R) => townFort(K, R) };

  /**
   * Raises the compound a town's plan asks for by name in `K.p.keep.form`: `'palace'` (also when it names none), `'keep'`,
   * `'fort'`, or a form of the world's own. An unknown name throws, so a misspelt plan never passes for a palace.
   * @param {object} K - Town kit.
   * @param {() => number} R - Seeded random generator.
   * @param {Array<number[]>} palms - Palm list the court's palms are added to.
   * @param {Record<string, (K: object, R: () => number, palms: Array<number[]>) => void>} [forms] - The world's own forms by
   *   name; one named like a form built here takes its place.
   */
  function raiseKeep(K, R, palms, forms = {}) {
    const name = K.p.keep.form ?? 'palace',
      build = forms[name] ?? builtIn[name];
    if (!build) throw new Error(`no builder for a keep of the form '${name}'`);
    build(K, R, palms);
  }

  return { raiseKeep, townPalace, townKeep, townFort, palaceHouse, hallOutline };
}
