/**
 * Capital-scale civic works built into a walled town pass: terraced palace with colonnaded hall
 * and monumental steps, caravan concourse inside a landward gate, garrison parade and drill
 * ground (kerbed perimeter, worn cobbles, practice pells, archery butts, barracks and reviewing
 * stand), and a spiral-carved victory column. Worker-safe (no DOM or WebGL).
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [], column: { u: 0, v: 60, h: 28 } },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const { spiralColumn } = createTownCivic({ setDown() {}, props: {} }); // a town's own `setDown` and `props` put standards round it
 * spiralColumn(town, mulberry32(4)); // where the plan has its `column`
 * ```
 *
 * @level place
 * @need a capital's palace, parade ground, caravan yard and column
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { colonnade } from './portico.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';

const PALACE_WALL = 7.5,
  STEPS_W = 26,
  PORCH_LAMP = { y: 5.5, back: 2.5, roof: 10.9 },
  DRILL_SEED = 0x5a7ade,
  KERB_RUN = 6,
  STRAW = 0xc4a764;

/**
 * Returns the open civic footprints `{ u, v, w, d, paved? }` in a city plan that must stay clear
 * of houses.
 * @param {object} p City plan.
 * @returns {Array<{ u: number, v: number, w: number, d: number, paved?: boolean }>}
 */
export function openGrounds(p) {
  const open = [];
  if (p.concourse) open.push({ u: 0, v: p.concourse.v, w: p.concourse.w, d: p.concourse.d, paved: true });
  if (p.parade) open.push(p.parade);
  if (p.cemetery) open.push(p.cemetery);
  if (p.column) open.push({ u: p.column.u, v: p.column.v, w: 34, d: 34 });
  if (p.keep?.terrace) open.push({ u: p.keep.u, v: p.keep.v - 8, w: p.keep.w + 24, d: p.keep.d + 30, paved: true });
  return open;
}

/**
 * Computes a walkable deck footprint `{ x, z, hx, hz, c, s }` centred at `(u, v)` of a town frame.
 * @param {object} K Town pass.
 * @param {number} u
 * @param {number} v
 * @param {number} hx Half-width, metres.
 * @param {number} hz Half-depth, metres.
 */
export function deckLanding(K, u, v, hx, hz) {
  const [x, z] = K.f.world(u, v);
  return { x, z, hx, hz, c: Math.cos(K.f.yaw), s: Math.sin(K.f.yaw) };
}

/**
 * Creates capital civic-work builders bound to a world's house kit, fortifications, palace kit,
 * cemetery and street props.
 * @param {object} options
 * @param {object} [options.shapes] Unit shapes (`cyl`, `cyl6`, `cyl16`, `sph`).
 * @param {Function} [options.color] sRGB hex -> linear RGB helper (defaults to `C`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {Function} options.genHouse House-kit builder.
 * @param {Function} options.kitWear Ground-wear patch helper.
 * @param {Function} options.courtWall Court-wall builder.
 * @param {Function} options.flight Monumental stair-flight builder.
 * @param {Function} options.palaceHouse Palace pavilion builder.
 * @param {Function} options.setDown Town-frame prop placement helper.
 * @param {Function} [options.cemetery] Walled cemetery builder.
 * @param {object} options.props Prop builders `{ propBench, propCart, propCrates, propGoods, propRack, propStall, propStandard, propTrough, propWagon,
 *   propWell }`, as `createProps` gives them.
 */
export function createTownCivic({
  shapes = defaultUnitShapes(),
  color = C,
  transform = TRS,
  genHouse,
  kitWear,
  courtWall,
  flight,
  palaceHouse,
  setDown,
  cemetery = () => {},
  props,
}) {
  function palace(kit, random) {
    const k = kit.p.keep,
      col = color(k.col),
      y = kit.Y(k.u, k.v);
    courtWall(kit, k.u, k.v, k.w, k.d, PALACE_WALL, col, k.terrace + 4);
    palaceHouse(kit, random, 0, 14, { w: 56, d: 40, n: 5, dome: [0, 0, 16.5, 0.15, 5.5] });
    for (const su of [-1, 1]) {
      palaceHouse(kit, random, su * 49, 14, { w: 34, d: 30, n: 3, wind: [0, 10, 0], windH: 4.8 });
      palaceHouse(kit, random, su * 52, -30, { w: 17, d: 17, n: 2, dome: [0, 0, 5.5, 0.15] });
      for (const sv of [-1, 1])
        palaceHouse(kit, random, su * 31, 14 + sv * 23, { w: 11, d: 11, n: sv > 0 ? 9 : 8, dome: [0, 0, 3.8, 0.15] });
    }
    palaceHouse(kit, random, 0, 45, { w: 112, d: 11, n: 2, wind: [-30, 0, 0], windH: 4.2 });
    const front = k.v + 14 - 20 - 6.5;
    kit.stone.box(k.u, y - 1, -(front + 2.6), 60, 1.35, 8.4, dim(col, 0.92));
    colonnade(kit.stone, {
      line: front,
      center: k.u,
      count: 12,
      spacing: 5,
      y: y + 0.35,
      parts: [
        { shape: 'cyl', width: 1.5, height: 0.45, shade: 1.04 },
        { shape: 'cyl', width: 1.05, height: 8.4, shade: i => 1.0 + 0.03 * (i % 2) },
        { width: 1.6, height: 0.5, box: true, shade: 1.06 },
      ],
      beams: [
        { length: 58, height: 1.2, depth: 1.9, shade: 0.98 },
        { at: front + 2.9, up: 1.2, length: 58.6, height: 0.4, depth: 8, shade: 1.07 },
      ],
      color: col,
      shapes,
      transform,
    });
    const { y: ly, back, roof } = PORCH_LAMP;
    kit.doors.push({ lamps: [0, 1, 2, 3, 4, 5].map(j => [k.u - 25 + j * 10, front + back, y + ly, roof - ly, 0]), fires: [] });
    const gateV = k.v - k.d / 2;
    for (const su of [-1, 1]) {
      palaceHouse(kit, random, su * 9.5, -k.d / 2, { w: 9, d: 9, n: 5, dome: [0, 0, 2.8, 0.15] });
      setDown(kit, random, k.u + su * 16, gateV + 5, 0, props.propStandard);
      setDown(kit, random, k.u + su * 30, gateV + 5, 0, props.propStandard);
    }
    const foot = gateV - 9.5 - k.terrace / 0.52,
      low = kit.Y(k.u, foot - 1);
    flight(kit, k.u, foot, k.u, gateV - 3, low, y, STEPS_W, low - 3, dim(col, 1.03));
    kit.stone.box(k.u, low - 3, -(gateV - 0.8), STEPS_W + 3, y - low + 3, 5, dim(col, 0.97));
    kit.sp.decks.push({ ...deckLanding(kit, k.u, gateV - 0.8, STEPS_W / 2 + 1.5, 2.6), y });
    for (const su of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const t0 = i / 4,
          v0 = foot + (gateV - 3 - foot) * t0,
          seg = (gateV - 3 - foot) / 4,
          top = low + (y - low) * (t0 + 0.25) + 0.9;
        kit.stone.box(k.u + su * (STEPS_W / 2 + 0.8), low - 3, -(v0 + seg / 2), 1.6, top - low + 3, seg + 0.05, dim(col, 0.99 + 0.02 * i));
      }
      kit.stone.box(k.u + su * (STEPS_W / 2 + 0.8), low - 1, -(foot - 1.4), 2.4, 2.9, 2.4, dim(col, 1.05));
      kit.stone.add(shapes.sph, dim(col, 1.1), transform(k.u + su * (STEPS_W / 2 + 0.8), low + 2.2, -(foot - 1.4), 1.5, 1.5, 1.5));
    }
  }

  function concourse(kit, random) {
    const concourseSpec = kit.p.concourse,
      v0 = concourseSpec.v - concourseSpec.d / 2,
      v1 = concourseSpec.v + concourseSpec.d / 2;
    setDown(kit, random, 22, concourseSpec.v + 6, 0, props.propWell);
    for (const side of [-1, 1]) {
      setDown(kit, random, side * 30, concourseSpec.v - 16, Math.PI / 2, props.propTrough);
      for (let i = 0; i < 5; i++) {
        const v = v0 + 12 + i * ((concourseSpec.d - 30) / 4) + random() * 2;
        if (i % 2) setDown(kit, random, side * (concourseSpec.w / 2 - 8), v, side * (Math.PI / 2), props.propStall);
        else
          setDown(
            kit,
            random,
            side * (concourseSpec.w / 2 - 7),
            v,
            random() * 0.3,
            random() < 0.5 ? props.propGoods : (B, r) => props.propCrates(B, r, 3),
          );
      }
      for (let i = 0; i < 4; i++)
        setDown(
          kit,
          random,
          side * (16 + i * 9.5 + random()),
          v1 - 24 - (i % 2) * 13,
          Math.PI + (random() - 0.5) * 0.2,
          i % 3 ? props.propWagon : props.propCart,
        );
      setDown(kit, random, side * 48, concourseSpec.v + 2, side * 0.4, props.propBench);
    }
  }

  function drillGround(kit, ground, edge) {
    const random = mulberry32(DRILL_SEED),
      stone = color(kit.p.wall),
      halfWide = ground.w / 2,
      halfDeep = ground.d / 2,
      wear = (u, v, w, d, ry = 0) => setDown(kit, random, u, v, ry, B => kitWear(B, w, d));
    for (const [u0, v0, du, dv, n] of [
      [-halfWide, -halfDeep, 1, 0, ground.w],
      [-halfWide, halfDeep, 1, 0, ground.w],
      [-halfWide, -halfDeep, 0, 1, ground.d],
      [halfWide, -halfDeep, 0, 1, ground.d],
    ])
      for (let t = KERB_RUN / 2; t < n; t += KERB_RUN) {
        const u = ground.u + u0 + du * t,
          v = ground.v + v0 + dv * t;
        kit.stone.box(
          u,
          kit.Y(u, v) - 0.2,
          -v,
          du ? KERB_RUN + 0.04 : 0.45,
          0.38,
          dv ? KERB_RUN + 0.04 : 0.45,
          dim(stone, 0.9 + random() * 0.12),
        );
      }
    for (let v = -halfDeep + 14; v < edge - 6; v += 6)
      wear(ground.u + (random() - 0.5) * 3, ground.v + v, 16 + random() * 6, 11, (random() - 0.5) * 0.3);
    for (let i = 0; i < 46; i++) {
      const u = ground.u + (random() - 0.5) * (ground.w - 16),
        v = ground.v - halfDeep + 10 + Math.sqrt(random()) * (edge + halfDeep - 18),
        s = 3 + random() * 9;
      wear(u, v, s, s * (0.4 + random() * 0.6), random() * TAU);
    }
    for (const off of [-0.8, 0.8])
      for (let t = 0; t < 1; t += 0.06) {
        const u = ground.u - halfWide + 6 + t * (halfWide - 16) + off,
          v = ground.v + halfDeep - 4 - t * (halfDeep - edge + 10) * 0.9 + Math.sin(t * 5) * 1.5;
        wear(u, v, 0.5, 9, Math.PI / 2 - 0.2);
      }
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 9; i++) {
        const u = ground.u - halfWide + 14 + row * 7,
          v = ground.v - 30 + i * 6.5;
        setDown(kit, random, u, v, random() * TAU, B => {
          kitWear(B, 3.6, 3.6);
          B.wood.add(shapes.cyl6, color(0x6a5440, 0.1, random), transform(0, -0.3, 0, 0.24, 2.1, 0.24));
          B.wood.box(0, 1.2, 0.14, 0.5, 0.08, 0.06, color(0x5a4636, 0.1, random));
        });
      }
    for (let i = 0; i < 5; i++) {
      const v = ground.v - 24 + i * 9;
      setDown(kit, random, ground.u + halfWide - 10, v, -Math.PI / 2, B => {
        B.cloth.box(0, 0, 0, 1.7, 1.5, 0.8, color(STRAW, 0.06, random), 0, -0.12);
        B.cloth.add(shapes.cyl16, [0.62, 0.16, 0.12], transform(0, 0.85, 0.42, 0.9, 0.02, 0.9, 0, Math.PI / 2 - 0.12));
        B.cloth.add(shapes.cyl16, [0.85, 0.78, 0.62], transform(0, 0.86, 0.43, 0.34, 0.02, 0.34, 0, Math.PI / 2 - 0.12));
        B.wood.box(0, 0, -0.55, 1.6, 0.9, 0.1, color(0x6a5440, 0.1, random), 0, 0.5);
      });
      wear(ground.u + halfWide - 42, v, 0.8, 6, Math.PI / 2);
    }
    for (let i = 0; i < 6; i++) {
      const u = ground.u + (i - 2.5) * (ground.w / 6.5);
      setDown(kit, random, u, ground.v + edge - 4, Math.PI, i % 2 ? props.propTrough : props.propRack);
    }
  }

  function paradeGround(kit, random) {
    const ground = kit.p.parade,
      stone = color(kit.p.wall),
      edge = ground.d / 2 - 20;
    for (let i = 0; i < 3; i++) {
      const u = ground.u + (i - 1) * (ground.w / 3),
        v = ground.v + ground.d / 2 - 9,
        [x, z] = kit.f.world(u, v);
      genHouse(kit.kit, {
        x,
        y: kit.Y(u, v),
        z,
        w: ground.w / 3 - 5,
        d: 12,
        h: 6.2,
        rot: kit.f.yaw,
        style: 'adobe',
        form: 'flat',
        col: color(kit.p.plaster[i % kit.p.plaster.length], 0.04, random),
        rc: color(0xb5a88c),
        seed: 7700 + i,
        n: 2,
        found: 1.4,
      });
      kit.solid(u, v, ground.w / 6 - 2.5, 6);
    }
    for (const su of [-1, 1])
      for (const sv of [-1, 1])
        setDown(kit, random, ground.u + su * (ground.w / 2 - 5), ground.v + (sv > 0 ? edge : -ground.d / 2 + 5), 0, props.propStandard);
    const dv = ground.v - ground.d / 2 + 7,
      y = kit.Y(ground.u, dv);
    kit.stone.box(ground.u, y - 1, -dv, 16, 2.3, 6.5, dim(stone, 0.98));
    kit.stone.box(ground.u, y + 1.3, -(dv - 3), 16, 1, 0.5, dim(stone, 1.05));
    for (let i = 0; i < 5; i++)
      kit.stone.box(ground.u, y - 1, -(dv + 3.25 + 0.2 + i * 0.4), 9, 1.3 + 1 - (i + 1) * 0.26, 0.4, dim(stone, 0.94 + 0.02 * i));
    kit.sp.decks.push({ ...deckLanding(kit, ground.u, dv, 8, 3.25), y: y + 1.3 });
    for (const su of [-1, 1]) setDown(kit, random, ground.u + su * 6.6, dv - 2.2, 0, (B, r) => props.propStandard(B, r, 8.5, 2.8, 1.5));
    drillGround(kit, ground, edge);
  }

  function spiralColumn(kit, random) {
    const column = kit.p.column,
      stone = color(0xd9cfb4),
      y = kit.Y(column.u, column.v),
      shaft = column.h - 7.5,
      DRUM = 1.9,
      drums = Math.round(shaft / DRUM);
    for (let i = 0; i < 3; i++)
      kit.stone.box(
        column.u,
        y - 1 + (i ? 1 + (i - 1) * 0.45 : 0),
        -column.v,
        11 - i * 1.6,
        i ? 0.45 : 1,
        11 - i * 1.6,
        dim(stone, 0.9 + 0.04 * i),
      );
    kit.stone.box(column.u, y + 0.9, -column.v, 4.6, 3.4, 4.6, dim(stone, 1.0));
    kit.stone.box(column.u, y + 4.3, -column.v, 5.1, 0.4, 5.1, dim(stone, 1.06));
    for (let i = 0; i < drums; i++)
      kit.stone.add(
        shapes.cyl16,
        dim(color(0xd9cfb4, 0.04, random), 0.97 + 0.03 * (i % 2)),
        transform(column.u, y + 4.7 + i * (shaft / drums), -column.v, 3.3, shaft / drums + 0.02, 3.3),
      );
    const turns = 9,
      n = turns * 28;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        a = t * turns * TAU;
      kit.stone.box(
        column.u + Math.cos(a) * 1.66,
        y + 4.9 + t * (shaft - 1.3),
        -(column.v + Math.sin(a) * 1.66),
        0.2,
        0.85 + 0.25 * ((i * 7) % 3),
        0.36,
        dim(stone, i % 2 ? 1.1 : 0.8),
        a,
      );
    }
    kit.stone.box(column.u, y + 4.7 + shaft, -column.v, 4.4, 0.7, 4.4, dim(stone, 1.06));
    kit.stone.box(column.u, y + 5.4 + shaft, -column.v, 5.2, 0.5, 5.2, dim(stone, 1.0));
    kit.stone.add(shapes.sph, [0.5, 0.36, 0.14], transform(column.u, y + 6.9 + shaft, -column.v, 1.9, 1.9, 1.9));
    kit.solid(column.u, column.v, 5.5, 5.5);
    for (let i = 0; i < 4; i++)
      setDown(
        kit,
        random,
        column.u + Math.cos(i * 1.57 + 0.78) * 11,
        column.v + Math.sin(i * 1.57 + 0.78) * 11,
        i * 1.57 + 0.78,
        props.propBench,
      );
  }

  function cityWorks(K, R) {
    if (K.p.concourse) concourse(K, R);
    if (K.p.parade) paradeGround(K, R);
    if (K.p.column) spiralColumn(K, R);
    if (K.p.cemetery) cemetery(K, R);
  }

  return { openGrounds, palace, concourse, paradeGround, drillGround, spiralColumn, cityWorks };
}
