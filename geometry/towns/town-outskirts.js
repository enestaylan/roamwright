/**
 * Walled-town outskirts built into a town pass: traders' tent camps and poor shacks outside gates,
 * walled irrigated field plots and threshing floors along gate roads, a stone-walled garrison
 * compound with barracks, stables, storehouse, training pells and supply yard, and configured
 * outlying grounds (caravan staging with picket lines, livestock thorn pens, roadside wells,
 * middens and burial grounds) with distant silhouettes. Worker-safe (no DOM or WebGL).
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { gateFrame } from './land-town-ground.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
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
 * @param {Function} options.palmGrove Palm-grove placer `(kit, random, spots)`.
 * @param {Function} options.placeHouse Town house placer `(kit, random, u, v, spec)`.
 * @param {Function} options.createPlantList Factory creating a crop plant collector for `gateFields`.
 * @param {Function} [options.townFort] Outlying fort builder `(kit, random, fort)` for the layout's `forts`.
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
    propStall,
    propStandard,
    propStores,
    propTentS,
    propWagon,
    propWoodpile,
  } = props;

  // A camp before a gate: tents in rows either side of the road, their doors to it, with fires, goods and stalls nearest the wall.
  function gateCamp(kit, random, g) {
    const G = gateFrame(kit.p, g),
      side = [-G.out[1], G.out[0]],
      place = (along, across, ry, fn) => {
        const u = G.u + G.out[0] * along + side[0] * across,
          v = G.v + G.out[1] * along + side[1] * across,
          [x, z] = kit.f.world(u, v),
          y = kit.Y(u, v);
        if (y < kit.f.water + cfg.shoreClear) return;
        kitAt(kit.kit, x, y, z, kit.f.yaw + Math.atan2(G.out[1], G.out[0]) + ry, false, fn, random);
      };
    for (let row = 0; row < 3; row++)
      for (let n = 0; n < 7; n++)
        for (const sideSign of [-1, 1]) {
          if (random() < 0.18) continue;
          const along = 26 + n * 12 + (random() - 0.5) * 4,
            across = sideSign * (11 + row * 10 + (random() - 0.5) * 3),
            cloth = color(pickR(random, cfg.canvas), 0.08, random),
            big = random() < 0.25;
          place(along, across, (sideSign > 0 ? 0 : Math.PI) + (random() - 0.5) * 0.3, (B, r) =>
            propTentS(B, r, cloth, big ? 4.6 : 3.4, big ? 6.4 : 4.6, big ? 2.9 : 2.2),
          );
          if (random() < 0.3) place(along + 5, across - sideSign * 4.5, random() * TAU, propCookfire);
          if (random() < 0.4) place(along - 5, across - sideSign * 3.5, random() * TAU, propGoods);
        }
    for (let n = 0; n < 5; n++) for (const s of [-1, 1]) place(9 + n * 5.5, s * 7.5, s > 0 ? 0 : Math.PI, propStall);
  }

  // Poor one-storey mud-brick shacks straggling along the road outside a gate, doors facing toward it.
  function gateShacks(kit, random, g) {
    const G = gateFrame(kit.p, g),
      side = [-G.out[1], G.out[0]];
    for (let n = 0; n < 22; n++) {
      const sideSign = n % 2 ? 1 : -1,
        along = 20 + n * 7 + random() * 4,
        across = sideSign * (9 + random() * 26),
        u = G.u + G.out[0] * along + side[0] * across,
        v = G.v + G.out[1] * along + side[1] * across;
      placeHouse(kit, random, u, v, {
        district: 'village',
        w: 4.5 + random() * 3,
        d: 4 + random() * 2.5,
        n: 1,
        rot: kit.f.yaw + facing(-sideSign * side[0], -sideSign * side[1]) + (random() - 0.5) * 0.9,
      });
    }
  }

  // The compound's yard: well with troughs before the barracks, supply wagons and carts along the back wall,
  // two rows of soldiers' tents, stores under flies, woodpile, spear racks, crates and goods.
  function compoundYard(kit, random, compound) {
    const put = (du, dv, ry, prop) => setDown(kit, random, compound.u + du, compound.v + dv, ry, prop),
      halfWide = compound.w / 2,
      halfDeep = compound.d / 2;
    put(-6, -6, 0.3, propDesertWell);
    for (const dv of [-11, -2]) put(-13, dv, Math.PI / 2, propPlankTrough);
    for (let i = 0; i < 6; i++) put(-6 + i * 5, halfDeep - 9, (random() - 0.5) * 0.12, i % 3 === 2 ? propCart : propWagon);
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 5; i++) {
        if (random() < 0.15) continue;
        const cloth = color(cfg.armyCanvas, 0.06, random);
        put(14 + i * 6, -halfDeep + 12 + row * 13, row ? Math.PI : 0, (B, r) => propTentS(B, r, cloth));
      }
    put(24, -halfDeep + 18.5, random() * TAU, propCookfire);
    put(-halfWide + 12, -6, Math.PI / 2, propStores);
    put(halfWide - 10, halfDeep - 9, 0, propStores);
    put(-halfWide + 16, halfDeep - 4, 0, propWoodpile);
    for (const du of [-44, -24]) put(du, 0.5, 0, propRack);
    put(-halfWide + 7, 2, 0.2, (B, r) => propCrates(B, r, 3));
    put(-22, halfDeep - 5, 0, propGoods);
  }

  // A stone-walled garrison compound outside the city: two barrack blocks, headquarters with tower and standard,
  // stables, storehouse, training pells and straw archery butts, door lanterns and gate braziers.
  function garrisonCompound(kit, random, compound = kit.p.compound) {
    const stone = color(0x9c9484),
      lamps = [],
      house = (du, dv, width, depth, height, form, n, rot = 0, style = 'estate', col = 0xa39a88) => {
        const [x, z] = kit.f.world(compound.u + du, compound.v + dv);
        genHouse(kit.kit, {
          x,
          y: kit.Y(compound.u + du, compound.v + dv),
          z,
          w: width,
          d: depth,
          h: height,
          rot: kit.f.yaw + rot,
          style,
          form,
          col: color(col, 0.05, random),
          rc: color(0x6a4a3a, 0.08, random),
          seed: 7300 + ((du * 11 + dv * 5) | 0),
          rise: 3.2,
          n,
          found: 1.5,
          center: true,
        });
        kit.solid(compound.u + du, compound.v + dv, rot ? depth / 2 : width / 2, rot ? width / 2 : depth / 2);
      },
      lit = (du, dv, d) => {
        const u = compound.u + du,
          y = kit.Y(u, compound.v + dv) + cfg.compoundLamp.y;
        for (const s of [-1, 1]) lamps.push([u + s * cfg.compoundLamp.side, compound.v + dv - d / 2, y, 0, 0]);
      };
    courtWall({ ...kit, stone: kit.grey, p: { ...kit.p, round: false } }, compound.u, compound.v, compound.w, compound.d, 5.5, stone);
    for (const [du, dv, w, d, h, n] of [
      [-34, 30, 44, 11, 5.6, 2],
      [-34, 10, 44, 11, 5.6, 2],
      [36, 24, 20, 16, 8.4, 3],
    ]) {
      house(du, dv, w, d, h, 'hip', n);
      lit(du, dv, d);
    }
    house(48, 24, 8, 8, 13, 'tower', 4);
    house(compound.w / 2 - 7.5, -14, 40, 9, 4.2, 'flat', 1, Math.PI / 2, 'adobe', cfg.yardBrick);
    house(-compound.w / 2 + 7.5, -27, 26, 9, 4.6, 'flat', 1, -Math.PI / 2, 'adobe', cfg.yardBrick);
    const [sx, sz] = kit.f.world(compound.u + 22, compound.v + 10);
    kitAt(kit.kit, sx, kit.Y(compound.u + 22, compound.v + 10), sz, kit.f.yaw, false, propStandard, random);
    kit.doors.push({ lamps, fires: [-1, 1].map(s => [compound.u + 22 + s * cfg.standardFire[0], compound.v + 10 + cfg.standardFire[1]]) });
    for (let i = 0; i < 10; i++) {
      const u = compound.u - 40 + (i % 5) * 9,
        v = compound.v - 22 - ((i / 5) | 0) * 12,
        y = kit.Y(u, v);
      kit.wood.add(shapes.cyl6, color(0x5a4632, 0.12, random), transform(u, y - 0.3, -v, 0.3, 2.2, 0.3));
      if (i >= 5) kit.wood.add(shapes.cyl16, color(0xb9a66e, 0.1, random), transform(u + 3, y + 0.5, -v, 1.3, 0.35, 1.3, 0, Math.PI / 2));
    }
    compoundYard(kit, random, compound);
  }

  function rough(K, u, v, w, d) {
    const y = [-1, 1].flatMap(a => [-1, 1].map(b => K.G(u + (a * w) / 2, v + (b * d) / 2)));
    return Math.max(...y) - Math.min(...y) > 2.2 || Math.min(...y) < 1.4;
  }

  // Worked walled field plots and a threshing floor along one side (`g.fields`: 1 or -1) of a gate road.
  function gateFields(town, random, g) {
    const frame = gateFrame(town.p, g),
      side = [-frame.out[1] * g.fields, frame.out[0] * g.fields],
      palms = [],
      plant = createPlantList();
    let floor = false;
    for (let along = 24; along < 170; along += 26 + random() * 10)
      for (let row = 0; row < 2; row++) {
        if (random() < 0.22) continue;
        const width = 18 + random() * 12,
          depth = 16 + random() * 10,
          across = 13 + row * 37 + width / 2 + (random() - 0.5) * 4,
          u = frame.u + frame.out[0] * along + side[0] * across,
          v = frame.v + frame.out[1] * along + side[1] * across,
          ry = Math.atan2(frame.out[0], -frame.out[1]) + (random() - 0.5) * 0.25 + (row ? Math.PI : 0);
        if (rough(town, u, v, width, depth)) continue;
        if (!floor && row === 1 && random() < 0.5) {
          setDown(town, random, u, v, 0, (kit, r) => threshingFloor(kit, r, 7 + random() * 2));
          floor = true;
          continue;
        }
        const c = Math.cos(town.f.yaw + ry),
          s = Math.sin(town.f.yaw + ry);
        setDown(town, random, u, v, ry, (kit, r) => {
          for (const [px, pz] of fieldPlot(kit, r, width, depth, plant)) {
            const x = px * c + pz * s,
              z = -px * s + pz * c,
              [wx, wz] = town.f.world(u, v);
            palms.push([wx + x, wz + z]);
          }
        });
      }
    palmGrove({ ...town, f: { world: (x, z) => [x, z] }, Y: (x, z) => town.sp.ground(x, z) }, random, palms);
    town.orders.push(...plant.orders());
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

  // A town's midden: heaps of ash and tipped earth, sherds and bones strewn over them.
  function midden(builders, random) {
    for (let i = 0; i < 5; i++) {
      const a = random() * TAU,
        r = random() * 3.6,
        s = 2.4 + random() * 2.8;
      builders.stone.add(
        shapes.sph,
        dim(i % 2 ? cfg.ash : cfg.tipped, 0.82 + random() * 0.36),
        transform(Math.cos(a) * r, -0.12 * s, Math.sin(a) * r, s, s * 0.36, s * 0.8, random() * TAU),
      );
    }
    for (let i = 0; i < 34; i++) {
      const a = random() * TAU,
        radius = Math.sqrt(random()) * 6,
        y = 0.5 * Math.max(0, 1 - radius / 4.5),
        isBone = i % 4 === 0;
      if (isBone)
        builders.cloth.add(
          shapes.cyl6,
          dim(cfg.bone, 0.85 + random() * 0.25),
          transform(Math.cos(a) * radius, y + 0.04, Math.sin(a) * radius, 0.05, 0.3 + random() * 0.25, 0.05, random() * TAU, Math.PI / 2),
        );
      else
        builders.cloth.box(
          Math.cos(a) * radius,
          y + 0.03,
          Math.sin(a) * radius,
          0.1 + random() * 0.2,
          0.03,
          0.08 + random() * 0.16,
          dim(cfg.sherd, 0.75 + random() * 0.5),
          random() * TAU,
          (random() - 0.5) * 0.5,
        );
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
    caravan(kit, random, put) {
      put(-11, -15, random() * TAU, propDesertWell);
      for (const a of [0.4, 2.5, 4.5]) put(-11 + Math.sin(a) * 4.4, -15 + Math.cos(a) * 4.4, a, propPlankTrough);
      for (const along of [-3, 7]) {
        put(along, 2, Math.PI / 2, (B, r) => picketLine(B, r, 28));
        for (let i = 0; i < 6; i++)
          if (random() < 0.75)
            put(
              along + 2.4,
              -10 + i * 4.8 + (random() - 0.5),
              random() * TAU,
              i % 3 ? propGoods : (B, r) => propCrates(B, r, 2 + ((r() * 2) | 0)),
            );
      }
      put(13, 14, Math.PI / 2, propStores);
      put(13, -9, 0.2 + random() * 0.3, propWagon);
      put(14, -1, -0.3 + random() * 0.4, propCart);
      for (let i = 0; i < 3; i++) put(-14, 6 + i * 4.6, 0, fodderStack);
      put(-4, 19, random() * TAU, propCookfire);
      for (const along of [-9, 1]) put(along, 21, Math.PI / 2, (B, r) => propLeanTo(B, r, color(pickR(r, cfg.canvasWorn), 0.1, r)));
      put(-15, -4, random() * TAU, propWoodpile);
    },
    pens(kit, random, put, c, spot) {
      const [cx, cz] = spot(0, 0),
        animals = [];
      for (const [along, across] of [
        [-5, -9],
        [5, 8],
      ]) {
        const [x, z] = spot(along, across);
        thornPen(kit.kit.wood, random, kit.sp, x, z);
        if (kit.gateFar) {
          thornPen(kit.gateFar, mulberry32(Math.round(x + z)), kit.sp, x, z, true);
          if (penFlock) animals.push(...penFlock(kit.sp, x, z).animals);
        }
        put(along + 8.6, across, 0, propPlankTrough);
      }
      if (animals.length) kit.flocks.push({ x: cx, z: cz, y: kit.sp.ground(cx, cz), animals });
      put(-9, 8, 0, fodderStack);
      put(9, -9, 0, fodderStack);
      put(-11, -1, 0, (B, r) => B.stone.add(shapes.sph, dim(cfg.tipped, 0.9 + r() * 0.2), transform(0, -0.3, 0, 3.4, 0.9, 2.6, r() * TAU)));
      put(11, 15, Math.PI / 2, (B, r) => propLeanTo(B, r, color(pickR(r, cfg.canvasWorn), 0.1, r)));
      put(8, 15, random() * TAU, propCookfire);
    },
    well(K, R, put) {
      put(0, 0, R() * TAU, propDesertWell);
      for (const s of [-1, 1]) put(s * 4.3, 0.6, s * 0.3, propPlankTrough);
    },
    // and the places of the birds that scavenge on it, for the page to stand them there
    midden(K, R, put, c, spot) {
      put(0, 0, R() * TAU, midden);
      for (let i = 0; i < 3; i++) {
        const a = R() * TAU,
          r = 1 + R() * 3.5,
          [x, z] = spot(Math.cos(a) * r, Math.sin(a) * r);
        (K.perches ??= []).push({ x, y: K.sp.ground(x, z) + 0.5 * Math.max(0, 1 - r / 4.5) + 0.05, z, yaw: R() * TAU });
      }
    },
    graves(K, R, put, c) {
      cemetery(K, R, c);
    },
  };

  function unfit(K, u, v, w, d) {
    const y = [-1, 1].flatMap(a => [-1, 1].map(b => K.G(u + (a * w) / 2, v + (b * d) / 2)));
    return Math.min(...y) < K.f.water + cfg.groundDry || Math.max(...y) - Math.min(...y) > cfg.groundSlope * Math.max(w, d);
  }

  function gateGrounds(kit, random, g, i) {
    const { kinds, at } = outskirtsData,
      G = gateFrame(kit.p, g),
      side = [-G.out[1], G.out[0]],
      turn = Math.atan2(G.out[1], G.out[0]);
    for (const [kind, out, across, width = kinds[kind].w, depth = kinds[kind].d] of at[kit.f.id]?.[i] ?? []) {
      const spot = (da, dc) =>
          kit.f.world(G.u + G.out[0] * (out + da) + side[0] * (across + dc), G.v + G.out[1] * (out + da) + side[1] * (across + dc)),
        plot = {
          ...kinds[kind],
          u: G.u + G.out[0] * out + side[0] * across,
          v: G.v + G.out[1] * out + side[1] * across,
          w: width,
          d: depth,
        },
        put = (da, dc, ry, prop) => {
          const [x, z] = spot(da, dc);
          const y = kit.sp.ground(x, z),
            yaw = kit.f.yaw + turn + ry;
          kitAt(kit.kit, x, y, z, yaw, false, prop, random);
          const far = distantProp.get(prop);
          if (kit.gateFar && far) {
            kitPush(x, y, z, yaw);
            far(kit.gateFar);
            kitPop();
          }
        };
      if (unfit(kit, plot.u, plot.v, width, depth)) kit.left.push(`${kind} outside gate ${i} of ${kit.f.id}`);
      else grounds[kind](kit, random, put, plot, spot);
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

  function buildOutskirts(kit, random, detailOnly) {
    kit.left = [];
    kit.flocks = [];
    kit.perches = [];
    if (!detailOnly) {
      kit.gateFar = new Builder();
      kit.gateFar.M = kitFrame;
    }
    kit.p.gates.forEach((g, i) => {
      if (g.outside === 'camp') gateCamp(kit, random, g);
      else if (g.outside === 'shacks') gateShacks(kit, random, g);
      if (g.fields) gateFields(kit, random, g);
    });
    if (kit.p.compound) garrisonCompound(kit, random);
    kit.p.gates.forEach((g, i) => gateGrounds(kit, random, g, i));
    outlyingForts(kit);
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
