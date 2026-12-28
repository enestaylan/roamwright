/**
 * The people of a place that has a day of its own: a campus, a station, a hospital, a market. They come out of one door and go in at another, by the shortest way; they
 * sit down where there is a seat, a step or a lawn, read, write, eat and talk there, get up and go on; they stand in a line where something is given out; and how many of them there are, and how
 * many of those stay, goes by the hour. Who goes together stays together. The same figures as `createOpenWalkers` moves, for the same crowds.
 *
 * ```js
 * const people = createPlacePeople({
 *   ways: [{ line: [[-40, 0], [0, 0], [40, 0]], width: 5 }],
 *   doors: [{ x: -40, z: -6, yaw: 0 }, { x: 40, z: 6, yaw: Math.PI }], // each looks out the way its `yaw` says
 *   stays: [ringOf({ x: 4, z: 9, count: 4, rest: 'cross', at: { chat: 3, eat: 1 } })],
 *   queues: [{ line: [[-3, -4], [-9, -4]], serves: 12 }], // from the counter back
 *   heightAt: () => 0,
 *   day: { out: [[7, 0], [8.4, 1], [18, 0.6], [23, 0]], stay: 0.6 },
 *   count: 80,
 * });
 * people.update(1 / 60, 12.5); // each frame, at half past twelve
 * ```
 *
 * @level place
 * @need people of a campus, a station or a market who come, stay a while and go, by the hour
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { shareTalk } from '../people/crowd-talk.js';
import { settlesIn, standsBefore } from '../people/pastimes.js';
import { createFootLayer, createFootRoutes, footNet } from './foot-net.js';
import { createFootSteps } from './foot-steps.js';
import { footWay } from './pavement-ways.js';
import { shareAt } from './place-hours.js';
import { createGaze, leadGaze, lookBeside } from './street-gaze.js';

/** How the people of a place go about, metres, seconds and shares. */
export const PLACE_PEOPLE = Object.freeze({
  pace: Object.freeze([1.05, 1.55]),
  together: Object.freeze([0.5, 0.33, 0.17]), // how many go alone, in twos and in threes
  beside: 0.66, // how far off a friend walks
  settlers: 0.62, // of them all, how many ever sit down: the others only pass, wait and stand about
  phones: 0.14, // of those who pass alone, how many look at a telephone as they go
  bags: 0.45, // of those who sit down on the ground, how many set a bag down
  minutes: Object.freeze([2, 9]), // how long one stays where nothing else is told
  task: Object.freeze([16, 60]), // how long one is at one thing before they turn to another
  takesUp: 0.8, // how long it takes to put a book away, or to take it out
  within: Object.freeze([3, 70]), // how long who has gone in stays out of sight
  queue: Object.freeze({ apart: 0.72, most: 14, serves: 14 }),
});

const HOURS = { out: 1, stay: 0.5 },
  INSIDE = 0,
  GO = 1,
  COME = 2, // the last steps to where they stay, and the turn
  STAY = 3,
  RISE = 4,
  LINE = 5,
  STANDING = new Set(['talk', 'wait', 'phone']),
  TURNED = 0.5, // hours in one step, past which the day is not passing but was turned
  DOORSTEP = 0.75, // metres behind a door at which one is gone
  BEFORE_DOOR = 1.3,
  NEAR_DOOR = 5, // metres from a door within which its leaves are told of them
  THINK = 0.4; // seconds between two looks at how many are about

const pickOf = (weights, chance) => {
  const rows = Object.entries(weights);
  let left = chance * rows.reduce((sum, [, weight]) => sum + weight, 0);
  return (rows.find(([, weight]) => (left -= weight) <= 0) ?? rows[0])[0];
};

/**
 * Sets the people of a place going.
 *
 * @param {object} o
 * @param {Parameters<typeof footNet>[0]} o.ways Lines on foot, `{ line: [[x, z], ...], width? }`; those that share a point meet there.
 * @param {{ x: number, z: number, yaw?: number, busy?: number, hours?: number | [number, number][] }[]} o.doors Where they come from and go to: at least two. One without a `yaw` is the end of a way,
 *   where they are out of sight. `busy` is how much one is used beside the others (1), `hours` when.
 * @param {import('./place-spots.js').Stay[]} [o.stays=[]] Where they stay a while.
 * @param {{ line: number[][], serves?: number, hours?: number | [number, number][], busy?: number }[]} [o.queues=[]] Where they stand in a line: from the counter back; `serves`, seconds each is
 *   at it.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres: on stairs, the step's.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can walk at a place: a line that runs into a wall is drawn in.
 * @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Round things nobody walks through.
 * @param {{ out?: number | [number, number][], stay?: number | [number, number][] }} [o.day] By the hour, 0 to 1: how many of them are `out`, and how many of those
 *   `stay` somewhere, beside those who go from door to door (`lessonHours`, place-hours.js).
 * @param {() => boolean} [o.isRaining] In the rain only what is `roofed` is used, and whoever sat outside goes in.
 * @param {number} o.count How many people there are at the busiest hour.
 * @param {number} [o.hour=12] The hour it begins at.
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {typeof PLACE_PEOPLE} [o.manners]
 * @returns {{ figures: object[], walkers: object[], bodies: { x: number, y: number, z: number, vx: number, vz: number, radius: number }[], middle: { x: number, z: number }, reach: number, on: () => number,
 *   told: () => { out: number, staying: number, queueing: number }, update: (dt: number, hour?: number) => void }} `figures` for a crowd; `bodies` those before a door, for whatever opens it
 *   (`standWorldPremises`); `middle` and `reach` the ground they are on.
 */
export function createPlacePeople({
  ways,
  doors,
  stays = [],
  queues = [],
  heightAt,
  isFree,
  blocks = [],
  day = HOURS,
  isRaining = () => false,
  count,
  hour: begins = 12,
  seed = 0,
  manners = PLACE_PEOPLE,
}) {
  if (!(doors?.length >= 2))
    throw new RangeError('createPlacePeople: people come out of one of its `doors` and go in at another; give two or more');
  const random = mulberry32(seed + 60013),
    net = footNet(ways),
    { nearest, route } = createFootRoutes(net),
    layer = createFootLayer({ heightAt, isFree, blocks }),
    figures = [],
    parties = [],
    bodies = [],
    steps = createFootSteps({ heightAt, figures }),
    share = (table, at) => shareAt(table ?? 1, at);
  if (!net.links.length) throw new RangeError('createPlacePeople: give `ways` with two points or more');
  let now = 0,
    hour = begins,
    thinks = 0,
    isWet = false,
    out = 0; // how many parties are about

  // Each place where one may go: where it is on the net, and the points from there to it.
  const middleOf = spots => [spots.reduce((s, { x }) => s + x, 0) / spots.length, spots.reduce((s, { z }) => s + z, 0) / spots.length],
    ahead = ({ x, z, yaw }, by) => [x + Math.sin(yaw) * by, z + Math.cos(yaw) * by],
    placeOf = (told, from, by) => ({ told, on: nearest(...(by[0] ?? from)), by, busy: told.busy ?? 1, taken: 0 }),
    doorPlaces = doors.map(door =>
      placeOf(door, [door.x, door.z], door.yaw === undefined ? [] : [ahead(door, BEFORE_DOOR), ahead(door, -DOORSTEP)]),
    ),
    stayPlaces = stays.map(stay => placeOf(stay, middleOf(stay.spots), stay.by ?? [])),
    queuePlaces = queues.map(queue => ({ ...placeOf(queue, queue.line.at(-1), []), line: queueSpots(queue.line), waits: [] }));

  function queueSpots(line) {
    const { apart, most } = manners.queue,
      way = footWay(),
      spots = [];
    for (const [x, z] of line) layer.put(way, x, z);
    const long = way.at.at(-1);
    for (let n = 0; n < most && n * apart <= long + 1e-6; n++) {
      let i = 0;
      while (i < way.at.length - 2 && way.at[i + 1] < n * apart) i++;
      const t = clamp((n * apart - way.at[i]) / (way.at[i + 1] - way.at[i] || 1), 0, 1),
        [dx, dz] = [way.x[i] - way.x[i + 1], way.z[i] - way.z[i + 1]];
      spots.push({ x: lerp(way.x[i], way.x[i + 1], t), z: lerp(way.z[i], way.z[i + 1], t), yaw: Math.atan2(dx, dz) });
    }
    return spots;
  }

  // ── Who they are ──
  function join(party) {
    const isSettler = party.settles,
      isPhoning = !isSettler && party.size === 1 && random() < manners.phones;
    figures.push({
      ...{ ax: doors[0].x, az: doors[0].z, ground: 0, onGround: false, yaw: 0, speed: 0, travel: random() * 1.4, gaze: createGaze() },
      ...{ role: isSettler ? 'sit' : isPhoning ? 'phone' : 'walk', ph: random() * 40, s: 0.96 + random() * 0.07, home: -1, out: 0, steady: false, bag: false },
    }); // prettier-ignore
    party.members.push({
      ...{ n: figures.length - 1, way: footWay(), gone: 0, slowed: 1, dodge: 0, habit: isPhoning ? 'phone' : 'walk' },
      ...{ setsDown: random() < manners.bags, spot: null, from: null, settled: 0, task: '', until: 0, party },
    });
  }
  for (let left = count; left > 0; ) {
    const [alone, two] = manners.together,
      chance = random(),
      size = Math.min(left, chance < alone ? 1 : chance < alone + two ? 2 : 3),
      party = {
        ...{ size, members: [], settles: random() < manners.settlers, own: random(), pace: lerp(...manners.pace, (random() + random()) / 2) * (size > 1 ? 0.92 : 1) },
        ...{ state: INSIDE, at: null, goal: null, until: 0, isIn: true, chats: false },
      }; // prettier-ignore
    for (let i = 0; i < size; i++) join(party);
    parties.push(party);
    left -= size;
  }

  // ── Where to ──
  function drawn(places, isOpen) {
    let whole = 0;
    for (const place of places) whole += isOpen(place) ? place.busy * share(place.told.hours, hour) : 0;
    if (!(whole > 0)) return null;
    let left = random() * whole;
    return places.find(place => isOpen(place) && (left -= place.busy * share(place.told.hours, hour)) <= 0) ?? null;
  }
  const doorFor = party => drawn(doorPlaces, place => place !== party.at) ?? doorPlaces[0],
    isDry = ({ told }) => !isWet || told.roofed;
  function stayFor(party) {
    const isFor = place => {
      const { spots, rest = 'sit' } = place.told;
      return place !== party.at && !place.taken && spots.length >= party.size && spots.length <= party.size + 2 && isDry(place) && (party.settles || STANDING.has(rest)) && (rest !== 'talk' || party.size > 1);
    }; // prettier-ignore
    return drawn(stayPlaces, isFor);
  }
  const queueFor = party =>
    party.size > 2
      ? null
      : drawn(queuePlaces, place => place !== party.at && isDry(place) && place.waits.length + party.size <= place.line.length);
  // How many of them stay, as the hour has it, and otherwise a door.
  function nextFor(party) {
    const isTooMany = out > share(day.out ?? 1, hour) * parties.length + 1;
    if (!isTooMany && random() < share(day.stay ?? HOURS.stay, hour)) {
      const lines = queuePlaces.length ? 0.25 : 0,
        place = random() < lines ? (queueFor(party) ?? stayFor(party)) : stayFor(party);
      if (place) return place;
    }
    return doorFor(party);
  }

  // ── The way there ──
  const isDoor = place => doorPlaces.includes(place),
    isQueue = place => !!place.line,
    comesTo = ({ spot, stands }) => (stands ? [spot.x + stands[0], spot.z + stands[1]] : [spot.x, spot.z]);
  function takeSpots(party, place) {
    const { spots, rest = 'sit' } = place.told;
    place.taken = party.size;
    // (those who come together sit next to one another)
    const first = Math.floor(random() * (spots.length - party.size + 1));
    party.members.forEach((member, i) => {
      const spot = spots[first + i];
      member.spot = spot;
      member.stands = STANDING.has(rest)
        ? null
        : spot.table
          ? [Math.cos(spot.yaw) * (spot.aside ?? 0.5), -Math.sin(spot.yaw) * (spot.aside ?? 0.5)]
          : [Math.sin(spot.yaw) * standsBefore(rest), Math.cos(spot.yaw) * standsBefore(rest)];
    });
  }
  function leave(party) {
    const { at } = party;
    if (at && !isDoor(at) && !isQueue(at)) at.taken = 0;
    party.at = null;
  }
  function setOut(party, place) {
    const from = party.at,
      legs = route((from ?? place).on, place.on) ?? [];
    leave(party);
    party.goal = place;
    party.state = GO;
    party.fromDoor = !!from && isDoor(from);
    if (isQueue(place)) party.members.forEach(member => place.waits.push(member));
    else if (!isDoor(place)) takeSpots(party, place);
    party.members.forEach((member, i) => {
      const { way } = member,
        figure = figures[member.n],
        beside = [0, -1, 1][i] * manners.beside;
      way.x.length = way.y.length = way.z.length = way.at.length = 0;
      layer.put(way, figure.ax, figure.az);
      if (from) for (const point of [...from.by].reverse().slice(isDoor(from) ? 1 : 0)) layer.put(way, ...aside(point, from, beside));
      for (const { link, from: begin, to } of legs) {
        const half = Math.max(0.15, net.links[link].width / 2 - 0.7),
          room = Math.min(manners.beside / half, 0.9),
          // people keep to the right, and make room for whoever is beside them
          own = clamp(lerp(-0.25, 0.9, party.own), party.size > 1 ? room - 1 : -1, party.size > 2 ? 1 - room : 1);
        layer.lay(way, net.links[link], begin, to, own + (beside / manners.beside) * room);
      }
      for (const point of place.by) layer.put(way, ...aside(point, place, beside));
      if (member.spot && !isDoor(place) && !isQueue(place)) layer.put(way, ...comesTo(member));
      if (isQueue(place)) {
        const { x, z } = place.line[Math.min(place.waits.indexOf(member), place.line.length - 1)];
        layer.put(way, x, z);
      }
      member.gone = 0;
      figure.role = member.habit;
      figure.at = '';
      figure.bag = false;
      figure.talk = null;
      figure.settled = 1;
      figure.perch = figure.table = 0;
    });
  }
  // (two do not go through a door in one another)
  const aside = ([x, z], { told: { yaw = 0 } }, by) => [x + Math.cos(yaw) * by * 0.6, z - Math.sin(yaw) * by * 0.6];

  function show(party, isOut) {
    party.isIn = !isOut;
    for (const { n } of party.members) {
      figures[n].home = isOut ? 1 : -1;
      figures[n].out = isOut ? 1 : 0;
      figures[n].speed = 0;
    }
  }
  function goIn(party) {
    party.at = party.goal;
    party.state = INSIDE;
    party.until = now + lerp(...manners.within, random() ** 1.6);
    show(party, false);
  }
  function comeOut(party) {
    party.at ??= doorFor(party);
    const { told, by } = party.at,
      [x, z] = by.at(-1) ?? [told.x, told.z];
    party.members.forEach(({ n }, i) => {
      const figure = figures[n],
        [ax, az] = aside([x, z], party.at, [0, -1, 1][i] * manners.beside);
      Object.assign(figure, { ax, az, ground: heightAt(ax, az), yaw: told.yaw ?? random() * 6 });
      figure.dir = figure.yaw;
    });
    show(party, true);
    setOut(party, nextFor(party));
  }

  // ── While they stay ──
  function arrive(party) {
    const { told } = party.goal,
      [from, to] = told.minutes ?? manners.minutes;
    party.at = party.goal;
    party.state = STAY;
    party.until = now + 60 * lerp(from, to, random());
    party.chats = party.size > 1;
    shareTalk(
      party.members.map(({ n }) => figures[n]),
      party.members.map(({ spot }) => spot),
    );
    for (const member of party.members) member.until = 0;
  }
  function restAt(member, rest) {
    const { spot } = member,
      figure = figures[member.n];
    figure.role = rest;
    figure.perch = spot.perch ?? 0;
    figure.table = spot.table ?? 0;
    if (STANDING.has(rest)) return;
    figure.ax = spot.x;
    figure.az = spot.z;
    figure.ground = spot.y ?? heightAt(spot.x, spot.z);
  }
  // The last steps, the turn, and down.
  function settle(member, rest, dt) {
    const figure = figures[member.n],
      { spot } = member;
    if (member.settled > 0) {
      member.settled = Math.min(1, member.settled + dt / settlesIn(rest));
      figure.settled = member.settled;
      if (spot.table) slide(figure, member);
      return member.settled >= 1;
    }
    const [x, z] = comesTo(member),
      isThere = steps.creep(figure, x, z, dt);
    if (!isThere) return false;
    figure.speed = 0;
    figure.yaw += clamp(wrapRadians(spot.yaw - figure.yaw), -2.6 * dt, 2.6 * dt);
    if (Math.abs(wrapRadians(spot.yaw - figure.yaw)) > 0.06) return false;
    if (STANDING.has(rest)) {
      restAt(member, rest);
      return true;
    }
    member.settled = 1e-3;
    figure.settled = 1e-3;
    restAt(member, rest);
    if (spot.table) slide(figure, member);
    return false;
  }
  // From beside a chair onto it: first the step aside, then down.
  function slide(figure, { spot, stands, settled }) {
    const left = 1 - clamp(settled / 0.45, 0, 1);
    figure.ax = spot.x + stands[0] * left * left * (3 - 2 * left);
    figure.az = spot.z + stands[1] * left * left * (3 - 2 * left);
  }
  function passTime(party, member, rest, dt) {
    const figure = figures[member.n],
      { at = {} } = party.at.told,
      table = figure.table > 0;
    figure.speed = 0;
    if (STANDING.has(rest)) {
      figure.role = rest;
      leadGaze(figure.gaze, 0, 0, 0, dt);
      return;
    }
    figure.bag = member.setsDown && !table && rest !== 'sit' && rest !== 'lean';
    const isDue = now >= member.until && now < party.until - 3;
    if (isDue || figure.at === undefined) {
      const { chat = 0, ...alone } = at,
        weights = party.chats ? { ...alone, chat: chat || 1 } : alone;
      member.task = Object.keys(weights).length ? pickOf(weights, random()) : 'rest';
      member.until = now + lerp(...manners.task, random());
    }
    // one thing is put away before the next is taken out
    const wanted = figure.at === member.task && now < party.until - 1.2 ? 1 : 0;
    figure.doing = clamp((figure.at ? figure.doing : 0) + ((wanted ? 1 : -1) * dt) / manners.takesUp, 0, 1);
    if (figure.doing <= 0 && now < party.until - 1.2) {
      figure.at = member.task;
      figure.doing = 0.01;
    }
    if (party.chats) lookBeside(figure.gaze, 0, now, member.n * 3, dt);
  }

  function goOn(party, dt) {
    const [lead] = party.members,
      length = lead.way.at.at(-1) ?? 0,
      left = length - lead.gone;
    let done = true;
    party.members.forEach((member, i) => {
      const figure = figures[member.n],
        whole = member.way.at.at(-1) ?? 0,
        behind = i ? (lead.gone / (length || 1)) * whole - member.gone : 0,
        pace = clamp(party.pace + 1.2 * behind, 0.25, 2.2);
      if (member.gone >= whole - 0.3) {
        figure.speed = 0;
        return;
      }
      done = false;
      steps.go(member, figure, pace, dt);
      figure.role = member.habit;
      if (member.habit !== 'phone') lookBeside(figure.gaze, i ? -1 : party.size > 1 ? 1 : 0, now, member.n * 5, dt);
      const isAtDoor = (party.fromDoor && member.gone < NEAR_DOOR) || (left < NEAR_DOOR && isDoor(party.goal));
      if (isAtDoor) comesToDoor(member, figure, pace);
    });
    if (!done) return;
    if (isDoor(party.goal)) goIn(party);
    else if (isQueue(party.goal)) party.state = LINE;
    else {
      party.state = COME;
      for (const member of party.members) member.settled = 0;
    }
  }

  function comesToDoor(member, { ax, ground, az, yaw }, pace) {
    const body = (member.body ??= { x: 0, y: 0, z: 0, vx: 0, vz: 0, radius: 0.28 });
    body.x = ax;
    body.y = ground;
    body.z = az;
    body.vx = Math.sin(yaw) * pace;
    body.vz = Math.cos(yaw) * pace;
    bodies.push(body);
  }

  // In a line: up to the next place as it comes free, and away once served.
  function wait(party, dt) {
    const { goal } = party,
      { line, waits, told } = goal;
    let isServed = false;
    for (const member of party.members) {
      const figure = figures[member.n],
        place = waits.indexOf(member),
        spot = line[Math.min(place, line.length - 1)];
      if (!steps.creep(figure, spot.x, spot.z, dt)) {
        member.until = now + (told.serves ?? manners.queue.serves) * (0.6 + 0.8 * random());
        figure.role = 'walk';
        continue;
      }
      figure.speed = 0;
      figure.yaw += clamp(wrapRadians(spot.yaw - figure.yaw), -2.4 * dt, 2.4 * dt);
      figure.role = place > 0 && member.habit === 'phone' ? 'phone' : party.size > 1 && place > 0 ? 'talk' : 'wait';
      if (place === 0 && now > member.until) isServed = true;
    }
    if (!isServed) return;
    for (const member of party.members) waits.splice(waits.indexOf(member), 1);
    party.at = goal;
    setOut(party, nextFor(party));
  }

  function step(party, dt) {
    const { state } = party,
      place = state === COME ? party.goal : party.at,
      rest = place?.told.rest ?? 'sit';
    if (state === GO) goOn(party, dt);
    else if (state === LINE) wait(party, dt);
    else if (state === COME) {
      let all = true;
      for (const member of party.members) all = settle(member, rest, dt) && all;
      if (all) arrive(party);
    } else if (state === STAY) {
      for (const member of party.members) passTime(party, member, rest, dt);
      if (now >= party.until || !isDry(place)) {
        party.state = RISE;
        party.until = Math.min(party.until, now);
        party.members.forEach((member, i) => (member.until = now + 0.7 * i * random()));
      }
    } else if (state === RISE) rise(party, rest, dt);
  }
  function rise(party, rest, dt) {
    let all = true;
    for (const member of party.members) {
      const figure = figures[member.n];
      if (now < member.until || member.settled <= 0 || STANDING.has(rest)) {
        all &&= member.settled <= 0 || STANDING.has(rest);
        continue;
      }
      figure.at = '';
      figure.bag = false;
      member.settled = Math.max(0, member.settled - dt / settlesIn(rest));
      figure.settled = Math.max(1e-3, member.settled);
      if (member.spot.table) slide(figure, member);
      all &&= member.settled <= 0;
      if (member.settled > 0) continue;
      [figure.ax, figure.az] = comesTo(member);
      figure.ground = heightAt(figure.ax, figure.az);
      figure.role = 'wait';
      figure.settled = 1;
    }
    if (all) setOut(party, nextFor(party));
  }

  // ── All at once: as they are at this hour, wherever that is ──
  function putAll() {
    for (const place of [...stayPlaces, ...queuePlaces]) {
      place.taken = 0;
      if (place.waits) place.waits.length = 0;
    }
    const wanted = share(day.out ?? 1, hour) * parties.length;
    parties.forEach((party, i) => {
      party.at = doorPlaces[Math.floor(random() * doorPlaces.length)];
      if ((i * 0.618034) % 1 >= wanted / parties.length) {
        party.goal = party.at;
        goIn(party);
        return;
      }
      comeOut(party);
      const { goal } = party;
      if (isDoor(goal)) return along(party, 0.05 + 0.9 * random());
      if (isQueue(goal)) return along(party, 1);
      along(party, 1);
      for (const member of party.members) {
        const { rest = 'sit' } = goal.told;
        member.settled = STANDING.has(rest) ? 0 : 1;
        restAt(member, rest);
        figures[member.n].yaw = figures[member.n].dir = member.spot.yaw;
      }
      arrive(party);
      party.until = now + (party.until - now) * random() + 4;
    });
  }
  function along(party, far) {
    for (const member of party.members) {
      member.gone = far * (member.way.at.at(-1) ?? 0);
      steps.putAlong(member, figures[member.n]);
    }
  }

  function think() {
    isWet = !!isRaining();
    const wanted = share(day.out ?? 1, hour) * parties.length;
    out = parties.reduce((sum, { isIn }) => sum + (isIn ? 0 : 1), 0);
    for (const party of parties) {
      if (out >= wanted) break;
      if (!party.isIn || now < party.until) continue;
      comeOut(party);
      out++;
    }
  }
  function update(dt, at = hour) {
    const gone = Math.abs(at - hour),
      isTurned = Math.min(gone, 24 - gone) > TURNED;
    hour = at;
    now += dt;
    if (isTurned) putAll();
    bodies.length = 0;
    if ((thinks -= dt) <= 0) {
      thinks = THINK;
      think();
    }
    steps.begin();
    for (const party of parties) if (!party.isIn) step(party, dt);
  }

  const reached = [...net.nodes, ...doors, ...stays.flatMap(({ spots }) => spots)],
    [xs, zs] = [reached.map(({ x }) => x), reached.map(({ z }) => z)],
    middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  isWet = !!isRaining();
  putAll();
  return {
    figures,
    walkers: [],
    bodies,
    middle,
    reach: Math.hypot(Math.max(...xs) - middle.x, Math.max(...zs) - middle.z),
    on: () => 0,
    told: () => ({
      out: parties.reduce((sum, { isIn, size }) => sum + (isIn ? 0 : size), 0),
      staying: parties.reduce((sum, { state, size }) => sum + (state === STAY ? size : 0), 0),
      queueing: queuePlaces.reduce((sum, { waits }) => sum + waits.length, 0),
    }),
    update,
  };
}
