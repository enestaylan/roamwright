/**
 * The people of a place that has a day of its own: a campus, a station, a hospital, a market. They come out of one door and go in at another, by the shortest way; they
 * sit down where there is a seat, a step or a lawn, read, write, eat and talk there, get up and go on; they stand in a line where something is given out; and how many of them there are, and how
 * many of those stay, goes by the hour: as it empties the place, some get up and all go in at the door nearest to them. Friends walk abreast where there is room and start a step apart along a narrow path. The same figures as `createOpenWalkers` moves, for the same crowds.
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
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { shareTalk } from '../people/crowd-talk.js';
import { createAtDoors } from './at-doors.js';
import { layPlaces } from './place-layout.js';
import { createFootSteps } from './foot-steps.js';

import { createPlaceChoice } from './place-choice.js';
import { shareAt } from './place-hours.js';
import { createGathering, createPartyPlacement, isDressed, partiesOf } from './place-parties.js';
import { footPlace } from './pavement-ways.js';
import { alongShelf, createSettling, endActivity, standsAt } from './place-settling.js';
import { STANDING } from './seat-measures.js';
import { lookBeside } from './street-gaze.js';

/** How the people of a place go about, metres, seconds and shares. */
export const PLACE_PEOPLE = Object.freeze({
  pace: Object.freeze([1.05, 1.55]),
  together: Object.freeze([0.5, 0.33, 0.17]), // how many go alone, in twos and in threes
  beside: 0.66, // how far off a friend walks
  settlers: 0.62, // of them all, how many ever sit down: the others only pass, wait and stand about
  carries: Object.freeze({ drink: 0.13, phone: 0.12 }), // of those who go about, how many have a cup in the hand as they do, or a telephone; in a shop how many `push` a trolley or take a `basket` at the first shelf
  phones: 0.14, // of those who pass alone, how many look at a telephone as they go
  rides: 0.12, // of those who have gone in somewhere, how many come back by bus, where one stops
  bags: 0.45, // of those who sit down on the ground, how many set a bag down
  minutes: Object.freeze([2, 9]), // how long one stays where nothing else is told
  task: Object.freeze([16, 60]), // how long one is at one thing before they turn to another
  takesUp: 0.8, // how long it takes to put a book away, or to take it out
  within: Object.freeze([3, 70]), // how long who has gone in stays out of sight
  queue: Object.freeze({ apart: 0.72, most: 14, serves: 14 }),
});

const INSIDE = 0,
  GO = 1,
  COME = 2, // the last steps to where they stay, and the turn
  STAY = 3,
  RISE = 4,
  LINE = 5,
  TURNED = 0.5, // hours in one step, past which the day is not passing but was turned
  FAR_OFF = 60, // metres from the eye from which on one frame's step cannot be told from two frames' step in one
  NEAR_DOOR = 5, // metres from a door within which its leaves are told of them
  MISSED = 3.2, // metres before a door at which one sees that it has shut
  CALLED = 4, // seconds in the mean until who waits for a door goes to it as it opens
  ONE_BY_ONE = 1.3, // seconds between two who get off
  ABOARD = 14, // one party in so many is on a bus as it all begins
  LINGERS = 3, // seconds in the mean after which who stands at the open end of a way in full view turns round,
  SPREAD = 7, // over how many metres before it they stop, each party at a place of its own: at one point they would stand in a knot
  HOLDS = 1.2, // metres before a place that is kept free at which one waits who finds no way round
  SET_DOWN = 4, // milliseconds of a frame for setting people down where that is not to be at once
  THINK = 0.4, // seconds between two looks at how many are about
  GET_UP = 0.1, // the share of those too many who get up at each of them,
  TURN = 0.35, // and of those who are to go in by a nearer door than the one they were making for
  HURRIES = 1.4, // how much faster than usual one walks who is late
  COME_OUT = 0.15, // the share of those missing who come out at each look, as soon as the hour calls them
  APART = 0.6; // seconds between two parties out of one door

/**
 * Sets the people of a place going.
 *
 * @param {object} o
 * @param {object[]} [o.traffic] Pass the same empty list to groups sharing a walk. Each keeps its own routes and sees the others.
 * @param {Parameters<typeof import('./foot-net.js').footNet>[0]} o.ways Lines on foot, broken off where they go over a brink that has no steps (`waysOnFoot`, foot-net.js): `{ line: [[x, z], ...], width? }`; those that share a point meet there.
 * @param {{ x: number, z: number, yaw?: number, behind?: number, busy?: number, hours?: number | [number, number][], isOpen?: () => boolean, leadsTo?: object[], comers?: number }[]} o.doors Where they come from and go to: at least two, or one for `roundTrips`. One without a `yaw` is the end of a way,
 *   where they are out of sight or go on unseen. `behind` is how far behind the door one is gone (0.75 m), `busy` is how much one is used beside the others (1), `hours` when. One with `isOpen` is there only at times, a bus's (`createBusLine`):
 *   nobody but who stays where that is its `door` goes in there, and comes out at one of the doors it `leadsTo`, once that is open; `comers`, where given, is kept at how many are on their way to it.
 * @param {import('./place-spots.js').Stay[]} [o.stays=[]] Where they stay a while; fitted to the ground, and left out where nothing would hold them (`spotsOnGround`, spots-on-ground.js).
 * @param {{ line: number[][], roofed?: boolean, serves?: number, apart?: number, through?: number[][], hours?: number | [number, number][], busy?: number }[]} [o.queues=[]] Where they stand in a line: from the counter back; `serves`, seconds each is
 *   at it; `apart`, metres from one to the next; `through`, the points one goes on by once served, as past a till: whoever had a basket carries a bag from there.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres: on stairs, the step's.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can walk at a place: a line that runs into a wall is drawn in.
 * @param {ReturnType<typeof import('../solids/prism-field.js').createPrismField>} [o.obstacles] What a step aside must stay clear of.
 * @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Round things that keep people out of their way. A walker can step aside after a wait and give up a destination that is itself blocked.
 * @param {{ out?: number | [number, number][], stay?: number | [number, number][] }} [o.day] By the hour, 0 to 1: how many of them are `out`, and how many of those
 *   `stay` somewhere, beside those who go from door to door (`lessonHours`, place-hours.js).
 * @param {() => boolean} [o.isRaining] Rain clears exposed seats and lines. A `roofed` stay or line keeps its visitors with umbrellas down.
 * @param {boolean} [o.roundTrips=false] Short trips out and back through one door. One party for each stay (one to three spots), filling in order by the share out.
 * @param {number} [o.keeps=0] With `roundTrips`, how many parties are always out by the door while the hour has that many out: whoever would go in stays on until enough others are there.
 * @param {number} [o.count] How many people there are at the busiest hour. Required unless `roundTrips` gives the number from the stays.
 * @param {{hours: number[], roofed?: boolean, playing?: (elapsed: number) => number, spots: {x: number, z: number, yaw: number, y?: number, rest?: string, at?: string, table?: number, perch?: number, footAhead?: number, look?: string}[]}} [o.gathering]
 *   Assigned places within the district from one hour to another, one per figure in order. Each sits unless given another `rest` and keeps the same activity throughout.
 *   Give `playing` the performance strength by elapsed seconds. At zero, `createLifeSounds` lets the listeners stir and applaud.
 *   A named look is worn all day. Set `roofed` to put umbrellas away. Outside those hours the same people follow the ordinary routes and attendance.
 * @param {number} [o.hour=12] The hour it begins at.
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {typeof PLACE_PEOPLE} [o.manners]
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] A place kept free for a while (kept-free.js): they go round it, and nobody stays or comes out in it; where no way leads round it they wait before it.
 * @param {?(x: number, z: number) => boolean} [o.waitsFor=null] Whether something drives over a place now or in a moment (`isDriven`, road-watch.js): they wait before it until it has gone by.
 * @param {(string | string[])[]} [o.wears=[]] Looks, by name, that some of them have, one each and each in other company; a list of them is worn by friends who go together. The parties with dogs keep their own looks. They are about whenever a few are. The others are dressed by chance.
 * @param {string[]} [o.without=[]] Looks, by name, that nobody else of them has: what is not worn there.
 * @param {object[]} [o.figures] As `partiesOf` takes them: for people who are told of after their crowd was made (late-people.js).
 * @param {string[]} [o.looks] What they wear, by the names of the crowd's looks; else whatever those wear who walk or sit.
 * @param {object} [o.who] Who they are, by the names of their looks, as `partiesOf` takes it: the families of a quarter where people live, say.
 * @param {string[]} [o.dogs=[]] Looks, by name, of those who are out with a dog on a lead, one each, as `partiesOf` takes them (`'dog walker'` of `TODAY_LOOKS`).
 * @param {boolean} [o.isAtOnce=true] Whether all are set down before it returns, which takes a frame or many where there are hundreds between tables. Else `putSome(ms)` does so party after party, true while
 *   some are left, and `update` goes on with it: they come to the same places.
 * @returns {{ figures: object[], putSome: (ms?: number) => boolean, owners: number[], walkers: object[], bodies: { x: number, y: number, z: number, vx: number, vz: number, radius: number }[], middle: { x: number, z: number }, reach: number, on: () => number,
 *   playing?: (elapsed: number) => number, told: () => { out: number, staying: number, queueing: number }, update: (dt: number, hour?: number, eye?: { x: number, z: number }) => void }} `figures` for a crowd, `owners` the numbers of those with a dog; `bodies` those before a door, for whatever opens it
 *   (`standWorldPremises`); `middle` and `reach` the ground they are on. Told where the `eye` is, `update` moves
 *   those far from it in every other frame, two frames' way at once. While a figure runs on a treadmill, `onBelt` is true and its `travel` records belt distance.
 */
export function createPlacePeople(o) {
  return atOnce(createPlacePeopleInSteps(o));
}

/** Build the same crowd, yielding between short batches of initial routes. Later changes of hour still follow `isAtOnce`.
 * @param {Parameters<typeof createPlacePeople>[0]} options
 * @returns {Generator<void, object>}
 */
export function* createPlacePeopleInSteps({
  ways,
  doors,
  stays = [],
  queues = [],
  heightAt,
  isFree,
  obstacles,
  blocks = [],
  day = {},
  isRaining = () => false,
  count,
  gathering,
  roundTrips = false,
  keeps = 0,
  hour: begins = 12,
  seed = 0,
  manners = PLACE_PEOPLE,
  figures: given,
  looks,
  who,
  wears = [],
  dogs = [],
  without = [],
  free = null,
  waitsFor = null,
  traffic,
  isAtOnce = true,
}) {
  const random = mulberry32(seed + 60013),
    { net, nearest, route, layer, doorPlaces, doorways, stayPlaces, queuePlaces, houses, passing, alights, middle, reach } = layPlaces({
      ways,
      roundTrips,
      doors,
      stays,
      queues,
      heightAt,
      isFree,
      obstacles,
      blocks,
      free,
      manners,
    }),
    visits = roundTrips ? stayPlaces.map(place => place.told) : undefined,
    { figures, parties } = partiesOf({ count, visits, from: doors[0], manners, random, figures: given, looks, who, dogs }),
    { bodies, onSill, comesToDoor, isWatched, standsBy } = createAtDoors({ figures, heightAt }),
    _ahead = { x: 0, y: 0, z: 0 },
    steps = createFootSteps({ heightAt, figures, obstacles, traffic, clear: layer.clear, isFree }),
    { comesTo, restAt, settle, passTime, waitInLine, getUp } = createSettling({ figures, steps, heightAt, manners, random }),
    about = { hour: begins, isWet: false, out: 0, isPlacing: false }, // the hour, the weather, how many parties are out, and whether all are set down at once
    { allowed, doorFor, isDry, isOneWayIn, isInKept, nearDoorOf, nextFor } = createPlaceChoice({
      ...{ places: { doorways, stayPlaces, queuePlaces, houses }, parties, figures, about, day, roundTrips, free, manners, random },
    });
  // Dog walkers have their own looks and take the first parties. Dress the next ones while they are still among the first to come out.
  for (let i = 0; i < wears.length && dogs.length + i < parties.length; i++) {
    const looks = Array.isArray(wears[i]) ? wears[i] : [wears[i]],
      { members } = parties[dogs.length + i];
    for (let k = 0; k < members.length && k < looks.length; k++)
      if (!isDressed(figures[members[k].n])) figures[members[k].n].look = looks[k];
  }
  let now = 0,
    thinks = 0;

  const isShut = ({ told }) => !!told.isOpen && !told.isOpen();
  const doorOf = ({ told }) => passing.find(place => place.told === doors[told.door]); // the one whoever stays there waits for
  if (roundTrips) parties.forEach((party, i) => (party.visit = stayPlaces[i]));

  // ── Where to ──
  const makesForDoor = ({ isIn, state, goal }) => !isIn && state === GO && isDoor(goal);
  // Who is still about as the hour empties the place turns to the nearest door, wherever they were going, and hurries.
  function hurryIn(party) {
    const place = nearDoorOf(party);
    party.isLate = true;
    if (place !== party.goal) makeFor(party, place);
  }
  // From where they are on their way, to a place other than the one they were going to.
  function makeFor(party, place) {
    const { ax, az } = figures[party.members[0].n];
    if (isQueue(party.goal)) for (const member of party.members) party.goal.waits.splice(party.goal.waits.indexOf(member), 1);
    else if (!isDoor(party.goal)) party.goal.taken = 0;
    setOut(party, place, nearest(ax, az));
  }
  const isBarred = ({ members }) => members.some(({ n }) => figures[n].isBarred),
    freed = ({ members }) => members.forEach(({ n }) => (figures[n].isBarred = false));
  // Whoever has come before a wall that stands across their way goes back and elsewhere.
  function turnAway(party) {
    freed(party);
    if (!roundTrips) makeFor(party, nextFor(party));
    else if (!isDoor(party.goal)) makeFor(party, nearDoorOf(party));
  }
  // ── The way there ──
  const isDoor = place => doorPlaces.includes(place),
    isQueue = place => !!place.line;
  function takeSpots(party, place) {
    const { spots, rest = 'sit' } = place.told;
    place.taken = party.size;
    // (those who come together sit next to one another)
    const first = spots[0].at ? 0 : Math.floor(random() * (spots.length - party.size + 1)); // (who plays is always one of them)
    party.members.forEach((member, i) => {
      const spot = spots[first + i];
      member.spot =
        member.carries === 'push' && spot.reach
          ? alongShelf(spot, party.own, party.size > 1 ? spots[first + (i ? i - 1 : 1)] : undefined)
          : spot;
      member.stands = standsAt(member.spot, rest);
    });
  }
  function leave(party) {
    const { at } = party;
    if (at && !isDoor(at) && !isQueue(at)) at.taken = 0;
    party.at = null;
  }
  // Sends them to a place: from where they stay, or from `midway`, the place on the net where they are.
  const setOut = (party, place, midway) => atOnce(settingOut(party, place, midway));
  // One of them after the other: a way through a hall between a hundred tables takes some milliseconds.
  function* settingOut(party, place, midway = null) {
    const from = party.at?.past ?? party.at,
      legs = route(midway ?? (from ?? place).on, place.on) ?? [];
    leave(party);
    party.goal = place;
    party.state = GO;
    party.fromDoor = !!from && isDoor(from);
    party.leftBy = from;
    if (party.fromDoor && party.isFresh) for (const member of party.members) member.carries = member.takes === 'basket' ? '' : member.takes;
    party.isFresh = false;
    if (isQueue(place)) {
      for (const member of party.members) member.until = 0;
      place.waits.push(...party.members);
    } else if (!isDoor(place)) takeSpots(party, place);
    for (const [i, member] of party.members.entries()) {
      const { way } = member,
        figure = figures[member.n],
        beside = [0, -1, 1][i] * manners.beside;
      way.x.length = way.y.length = way.z.length = way.at.length = 0;
      layer.put(way, figure.ax, figure.az);
      if (from) for (const point of [...from.by].reverse().slice(isDoor(from) ? 1 : 0)) layer.cross(way, ...aside(point, from, beside));
      member.narrowTo = from?.told.narrow ? way.at.at(-1) : 0;
      for (const { link, from: begin, to } of legs) {
        const half = Math.max(0.15, net.links[link].width / 2 - 0.7),
          room = Math.min(manners.beside / half, 0.9),
          // people keep to the right, and make room for whoever is beside them
          own = clamp(lerp(-0.25, 0.9, party.own), party.size > 1 ? room - 1 : -1, party.size > 2 ? 1 - room : 1);
        layer.lay(way, net.links[link], begin, to, own + (beside / manners.beside) * room);
      }
      const last = way.at.at(-1);
      yield;
      for (const point of place.by) layer.cross(way, ...aside(point, place, beside));
      if (place.by.length) yield;
      if (member.spot && !isDoor(place) && !isQueue(place)) layer.cross(way, ...comesTo(member));
      if (isQueue(place)) {
        const { x, z } = place.line[Math.min(place.waits.indexOf(member), place.line.length - 1)];
        layer.cross(way, x, z);
      }
      member.narrowLast = place.told.narrow ? way.at.at(-1) - last : 0;
      layer.bend(way, clamp(party.own + (beside / manners.beside) * 0.3, 0, 1));
      member.gone = 0;
      member.short = isDoor(place) && place.told.yaw === undefined ? Math.min(party.own * SPREAD, way.at.at(-1) / 2) : 0;
      Object.assign(figure, {
        ...{ sheltered: !!figure.inRoom, role: member.habit, at: member.carries, doing: 1, bag: false, rite: '', talk: null },
        // The corners of an unfinished detour belong to the old destination.
        ...{ settled: 1, perch: 0, table: 0, footAhead: 0, tilt: null, goesRound: null, looksIn: 0 },
      });
      yield;
    }
  }
  // (two do not go through a door in one another)
  const aside = ([x, z], { told: { yaw = 0 } }, by) => [x + Math.cos(yaw) * by * 0.6, z - Math.sin(yaw) * by * 0.6];

  // Behind a door one is gone at once. At the open end of a way one stands a moment: the crowd takes away who is at home, and only out of view (crowd-update.js); whoever is looked at turns round (`turnsBack`).
  function show(party, isOut) {
    const isHidden = party.at?.told.yaw !== undefined || about.isPlacing;
    party.isIn = !isOut;
    for (const { n } of party.members) {
      const figure = figures[n];
      figure.home = isOut ? 1 : -1;
      if (isOut || isHidden) figure.out = isOut ? 1 : 0;
      endActivity(figure);
      if (!isOut) figure.role = figure.role === 'phone' ? 'phone' : 'wait';
    }
  }
  function goIn(party) {
    Object.assign(party, { at: party.goal, state: INSIDE, turns: now + (standsBy(party, parties) ? 0 : LINGERS * (0.5 + random())) });
    party.until = now + lerp(...manners.within, random() ** 1.6);
    show(party, false);
    const { leadsTo } = party.at.told,
      rides = alights.length > 0 && (leadsTo || random() < manners.rides),
      goesByBus = rides && !isWatched(party); // (nobody who stands in full view is all at once at a stop)
    if (goesByBus)
      party.at = leadsTo?.length
        ? (alights.find(({ told }) => told === leadsTo[Math.floor(random() * leadsTo.length)]) ?? doorFor(party))
        : alights[Math.floor(random() * alights.length)];
  }
  // Whoever has come to a door that has shut before them goes elsewhere.
  function turnFrom(party) {
    party.at = party.goal;
    setOut(party, nextFor(party));
  }
  const comeOut = party => atOnce(comingOut(party));
  function* comingOut(party) {
    party.at ??= doorFor(party);
    const { told, by } = party.at,
      [x, z] = by.at(-1) ?? [told.x, told.z],
      isHere = isWatched(party),
      next = nextFor(party);
    // (nothing free up a lone stair: they come when there is, and do not stand at its head)
    if (isOneWayIn && isDoor(next) && !isHere) {
      party.goal = party.at;
      goIn(party);
      return;
    }
    party.members.forEach(({ n }, i) => {
      const figure = figures[n];
      if (isHere) return; // they turn where they are
      const [ax, az] = aside([x, z], party.at, [0, -1, 1][i] * manners.beside);
      Object.assign(figure, { ax, az, ground: heightAt(ax, az), yaw: told.yaw ?? random() * 6 });
      figure.dir = figure.yaw;
      onSill(figure, party.at);
    });
    party.isLate = party.isSent = false;
    party.isFresh = true;
    show(party, true);
    if (about.isPlacing) hide(party, true); // (until they are where they belong)
    yield* settingOut(party, next);
  }

  // ── While they stay ──
  function takeCover(party) {
    if (party.goal.told.roofed) for (const member of party.members) figures[member.n].sheltered = true;
  }
  function arrive(party) {
    takeCover(party);
    const { told } = party.goal,
      [from, to] = told.minutes ?? manners.minutes;
    party.at = party.goal;
    party.state = STAY;
    party.until = now + 60 * lerp(from, to, random());
    party.chats = party.size > 1;
    for (const member of party.members) if (member.spot.reach && member.takes === 'basket' && !member.carries) member.carries = 'basket';
    shareTalk(
      party.members.map(({ n }) => figures[n]),
      party.members.map(({ spot }) => spot),
    );
    for (const member of party.members) member.until = 0;
  }
  function goOn(party, dt) {
    const [lead] = party.members,
      length = (lead.way.at.at(-1) ?? 0) - lead.short,
      left = length - lead.gone;
    if (left < MISSED && left > 1.8 && isDoor(party.goal) && isShut(party.goal)) return turnFrom(party);
    if (isBarred(party)) return turnAway(party);
    let done = true;
    party.isAtDoor = false;
    party.members.forEach((member, i) => {
      const figure = figures[member.n],
        whole = (member.way.at.at(-1) ?? 0) - member.short,
        behind = i ? (lead.gone / (length || 1)) * whole - member.gone : 0,
        pace = clamp(party.pace * (party.isLate ? HURRIES : 1) + 1.2 * behind, 0.25, 2.2);
      if (member.gone >= whole - 0.3) {
        figure.speed = 0;
        return;
      }
      done = false;
      if (isHeld(member)) {
        figure.speed = 0;
        figure.role = member.habit === 'phone' ? 'phone' : 'wait';
        lookBeside(figure.gaze, 0, now, member.n * 5, dt);
        return;
      }
      if (left < 2 && member.stands) figure.doing = Math.max(0, figure.doing - dt / manners.takesUp); // the hands are free as they sit down
      member.isNarrow = member.gone < member.narrowTo || member.gone > whole - member.narrowLast;
      steps.go(member, figure, pace, dt);
      onSill(figure, party.fromDoor && member.gone < NEAR_DOOR ? party.leftBy : isDoor(party.goal) && left < NEAR_DOOR ? party.goal : null);
      figure.role = member.habit;
      if (member.habit !== 'phone') lookBeside(figure.gaze, i ? -1 : party.size > 1 ? 1 : 0, now, member.n * 5, dt);
      const isAtDoor = (party.fromDoor && member.gone < NEAR_DOOR) || (left < NEAR_DOOR && isDoor(party.goal));
      if (!isAtDoor) return;
      party.isAtDoor = true;
      comesToDoor(member, figure, pace);
    });
    if (!done) return;
    if (isDoor(party.goal)) goIn(party);
    else if (isQueue(party.goal)) {
      takeCover(party);
      party.state = LINE;
    } else {
      party.state = COME;
      for (const member of party.members) member.settled = 0;
    }
  }

  // Before what is kept free, where no way leads round it, and at the kerb while something comes.
  const isHeld = ({ way, gone }) => {
    const isKept = !!free?.isKept();
    if (!isKept && !waitsFor) return false;
    const { x, z } = footPlace(way, gone + HOLDS, _ahead);
    return (isKept && free.holds(x, z)) || !!waitsFor?.(x, z);
  };

  // Whether too few would be left by the door if they went in now.
  function isNeeded(party) {
    if (!keeps || !roundTrips) return false;
    let others = 0;
    for (const other of parties) if (other !== party && other.state === STAY) others++;
    return others < Math.min(keeps, allowed());
  }

  function step(party, dt) {
    const { state } = party,
      place = state === COME ? party.goal : party.at,
      rest = place?.told.rest ?? 'sit';
    if (state === GO) goOn(party, dt);
    else if (state === LINE) {
      if (waitInLine(party, { now, dt })) setOut(party, nextFor(party));
      else if (isBarred(party)) turnAway(party);
    } else if (state === COME) {
      let all = true;
      for (const member of party.members) all = settle(member, rest, dt) && all;
      if (all) arrive(party);
      // (a wall between the way and the place: they get up again, whoever of them already sits, and go elsewhere)
      else if (isBarred(party)) {
        Object.assign(party, { at: place, state: RISE, until: now });
        for (const member of party.members) member.until = now;
        freed(party);
      }
    } else if (state === STAY) {
      for (const member of party.members) passTime(party, member, rest, { now, dt, hour: about.hour });
      const door = place.told.door === undefined ? null : doorOf(place),
        isCalled = !!door && !isShut(door) && random() < dt / CALLED,
        inRite = party.members.some(({ n }) => figures[n].rite); // (nobody gets up in the midst of what they all do)
      if (isCalled) party.next = door;
      if (
        !inRite &&
        (isCalled || (now >= party.until && !isNeeded(party)) || !isDry(place) || shareAt(place.told.hours ?? 1, about.hour) <= 0)
      ) {
        party.state = RISE;
        party.until = Math.min(party.until, now);
        party.members.forEach((member, i) => (member.until = now + 0.7 * i * random()));
      }
    } else if (state === RISE) rise(party, rest, dt);
  }
  function rise(party, rest, dt) {
    let all = true;
    for (const member of party.members) {
      endActivity(figures[member.n]);
      if (member.settled <= 0 || STANDING.has(rest)) continue;
      all = now >= member.until && getUp(member, rest, dt) && all;
    }
    if (!all) return;
    const { next } = party;
    party.next = null;
    setOut(party, next && !isShut(next) ? next : nextFor(party));
  }

  // ── Set down as they are at this hour, wherever that is ──
  const kept = party => isInKept(party.at) || (roundTrips && (isInKept(party.visit) || !isDry(party.visit)));
  let frames = 0;
  const placement = createPartyPlacement({
    parties,
    stayPlaces,
    queuePlaces,
    about,
    allowed,
    isRaining,
    puttingDown,
    onPlaced: traffic ? () => steps.begin() : null,
  });
  const assembly = gathering && createGathering({ gathering, figures, heightAt, free, restAt, bodies, steps });
  const putSome = assembly ? ms => !assembly.active && placement.putSome(ms) : placement.putSome;
  function hide({ members }, isHidden) {
    for (const { n } of members) Object.assign(figures[n], isHidden ? { home: -1, out: 0 } : { home: 1, out: 1 });
  }
  function* puttingDown(party, i, wanted) {
    const isAboard = alights.length && i % ABOARD === 1;
    party.at = isAboard ? alights[i % alights.length] : doorways[Math.floor(random() * doorways.length)];
    if (isAboard || kept(party) || (roundTrips ? i >= wanted : (i * 0.618034) % 1 >= wanted / parties.length)) {
      party.goal = party.at;
      goIn(party);
      return;
    }
    yield* comingOut(party);
    if (party.state === INSIDE) return;
    hide(party, false);
    const { goal } = party;
    steps.putPartyAlong(party.members, isDoor(goal) ? 0.05 + 0.9 * random() : 1, manners.beside);
    // (who would be set down before what is kept free, or in it, begins at their door)
    if (party.members.some(member => isHeld(member) || free?.holds(figures[member.n].ax, figures[member.n].az)))
      steps.putPartyAlong(party.members, 0, manners.beside);
    if (isDoor(goal) || isQueue(goal)) return;
    for (const member of party.members) {
      const { rest = 'sit' } = goal.told;
      member.settled = STANDING.has(rest) ? 0 : 1;
      restAt(member, rest);
      figures[member.n].yaw = figures[member.n].dir = member.spot.yaw;
    }
    arrive(party);
    party.until = now + (party.until - now) * random() + 4;
    if (goal.told.rite)
      for (const member of party.members) passTime(party, member, goal.told.rest ?? 'sit', { now, dt: 0, hour: about.hour, isPut: true });
  }

  function think() {
    about.isWet = !!isRaining();
    // Turn back before reaching a wet seat. A queue holds a place even for those still walking to it.
    if (about.isWet)
      for (const party of parties)
        if ((party.state === LINE || (party.state === GO && !isDoor(party.goal))) && !isDry(party.goal)) hurryIn(party);
    const wanted = allowed();
    about.out = parties.reduce((sum, { isIn }) => sum + (isIn ? 0 : 1), 0);
    // as the hour empties the place, those too many get up one after another
    const leaving = parties.reduce((sum, party) => sum + (party.isSent || makesForDoor(party) ? 1 : 0), 0);
    // (the hour asks for a part of a party too: nobody gets up for that, or a small room would never sit still)
    const spare = about.out - leaving - wanted;
    let over = spare >= 1 ? Math.ceil(spare * GET_UP) : 0,
      late = Math.ceil((about.out - wanted) * TURN);
    if (about.out > wanted * 1.1 + 1)
      for (const party of parties) {
        if (late <= 0) break;
        if (party.isIn || party.state !== GO || party.isLate || party.goal.told.isOpen) continue; // (who runs for a bus runs on)
        hurryIn(party);
        late--;
      }
    for (const party of parties) {
      if (over <= 0) break;
      if (party.isSent || party.state !== STAY || party.at.told.door !== undefined || random() > 0.2) continue; // (who waits for a bus waits on)
      party.until = Math.min(party.until, now);
      party.isSent = true;
      over--;
    }
    for (const place of passing)
      if (place.told.comers !== undefined)
        place.told.comers = parties.reduce((sum, { state, goal, size }) => sum + (state === GO && goal === place ? size : 0), 0);
    // and as the hour calls them out they come at once, party after party through each door
    let called = Math.floor((wanted - about.out) * COME_OUT);
    for (const party of parties) {
      // (nobody gathers at an open end while it is looked at, however many are about)
      if (isWatched(party)) {
        if (now >= party.turns && !kept(party)) comeOut(party);
        continue;
      }
      if (about.out >= wanted && !party.at?.told.isOpen) continue; // (who has come by bus gets off, however many are about)
      if (!party.isIn || isShut(party.at) || kept(party)) continue;
      const { at } = party,
        isDue = now >= party.until;
      if ((!isDue && (called <= 0 || at.told.isOpen)) || now < (at.free ?? 0)) continue;
      if (!isDue) called--;
      at.free = now + (at.told.isOpen ? ONE_BY_ONE : APART);
      comeOut(party);
      about.out++;
    }
  }
  // Whoever is far from the eye takes two frames' step in every other frame; not before a door, which is told of them in each.
  function isPassedOver(party, i, eye, dt) {
    const { ax, az } = figures[party.members[0].n];
    party.owed = (party.owed ?? 0) + dt;
    return (i + frames) % 2 === 0 && !party.isAtDoor && Math.hypot(ax - eye.x, az - eye.z) > FAR_OFF;
  }
  function update(dt, at = about.hour, eye = null) {
    const gone = Math.abs(at - about.hour),
      isTurned = Math.min(gone, 24 - gone) > TURNED;
    about.hour = at;
    now += dt;
    const wasGathered = assembly?.active;
    if (assembly?.update(at)) return;
    if (isTurned || wasGathered) placement.reset();
    const isPutting = placement.count < parties.length && putSome(isAtOnce ? Infinity : SET_DOWN);
    bodies.length = 0;
    if (!isPutting && (thinks -= dt) <= 0) {
      thinks = THINK;
      think();
    }
    steps.begin();
    frames++;
    for (let i = 0; i < placement.count; i++) {
      const party = parties[i];
      if (party.isIn || (eye && isPassedOver(party, i, eye, dt))) continue;
      step(party, party.owed || dt);
      party.owed = 0;
    }
  }

  placement.reset();
  if (!assembly?.update(begins) && isAtOnce) {
    yield;
    while (putSome(2)) yield;
  }
  return {
    ...{ figures, putSome },
    get playing() {
      return assembly?.active ? gathering.playing : undefined;
    },
    owners: parties.filter(({ dog }) => dog).map(({ members: [{ n }] }) => n),
    without,
    walkers: [],
    bodies,
    middle,
    reach,
    on: () => 0,
    told: () =>
      assembly?.active
        ? assembly.told()
        : {
            out: parties.reduce((sum, { isIn, size }) => sum + (isIn ? 0 : size), 0),
            staying: parties.reduce((sum, { state, size }) => sum + (state === STAY ? size : 0), 0),
            queueing: queuePlaces.reduce((sum, { waits }) => sum + waits.length, 0),
          },
    update,
  };
}
