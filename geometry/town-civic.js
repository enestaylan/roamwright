/**
 * Capital-scale civic works built into a walled town pass: terraced palace with colonnaded hall
 * and monumental steps, caravan concourse inside a landward gate, garrison parade and drill
 * ground (kerbed perimeter, worn cobbles, practice pells, archery butts, barracks and reviewing
 * stand), and a spiral-carved victory column. Worker-safe (no DOM or WebGL).
 * @module
 */
import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { colonnade } from './portico.js';
import { C, TRS, defaultUnitShapes } from './primitives.js';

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
 * @param {object} options.props Prop builders `{ bench, cart, crates, goods, rack, stall, standard, trough, wagon, well }`.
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
  props: rawProps,
}) {
  const props = {
    bench: rawProps.bench ?? rawProps.propBench,
    cart: rawProps.cart ?? rawProps.propCart,
    crates: rawProps.crates ?? rawProps.propCrates,
    goods: rawProps.goods ?? rawProps.propGoods,
    rack: rawProps.rack ?? rawProps.propRack,
    stall: rawProps.stall ?? rawProps.propStall,
    standard: rawProps.standard ?? rawProps.propStandard,
    trough: rawProps.trough ?? rawProps.propTrough,
    wagon: rawProps.wagon ?? rawProps.propWagon,
    well: rawProps.well ?? rawProps.propWell,
  };
  function palace(K, R) {
    const k = K.p.keep,
      col = color(k.col),
      y = K.Y(k.u, k.v);
    courtWall(K, k.u, k.v, k.w, k.d, PALACE_WALL, col, k.terrace + 4);
    palaceHouse(K, R, 0, 14, { w: 56, d: 40, n: 5, dome: [0, 0, 16.5, 0.15, 5.5] });
    for (const su of [-1, 1]) {
      palaceHouse(K, R, su * 49, 14, { w: 34, d: 30, n: 3, wind: [0, 10, 0], windH: 4.8 });
      palaceHouse(K, R, su * 52, -30, { w: 17, d: 17, n: 2, dome: [0, 0, 5.5, 0.15] });
      for (const sv of [-1, 1]) palaceHouse(K, R, su * 31, 14 + sv * 23, { w: 11, d: 11, n: sv > 0 ? 9 : 8, dome: [0, 0, 3.8, 0.15] });
    }
    palaceHouse(K, R, 0, 45, { w: 112, d: 11, n: 2, wind: [-30, 0, 0], windH: 4.2 });
    const front = k.v + 14 - 20 - 6.5;
    K.stone.box(k.u, y - 1, -(front + 2.6), 60, 1.35, 8.4, dim(col, 0.92));
    colonnade(K.stone, {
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
    K.doors.push({ lamps: [0, 1, 2, 3, 4, 5].map(j => [k.u - 25 + j * 10, front + back, y + ly, roof - ly, 0]), fires: [] });
    const gateV = k.v - k.d / 2;
    for (const su of [-1, 1]) {
      palaceHouse(K, R, su * 9.5, -k.d / 2, { w: 9, d: 9, n: 5, dome: [0, 0, 2.8, 0.15] });
      setDown(K, R, k.u + su * 16, gateV + 5, 0, props.standard);
      setDown(K, R, k.u + su * 30, gateV + 5, 0, props.standard);
    }
    const foot = gateV - 9.5 - k.terrace / 0.52,
      low = K.Y(k.u, foot - 1);
    flight(K, k.u, foot, k.u, gateV - 3, low, y, STEPS_W, low - 3, dim(col, 1.03));
    K.stone.box(k.u, low - 3, -(gateV - 0.8), STEPS_W + 3, y - low + 3, 5, dim(col, 0.97));
    K.sp.decks.push({ ...deckLanding(K, k.u, gateV - 0.8, STEPS_W / 2 + 1.5, 2.6), y });
    for (const su of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const t0 = i / 4,
          v0 = foot + (gateV - 3 - foot) * t0,
          seg = (gateV - 3 - foot) / 4,
          top = low + (y - low) * (t0 + 0.25) + 0.9;
        K.stone.box(k.u + su * (STEPS_W / 2 + 0.8), low - 3, -(v0 + seg / 2), 1.6, top - low + 3, seg + 0.05, dim(col, 0.99 + 0.02 * i));
      }
      K.stone.box(k.u + su * (STEPS_W / 2 + 0.8), low - 1, -(foot - 1.4), 2.4, 2.9, 2.4, dim(col, 1.05));
      K.stone.add(shapes.sph, dim(col, 1.1), transform(k.u + su * (STEPS_W / 2 + 0.8), low + 2.2, -(foot - 1.4), 1.5, 1.5, 1.5));
    }
  }

  function concourse(K, R) {
    const c = K.p.concourse,
      v0 = c.v - c.d / 2,
      v1 = c.v + c.d / 2;
    setDown(K, R, 22, c.v + 6, 0, props.well);
    for (const su of [-1, 1]) {
      setDown(K, R, su * 30, c.v - 16, Math.PI / 2, props.trough);
      for (let i = 0; i < 5; i++) {
        const v = v0 + 12 + i * ((c.d - 30) / 4) + R() * 2;
        if (i % 2) setDown(K, R, su * (c.w / 2 - 8), v, su * (Math.PI / 2), props.stall);
        else setDown(K, R, su * (c.w / 2 - 7), v, R() * 0.3, R() < 0.5 ? props.goods : (B, r) => props.crates(B, r, 3));
      }
      for (let i = 0; i < 4; i++)
        setDown(K, R, su * (16 + i * 9.5 + R()), v1 - 24 - (i % 2) * 13, Math.PI + (R() - 0.5) * 0.2, i % 3 ? props.wagon : props.cart);
      setDown(K, R, su * 48, c.v + 2, su * 0.4, props.bench);
    }
  }

  function drillGround(K, g, edge) {
    const R = mulberry32(DRILL_SEED),
      stone = color(K.p.wall),
      hw = g.w / 2,
      hd = g.d / 2,
      wear = (u, v, w, d, ry = 0) => setDown(K, R, u, v, ry, B => kitWear(B, w, d));
    for (const [u0, v0, du, dv, n] of [
      [-hw, -hd, 1, 0, g.w],
      [-hw, hd, 1, 0, g.w],
      [-hw, -hd, 0, 1, g.d],
      [hw, -hd, 0, 1, g.d],
    ])
      for (let t = KERB_RUN / 2; t < n; t += KERB_RUN) {
        const u = g.u + u0 + du * t,
          v = g.v + v0 + dv * t;
        K.stone.box(u, K.Y(u, v) - 0.2, -v, du ? KERB_RUN + 0.04 : 0.45, 0.38, dv ? KERB_RUN + 0.04 : 0.45, dim(stone, 0.9 + R() * 0.12));
      }
    for (let v = -hd + 14; v < edge - 6; v += 6) wear(g.u + (R() - 0.5) * 3, g.v + v, 16 + R() * 6, 11, (R() - 0.5) * 0.3);
    for (let i = 0; i < 46; i++) {
      const u = g.u + (R() - 0.5) * (g.w - 16),
        v = g.v - hd + 10 + Math.sqrt(R()) * (edge + hd - 18),
        s = 3 + R() * 9;
      wear(u, v, s, s * (0.4 + R() * 0.6), R() * TAU);
    }
    for (const off of [-0.8, 0.8])
      for (let t = 0; t < 1; t += 0.06) {
        const u = g.u - hw + 6 + t * (hw - 16) + off,
          v = g.v + hd - 4 - t * (hd - edge + 10) * 0.9 + Math.sin(t * 5) * 1.5;
        wear(u, v, 0.5, 9, Math.PI / 2 - 0.2);
      }
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 9; i++) {
        const u = g.u - hw + 14 + row * 7,
          v = g.v - 30 + i * 6.5;
        setDown(K, R, u, v, R() * TAU, B => {
          kitWear(B, 3.6, 3.6);
          B.wood.add(shapes.cyl6, color(0x6a5440, 0.1, R), transform(0, -0.3, 0, 0.24, 2.1, 0.24));
          B.wood.box(0, 1.2, 0.14, 0.5, 0.08, 0.06, color(0x5a4636, 0.1, R));
        });
      }
    for (let i = 0; i < 5; i++) {
      const v = g.v - 24 + i * 9;
      setDown(K, R, g.u + hw - 10, v, -Math.PI / 2, B => {
        B.cloth.box(0, 0, 0, 1.7, 1.5, 0.8, color(STRAW, 0.06, R), 0, -0.12);
        B.cloth.add(shapes.cyl16, [0.62, 0.16, 0.12], transform(0, 0.85, 0.42, 0.9, 0.02, 0.9, 0, Math.PI / 2 - 0.12));
        B.cloth.add(shapes.cyl16, [0.85, 0.78, 0.62], transform(0, 0.86, 0.43, 0.34, 0.02, 0.34, 0, Math.PI / 2 - 0.12));
        B.wood.box(0, 0, -0.55, 1.6, 0.9, 0.1, color(0x6a5440, 0.1, R), 0, 0.5);
      });
      wear(g.u + hw - 42, v, 0.8, 6, Math.PI / 2);
    }
    for (let i = 0; i < 6; i++) {
      const u = g.u + (i - 2.5) * (g.w / 6.5);
      setDown(K, R, u, g.v + edge - 4, Math.PI, i % 2 ? props.trough : props.rack);
    }
  }

  function paradeGround(K, R) {
    const g = K.p.parade,
      stone = color(K.p.wall),
      edge = g.d / 2 - 20;
    for (let i = 0; i < 3; i++) {
      const u = g.u + (i - 1) * (g.w / 3),
        v = g.v + g.d / 2 - 9,
        [x, z] = K.f.world(u, v);
      genHouse(K.kit, {
        x,
        y: K.Y(u, v),
        z,
        w: g.w / 3 - 5,
        d: 12,
        h: 6.2,
        rot: K.f.yaw,
        style: 'adobe',
        form: 'flat',
        col: color(K.p.plaster[i % K.p.plaster.length], 0.04, R),
        rc: color(0xb5a88c),
        seed: 7700 + i,
        n: 2,
        found: 1.4,
      });
      K.solid(u, v, g.w / 6 - 2.5, 6);
    }
    for (const su of [-1, 1])
      for (const sv of [-1, 1]) setDown(K, R, g.u + su * (g.w / 2 - 5), g.v + (sv > 0 ? edge : -g.d / 2 + 5), 0, props.standard);
    const dv = g.v - g.d / 2 + 7,
      y = K.Y(g.u, dv);
    K.stone.box(g.u, y - 1, -dv, 16, 2.3, 6.5, dim(stone, 0.98));
    K.stone.box(g.u, y + 1.3, -(dv - 3), 16, 1, 0.5, dim(stone, 1.05));
    for (let i = 0; i < 5; i++)
      K.stone.box(g.u, y - 1, -(dv + 3.25 + 0.2 + i * 0.4), 9, 1.3 + 1 - (i + 1) * 0.26, 0.4, dim(stone, 0.94 + 0.02 * i));
    K.sp.decks.push({ ...deckLanding(K, g.u, dv, 8, 3.25), y: y + 1.3 });
    for (const su of [-1, 1]) setDown(K, R, g.u + su * 6.6, dv - 2.2, 0, (B, r) => props.standard(B, r, 8.5, 2.8, 1.5));
    drillGround(K, g, edge);
  }

  function spiralColumn(K, R) {
    const c = K.p.column,
      stone = color(0xd9cfb4),
      y = K.Y(c.u, c.v),
      shaft = c.h - 7.5,
      DRUM = 1.9,
      drums = Math.round(shaft / DRUM);
    for (let i = 0; i < 3; i++)
      K.stone.box(c.u, y - 1 + (i ? 1 + (i - 1) * 0.45 : 0), -c.v, 11 - i * 1.6, i ? 0.45 : 1, 11 - i * 1.6, dim(stone, 0.9 + 0.04 * i));
    K.stone.box(c.u, y + 0.9, -c.v, 4.6, 3.4, 4.6, dim(stone, 1.0));
    K.stone.box(c.u, y + 4.3, -c.v, 5.1, 0.4, 5.1, dim(stone, 1.06));
    for (let i = 0; i < drums; i++)
      K.stone.add(
        shapes.cyl16,
        dim(color(0xd9cfb4, 0.04, R), 0.97 + 0.03 * (i % 2)),
        transform(c.u, y + 4.7 + i * (shaft / drums), -c.v, 3.3, shaft / drums + 0.02, 3.3),
      );
    const turns = 9,
      n = turns * 28;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        a = t * turns * TAU;
      K.stone.box(
        c.u + Math.cos(a) * 1.66,
        y + 4.9 + t * (shaft - 1.3),
        -(c.v + Math.sin(a) * 1.66),
        0.2,
        0.85 + 0.25 * ((i * 7) % 3),
        0.36,
        dim(stone, i % 2 ? 1.1 : 0.8),
        a,
      );
    }
    K.stone.box(c.u, y + 4.7 + shaft, -c.v, 4.4, 0.7, 4.4, dim(stone, 1.06));
    K.stone.box(c.u, y + 5.4 + shaft, -c.v, 5.2, 0.5, 5.2, dim(stone, 1.0));
    K.stone.add(shapes.sph, [0.5, 0.36, 0.14], transform(c.u, y + 6.9 + shaft, -c.v, 1.9, 1.9, 1.9));
    K.solid(c.u, c.v, 5.5, 5.5);
    for (let i = 0; i < 4; i++)
      setDown(K, R, c.u + Math.cos(i * 1.57 + 0.78) * 11, c.v + Math.sin(i * 1.57 + 0.78) * 11, i * 1.57 + 0.78, props.bench);
  }

  function cityWorks(K, R) {
    if (K.p.concourse) concourse(K, R);
    if (K.p.parade) paradeGround(K, R);
    if (K.p.column) spiralColumn(K, R);
    if (K.p.cemetery) cemetery(K, R);
  }

  return { openGrounds, palace, concourse, paradeGround, drillGround, spiralColumn, cityWorks };
}
