/**
 * Shows a quarter of a town of today: the houses near the eye in full, those farther off with less and less of what cannot be seen,
 * the streets under them, all in a handful of draws. Houses are made as they are wanted, one at a time. One form passes into the next
 * pixel by pixel over a stretch of distance, so nobody who moves sees a house change.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   view = createCityQuarterView({
 *     Batch: createPieceBatch({ renderer, camera }),
 *     group: scene,
 *     quarter: planQuarter({ seed: 7 }),
 *     uniforms,
 *     glassUniforms: cityGlassUniforms(uniforms, null),
 *   });
 * view.update(camera.position); // each frame
 * ```
 *
 * @level place
 * @need a quarter of a town of today drawn, near and far
 * @module
 */

import { Frustum, Matrix4, Sphere } from 'three';
import { CityFaces, facesApart, ROOM } from '../../geometry/builder/city-surface.js';
import { buildHouse } from '../../geometry/towns/city-building.js';
import { buildQuarterPiece } from '../../geometry/towns/city-quarter.js';
import { LEVEL } from '../../geometry/towns/city-window.js';
import { createCityGlass } from './city-glass.js';
import { createCityMaterial } from './city-material.js';
import { cityGeometry } from './city-mesh.js';
import { byThings } from '../../motion/visitor/places-laid.js';
import { comersOf, createWorldComers } from '../../motion/visitor/world-comers.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { CHANGE_SECONDS, givingWayOf } from '../materials/material-lod.js';

/** How far a level of detail reaches, metres from the eye: in full, with less, how much farther it is made ready and kept, and how near the things of its streets are drawn. */
export const CITY_REACH = Object.freeze({ near: 60, middle: 190, kept: 1.12, fittings: 260, marks: 300, small: 70 });

const CHANGES = 6; // how many houses may dissolve at once from one form into the next; any more change in one frame

const STREAMED = 8 << 20, // bytes a frame may copy on the card to make its buffers larger
  SENT = 2 << 20, // bytes of a house's faces a frame may send to the card: a tower has 25 million, which held one frame 8 to 24 milliseconds
  FIRST = Object.freeze({ houses: 1 << 18, glass: 1 << 16, shops: 1 << 14, things: 1 << 17 }); // vertices the streamed batches have room for at first

const BEHIND = 1000; // metres farther off a house counts that is not before the camera, when it is asked which is made next
const { front: _, shop: __, ...WINDOWS } = ROOM; // what lies behind a pane near by that is no shop's
const ITEM = 4; // metres from where a thing of a street stands to its farthest end
const UNTENDED = 30; // milliseconds after which no frame seems to make room
const OPENING = 1 / 30; // seconds of a frame that it may take until the first view stands: only a loading bar moves then
const SLOWEST = 1 / 60; // seconds: `update` begins no further house once it has taken its share of a frame

/**
 * The glass of a quarter's houses near by, in two: a program that knows of shops alone, and one that knows of every other room.
 *
 * @param {ReturnType<typeof import('./city-glass.js').cityGlassUniforms>} glassUniforms What its windows share.
 * @returns {{ windows: import('three').Material, shops: import('three').Material }} As `createCityQuarterView` takes them.
 */
export function quarterGlass(glassUniforms) {
  return {
    windows: createCityGlass(glassUniforms, { rooms: Object.keys(WINDOWS) }),
    shops: createCityGlass(glassUniforms, { rooms: ['shop'] }),
  };
}

/**
 * Builds the view of a quarter. Its streets and every house's plainest form are made at once; the rest comes with `update`.
 *
 * @param {object} options
 * @param {Function} options.Batch The class made by `createPieceBatch` for the renderer and the camera.
 * @param {import('three').Camera} [options.camera] The eye: the houses before it are then made first, and `raised` tells of them by themselves.
 * @param {import('three').Object3D} options.group Where the batches are added.
 * @param {ReturnType<typeof import('../../geometry/towns/city-quarter.js').planQuarter>} options.quarter The quarter.
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} options.uniforms What its surfaces share.
 * @param {ReturnType<typeof import('./city-glass.js').cityGlassUniforms>} options.glassUniforms What its windows share.
 * @param {import('three').Material} [options.walls] What all that is not glass is drawn with, `createCityMaterial(uniforms)`, where it was made before the houses
 *   (`drawAhead`); the view lets go of it. `windows` and `shops` the same for the glass, `quarterGlass(glassUniforms)`.
 * @param {import('three').Material} [options.windows]
 * @param {import('three').Material} [options.shops]
 * @param {object[]} [options.beyond=[]] Houses always drawn in their plainest form, as a skyline round the quarter.
 * @param {(spec: object, level: number) => object | Promise<object>} [options.makeHouse] Makes a house's faces; `buildHouse` on the page if not
 *   given. One that asks a worker answers with a promise (`orderCityHouses`).
 * @param {(items: object[]) => Promise<object>} [options.makeThings] Has a worker make what stands in one stretch of a street (`orderStreetThings`), as `orderCityHouses` brings it along: it is then made as somebody comes near
 *   and let go behind them. Without it all of it is made here at once, as no frame has the time later.
 * @param {ReturnType<typeof createWorldComers>} [options.comers] Who has what is near made (`world.comers`): that of the world the group is in, or its own.
 * @param {object[]} [options.plain=[]] The plainest forms of the first of its houses, in their order, where a worker has made them beforehand: `buildHouse` at
 *   `LEVEL.far`. The others are made here.
 * @param {Partial<typeof CITY_REACH>} [options.reach] Changes to {@link CITY_REACH}.
 * @param {() => number} [options.now] The clock, seconds, by which a house dissolves from one form into the next.
 * @returns {{ update: (eye: import('three').Vector3, share?: number) => boolean, setReach: (scale: number) => void, faces: () => number, raised: () => number,
 *   dispose: () => void }} `update`, once a frame: shows the level each house is due and makes what is missing for up to `share`
 *   seconds, the nearest first; true once nothing is missing and no house is changing. `setReach`: all distances times this, for a slower device. `faces`: how many
 *   faces the levels now shown have. `raised()`: how much of it `all` stands, from 0 to 1, and how much of what is `inSight`, for `world.tellRaised`.
 */
export function createCityQuarterView({
  Batch,
  camera = null,
  group,
  quarter,
  uniforms,
  glassUniforms,
  walls = createCityMaterial(uniforms),
  windows = quarterGlass(glassUniforms).windows,
  shops = quarterGlass(glassUniforms).shops,
  beyond = [],
  makeHouse = (spec, level) => buildHouse(spec, { level }),
  makeThings = makeHouse.things ?? null,
  comers = comersOf(group),
  plain: madePlain = [],
  reach = {},
  now = () => performance.now() / 1000,
}) {
  const far = { ...CITY_REACH, ...reach },
    solid = walls,
    laid = createCityMaterial(uniforms, { over: true }),
    panes = windows,
    shopPanes = shops,
    flatPanes = createCityGlass(glassUniforms, { over: true }),
    batchOf = (material, casts) => {
      const batch = new Batch(material, 0, 0, undefined, true);
      batch.castShadow = casts;
      batch.receiveShadow = true;
      group.add(batch);
      return batch;
    },
    batches = {
      ground: batchOf(solid, false),
      things: batchOf(solid, true),
      marks: batchOf(laid, false),
      houses: batchOf(solid, true),
      farHouses: batchOf(solid, true),
      glass: batchOf(panes, false),
      shops: batchOf(shopPanes, false),
      farGlass: batchOf(flatPanes, true), // a whole front from afar is a pane: it throws the house's shadow
    };
  // Whether all of these faces have room, `[batch, faces]` each. Where they have not, more is made a share at a time: grown at once, a batch of a
  // million corners copied within one frame held it half a second.
  const allFit = wanted => wanted.reduce((fits, [batch, { faces }]) => (!faces || batch.prepareRoom(faces * 4)) && fits, true);
  let roomMade = 0; // when
  function makeRoom() {
    let left = STREAMED;
    roomMade = performance.now();
    foresee();
    for (const batch of Object.values(batches)) if (left > 0) left -= batch.tend(left);
  }
  const kind = cityGeometry(new CityFaces().parts());
  for (const [name, corners] of Object.entries(FIRST)) {
    batches[name].reserve(corners);
    batches[name].expect(kind);
  }
  // What a house is drawn with while one form of it gives way to the next: its finer form, its plainer one, and the finer one's share.
  const waysFrom = finer => {
      const last = finer === LEVEL.middle;
      return Array.from({ length: CHANGES }, () => {
        const share = { value: 0 },
          view = (batch, material, beyond) => batch.materialView(givingWayOf(material, share, beyond));
        return {
          share,
          taken: false,
          finer: {
            walls: view(batches.houses, solid, false),
            glass: view(batches.glass, panes, false),
            shops: view(batches.shops, shopPanes, false),
          },
          plainer: {
            walls: view(last ? batches.farHouses : batches.houses, solid, true),
            glass: view(last ? batches.farGlass : batches.glass, last ? flatPanes : panes, true),
            shops: last ? null : view(batches.shops, shopPanes, true),
          },
        };
      });
    },
    ways = [LEVEL.near, LEVEL.middle].map(waysFrom);
  // A mirror's picture is small and trembles: in it a house near by stands in its middle form, which no eye sees but there.
  const onLayer = (layer, view) => {
      view.layers.set(layer);
      return view;
    },
    houseViews = layer => ({
      walls: onLayer(layer, batches.houses.materialView(solid)),
      glass: onLayer(layer, batches.glass.materialView(panes)),
      shops: onLayer(layer, batches.shops.materialView(shopPanes)),
    }),
    unmirrored = houseViews(RENDER_LAYERS.unmirrored),
    mirrored = houseViews(RENDER_LAYERS.mirrorOnly);
  let scale = 1,
    opened = !camera; // once all that stands before the camera at first is made: until then nothing dissolves, and more is made a frame

  // What is small is made as one comes near and let go again behind one's back; and so are all things of the streets, where a worker makes them.
  const itemsOf = Map.groupBy(makeThings ? (quarter.fittings?.items ?? []) : [], ({ leg }) => leg),
    comes = ({ kind }) => kind === 'small' || (kind === 'fittings' && !!makeThings),
    // of the ball about a piece: a street tells no breadth, and is as long as its things lie
    radiusOf = ({ x, z, wide, of }) =>
      wide * Math.SQRT1_2 || (itemsOf.get(of) ?? []).reduce((most, item) => Math.max(most, Math.hypot(item.x - x, item.z - z) + ITEM), 0),
    manyOf = ({ of }) => itemsOf.get(of)?.length || 1,
    sofar = { many: 0, corners: 0 }, // of the things made till now, by which those that are still to come are foreseen
    weighed = (made, many) => {
      const note = parts => {
        sofar.many += many;
        sofar.corners += (parts?.faces ?? 0) * 4;
        return parts;
      };
      return typeof made?.then === 'function' ? made.then(note) : note(made);
    },
    own = comers ? null : createWorldComers(),
    keeper = comers ?? own,
    things = keeper.add(
      quarter.pieces.filter(comes).map(piece => ({
        ...{ x: piece.x, y: quarter.heightAt?.(piece.x, piece.z) ?? 0, z: piece.z, radius: radiusOf(piece) },
        reach: () => far[piece.kind === 'small' ? 'small' : 'fittings'] * scale,
        many: manyOf(piece),
        make: () => weighed(makeThings ? makeThings(itemsOf.get(piece.of) ?? []) : buildQuarterPiece(quarter, piece), manyOf(piece)),
        ...(piece.kind === 'fittings' && { holds: byThings(itemsOf.get(piece.of) ?? []) }), // whoever sits on its benches
        stand: standThings,
      })),
    );
  // By the share of them that is seen, how they are drawn while they come into view: there from the first, so that it is linked before the world opens.
  const comingThings = new Map(keeper.places.shares.map(share => [share, batches.things.materialView(givingWayOf(solid, share))]));
  function standThings(parts, isShown, place = null, isAwaited = false) {
    if (!parts.faces) return { show() {}, letGo() {} };
    if (!allFit([[batches.things, parts]])) {
      if (performance.now() - roomMade > UNTENDED) makeRoom(); // before a world is shown nobody calls `update`
      return null;
    }
    const id = batches.things.add(cityGeometry(parts));
    let share = place && opened && isShown && !isAwaited ? keeper.places.slot() : null;
    const whole = () => {
      if (!share) return;
      keeper.places.free(share);
      share = null;
      batches.things.setView(id);
    };
    batches.things.show(id, isShown);
    if (share) {
      batches.things.setView(id, comingThings.get(share));
      void place.come(share).then(whole);
    }
    return {
      comes: !!share,
      show: is => batches.things.show(id, is),
      letGo() {
        whole();
        batches.things.remove(id);
      },
    };
  }
  let last = null;
  function secondsSince(moment) {
    const seconds = last === null ? 0 : moment - last;
    last = moment;
    return seconds;
  }

  // Adds what is there from the first, `[batch, faces]` each, with room made for all of it at once.
  function addAll(rows) {
    const corners = new Map();
    for (const [batch, { faces }] of rows) corners.set(batch, (corners.get(batch) ?? 0) + faces * 4);
    for (const [batch, many] of corners) batch.reserve(many);
    return rows.map(([batch, parts]) => batch.add(cityGeometry(parts)));
  }
  const laidPieces = quarter.pieces
      .filter(piece => !comes(piece))
      .map(piece => [
        ...(piece.kind === 'marks'
          ? [batches.marks, far.marks]
          : piece.kind === 'fittings'
            ? [batches.things, far.fittings]
            : [batches.ground, Infinity]),
        buildQuarterPiece(quarter, piece),
      ])
      .filter(([, , { faces }]) => faces),
    laidIds = addAll(laidPieces.map(([batch, , parts]) => [batch, parts])),
    pieces = laidPieces.map(([batch, reaches, { sphere }], i) => ({ batch, id: laidIds[i], sphere, reaches }));

  // The batches a house's faces of one level go into, `[batch, faces, which of its views]` each.
  const rowsOf = ({ walls, glass, apart }, level) => {
    const isFar = level === LEVEL.far,
      [shops, others] = isFar ? [] : apart;
    return [
      [isFar ? batches.farHouses : batches.houses, walls, 'walls'],
      [isFar ? batches.farGlass : batches.glass, isFar ? glass : others, 'glass'],
      [batches.shops, shops, 'shops'],
    ].filter(([, faces], i) => !i || faces?.faces);
  };
  // Puts a house's faces of one level into the batches, or takes those that are there by their `ids`; what it returns takes them out, hides them or
  // shows them, whole or through views.
  function keep(parts, level, ids = null) {
    const held = rowsOf(parts, level).map(([batch, faces, kind], i) => [kind, batch, ids ? ids[i] : batch.add(cityGeometry(faces))]);
    let shown = true,
      views = null;
    return {
      faces: parts.walls.faces + parts.glass.faces,
      show(on, through = null) {
        if (on === shown && through === views) return;
        for (const [kind, batch, id] of held) {
          batch.show(id, on);
          batch.setView(id, through && through[kind]);
        }
        shown = on;
        views = through;
      },
      remove() {
        for (const [, batch, id] of held) {
          batch.setView(id);
          batch.remove(id);
        }
      },
    };
  }

  const standing = [...quarter.houses, ...quarter.landmarks],
    // a landmark brings its own maker
    formOf = (spec, level) => (spec.make ? spec.make(spec, { level }) : makeHouse(spec, level));

  const every = [...standing, ...beyond],
    plains = every.map((spec, i) => madePlain[i] ?? (spec.make ?? buildHouse)(spec, { level: LEVEL.far })),
    plainIds = addAll(plains.flatMap(parts => rowsOf(parts, LEVEL.far)));
  let given = 0;
  const houses = every.map((spec, i) => {
    const parts = plains[i],
      [x, y, z, radius] = parts.walls.sphere,
      plain = keep(parts, LEVEL.far, plainIds.slice(given, (given += parts.glass.faces ? 2 : 1))),
      wide = Math.max(...spec.footprint.map(([px, pz]) => Math.hypot(px - x, pz - z))),
      round = spec.footprint.reduce((sum, [px, pz], j, all) => sum + Math.hypot(px - all.at(j - 1)[0], pz - all.at(j - 1)[1]), 0);
    return {
      spec,
      x,
      y,
      z,
      radius,
      wide,
      front: Math.max(1, round * spec.height), // square metres
      fixed: i >= standing.length,
      held: [null, null, plain],
      making: false,
      away: 0,
      shown: LEVEL.far,
      change: null,
    };
  });

  // How far the eye is from a house's nearest point, or a little less.
  function measure(house, eye) {
    const { spec, wide } = house;
    house.away = Math.hypot(Math.max(0, Math.hypot(house.x - eye.x, house.z - eye.z) - wide), Math.max(0, eye.y - (spec.y + spec.height)));
  }

  // The finest form a house is due, made a little before it is shown and kept a little after.
  function dueLevel(house) {
    if (house.fixed) return LEVEL.far;
    const ready = far.kept * scale;
    return house.away < far.near * ready ? LEVEL.near : house.away < far.middle * ready ? LEVEL.middle : LEVEL.far;
  }

  // The form a house still lacks: the one it is due, or the middle one, which mirrors show of a house in full; -1 for none.
  function lackedLevel(house, due) {
    if (!house.held[due]) return due;
    return due === LEVEL.near && !house.held[LEVEL.middle] ? LEVEL.middle : -1;
  }

  const arrived = []; // forms that are made and wait for their turn: `[house, level, faces]`
  let coming = null; // the one on its way to the card, a share a frame and drawn only when it is whole: `{ house, level, parts, rows, tickets }`
  function begin([house, level, parts]) {
    parts.apart ??= facesApart(parts.glass, [ROOM.shop]);
    const rows = rowsOf(parts, level);
    if (!allFit(rows)) return false;
    const tickets = rows.map(([batch, faces]) => batch.upload(cityGeometry(faces)));
    coming = { house, level, parts, rows, tickets };
    return true;
  }
  /** Sends up to so many bytes more of the form on its way, and puts it into its house once it is whole; returns the bytes. */
  function send(bytes) {
    const { house, level, parts, rows, tickets } = coming;
    let sent = 0;
    rows.forEach(([batch], i) => {
      if (sent < bytes) sent += batch.stepUpload(tickets[i], bytes - sent);
    });
    if (tickets.some(({ id }) => id < 0)) return sent;
    coming = null;
    house.making = false;
    house.held[level]?.remove();
    house.held[level] = keep(
      parts,
      level,
      tickets.map(({ id }) => id),
    );
    house.held[level].show(false);
    return sent;
  }
  // Until the first view stands only the time counts; then no frame sends more than its share.
  function putArrived(until) {
    let left = opened ? SENT : Infinity;
    while (left > 0 && (coming || (arrived.length && begin(arrived[0]) && arrived.shift()))) {
      left -= send(Math.min(left, SENT));
      if (performance.now() > until) return;
    }
  }

  // Tells each batch what is still to come, so that it grows once for all of it: the fronts of the houses that lack a form, by the corners that
  // the forms made so far took to a square metre of front.
  const known = new Map(); // by level: `{ front, corners: Map(batch, corners) }`
  function learn(house, level, parts) {
    parts.apart ??= facesApart(parts.glass, [ROOM.shop]);
    if (!known.has(level)) known.set(level, { front: 0, corners: new Map() });
    const so = known.get(level);
    so.front += house.front;
    for (const [batch, { faces }] of rowsOf(parts, level)) so.corners.set(batch, (so.corners.get(batch) ?? 0) + faces * 4);
  }
  function foresee() {
    const lacking = [0, 0];
    for (const house of houses)
      for (let level = dueLevel(house); level < LEVEL.far; level++)
        if (!house.held[level] && !(coming?.house === house && coming.level === level)) lacking[level] += house.front;
    for (const batch of [batches.houses, batches.glass, batches.shops])
      batch.toCome = lacking.reduce((sum, front, level) => {
        const so = known.get(level);
        return sum + (so ? Math.ceil((front * (so.corners.get(batch) ?? 0)) / so.front) : 0);
      }, 0);
    const late = things.near().reduce((sum, { stands, many }) => sum + (stands ? 0 : many), 0);
    batches.things.toCome = sofar.many ? Math.ceil((late * sofar.corners) / sofar.many) : null;
  }

  function make(house, level) {
    const made = formOf(house.spec, level);
    house.making = true;
    const arrive = parts => {
      learn(house, level, parts);
      arrived.push([house, level, parts]);
    };
    if (typeof made?.then !== 'function') {
      arrive(made);
      putArrived(0);
      return;
    }
    made.then(arrive, error => {
      house.making = false;
      throw error;
    });
  }

  // The finest form that is made and reaches the eye. One that is shown is kept a little farther out than where it came in.
  function reachingLevel({ held, away, shown }) {
    const reaches = [far.near, far.middle];
    let level = LEVEL.near;
    while (level < LEVEL.far && !(held[level] && away < reaches[level] * scale * (shown <= level ? far.kept : 1))) level++;
    return level;
  }

  // Takes a house from the form it stands in towards the one that reaches it, over a moment where a way is free, and shows what is due.
  function settle(house, due, moment) {
    const { held } = house;
    if (house.change) {
      const { way, finer, comes, since } = house.change,
        done = Math.min(1, (moment - since) / CHANGE_SECONDS);
      way.share.value = comes ? done : 1 - done;
      if (done < 1) {
        held.forEach((form, level) => {
          const through = level === finer ? way.finer : level === finer + 1 ? way.plainer : null;
          form?.show(through !== null, through);
        });
        return;
      }
      way.taken = false;
      house.change = null;
    }
    const level = reachingLevel(house),
      before = house.shown;
    house.shown = level;
    if (Math.abs(level - before) === 1 && held[before]) {
      const finer = Math.min(level, before),
        way = opened && ways[finer].find(({ taken }) => !taken);
      if (way) {
        way.taken = true;
        house.change = { way, finer, comes: level === finer, since: moment };
        return settle(house, due, moment);
      }
    }
    const reflected = level === LEVEL.near && held[LEVEL.middle];
    held.forEach((form, i) => {
      if (!form) return;
      if (reflected && i <= LEVEL.middle) form.show(true, i === level ? unmirrored : mirrored);
      else form.show(i === level);
      if (i >= due) return;
      form.remove();
      held[i] = null;
    });
  }

  const isRaised = house => !house.making && !house.change && lackedLevel(house, dueLevel(house)) < 0;
  const sees = new Frustum(),
    lens = new Matrix4(),
    ball = new Sphere();
  /** Whether a house stands before the camera, behind others or not. */
  const isInSight = ({ x, y, z, radius }) => {
    ball.center.set(x, y, z);
    ball.radius = radius;
    return sees.intersectsSphere(ball);
  };
  function look() {
    camera.updateMatrixWorld();
    sees.setFromProjectionMatrix(
      lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem,
      camera.reversedDepth,
    );
  }
  return {
    raised() {
      const share = of => of.reduce((sum, house) => sum + Number(isRaised(house)), 0) / Math.max(1, of.length),
        before = camera ? (look(), houses.filter(isInSight)) : houses,
        about = things.near().filter(thing => !camera || isInSight(thing)),
        standing = about.filter(({ stands }) => stands).length,
        ofAll = about.length + before.length;
      return { all: share(houses), inSight: ofAll ? (share(before) * before.length + standing) / ofAll : 1 };
    },
    update(eye, share = opened ? SLOWEST / 3 : OPENING) {
      const until = performance.now() + share * 1000;
      makeRoom();
      putArrived(until);
      for (const { batch, id, sphere, reaches } of pieces) {
        if (reaches !== Infinity)
          batch.show(id, Math.hypot(sphere[0] - eye.x, sphere[1] - eye.y, sphere[2] - eye.z) - sphere[3] < reaches * scale);
      }
      const wanted = [],
        moment = now();
      for (const house of houses) {
        measure(house, eye);
        const due = dueLevel(house),
          lacked = house.making ? -1 : lackedLevel(house, due);
        if (lacked >= 0) wanted.push([house, due, lacked]);
        settle(house, due, moment);
      }
      if (camera && (wanted.length || !opened)) look();
      opened ||= houses.every(house => isRaised(house) || !isInSight(house));
      const rank = ([house]) => house.away + (camera && !isInSight(house) ? BEHIND : 0);
      wanted.sort((one, other) => rank(one) - rank(other));
      own?.follow(secondsSince(moment), eye);
      const stands = own ? own.makeSome(until) : things.near().every(thing => thing.stands);
      if (!stands && performance.now() > until) return false;
      for (const [house, due, lacked] of wanted) {
        make(house, lacked);
        if (house.held[lacked]) settle(house, due, moment);
        if (performance.now() > until) return false;
      }
      return stands && houses.every(isRaised);
    },
    setReach(times) {
      scale = times;
    },
    faces: () => houses.reduce((sum, { held }) => sum + held.find(Boolean).faces, 0),
    dispose() {
      things.drop();
      for (const batch of Object.values(batches)) {
        group.remove(batch);
        batch.free();
      }
      for (const material of [solid, laid, panes, shopPanes, flatPanes]) material.dispose();
      for (const view of comingThings.values()) view.material.dispose();
      for (const { finer, plainer } of ways.flat())
        for (const view of [...Object.values(finer), ...Object.values(plainer)]) view?.material.dispose();
    },
  };
}
