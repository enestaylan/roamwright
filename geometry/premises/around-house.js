/**
 * What stands outside a house and belongs to it, told as data in the frame of its plan: porches, decks, colonnades, bridges and things, which the house brings
 * with it, and steps, ramps and paving before its doors, which are laid with the ground. The words are in docs/walk-in-buildings.md, "Around a house". Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { groundAround, layAround } from 'roamwright/geometry/premises/around-house.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 *
 * const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
 *   around = { flights: [{ from: [6, 11], to: [6, 9.8], y0: -0.6, y1: 0, width: 3, steps: 4 }], things: [{ thing: 'doorCanopy', wide: 3, places: [[6, 8, 0]] }] },
 *   [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })];
 * const { areas, flights, grades, holes } = groundAround(plan, around); // for `layGround` and `workedHeights`
 * const { solids, build, things } = layAround(readBuilding(plan), around);
 * build(faces, panes);
 * ```
 *
 * @level place
 * @need the porch, the steps, the colonnade and the canopy of a house told beside its plan
 * @module
 */
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { insetPolygon, insidePolygon } from '../../math/plane/polygon.js';
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { paint } from '../builder/stuff.js';
import { ironCover } from '../ground/drains.js';
import { flightsRound } from '../ground/outdoor-flight.js';
import { BALLAST_HEIGHT, buildParasol } from '../towns/parasol.js';
import { layAreaway } from './areaway.js';
import { layCladTower } from './clad-tower.js';
import { layColonnade } from './colonnade.js';
import { layBridge } from './covered-bridge.js';
import { layFreeWall } from './free-wall.js';
import { layGablePorch } from './gable-porch.js';
import { layDeck, layPorch } from './level-decks.js';
import { houseServices } from './front-services.js';
import { nearestSide } from './level-faces.js';
import { layRibbedEave } from './ribbed-eave.js';

const FOUNDATION_COLOUR = 0x928c83;

// A name on every side of the hems of open parasols, as rows of `wallName`.
function namesOnHems({ says, places, y, reach = 1.5, sides = 8, height = 2.35, hem = 0.16, open = 1 }) {
  if (!says || open <= 0.5 || !hem) return [];
  const { text, ...look } = typeof says === 'string' ? { text: says } : says,
    out = reach * Math.cos(Math.PI / sides) + 0.004,
    { high = hem * 0.5, color = 0xf4f3ee } = look,
    spots = places.flatMap(([x, z, turn = 0]) =>
      Array.from({ length: sides }, (_, i) => {
        const yaw = turn + (i / sides) * Math.PI * 2;
        return [x + Math.sin(yaw) * out, z + Math.cos(yaw) * out, yaw];
      }),
    );
  return [{ thing: 'wallName', of: 'cloth', stroke: 0.2, out: 0, ...look, high, color, text, y: y + height - hem / 2 - high / 2, places: spots }]; // prettier-ignore
}

// Parasols of one kind, each with the solid of its pole, turned as whatever else stands there.
const layParasols = ({ places, y = 0, colours, poleColour, ballastColour, hemColour, words, says, ...told }) => ({
  things: namesOnHems({ says, places, y, ...told }),
  solids: places.flatMap(([x, z, yaw = 0]) => {
    const pole = { points: rectangleCorners(x, z, POLE * 2, POLE * 2, 0), y0: y, y1: y + (told.height ?? 2.35) };
    if (!told.ballast || told.isPlain || told.legs) return [pole];
    return [pole, { points: rectangleCorners(x, z, told.ballast, told.ballast, yaw), y0: y, y1: y + BALLAST_HEIGHT }];
  }),
  build(faces) {
    const stone = ballastColour === undefined ? undefined : paint(faces, ballastColour),
      cloth = colours?.map(colour => paint(faces, colour)),
      finish = poleColour === undefined ? undefined : paint(faces, poleColour);
    const hem = hemColour === undefined ? undefined : paint(faces, hemColour),
      lettering = words?.colour === undefined ? words : { ...words, colour: paint(faces, words.colour) };
    for (const [x, z, turn = 0] of places)
      buildParasol(faces, {
        ...told,
        x,
        y,
        z,
        turn: -turn,
        colours: cloth,
        ballastColour: stone,
        poleColour: finish,
        hemColour: hem,
        words: lettering,
      });
  },
});

const STANDING = {
    porches: layPorch,
    gables: layGablePorch,
    decks: layDeck,
    colonnades: layColonnade,
    bridges: layBridge,
    parasols: layParasols,
    areaways: layAreaway,
    eaves: layRibbedEave,
    towers: layCladTower,
    walls: layFreeWall,
  },
  LAID = ['flights', 'ramps', 'aprons', 'ways'],
  WORDS = ['things', 'services', ...LAID, ...Object.keys(STANDING)],
  POLE = 0.06, // metres, half the breadth of what stands in one's way of a parasol
  TO_DOOR = 6, // metres from the top of steps to the house within which the ground between is level
  AT_DECK = 0.4, // metres
  BRINK = 2, // metres from one point of a brink to the next
  FOOT = 1.2, // metres of level ground before the first step
  BLEND = 4; // metres over which the land comes to it

function checked(around, name) {
  for (const word of Object.keys(around))
    if (!WORDS.includes(word)) throw new TypeError(`${name}: around a house there is no "${word}". It is one of ${WORDS.join(', ')}.`);
  return around;
}

/**
 * Lays what a house brings with it.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building To its walls roofs go back.
 * @param {object} around Its `porches`, `gables`, `decks`, `colonnades`, `bridges`, `things` and `services` (`houseServices`); the other words are the ground's.
 * @returns {{ solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], things: object[], build: (faces: import('../builder/city-surface.js').CityFaces, panes: import('../builder/city-surface.js').CityFaces) => void }}
 *   All in the plan's frame; `things` are rows as `furnishRows` takes them; the glass goes into `panes`.
 */
export function layAround(building, around) {
  const { outline } = building;
  checked(around, building.name);
  const wallAt = point => nearestSide(outline, point).at,
    services = around.services ? houseServices(building, around.services, around.things) : null,
    made = Object.entries(STANDING).flatMap(([word, lay]) => (around[word] ?? []).map(row => lay({ ...row, wallAt, house: outline })));
  return {
    solids: made.flatMap(({ solids }) => solids),
    things: [...(around.things ?? []), ...made.flatMap(({ things = [] }) => things), ...(services?.things ?? [])],
    build(faces, panes) {
      for (const each of made) each.build(faces, panes);
      services?.build(faces, panes);
    },
  };
}

const THING_HIGH = 0.8, // as far up as it is in anybody's way
  STEPPED_OVER = 0.25, // up to here nobody goes round it, metres
  WALKED_UNDER = 2.4; // what tells a greater height hangs that far up, as a canopy does

/**
 * What bars the way round a house, in the world, before anything of it is built: its posts, its walls and its rails, and of its things those whose size is told,
 * by `sizes` or by themselves: a hedge, a block or a planted trough with its own `wide`, `deep` and `high` bars the way as it stands.
 *
 * @param {object} plan Of it are read `outline`, `at`, `y`, `turn` and `name`.
 * @param {object} around As `layAround` takes it. Things use `furnishRows` positions, by coordinates or by name.
 * @param {Record<string, [number, number, number?] | ((row: object) => [number, number, number?])>} [sizes={}] By a thing's name, its default width, depth and optional forward offset from its place in metres.
 *   Where the dimensions vary, give a function of the furnishing row, as in `{ bench: [1.8, 0.6], shelves: row => [row.wide, 0.3, 0.15] }`.
 * @returns {{ points: number[][], y0: number, y1: number, floor?: boolean }[]}
 */
export function solidsAround({ outline, at = [0, 0], y = 0, turn = 0, name }, around, sizes = {}) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const things = (around.things ?? []).flatMap(row => {
    const { thing, places = [{}], x, z, yaw: facing = 0, y: level = 0 } = row,
      size = sizes[thing],
      [usualWide, usualDeep, ahead = 0] = (typeof size === 'function' ? size(row) : size) ?? [],
      tall = (row.high ?? 0) + (row.plant?.high ?? 0),
      isTold = row.wide > 0 && row.deep > 0 && tall > STEPPED_OVER && tall < WALKED_UNDER,
      [wide, deep] = size || isTold ? [row.wide ?? usualWide, row.deep ?? usualDeep] : [];
    if (!wide) return [];
    return places.flatMap(place => {
      const [px = x, pz = z, yaw = facing] = Array.isArray(place) ? place : [place.x, place.z, place.yaw],
        foot = place.y ?? level;
      if (!Number.isFinite(px) || !Number.isFinite(pz)) return [];
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)],
        points = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [(u * wide) / 2, (v * deep) / 2 + ahead]).map(([u, v]) => [px + u * c + v * s, pz - u * s + v * c]); // prettier-ignore
      return [{ points, y0: foot, y1: foot + (isTold ? tall : THING_HIGH) }];
    });
  });
  return [...layAround({ outline, name }, { ...around, services: undefined }).solids, ...things].map(({ points, y0, y1, ...solid }) => ({
    ...solid,
    ...{ y0: y0 + y, y1: y1 + y, points: points.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]) },
  }));
}

// How far it is from a point on to the house, metres.
function wayToHouse(outline, [x, z], [ux, uz]) {
  let near = Infinity;
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length],
      [dx, dz] = [bx - ax, bz - az],
      across = ux * dz - uz * dx;
    if (Math.abs(across) < 1e-9) return;
    const far = ((ax - x) * dz - (az - z) * dx) / across,
      along = ((ax - x) * uz - (az - z) * ux) / across;
    if (far > -0.05 && along >= 0 && along <= 1) near = Math.min(near, Math.max(0, far));
  });
  return near;
}

/**
 * The decks of a house under which nothing can stand: no bush, no tree and nobody.
 *
 * @param {object} plan As `readBuilding` takes it, with its `decks` in `around`.
 * @param {number[]} [plan.at=[0, 0]] Where its frame lies, `[x, z]`. @param {number} [plan.y=0] The height of its ground floor, metres.
 * @param {number} [plan.turn=0] Radians. @param {{ decks?: object[] }} [plan.around] What stands round it.
 * @param {(x: number, z: number) => number} heightAt The land, metres.
 * @param {number} [room=3] Metres between the land and a deck's underside from which on it counts as open.
 * @returns {number[][][]} Their outlines in the world.
 */
export function lowDecks({ at: [x0, z0] = [0, 0], y = 0, turn = 0, around }, heightAt, room = 3) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (around?.decks ?? []).flatMap(({ outline, y: top = 0, thick = 0.2 }) => {
    const points = outline.map(([x, z]) => [x0 + x * cos + z * sin, z0 - x * sin + z * cos]),
      land = Math.max(...points.map(([x, z]) => heightAt(x, z)));
    return y + top - thick < land + room ? [points] : [];
  });
}

/**
 * What a house needs of the ground: its steps, its ramps, its paving, and the levels the land comes to before them.
 *
 * An apron with `meet: [1, 0, 4, 0]` stays at its own level to local x = 1 and slopes into the existing land by x = 4.
 * The two points turn with the house. An optional fifth number sets the spread as in `layGround`. Use a separate level apron for the landing.
 *
 * The land is levelled before the first step of a flight. One that `meets: true` a street which slopes along its foot leaves that street as it is: give it the
 * level `y0` of the street's lower side there, and its first steps run out in the paving towards the other.
 *
 * @param {object} plan Of it are read `outline`, `at`, `y`, `turn` and `name`.
 * @param {object} around Its `flights`, `ramps`, `aprons`, `ways` and `areaways`, and where its `decks` lie; the other words are the house's own.
 * @returns {{ areas: object[], flights: object[], grades: { points: number[][], y: number, blend: number }[], holes: object[], sunk: number[][][], brinks: number[][] }} In the world: `areas` and `flights` for `layGround` (a ramp is a flight
 *   that says `isRamp`), `grades` for `workedHeights`. The ground between the top of steps and the house is level. `sunk` are the
 *   outlines dug down between walls. The `brinks` are points `[x, z, y]` along their upper edges, where the land meets them.
 *   Include the `holes` of solid deck foundations with the house in `layGround`.
 */
export function groundAround(plan, around) {
  const { at = [0, 0], y = 0, turn = 0, outline, name } = plan,
    { flights = [], ramps = [], aprons = [], ways = [], areaways = [], decks = [] } = checked(around, name),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toWorld = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    house = outline.map(toWorld),
    slabs = decks.map(deck => deck.outline.map(toWorld)),
    isAtDeck = end => slabs.some(slab => nearestSide(slab, end).off < AT_DECK), // what goes up to a deck ends in the air
    sunk = areaways.map(({ outline: points }) => cleanOutline(points.map(toWorld))),
    isSunk = end => sunk.some(points => insidePolygon(points, ...end) || nearestSide(points, end).off < AT_DECK),
    areas = [],
    grades = [],
    level = (points, high, blend = BLEND) => grades.push({ points, y: high, blend }),
    laid = [...flights.flatMap(row => (row.round ? flightsRound(row) : [row])), ...ramps.map(ramp => ({ ...ramp, isRamp: true }))].map(
      row => {
        if ((row.y0 === undefined) !== (row.y1 === undefined))
          throw new TypeError(`${name}: a flight tells the levels of both its ends, y0 and y1, or of neither`);
        const flight = { ...row, from: toWorld(row.from), to: toWorld(row.to), ...(row.y0 !== undefined && { y0: row.y0 + y }), ...(row.y1 !== undefined && { y1: row.y1 + y }) }, // prettier-ignore
        { from, to, y0, y1, width, widthTo = width } = flight,
        run = Math.hypot(to[0] - from[0], to[1] - from[1]),
        [ux, uz] = [(to[0] - from[0]) / run, (to[1] - from[1]) / run],
        // the ground beyond one of its ends, `way` on from `from` to `to` or back
        beyond = (end, way, far, width) => cleanOutline([[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => [end[0] - (uz * u * width) / 2 + ux * way * v * far, end[1] + (ux * u * width) / 2 + uz * way * v * far])); // prettier-ignore
        for (const [end, way, high, wide] of [[from, -1, y0, width], [to, 1, y1, widthTo]]) {
        if (high === undefined || (way < 0 && row.meets) || isAtDeck(end) || (high < Math.max(y0, y1) && isSunk(end))) continue;
        const far = wayToHouse(house, end, [ux * way, uz * way]);
        if (far > TO_DOOR) level(beyond(end, way, FOOT, wide), high);
        else if (far > 0.05) {
          const points = beyond(end, way, far + 0.05, wide),
            { surface = row.isRamp ? 'concrete' : 'granite', colour = 0x9b978f, wear = 0.5 } = row;
          level(points, high);
          areas.push({ points, y: high, surface, colour, wear });
        }
      } // prettier-ignore
        return flight;
      },
    );
  for (const {
    outline: points,
    y: high = 0,
    surface = 'flags',
    colour = 0xa39c8f,
    wear = 0.4,
    edge,
    seed,
    turn: across,
    group,
    covers = [],
    follows = false,
    meet,
    blend,
  } of aprons) {
    const paved = points.map(toWorld),
      look = {
        ...{ surface, colour, wear },
        ...(edge !== undefined && { edge }),
        ...(seed !== undefined && { seed }),
        ...(across !== undefined && { turn: across }),
        ...(group !== undefined && { group }),
      };
    if (meet) {
      const [ax, az, bx, bz, ...spread] = meet;
      if (
        follows ||
        covers.length ||
        spread.length > 1 ||
        spread[0] < 0 ||
        !meet.every(Number.isFinite) ||
        !(Math.hypot(bx - ax, bz - az) > 0)
      )
        throw new TypeError(`${name}: a graded apron needs two distinct points and no covers or follows`);
      // Leave the land at the foot untouched. Levelling the whole polygon would erase the slope.
      areas.push({ points: paved, ...look, y: high + y, meet: [...toWorld([ax, az]), ...toWorld([bx, bz]), ...spread] });
      continue;
    }
    if (follows) {
      if (covers.length) throw new TypeError(`${name}: iron covers lie in a level apron, not in one that follows the land`);
      areas.push({ points: paved, ...look });
      continue;
    }
    areas.push({ points: paved, y: high + y, ...look });
    // The concrete rim must be above its own paving, including on a raised entrance.
    for (const { at: centre, turn: angle = 0, ...cover } of covers) {
      const [x, z] = toWorld(centre);
      areas.push(...ironCover(x, z, { ...cover, y: high + y + 0.003, turn: turn + angle }));
    }
    level(cleanOutline(paved), high + y, blend);
  }
  // a way follows the land from a door to the street, and lies under what is laid level
  for (const { line, width = 2, surface = 'flags', colour = 0xa39c8f, wear = 0.4, ...more } of ways)
    areas.unshift({ line: line.map(toWorld), width, surface, colour, wear, ...more });
  areaways.forEach(({ y: floor = 0, floor: { surface = 'concrete', colour = 0x8f8b84, wear = 0.5 } = {} }, i) => {
    // under the middle of its walls, so that no face of the ground lies in one with theirs
    areas.push({ points: insetPolygon(sunk[i], -0.1), y: floor + y, surface, colour, wear }); // the land beside it stays as high as it is: no grade
  });
  const brinks = areaways.flatMap(({ top = 0 }, i) =>
    sunk[i].flatMap(([ax, az], k) => {
      const [bx, bz] = sunk[i][(k + 1) % sunk[i].length],
        parts = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / BRINK));
      return Array.from({ length: parts }, (_, n) => [ax + ((bx - ax) * n) / parts, az + ((bz - az) * n) / parts, top + y]);
    }),
  );
  // A solid terrace displaces earth. Cut just below the paving, leaving a retaining face wherever the bank stands higher.
  const holes = decks.flatMap(({ foundation, y: top = 0, thick = 0.3 }, i) =>
    foundation ? [{ points: slabs[i], y: y + top - Math.min(0.05, thick / 2), surface: 'concrete', colour: FOUNDATION_COLOUR }] : [],
  );
  return { areas, flights: laid, grades, holes, sunk, brinks };
}
