/**
 * Who the people of a place are, before they set out (place-people.js): who goes with whom, how fast, who ever sits down and who only passes, what each has in the hand on the way. No two
 * friends are given the same way of sitting or books of one colour, nor the same clothes (`kin`, which whoever dresses the crowd reads).
 *
 * ```js
 * const { figures, parties } = partiesOf({ count: 40, from: { x: 0, z: 0 }, manners: PLACE_PEOPLE, random: Math.random });
 * ```
 *
 * @level place
 * @module
 */
import { drawnOf, mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { footWay } from './pavement-ways.js';
import { endActivity, KEPT } from './place-settling.js';
import { createGaze } from './street-gaze.js';

const WAYS = 97, // the numbers a way of sitting is drawn by (motion/people/rest-ways.js)
  DRAWS = 16;

/**
 * Whether somebody has their clothes already: a crowd that is drawn has given each of its people the number of their look in place of its name, the first of them 0, and
 * that is not changed any more.
 *
 * @param {{ look?: string | number }} figure One of the people.
 * @returns {boolean} True for whoever is dressed.
 */
export const isDressed = ({ look }) => typeof look === 'number';

/**
 * A figure's own number that is no friend's: how one sits and what colour one's things are both go by it (rest-ways.js, rendering/people/things-at-hand.js).
 *
 * @param {number} nth Which of the ways of sitting one has: another for each friend.
 * @param {number[]} covers The colours their friends' things have; one's own is added.
 * @param {() => number} random
 * @returns {number}
 */
export function ownNumber(nth, covers, random) {
  const own = ((nth % WAYS) + 0.5) / WAYS;
  let [number, cover] = [0, 0];
  for (let draw = 0; draw < DRAWS; draw++) {
    number = (Math.floor(random() * 24) + own) / 0.618034;
    cover = Math.floor(number * 7.13) % 12;
    if (!covers.some(other => cover % 4 === other % 4 || cover % 3 === other % 3)) break;
  }
  covers.push(cover);
  return number;
}

/**
 * @param {object} o
 * @param {number} [o.count] How many people, unless the visits give the number.
 * @param {{ x: number, z: number }} o.from Where they stand until they are placed.
 * @param {typeof import('./place-people.js').PLACE_PEOPLE} o.manners
 * @param {() => number} o.random
 * @param {object[]} [o.visits] For short trips out and back, one party per stay, one to three people as its spots allow.
 * @param {object[]} [o.figures=[]] The figures to make them of, where a crowd has some already: `count` or more; else new ones. Who of them is `dressedFor`
 *   something is given to those who come for it.
 * @param {string[]} [o.looks=[]] What they wear, by the names of the crowd's looks: one of these each, friends another where there are enough. A figure that has its `look` already keeps it.
 * @param {{ walks: Record<string, number>, stays?: Record<string, number>, children?: Record<string, number>, withChild?: number }} [o.who] Who they are, by the names of their looks, each with how
 *   often: those on their way, those who sit down (`walks` unless told), and the children who go along with somebody in `withChild` (0.4) of the parties of two or three. Any of the crowd's unless given.
 *   On short trips a visit's own `looks` say who goes there, by turns.
 * @param {(string | string[])[]} [o.wears=[]] Looks by party, starting after the dog walkers. An array dresses friends in order.
 * @param {string[]} [o.dogs=[]] Looks, by name, of those who are out with a dog on a lead: the first of all, each alone, and they sit down nowhere.
 * @returns {{ figures: object[], parties: object[] }} `figures` for a crowd, friends one after another; `parties` who goes together.
 */
export function partiesOf({ count, from, manners, random, visits, figures = [], looks = [], who, dogs = [], wears = [] }) {
  const total = visits ? visits.reduce((sum, stay) => sum + stay.spots.length, 0) : count,
    parties = [],
    carriedBy = chance => {
      let left = chance;
      return Object.entries(manners.carries).find(([, share]) => (left -= share) < 0)?.[0] ?? '';
    };
  // Of friends only the first has the trolley or the basket.
  const takenBy = ({ members }) => {
    const takes = carriedBy(random());
    return KEPT.has(takes) && members.some(member => KEPT.has(member.takes)) ? '' : takes;
  };
  // (one of those that are there who is dressed for what they come for; what they wear is not changed any more)
  const free = [...figures],
    made = [],
    fits = kit => free.findIndex(({ dressedFor }) => dressedFor === kit),
    taken = kit => (free.length ? free.splice(Math.max(0, fits(kit)), 1)[0] : {});
  // one's own draw, so that a crowd with nobody named is as it was
  const drawn = who && mulberry32(total * 7919 + 17),
    lookOf = ({ settles, members, isFamily }) =>
      drawnOf(members.length && isFamily ? who.children : settles ? (who.stays ?? who.walks) : who.walks, drawn());
  function join(party, first, covers) {
    const look = party.dog ?? visits?.[parties.length].looks?.[party.members.length];
    const isSettler = party.settles,
      isPhoning = visits?.[parties.length].rest === 'phone' || (!isSettler && !party.dog && party.size === 1 && random() < manners.phones);
    const row = {
        ...{ ax: from.x, az: from.z, ground: 0, onGround: false, yaw: 0, speed: 0, travel: random() * 1.4, gaze: createGaze() },
        ...{
          role: isSettler ? 'sit' : isPhoning ? 'phone' : 'walk',
          ph: ownNumber(first + party.members.length, covers, random),
          s: 0.945 + random() * 0.1,
        },
        ...(party.dressedFor && { dressedFor: party.dressedFor }),
        ...(who && !party.dressedFor && { look: lookOf(party) }),
        ...(look && { look }),
        ...{ kin: parties.length + 1, home: -1, out: 0, steady: false, bag: false },
      },
      n = made.length,
      figure = taken(party.dressedFor);
    if (isDressed(figure)) delete row.look;
    else if (looks.length && !who && !look && !figure.look) row.look = looks[(party.dress + party.members.length) % looks.length];
    made.push(Object.assign(figure, row));
    party.members.push({
      ...{ n, way: footWay(), gone: 0, slowed: 1, dodge: 0, habit: isPhoning ? 'phone' : 'walk' },
      ...{ setsDown: random() < manners.bags, takes: isPhoning || party.dog ? '' : takenBy(party), carries: '', spot: null, from: null, settled: 0, task: '', until: 0, party },
    }); // prettier-ignore
  }
  // A house supplies its uniforms before the seats are known. Each goes to a single
  // station, never to the last member of a party when ordinary clothes run out.
  const { dressed } = manners;
  let reserved =
    dressed && !visits ? Math.min(Math.max(0, total - dogs.length), figures.filter(f => f.dressedFor === dressed.for).length) : 0;
  for (let left = total; left > 0; ) {
    const [alone, two] = manners.together,
      dog = dogs[parties.length],
      chance = dog ? 0 : random(),
      station = !dog && reserved > 0 && random() < reserved / left,
      size = visits ? visits[parties.length].spots.length : dog || station ? 1 : Math.min(left - reserved, chance < alone ? 1 : chance < alone + two ? 2 : 3),
      first = Math.floor(random() * (WAYS - 2)),
      covers = [],
      party = {
        ...{ size, members: [], settles: !dog && random() < manners.settlers, own: random(), pace: lerp(...manners.pace, (random() + random()) / 2) * (size > 1 ? 0.92 : 1) },
        ...{ state: 0, at: null, goal: null, until: 0, isIn: true, chats: false, dog },
        ...(looks.length && { dress: Math.floor(random() * looks.length) }),
      }; // prettier-ignore
    if (station) {
      reserved--;
      party.settles = true;
      party.dressedFor = dressed.for;
    } else if (!figures.length && dressed && party.settles && size === 1 && random() < dressed.share) party.dressedFor = dressed.for;
    if (who?.children && size > 1) party.isFamily = drawn() < (who.withChild ?? 0.4);
    for (let i = 0; i < size; i++) join(party, first, covers);
    parties.push(party);
    left -= size;
  }
  // Dog walkers have their own looks and take the first parties. Dress the next ones while they are still among the first to come out.
  for (let i = 0; i < wears.length && dogs.length + i < parties.length; i++) {
    const outfits = Array.isArray(wears[i]) ? wears[i] : [wears[i]],
      { members } = parties[dogs.length + i];
    for (let k = 0; k < members.length && k < outfits.length; k++) if (!isDressed(made[members[k].n])) made[members[k].n].look = outfits[k];
  }
  return { figures: made, parties };
}

/**
 * Count people, including everyone in a party that arrived together.
 * @param {object[]} parties Groups returned by partiesOf.
 * @param {object[]} queuePlaces The queues with their lists of waiting members.
 * @param {number} stay The state of a party that reached its destination.
 * @returns {{out: number, staying: number, queueing: number}} People out, staying and waiting in line.
 */
export function partyCounts(parties, queuePlaces, stay) {
  let out = 0,
    staying = 0,
    queueing = 0;
  for (const party of parties) {
    if (!party.isIn) out += party.size;
    if (party.state === stay) staying += party.size;
  }
  for (const place of queuePlaces) queueing += place.waits.length;
  return { out, staying, queueing };
}

/**
 * Set down parties in short batches, completing a route before counting its party.
 * Start again when the visitor changes the hour.
 *
 * @param {object} o Parties, seats, queues and the callbacks for one place.
 * @param {object[]} o.parties Groups to place in order.
 * @param {object[]} o.stayPlaces Seats and other destinations whose reservations reset on a new hour.
 * @param {object[]} o.queuePlaces Lines to empty when replacing the crowd.
 * @param {object} o.about Shared state for rain, attendance and whether placement is under way.
 * @param {() => number} o.allowed Number of parties expected out at the current hour.
 * @param {() => boolean} o.isRaining Whether it rains at the start of each batch.
 * @param {(party: object, index: number, wanted: number) => Generator} o.puttingDown Walk one party to its starting position.
 * @param {(() => void) | null} [o.onPlaced] Refresh shared traffic when the last route finishes.
 * @returns {{reset: () => void, putSome: (ms?: number) => boolean, readonly count: number}} Reset, advance by a budget in milliseconds and read the completed count.
 */
export function createPartyPlacement({ parties, stayPlaces, queuePlaces, about, allowed, isRaining, puttingDown, onPlaced }) {
  let put = 0, // how many of the parties are set down
    wanted = 0;
  function reset() {
    put = 0;
    putting = null;
    for (const place of [...stayPlaces, ...queuePlaces]) {
      place.taken = 0;
      if (place.waits) place.waits.length = 0;
    }
    wanted = allowed();
    about.out = 0; // (whoever was out at the hour before does not count)
  }
  let putting = null;
  // Party after party for so many milliseconds; true while some are left.
  function putSome(ms = Infinity) {
    about.isWet = !!isRaining();
    const until = performance.now() + ms;
    about.isPlacing = true;
    while (put < parties.length) {
      putting ??= puttingDown(parties[put], put, wanted);
      if (putting.next().done) {
        putting = null;
        put++;
      }
      if (performance.now() >= until) break;
    }
    about.isPlacing = false;
    if (put === parties.length) onPlaced?.();
    return put < parties.length;
  }
  return {
    reset,
    putSome,
    get count() {
      return put;
    },
  };
}

/**
 * Assign a district's figures to fixed places while a gathering is on. Outside its hours
 * the caller sets out the ordinary parties again with the very same figures.
 *
 * @param {object} o
 * @param {NonNullable<Parameters<typeof import('./place-people.js').createPlacePeople>[0]['gathering']>} o.gathering
 * @param {object[]} o.figures The district's own crowd in registration order.
 * @param {Function} o.heightAt Ground where a spot has no height.
 * @param {object | null} o.free Ground kept clear of people before the opening camera.
 * @param {Function} o.restAt Poses a seated visitor for the given spot (createSettling).
 * @param {object[]} o.bodies People on doorsteps.
 * @param {object} o.steps The same traffic grid the people walk in.
 * @returns {{active:boolean, update:(hour:number)=>boolean, told:()=>object}} Whether the gathering holds the floor and how many are there.
 */
export function createGathering({ gathering, figures, heightAt, free, restAt, bodies, steps }) {
  const {
    hours: [from, to],
    spots,
  } = gathering;
  if (spots.length !== figures.length) throw new RangeError('Give one gathering spot per figure');
  spots.forEach(({ look }, i) => {
    if (look && !isDressed(figures[i])) figures[i].look = look;
  });
  let active = false,
    present = 0,
    held = false;
  function takePlace(spot, n) {
    const figure = figures[n];
    endActivity(figure);
    restAt({ n, spot }, spot.rest ?? 'sit');
    figure.ax = spot.x;
    figure.az = spot.z;
    figure.ground = spot.y ?? heightAt(spot.x, spot.z);
    figure.dir = figure.yaw = spot.yaw;
    figure.at = spot.at ?? '';
    figure.settled = figure.doing = 1;
    figure.gaze.heed = 0;
    figure.isBarred = false;
    figure.rite = '';
    figure.talk = null;
    figure.bag = false;
    figure.sheltered = gathering.roofed || !!figure.inRoom;
  }
  return {
    get active() {
      return active;
    },
    told: () => ({ out: present, staying: present, queueing: 0 }),
    update(hour) {
      const on = from <= to ? hour >= from && hour < to : hour >= from || hour < to;
      if (active === on && (!held || free.isKept())) return active;
      if (on && !active) spots.forEach(takePlace);
      active = on;
      bodies.length = 0;
      present = 0;
      // Reserve a seat even if its occupant must wait for the opening view to clear.
      held = !!(on && free?.isKept());
      for (let i = 0; i < figures.length; i++) {
        const figure = figures[i],
          spot = spots[i];
        if (!on) figure.at = '';
        if (on && !(held && free.holds(spot.x, spot.z))) {
          figure.home = figure.out = 1;
          present++;
        } else {
          figure.home = -1;
          figure.out = 0;
        }
      }
      steps.begin();
      return active;
    },
  };
}
