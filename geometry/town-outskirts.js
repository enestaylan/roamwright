/**
 * Walled-town outskirts built into a town pass: traders' tent camps and poor shacks outside gates,
 * walled irrigated field plots and threshing floors along gate roads, a stone-walled garrison
 * compound with barracks, stables, storehouse, training pells and supply yard, and configured
 * outlying grounds (caravan staging with picket lines, livestock thorn pens, roadside wells,
 * middens and burial grounds) with distant silhouettes. Worker-safe (no DOM or WebGL).
 * @module
 */
import { dim } from '../math/color.js';
import { mulberry32, pickR } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { GB } from './builder.js';
import { gateFrame } from './land-town-ground.js';
import { C, TRS, defaultUnitShapes, stick } from './primitives.js';
import { townFacing } from './town-works.js';

/** Default clearances, colours and thresholds for {@link createTownOutskirts}. */
export const TOWN_OUTSKIRTS_DEFAULTS = Object.freeze({
  shoreClear: 0.65,
  armyCanvas: 0xb3a684,
  canvas: Object.freeze([0xd8ccae, 0xc9b98a, 0xb9a070, 0x9a4a3a, 0x8a7a5a, 0xe0d8c4, 0x6a5a7a]),
  compoundLamp: Object.freeze({ y: 2.4, side: 1.4 }),
  standardFire: Object.freeze([3, -2]),
  yardBrick: 0xb39d7a,
  rope: 0x9a8a68,
  straw: 0xc2a45c,
  timber: 0x5a4632,
  ash: Object.freeze([0.34, 0.325, 0.29]),
  tipped: Object.freeze([0.25, 0.195, 0.14]),
  sherd: Object.freeze([0.4, 0.22, 0.13]),
  bone: Object.freeze([0.6, 0.56, 0.46]),
  canvasWorn: Object.freeze([0x9a8464, 0x8a7458, 0xb09a72]),
  groundDry: 1.2,
  groundSlope: 0.14,
});

/**
 * Creates builders for what stands outside a walled town's gates and walls.
 * @param {object} options
 * @param {object} [options.shapes] Unit shapes (`cyl`, `cyl6`, `cyl16`, `dome`, `prism`, `sph`).
 * @param {Function} [options.color] sRGB hex -> linear RGB helper (defaults to `C`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {typeof GB} [options.Builder] GeometryBuilder constructor.
 * @param {object} options.houseKit `{ genHouse, kitAt, kitFrame, kitPop, kitPush }`.
 * @param {object} options.props Prop builders (accepts `createProps()` output directly).
 * @param {Function} options.courtWall Court-wall fortification builder.
 * @param {Function} [options.setDown] Places a prop in the town frame (defaults to `kitAt` via `K.f.world`).
 * @param {Function} [options.cemetery] Walled cemetery builder.
 * @param {object} options.fields `{ fieldPlot, thornPen, threshingFloor }`.
 * @param {Function} [options.penFlock] Optional livestock-flock generator `(sp, x, z) => { animals }`.
 * @param {Function} [options.facing] Bearing helper `(mu, mv) => rad` (defaults to `townFacing`).
 * @param {Function} options.palmGrove Palm-grove placer `(K, R, spots)`.
 * @param {Function} options.placeHouse Town house placer `(K, R, u, v, spec)`.
 * @param {Function} options.createPlantList Factory creating a crop plant collector for `gateFields`.
 * @param {Function} [options.townFort] Outlying fort builder `(K, R, fort)` for `K.p.forts`.
 * @param {number} [options.seed=1] World seed for the outlying forts' independent random stream.
 * @param {{ kinds: Record<string, object>, at: Record<string, Array> }} [options.outskirtsData]
 * @param {Partial<typeof TOWN_OUTSKIRTS_DEFAULTS>} [options.defaults]
 */
export function createTownOutskirts({
  shapes = defaultUnitShapes(),
  color = C,
  transform = TRS,
  Builder = GB,
  houseKit,
  props,
  courtWall,
  setDown: customSetDown,
  cemetery = () => {},
  fields,
  penFlock = null,
  facing = townFacing,
  palmGrove,
  placeHouse,
  createPlantList,
  townFort = null,
  seed = 1,
  outskirtsData = { kinds: {}, at: {} },
  defaults = TOWN_OUTSKIRTS_DEFAULTS,
}) {
  const cfg = { ...TOWN_OUTSKIRTS_DEFAULTS, ...defaults };
  const { genHouse, kitAt, kitFrame, kitPop, kitPush } = houseKit;
  const { fieldPlot, thornPen, threshingFloor } = fields;
  const setDown =
    customSetDown ??
    ((K, R, u, v, ry, prop, y = K.Y(u, v)) => {
      const [x, z] = K.f.world(u, v);
      kitAt(K.kit, x, y, z, K.f.yaw + ry, false, prop, R);
    });

  const {
    fodderStack,
    propCart,
    propCookfire,
    propCrates,
    propDesertWell,
    propGoods,
    propLeanTo,
    propPlankTrough,
    propRack,
    propRaven,
    propStall,
    propStandard,
    propStores,
    propTentS,
    propWagon,
    propWoodpile,
  } = props;

  // A camp before a gate: tents in rows either side of the road, their doors to it, with fires, goods and stalls nearest the wall.
  function gateCamp(K, R, g) {
    const G = gateFrame(K.p, g),
      side = [-G.out[1], G.out[0]],
      place = (along, across, ry, fn) => {
        const u = G.u + G.out[0] * along + side[0] * across,
          v = G.v + G.out[1] * along + side[1] * across,
          [x, z] = K.f.world(u, v),
          y = K.Y(u, v);
        if (y < K.f.water + cfg.shoreClear) return;
        kitAt(K.kit, x, y, z, K.f.yaw + Math.atan2(G.out[1], G.out[0]) + ry, false, fn, R);
      };
    for (let row = 0; row < 3; row++)
      for (let n = 0; n < 7; n++)
        for (const s of [-1, 1]) {
          if (R() < 0.18) continue;
          const along = 26 + n * 12 + (R() - 0.5) * 4,
            across = s * (11 + row * 10 + (R() - 0.5) * 3),
            cloth = color(pickR(R, cfg.canvas), 0.08, R),
            big = R() < 0.25;
          place(along, across, (s > 0 ? 0 : Math.PI) + (R() - 0.5) * 0.3, (B, r) =>
            propTentS(B, r, cloth, big ? 4.6 : 3.4, big ? 6.4 : 4.6, big ? 2.9 : 2.2),
          );
          if (R() < 0.3) place(along + 5, across - s * 4.5, R() * TAU, propCookfire);
          if (R() < 0.4) place(along - 5, across - s * 3.5, R() * TAU, propGoods);
        }
    for (let n = 0; n < 5; n++) for (const s of [-1, 1]) place(9 + n * 5.5, s * 7.5, s > 0 ? 0 : Math.PI, propStall);
  }

  // Poor one-storey mud-brick shacks straggling along the road outside a gate, doors facing toward it.
  function gateShacks(K, R, g) {
    const G = gateFrame(K.p, g),
      side = [-G.out[1], G.out[0]];
    for (let n = 0; n < 22; n++) {
      const s = n % 2 ? 1 : -1,
        along = 20 + n * 7 + R() * 4,
        across = s * (9 + R() * 26),
        u = G.u + G.out[0] * along + side[0] * across,
        v = G.v + G.out[1] * along + side[1] * across;
      placeHouse(K, R, u, v, {
        district: 'village',
        w: 4.5 + R() * 3,
        d: 4 + R() * 2.5,
        n: 1,
        rot: K.f.yaw + facing(-s * side[0], -s * side[1]) + (R() - 0.5) * 0.9,
      });
    }
  }

  // The compound's yard: well with troughs before the barracks, supply wagons and carts along the back wall,
  // two rows of soldiers' tents, stores under flies, woodpile, spear racks, crates and goods.
  function compoundYard(K, R, c) {
    const put = (du, dv, ry, prop) => setDown(K, R, c.u + du, c.v + dv, ry, prop),
      hw = c.w / 2,
      hd = c.d / 2;
    put(-6, -6, 0.3, propDesertWell);
    for (const dv of [-11, -2]) put(-13, dv, Math.PI / 2, propPlankTrough);
    for (let i = 0; i < 6; i++) put(-6 + i * 5, hd - 9, (R() - 0.5) * 0.12, i % 3 === 2 ? propCart : propWagon);
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 5; i++) {
        if (R() < 0.15) continue;
        const cloth = color(cfg.armyCanvas, 0.06, R);
        put(14 + i * 6, -hd + 12 + row * 13, row ? Math.PI : 0, (B, r) => propTentS(B, r, cloth));
      }
    put(24, -hd + 18.5, R() * TAU, propCookfire);
    put(-hw + 12, -6, Math.PI / 2, propStores);
    put(hw - 10, hd - 9, 0, propStores);
    put(-hw + 16, hd - 4, 0, propWoodpile);
    for (const du of [-44, -24]) put(du, 0.5, 0, propRack);
    put(-hw + 7, 2, 0.2, (B, r) => propCrates(B, r, 3));
    put(-22, hd - 5, 0, propGoods);
  }

  // A stone-walled garrison compound outside the city: two barrack blocks, headquarters with tower and standard,
  // stables, storehouse, training pells and straw archery butts, door lanterns and gate braziers.
  function garrisonCompound(K, R, c = K.p.compound) {
    const stone = color(0x9c9484),
      lamps = [],
      house = (du, dv, w, d, h, form, n, rot = 0, style = 'estate', col = 0xa39a88) => {
        const [x, z] = K.f.world(c.u + du, c.v + dv);
        genHouse(K.kit, {
          x,
          y: K.Y(c.u + du, c.v + dv),
          z,
          w,
          d,
          h,
          rot: K.f.yaw + rot,
          style,
          form,
          col: color(col, 0.05, R),
          rc: color(0x6a4a3a, 0.08, R),
          seed: 7300 + ((du * 11 + dv * 5) | 0),
          rise: 3.2,
          n,
          found: 1.5,
          center: true,
        });
        K.solid(c.u + du, c.v + dv, rot ? d / 2 : w / 2, rot ? w / 2 : d / 2);
      },
      lit = (du, dv, d) => {
        const u = c.u + du,
          y = K.Y(u, c.v + dv) + cfg.compoundLamp.y;
        for (const s of [-1, 1]) lamps.push([u + s * cfg.compoundLamp.side, c.v + dv - d / 2, y, 0, 0]);
      };
    courtWall({ ...K, stone: K.grey, p: { ...K.p, round: false } }, c.u, c.v, c.w, c.d, 5.5, stone);
    for (const [du, dv, w, d, h, n] of [
      [-34, 30, 44, 11, 5.6, 2],
      [-34, 10, 44, 11, 5.6, 2],
      [36, 24, 20, 16, 8.4, 3],
    ]) {
      house(du, dv, w, d, h, 'hip', n);
      lit(du, dv, d);
    }
    house(48, 24, 8, 8, 13, 'tower', 4);
    house(c.w / 2 - 7.5, -14, 40, 9, 4.2, 'flat', 1, Math.PI / 2, 'adobe', cfg.yardBrick);
    house(-c.w / 2 + 7.5, -27, 26, 9, 4.6, 'flat', 1, -Math.PI / 2, 'adobe', cfg.yardBrick);
    const [sx, sz] = K.f.world(c.u + 22, c.v + 10);
    kitAt(K.kit, sx, K.Y(c.u + 22, c.v + 10), sz, K.f.yaw, false, propStandard, R);
    K.doors.push({ lamps, fires: [-1, 1].map(s => [c.u + 22 + s * cfg.standardFire[0], c.v + 10 + cfg.standardFire[1]]) });
    for (let i = 0; i < 10; i++) {
      const u = c.u - 40 + (i % 5) * 9,
        v = c.v - 22 - ((i / 5) | 0) * 12,
        y = K.Y(u, v);
      K.wood.add(shapes.cyl6, color(0x5a4632, 0.12, R), transform(u, y - 0.3, -v, 0.3, 2.2, 0.3));
      if (i >= 5) K.wood.add(shapes.cyl16, color(0xb9a66e, 0.1, R), transform(u + 3, y + 0.5, -v, 1.3, 0.35, 1.3, 0, Math.PI / 2));
    }
    compoundYard(K, R, c);
  }

  function rough(K, u, v, w, d) {
    const y = [-1, 1].flatMap(a => [-1, 1].map(b => K.G(u + (a * w) / 2, v + (b * d) / 2)));
    return Math.max(...y) - Math.min(...y) > 2.2 || Math.min(...y) < 1.4;
  }

  // Worked walled field plots and a threshing floor along one side (`g.fields`: 1 or -1) of a gate road.
  function gateFields(K, R, g) {
    const G = gateFrame(K.p, g),
      side = [-G.out[1] * g.fields, G.out[0] * g.fields],
      palms = [],
      plant = createPlantList();
    let floor = false;
    for (let along = 24; along < 170; along += 26 + R() * 10)
      for (let row = 0; row < 2; row++) {
        if (R() < 0.22) continue;
        const w = 18 + R() * 12,
          d = 16 + R() * 10,
          across = 13 + row * 37 + w / 2 + (R() - 0.5) * 4,
          u = G.u + G.out[0] * along + side[0] * across,
          v = G.v + G.out[1] * along + side[1] * across,
          ry = Math.atan2(G.out[0], -G.out[1]) + (R() - 0.5) * 0.25 + (row ? Math.PI : 0);
        if (rough(K, u, v, w, d)) continue;
        if (!floor && row === 1 && R() < 0.5) {
          setDown(K, R, u, v, 0, (kit, r) => threshingFloor(kit, r, 7 + R() * 2));
          floor = true;
          continue;
        }
        const c = Math.cos(K.f.yaw + ry),
          s = Math.sin(K.f.yaw + ry);
        setDown(K, R, u, v, ry, (kit, r) => {
          for (const [px, pz] of fieldPlot(kit, r, w, d, plant)) {
            const x = px * c + pz * s,
              z = -px * s + pz * c,
              [wx, wz] = K.f.world(u, v);
            palms.push([wx + x, wz + z]);
          }
        });
      }
    palmGrove({ ...K, f: { world: (x, z) => [x, z] }, Y: (x, z) => K.sp.ground(x, z) }, R, palms);
    K.orders.push(...plant.orders());
  }

  // A picket line along x, `len` metres: posts with rope from head to head, and trodden straw underneath.
  function picketLine(B, R, len) {
    const wood = color(cfg.timber, 0.12, R),
      n = Math.round(len / 5);
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + (i * len) / n;
      stick(B.wood, [x, -0.3, 0], [x + (R() - 0.5) * 0.08, 1.15, (R() - 0.5) * 0.08], 0.05, wood);
      if (i) stick(B.cloth, [x - len / n, 1.05, 0], [x, 1.05, 0], 0.014, color(cfg.rope));
    }
    B.cloth.box(0, -0.06, 0.9, len, 0.1, 1.5, dim(color(cfg.straw, 0.06, R), 0.62));
  }

  // A town's midden: heaps of ash and tipped earth, sherds and bones strewn over them, and scavenging birds.
  function midden(B, R) {
    for (let i = 0; i < 5; i++) {
      const a = R() * TAU,
        r = R() * 3.6,
        s = 2.4 + R() * 2.8;
      B.stone.add(
        shapes.sph,
        dim(i % 2 ? cfg.ash : cfg.tipped, 0.82 + R() * 0.36),
        transform(Math.cos(a) * r, -0.12 * s, Math.sin(a) * r, s, s * 0.36, s * 0.8, R() * TAU),
      );
    }
    for (let i = 0; i < 34; i++) {
      const a = R() * TAU,
        r = Math.sqrt(R()) * 6,
        y = 0.5 * Math.max(0, 1 - r / 4.5),
        isBone = i % 4 === 0;
      if (isBone)
        B.cloth.add(
          shapes.cyl6,
          dim(cfg.bone, 0.85 + R() * 0.25),
          transform(Math.cos(a) * r, y + 0.04, Math.sin(a) * r, 0.05, 0.3 + R() * 0.25, 0.05, R() * TAU, Math.PI / 2),
        );
      else
        B.cloth.box(
          Math.cos(a) * r,
          y + 0.03,
          Math.sin(a) * r,
          0.1 + R() * 0.2,
          0.03,
          0.08 + R() * 0.16,
          dim(cfg.sherd, 0.75 + R() * 0.5),
          R() * TAU,
          (R() - 0.5) * 0.5,
        );
    }
    for (let i = 0; i < 3; i++) {
      const a = R() * TAU,
        r = 1 + R() * 3.5;
      propRaven(B.cloth, Math.cos(a) * r, 0.5 * Math.max(0, 1 - r / 4.5) + 0.05, Math.sin(a) * r, R() * TAU, 0.55);
    }
  }

  // Simplified silhouettes that read from a kilometre away, sharing origins and orientations with detailed placements.
  const distantProp = new Map([
    [
      propDesertWell,
      g => {
        g.add(shapes.cyl, color(0x9a8a70), transform(0, -0.06, 0, 2.5, 0.76, 2.5));
        g.add(shapes.cyl, color(0x403d35), transform(0, 0.7, 0, 1.65, 0.02, 1.65));
        g.box(0, 2.22, 0, 3.1, 0.12, 0.14, color(cfg.timber));
      },
    ],
    [propStores, g => g.box(0, 2.55, 0, 6.1, 0.1, 5.8, color(0x8f8c80), 0, 0, 0.09)],
    [
      propWagon,
      g => {
        g.box(0, 0.5, 0, 1.55, 0.9, 3.8, color(cfg.timber));
        g.add(shapes.prism, color(0xa39c8a), transform(0, 1.4, 0, 1.7, 0.86, 3.7));
      },
    ],
    [fodderStack, g => fodderStack({ cloth: g }, () => 0.5, true)],
    [
      midden,
      g => {
        for (const [x, z, size] of [
          [-1.6, 0.8, 4.2],
          [1.3, -1.2, 3.7],
          [0.4, 1.4, 4.6],
        ])
          g.add(shapes.dome, cfg.ash, transform(x, -0.35, z, size, size * 0.42, size * 0.85));
      },
    ],
  ]);

  const grounds = {
    caravan(K, R, put) {
      put(-11, -15, R() * TAU, propDesertWell);
      for (const a of [0.4, 2.5, 4.5]) put(-11 + Math.sin(a) * 4.4, -15 + Math.cos(a) * 4.4, a, propPlankTrough);
      for (const along of [-3, 7]) {
        put(along, 2, Math.PI / 2, (B, r) => picketLine(B, r, 28));
        for (let i = 0; i < 6; i++)
          if (R() < 0.75)
            put(along + 2.4, -10 + i * 4.8 + (R() - 0.5), R() * TAU, i % 3 ? propGoods : (B, r) => propCrates(B, r, 2 + ((r() * 2) | 0)));
      }
      put(13, 14, Math.PI / 2, propStores);
      put(13, -9, 0.2 + R() * 0.3, propWagon);
      put(14, -1, -0.3 + R() * 0.4, propCart);
      for (let i = 0; i < 3; i++) put(-14, 6 + i * 4.6, 0, fodderStack);
      put(-4, 19, R() * TAU, propCookfire);
      for (const along of [-9, 1]) put(along, 21, Math.PI / 2, (B, r) => propLeanTo(B, r, color(pickR(r, cfg.canvasWorn), 0.1, r)));
      put(-15, -4, R() * TAU, propWoodpile);
    },
    pens(K, R, put, c, spot) {
      const [cx, cz] = spot(0, 0),
        animals = [];
      for (const [along, across] of [
        [-5, -9],
        [5, 8],
      ]) {
        const [x, z] = spot(along, across);
        thornPen(K.kit.wood, R, K.sp, x, z);
        if (K.gateFar) {
          thornPen(K.gateFar, mulberry32(Math.round(x + z)), K.sp, x, z, true);
          if (penFlock) animals.push(...penFlock(K.sp, x, z).animals);
        }
        put(along + 8.6, across, 0, propPlankTrough);
      }
      if (animals.length) K.flocks.push({ x: cx, z: cz, y: K.sp.ground(cx, cz), animals });
      put(-9, 8, 0, fodderStack);
      put(9, -9, 0, fodderStack);
      put(-11, -1, 0, (B, r) => B.stone.add(shapes.sph, dim(cfg.tipped, 0.9 + r() * 0.2), transform(0, -0.3, 0, 3.4, 0.9, 2.6, r() * TAU)));
      put(11, 15, Math.PI / 2, (B, r) => propLeanTo(B, r, color(pickR(r, cfg.canvasWorn), 0.1, r)));
      put(8, 15, R() * TAU, propCookfire);
    },
    well(K, R, put) {
      put(0, 0, R() * TAU, propDesertWell);
      for (const s of [-1, 1]) put(s * 4.3, 0.6, s * 0.3, propPlankTrough);
    },
    midden(K, R, put) {
      put(0, 0, R() * TAU, midden);
    },
    graves(K, R, put, c) {
      cemetery(K, R, c);
    },
  };

  function unfit(K, u, v, w, d) {
    const y = [-1, 1].flatMap(a => [-1, 1].map(b => K.G(u + (a * w) / 2, v + (b * d) / 2)));
    return Math.min(...y) < K.f.water + cfg.groundDry || Math.max(...y) - Math.min(...y) > cfg.groundSlope * Math.max(w, d);
  }

  function gateGrounds(K, R, g, i) {
    const { kinds, at } = outskirtsData,
      G = gateFrame(K.p, g),
      side = [-G.out[1], G.out[0]],
      turn = Math.atan2(G.out[1], G.out[0]);
    for (const [kind, out, across, w = kinds[kind].w, d = kinds[kind].d] of at[K.f.id]?.[i] ?? []) {
      const spot = (da, dc) =>
          K.f.world(G.u + G.out[0] * (out + da) + side[0] * (across + dc), G.v + G.out[1] * (out + da) + side[1] * (across + dc)),
        c = { ...kinds[kind], u: G.u + G.out[0] * out + side[0] * across, v: G.v + G.out[1] * out + side[1] * across, w, d },
        put = (da, dc, ry, prop) => {
          const [x, z] = spot(da, dc);
          const y = K.sp.ground(x, z),
            yaw = K.f.yaw + turn + ry;
          kitAt(K.kit, x, y, z, yaw, false, prop, R);
          const far = distantProp.get(prop);
          if (K.gateFar && far) {
            kitPush(x, y, z, yaw);
            far(K.gateFar);
            kitPop();
          }
        };
      if (unfit(K, c.u, c.v, w, d)) K.left.push(`${kind} outside gate ${i} of ${K.f.id}`);
      else grounds[kind](K, R, put, c, spot);
    }
  }

  const FORT_STREAM = 7919;
  function outlyingForts(K) {
    if (!townFort) return;
    const R = mulberry32(seed * FORT_STREAM + Math.round(K.f.x));
    for (const fort of K.p.forts ?? []) {
      if (unfit(K, fort.u, fort.v, fort.w, fort.d)) K.left.push(`the fort at ${fort.u}, ${fort.v} of ${K.f.id}`);
      else townFort(K, R, fort);
    }
  }

  function buildOutskirts(K, R, detailOnly) {
    K.left = [];
    K.flocks = [];
    if (!detailOnly) {
      K.gateFar = new Builder();
      K.gateFar.M = kitFrame;
    }
    K.p.gates.forEach((g, i) => {
      if (g.outside === 'camp') gateCamp(K, R, g);
      else if (g.outside === 'shacks') gateShacks(K, R, g);
      if (g.fields) gateFields(K, R, g);
    });
    if (K.p.compound) garrisonCompound(K, R);
    K.p.gates.forEach((g, i) => gateGrounds(K, R, g, i));
    outlyingForts(K);
  }

  return {
    gateCamp,
    gateShacks,
    garrisonCompound,
    compoundYard,
    gateFields,
    picketLine,
    midden,
    gateGrounds,
    outlyingForts,
    buildOutskirts,
  };
}
