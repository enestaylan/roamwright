/**
 * How somebody of a place (place-people.js) comes to rest on a spot, passes the time there and gets up: the last steps, the turn, down; one thing at a time in their hands, put away
 * before the next is taken out. Where a stay has a `rite`, all who rest there keep it together at its hours (people/rites.js), and nobody joins or leaves it but while they are at rest.
 *
 * ```js
 * const { settle, passTime, getUp } = createSettling({ figures, steps, heightAt, manners: PLACE_PEOPLE, random });
 * if (settle(member, 'cross', dt)) passTime(party, member, 'cross', { now, dt, hour: 14 });
 * ```
 *
 * @level place
 * @module
 */
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { drawnOf } from '../../math/numbers/random.js';
import { restsInRite } from '../people/rites.js';
import { settlesIn, standsBefore } from '../people/settling-down.js';
import { footWay } from './pavement-ways.js';
import { shareAt } from './place-hours.js';
import { STANDING } from './seat-measures.js';
import { leadGaze, lookAtGoods, lookBeside } from './street-gaze.js';

/** What one does not let go of to do something else: before a shelf and in the line at a till one has it still. */
export const KEPT = new Set(['push', 'basket', 'carry']);

const RUNS = [2, 3.1]; // metres a second of one who runs on a belt

/**
 * Where one stands to come to rest on a spot.
 * @param {{ yaw: number, table?: number, aside?: number }} spot
 * @param {string} rest How they come to rest.
 * @returns {?number[]} `[x, z]` from the spot, metres; null where they stay on their feet.
 */
export function standsAt({ yaw, table, aside = 0.5 }, rest) {
  if (STANDING.has(rest)) return null;
  if (table) return [Math.cos(yaw) * aside, -Math.sin(yaw) * aside];
  return [Math.sin(yaw) * standsBefore(rest), Math.cos(yaw) * standsBefore(rest)];
}

const PUSHED_BY = 0.16; // metres farther from a shelf one stands who has a trolley beside it

/**
 * Where whoever pushes a trolley stands before a shelf: along it, as the trolley does, the head turned to it.
 *
 * @param {{ x: number, z: number, yaw: number, reach?: number[] }} spot Where one without a trolley stands; `reach`, how many metres the shelf goes on to their right and to their left.
 * @param {number} chance 0 to 1: which way they go along it where there is room both ways.
 * @param {{ x: number, z: number }} [friend] Where a friend stands beside them, from whom they turn away.
 * @returns {{ x: number, z: number, yaw: number, beside: number }} `beside`: 1 where the shelf is on their left, -1 on their right.
 */
export function alongShelf({ x, z, yaw, reach: [right, left] = [1, 1], ...spot }, chance, friend) {
  const isFriendRight = friend && (z - friend.z) * -Math.sin(yaw) + (x - friend.x) * Math.cos(yaw) > 0,
    side = friend ? (isFriendRight ? -1 : 1) : right > left + 0.4 ? 1 : left > right + 0.4 ? -1 : chance < 0.5 ? 1 : -1;
  return {
    ...{ ...spot, x: x - Math.sin(yaw) * PUSHED_BY, z: z - Math.cos(yaw) * PUSHED_BY },
    ...{ yaw: yaw - (side * Math.PI) / 2, beside: side },
  };
}

// The hands of one who makes something, and a pause now and then to look at it.
function workOn(figure, as, now, own, dt) {
  const share = Math.sin(now * 0.31 + own) > 0.62 ? 0.25 : 1,
    play = (figure.play ??= { as, share: 0, beat: 0 });
  play.as = as;
  play.share += clamp(share - play.share, -dt, dt);
  play.beat = 0.5 + 0.5 * Math.sin(now * 3.4 + own);
}

/**
 * The places in a line of people, from the counter back.
 * @param {object} o
 * @param {number[][]} o.line `[x, z]` points of it, metres.
 * @param {number} o.apart From one to the next. @param {number} o.most How many places at most.
 * @param {ReturnType<typeof import('./foot-net.js').createFootLayer>} o.layer
 * @returns {{ x: number, z: number, yaw: number }[]}
 */
export function queueSpots({ line, apart, most, layer }) {
  const way = footWay(),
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

const WITH = { point: 'leaf' }, // what one does only while a friend beside does that: at the page they hold
  DOES = new Set(['look', 'wait']), // the ways to stand at which the hands may be at something
  BEFORE = new Set([...STANDING, 'bend']); // on their feet before something, and with their eyes on it
const ALONG_SHELF = 1.05, // radians that one with a trolley turns the head to the shelf beside it
  ALIKE = 0.12; // how much less often one takes up what a friend beside them is at: a row of people all at their telephones looks set out

/** End a stationary activity on departure or when placing the crowd at a new hour.
 * @param {object} figure
 */
export function endActivity(figure) {
  figure.speed = 0;
  if (figure.onBelt) figure.onBelt = false;
  if (figure.play) figure.play = null;
}

/**
 * @param {object} o
 * @param {object[]} o.figures
 * @param {ReturnType<typeof import('./foot-steps.js').createFootSteps>} o.steps
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {typeof import('./place-people.js').PLACE_PEOPLE} o.manners
 * @param {() => number} o.random
 * @returns {{ comesTo: (member: object) => number[], restAt: (member: object, rest: string) => void, settle: (member: object, rest: string, dt: number) => boolean,
 *   passTime: (party: object, member: object, rest: string, clock: { now: number, dt: number, hour?: number, isPut?: boolean }) => void, waitInLine: (party: object, clock: { now: number, dt: number }) => boolean, getUp: (member: object, rest: string, dt: number) => boolean }} `comesTo` is where a member stands before
 *   they come to rest, `restAt` puts them there at once; `settle` and `getUp` bring them there and back, a step at a time, and are true once done; `waitInLine` moves a party up a queue, true once the counter has served one of them.
 *   `passTime` has the seconds since the place began, the hour, for a rite, and `isPut` for one who is only now put there: they are in the midst of it.
 */
export function createSettling({ figures, steps, heightAt, manners, random }) {
  const comesTo = ({ spot, stands }) => (stands ? [spot.x + stands[0], spot.z + stands[1]] : [spot.x, spot.z]);

  function restAt(member, rest) {
    const { spot } = member,
      figure = figures[member.n];
    figure.role = rest === 'run' ? 'walk' : rest === 'look' ? 'wait' : rest === 'make' ? 'talk' : rest;
    figure.perch = spot.perch ?? 0;
    figure.footAhead = spot.footAhead ?? 0;
    figure.table = spot.table ?? 0;
    figure.tilt = spot.tilt ?? null;
    if (STANDING.has(rest) && rest !== 'run') return;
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
  // Whether they are at what all do there just now. Before it one puts away what one has in hand; into it and out of it one goes only while they are all at rest.
  function keepsRite(figure, { rite, hours }, { now, dt, hour, isPut }) {
    const isHeld = !!rite && shareAt(rite.hours ?? 1, hour) >= 0.5 && shareAt(hours ?? 1, hour) > 0;
    if (!isHeld && !figure.rite) return false;
    if (isPut) figure.at = '';
    if (figure.at) {
      figure.doing = Math.max(0, figure.doing - dt / manners.takesUp);
      if (figure.doing <= 0) figure.at = '';
    } else if (isPut || restsInRite(rite.name, now)) figure.rite = isHeld ? rite.name : '';
    figure.riteAt = now;
    return isHeld || !!figure.rite;
  }
  function passTime(party, member, rest, clock) {
    const { now, dt } = clock;
    const figure = figures[member.n],
      { at: own } = member.spot,
      at = own ?? party.at.told.at ?? {},
      table = figure.table > 0;
    // on a belt that runs back under them one stays where one is
    figure.speed = rest === 'run' ? lerp(...RUNS, (member.n * 0.618034) % 1) : 0;
    if (rest === 'run') {
      figure.onBelt = true;
      figure.travel += figure.speed * dt;
      leadGaze(figure.gaze, 0, 0, 0, dt);
      return;
    }
    const works = party.at.told.works ?? (rest === 'make' ? rest : null);
    if (works) workOn(figure, works, now, member.n * 2.399, dt);
    if (STANDING.has(rest)) {
      figure.role = works ? 'talk' : rest === 'look' ? 'wait' : rest;
      const isKept = KEPT.has(member.carries),
        { beside = 0 } = member.spot;
      if (beside) leadGaze(figure.gaze, 0.9, beside * ALONG_SHELF, 0.12, dt);
      else if (isKept && rest === 'wait' && party.at.told.at) lookAtGoods(figure.gaze, now, member.n * 3, dt);
      else leadGaze(figure.gaze, 0, 0, 0, dt);
      if (works || isKept || !DOES.has(rest) || !Object.keys(at).length) {
        figure.at = works ? '' : (member.carries ?? '');
        return;
      }
    }
    // nobody sets a bag down in a row that prays
    figure.bag = member.setsDown && !table && !BEFORE.has(rest) && !party.at.told.rite && rest !== 'sit' && rest !== 'lean';
    if (keepsRite(figure, party.at.told, clock)) return leadGaze(figure.gaze, 0, 0, 0, dt);
    const isDue = now >= member.until && now < party.until - 3;
    if (isDue || figure.at === undefined) {
      const { chat = 0, ...alone } = at,
        weights = party.chats && !own && !BEFORE.has(rest) ? { ...alone, chat: chat || 1 } : { ...alone };
      for (const friend of party.members)
        if (friend !== member && friend.task !== 'chat' && weights[friend.task]) weights[friend.task] *= ALIKE;
      for (const [task, needs] of Object.entries(WITH))
        if (weights[task] && !party.members.some(friend => friend !== member && friend.task === needs)) delete weights[task];
      member.task = Object.keys(weights).length ? drawnOf(weights, random()) : 'rest';
      // A hand goes up for a question for a few seconds, not a whole passage of notes.
      member.until = now + (member.task === 'ask' ? lerp(3, 6, random()) : lerp(...manners.task, random()));
    }
    // one thing is put away before the next is taken out
    const wanted = figure.at === member.task && now < party.until - 1.2 ? 1 : 0;
    figure.doing = clamp((figure.at ? figure.doing : 0) + ((wanted ? 1 : -1) * dt) / manners.takesUp, 0, 1);
    if (figure.doing <= 0 && now < party.until - 1.2) {
      figure.at = member.task;
      figure.doing = 0.01;
    }
    if (party.chats && !BEFORE.has(rest)) lookBeside(figure.gaze, 0, now, member.n * 3, dt);
  }
  // In a line, up to the next place as it comes free; true once the counter has served one of them.
  function waitInLine(party, { now, dt }) {
    const { members, goal, size } = party,
      { line, waits, told } = goal;
    let isServed = false;
    for (const member of members) {
      const figure = figures[member.n],
        place = waits.indexOf(member),
        spot = line[Math.min(place, line.length - 1)];
      if (!steps.creep(figure, spot.x, spot.z, dt)) {
        member.until = 0;
        figure.role = 'walk';
        continue;
      }
      figure.speed = 0;
      figure.yaw += clamp(wrapRadians(spot.yaw - figure.yaw), -2.4 * dt, 2.4 * dt);
      figure.role = place > 0 && member.habit === 'phone' ? 'phone' : size > 1 && place > 0 ? 'talk' : 'wait';
      // A customer already at the counter on arrival still needs time to be served.
      if (place === 0) {
        if (!member.until) member.until = now + (told.serves ?? manners.queue.serves) * (0.6 + 0.8 * random());
        if (now > member.until) isServed = true;
      }
    }
    if (!isServed) return false;
    party.at = goal;
    for (const member of members) {
      waits.splice(waits.indexOf(member), 1);
      if (goal.past && member.carries === 'basket') member.carries = 'carry';
    }
    return true;
  }
  function getUp(member, rest, dt) {
    const figure = figures[member.n];
    figure.at = '';
    figure.bag = false;
    figure.rite = '';
    member.settled = Math.max(0, member.settled - dt / settlesIn(rest));
    figure.settled = Math.max(1e-3, member.settled);
    if (member.spot.table) slide(figure, member);
    if (member.settled > 0) return false;
    [figure.ax, figure.az] = comesTo(member);
    figure.ground = heightAt(figure.ax, figure.az);
    figure.role = 'wait';
    figure.settled = 1;
    return true;
  }

  return { comesTo, restAt, settle, passTime, waitInLine, getUp };
}
