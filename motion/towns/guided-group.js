/**
 * A guide who shows a place to a small group: they stand in a bow before the guide and listen, look up at what is shown, take a picture of it, and go on behind the guide, in ones and twos, to the
 * next stop. Each has a pace and a place of their own; whoever goes first goes through to the far side of the bow. One of the movers of a world's people, as `createPlacePeople` is.
 * Check the whole group at each stop with `beforeGuide({ ...stop, count })` from place-spots.js. The `blocks` keep the route clear on foot. For a place nobody may stand in,
 * use `isFree` too, or move the stop so all the listeners have room.
 *
 * ```js
 * const tour = createGuidedGroup({
 *   ways: [{ line: [[0, 0], [30, 0], [30, 24]], width: 4 }],
 *   stops: [{ x: 0, z: 4, yaw: Math.PI }, { x: 34, z: 24, yaw: -Math.PI / 2 }], // where the guide stands, and the way the guide looks
 *   guide: 'steward',
 *   count: 7,
 *   heightAt: () => 0,
 *   hours: [[9.9, 0], [10, 1], [16, 1], [16.1, 0]],
 * });
 * tour.update(1 / 60, 11); // each frame, at eleven
 * ```
 *
 * @level place
 * @need a guide with a group of visitors who go from sight to sight
 * @module
 */
import { drawnOf, mulberry32 } from '../../math/numbers/random.js';
import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { drawOf } from '../bodies/wander.js';
import { createFootSteps } from './foot-steps.js';
import { footPlace, footWay } from './pavement-ways.js';
import { shareAt } from './place-hours.js';
import { layPlaces } from './place-layout.js';
import { ownNumber } from './place-parties.js';
import { beforeGuide } from './place-spots.js';
import { createGaze, leadGaze, lookBeside } from './street-gaze.js';

const pointAlong = (points, far) => {
  let left = far;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]],
      long = Math.hypot(bx - ax, bz - az);
    if (left <= long || i === points.length - 1) return [lerp(ax, bx, clamp(left / (long || 1), 0, 1)), lerp(az, bz, clamp(left / (long || 1), 0, 1))];
    left -= long;
  }
  return points[0];
}; // prettier-ignore

const STAYS = 0,
  GOES = 1,
  COMES = 2, // the last steps to their place, and the turn
  TAKES_UP = 0.8, // seconds to take a thing in hand, or to put it by
  TURNS = 2.2, // radians a second as they turn where they stand
  ROW = 0.95, // metres from one pair to the next behind the guide,
  FIRST = 1.5, // from the guide to the first of them,
  ASIDE = 0.42, // and from the middle to each of a pair
  BOW_ENDS = 1.5, // radians to each side of the way the guide looks within which the group stands,
  ROUND = [
    [1.7, 1.45],
    [3.6, 1.15],
  ], // and where the guide goes past the end of it: metres and radians
  HELD_UP = 0.3, // metres one gets on at the least
  DETOUR = 1.5, // metres ahead to rejoin the way after going round a block
  EVERY = 1.5, // in so many seconds, or is held up and finds a way round
  FASTEST = 1.8, // metres a second to catch up
  IN_FRONT = 1.3, // metres ahead of the guide in which nobody stops to wait for them
  STANDS = 0.12, // and the pace under which one waits for those before
  SHOULDERS = 0.5, // metres between two of them, inside which they give way,
  GIVES = 12, // so fast, a share a second
  WALKS = 0.3, // from which pace on one goes with the others, who need not step aside for one another
  LOOKS = [4.5, 0.3, 0.24], // how often one looks up at the sight, seconds, the share of times, and how far up, radians
  TASK = [6, 26]; // seconds at one thing

/** What the hands of those who listen are at, each with how often (`PASTIMES`, motion/people/pastimes.js); '' for nothing. */
export const LISTENING = Object.freeze({ '': 7, picture: 1, phone: 0.6 });

/**
 * @param {object} o
 * @param {Parameters<typeof import('./foot-net.js').footNet>[0]} o.ways Lines on foot between the stops, as `createPlacePeople` takes them.
 * @param {{ x: number, z: number, yaw: number, by?: number[][] }[]} o.stops Two or more, in the order they are gone to, and from the last to the first again: where the guide stands and looks, radians, 0 to
 *   +z, with the back to what is shown and the group before them; `by`, the points one goes by from the ways to it.
 * @param {string} o.guide The guide's look, by name (`STAFF_LOOKS`, geometry/people/looks-staff.js).
 * @param {Record<string, number>} [o.who] Who listens, by the names of their looks, each with how often; as the crowd is dressed unless given.
 * @param {number} [o.count=7] How many listen, one to nine.
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres: on stairs, the step's.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether one can walk at a place. @param {{ x: number, z: number, r: number }[]} [o.blocks=[]] Round things nobody walks through.
 * @param {number | [number, number][]} [o.hours=1] When they are there, 0 or 1 by the hour (`shareAt`).
 * @param {number[]} [o.minutes=[1.2, 2.6]] How long at a stop, from and to. @param {number} [o.pace=1.1] The guide's, metres a second.
 * @param {typeof LISTENING} [o.at=LISTENING] What the hands of those who listen are at.
 * @param {object[]} [o.traffic] The list shared by all who are about on the same ground (`createPlacePeople`): the group and they go round each other.
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] An opening view to leave clear. The guide speaks at a stop outside it until the view is released. Where no stop is clear, the group comes afterwards.
 * @param {number} [o.hour=12] The hour it begins at. @param {number} [o.seed=0] The same seed gives the same people.
 * @returns {{ figures: object[], bodies: object[], middle: { x: number, z: number }, reach: number, told: () => { stop: number, isGoing: boolean }, update: (dt: number, hour?: number) => void }} `figures`, the
 *   guide's first; `told` the number of the stop they are at or going to.
 */
export function createGuidedGroup({
  ways,
  stops,
  guide,
  who,
  count = 7,
  heightAt,
  isFree,
  blocks = [],
  free = null,
  traffic,
  hours = 1,
  minutes = [1.2, 2.6],
  pace = 1.1,
  at = LISTENING,
  hour: begins = 12,
  seed = 0,
}) {
  if (!(stops?.length >= 2)) throw new RangeError('createGuidedGroup: a guide goes from one of the `stops` to the next; give two or more');
  const stays = stops.map(stop => beforeGuide({ ...stop, count })),
    { net, route, layer, stayPlaces, middle, reach } = layPlaces({ ways, doors: null, stays, heightAt, isFree, blocks }),
    off = stays.findIndex(({ spots }, i) => stayPlaces[i]?.told.spots.length !== spots.length);
  if (off >= 0 || stayPlaces.length < stops.length)
    throw new RangeError(`createGuidedGroup: stop ${Math.max(0, off)} has no level room for ${count + 1} people, or no way leads there`);
  const random = mulberry32(seed + 40933),
    covers = [],
    party = { members: [] },
    figures = Array.from({ length: count + 1 }, (_, i) => ({
      ...{ ax: 0, az: 0, ground: 0, onGround: false, yaw: 0, speed: 0, travel: random() * 1.4, gaze: createGaze() },
      ...{ role: 'wait', ph: ownNumber(i, covers, random), s: 0.945 + random() * 0.1, kin: 1, at: '', doing: 0 },
      ...(i ? who && { look: drawnOf(who, random()) } : { look: guide }),
    })),
    members = figures.map((_, n) => ({
      ...{
        n,
        nth: n - 1,
        party,
        alone: { members: [] },
        way: footWay(),
        gone: 0,
        slowed: 1,
        dodge: 0,
        checks: 0,
        x: 0,
        z: 0,
        spot: null,
        state: STAYS,
        task: '',
        until: 0,
      },
      own: random(),
    })),
    steps = createFootSteps({ heightAt, figures, traffic, clear: layer.clear }),
    [lead] = members,
    ahead = { x: 0, y: 0, z: 0 };
  let now = 0,
    hour = begins,
    stop = Math.floor(random() * stops.length),
    leaves = 60 * lerp(...minutes, random()) * random() + 6;
  // The whole bow needs room. A listener can stand in the view even when the guide stands outside it.
  const clearStop = ({ told }) => told.spots.every(({ x, z }) => !free.holds(x, z));
  if (free?.isKept() && !clearStop(stayPlaces[stop])) {
    const other = stayPlaces.findIndex(clearStop);
    if (other >= 0) stop = other;
  }
  const waitsOutside = free?.isKept() && !clearStop(stayPlaces[stop]),
    isOn = () => shareAt(hours, hour) > 0.5 && !(waitsOutside && free.isKept()),
    wholeOf = ({ way }) => way.at.at(-1) ?? 0;

  function begin(member) {
    member.task = member === lead ? 'teach' : drawnOf(at, random());
    member.until = member === lead ? Infinity : now + lerp(...TASK, random());
  }
  // The guide has the first place; of the others whoever goes first has the one farthest from where they come.
  function givePlaces(place, from) {
    const [first, ...rest] = place.told.spots,
      far = ({ x, z }) => Math.hypot(x - from.x, z - from.z);
    lead.spot = first;
    rest.sort((a, b) => far(b) - far(a));
    for (const member of members) if (member !== lead) member.spot = rest[member.nth];
  }
  // Where the way on from a stop begins.
  const wayOut = ({ by, on }, legs) =>
    by.at(-1) ?? pointAlong(net.links[(legs[0] ?? on).link].points, (legs[0]?.from ?? 0) * net.links[(legs[0] ?? on).link].length);
  // The guide goes round the end of the bow, and not through those who stand there.
  function roundBow({ told }, [toX, toZ]) {
    const { x, z, yaw } = told.spots[0],
      turned = wrapRadians(Math.atan2(toX - x, toZ - z) - yaw);
    if (Math.abs(turned) > BOW_ENDS) return [];
    const side = turned < 0 ? -1 : 1;
    return ROUND.map(([far, turn]) => [x + Math.sin(yaw + side * turn) * far, z + Math.cos(yaw + side * turn) * far]);
  }
  function setOut() {
    const from = stayPlaces[stop];
    stop = (stop + 1) % stops.length;
    const place = stayPlaces[stop],
      legs = route(from.on, place.on) ?? [],
      [outX, outZ] = wayOut(from, legs),
      far = ({ n }) => Math.hypot(figures[n].ax - outX, figures[n].az - outZ);
    // (whoever stands nearest to the way goes first)
    members
      .slice(1)
      .sort((a, b) => far(a) - far(b))
      .forEach((member, i) => (member.nth = i));
    for (const member of members) {
      const { way, n } = member,
        aside = n ? (member.nth % 2 ? ASIDE : -ASIDE) + (member.own - 0.5) * 0.2 : 0;
      way.x.length = way.y.length = way.z.length = way.at.length = 0;
      layer.put(way, figures[n].ax, figures[n].az);
      for (const point of [...(n ? [] : roundBow(from, [outX, outZ])), ...[...from.by].reverse()]) layer.cross(way, ...point);
      for (const { link, from: begin, to } of legs) {
        const { width } = net.links[link];
        layer.lay(way, net.links[link], begin, to, clamp(aside / Math.max(0.15, width / 2 - 0.7), -1, 1));
      }
      for (const point of place.by) layer.cross(way, ...point);
      Object.assign(member, { gone: 0, state: GOES, checks: 0 });
    }
    givePlaces(place, footPlace(lead.way, wholeOf(lead), ahead));
    for (const { way, spot } of members) layer.cross(way, spot.x, spot.z);
  }

  const freeHands = (figure, dt) => (figure.doing = Math.max(0, figure.doing - dt / TAKES_UP));
  // From where they are to their line again, round what holds them up.
  function layAnew({ way, gone, n }) {
    const rest = way.at.flatMap((at, i) => (at > gone + DETOUR || i === way.at.length - 1 ? [[way.x[i], way.z[i]]] : []));
    way.x.length = way.y.length = way.z.length = way.at.length = 0;
    layer.put(way, figures[n].ax, figures[n].az);
    rest.forEach(([x, z], i) => (i ? layer.put : layer.cross)(way, x, z));
    members[n].gone = 0;
  }
  // Someone on the inside of a bend can get ahead. Waiting there for the guide would block the guide's own way.
  function inFrontOfGuide(figure) {
    const guide = figures[0],
      dx = figure.ax - guide.ax,
      dz = figure.az - guide.az;
    return dx * dx + dz * dz < IN_FRONT * IN_FRONT && dx * Math.sin(guide.yaw) + dz * Math.cos(guide.yaw) > 0;
  }
  function go(member, dt) {
    const figure = figures[member.n],
      whole = wholeOf(member),
      row = Math.floor(member.nth / 2),
      isLed = member !== lead && lead.state === GOES,
      behind = whole - member.gone - (wholeOf(lead) - lead.gone) - FIRST - row * ROW - member.own * 0.4, // metres farther back than their place in the row
      wanted = isLed && !inFrontOfGuide(figure) ? clamp(pace + 1.1 * behind, 0, FASTEST) : pace;
    leadGaze(figure.gaze, 0, 0, 0, dt);
    if (freeHands(figure, dt) > 0) return;
    figure.at = '';
    if (member.gone >= whole - 0.3) {
      member.state = COMES;
      return;
    }
    if (wanted < STANDS) {
      figure.speed = 0;
      figure.role = 'wait';
      member.checks = 0;
      return;
    }
    figure.role = 'walk';
    member.party = behind > ROW ? member.alone : party; // (whoever catches up goes round the others)
    steps.go(member, figure, wanted * (0.96 + 0.08 * member.own), dt);
    if (now >= member.checks) {
      if (member.checks && wanted > WALKS && Math.hypot(figure.ax - member.x, figure.az - member.z) < HELD_UP) layAnew(member);
      member.checks = now + EVERY;
      member.x = figure.ax;
      member.z = figure.az;
    }
    if (member !== lead) lookBeside(figure.gaze, member.nth % 2 ? -1 : 1, now, member.n * 5, dt);
  }
  // Where their ways meet, as the row forms and as it opens, those on their feet give way to one another.
  function giveWay(dt) {
    for (let a = 1; a < figures.length; a++)
      for (let b = 0; b < a; b++) {
        const one = figures[a],
          other = figures[b],
          moves = one.speed > 0 ? 1 : 0,
          yields = other.speed > 0 ? 1 : 0;
        if (!moves && !yields) continue;
        const dx = one.ax - other.ax,
          dz = one.az - other.az,
          off = Math.hypot(dx, dz) || 1e-3;
        if (off >= SHOULDERS) continue;
        const by = ((SHOULDERS - off) / off / (moves + yields)) * Math.min(1, dt * GIVES);
        one.ax += dx * by * moves;
        one.az += dz * by * moves;
        other.ax -= dx * by * yields;
        other.az -= dz * by * yields;
      }
  }
  function come(member, dt) {
    const figure = figures[member.n],
      { x, z, yaw } = member.spot;
    figure.role = 'walk';
    if (!steps.creep(figure, x, z, dt)) return;
    figure.speed = 0;
    figure.role = 'wait';
    const left = wrapRadians(yaw - figure.yaw);
    figure.yaw += clamp(left, -TURNS * dt, TURNS * dt);
    if (Math.abs(left) > 0.05) return;
    member.state = STAYS;
    begin(member);
    if (members.every(({ state }) => state === STAYS)) leaves = now + 60 * lerp(...minutes, random());
  }
  function listen(member, dt) {
    const figure = figures[member.n],
      isAtIt = figure.at === member.task && now < member.until;
    if (figure.at && !isAtIt) {
      if (freeHands(figure, dt) > 0) return;
      figure.at = '';
    }
    if (now >= member.until) begin(member);
    if (!figure.at) figure.at = member.task;
    figure.doing = figure.at ? Math.min(1, figure.doing + dt / TAKES_UP) : 0;
    // up at what is shown now and then, over the guide's shoulder, and else at the guide
    const [every, often, up] = LOOKS,
      slot = Math.floor(now / every + member.own * 9),
      looks = member !== lead && !figure.at && drawOf(slot, member.own * 31) < often;
    leadGaze(figure.gaze, looks ? 0.8 : 0, (drawOf(slot, member.own * 7) - 0.5) * 0.7, -up, dt);
  }

  givePlaces(stayPlaces[stop], stayPlaces[stop].told.spots[0]);
  for (const member of members) {
    const { x, z, yaw } = member.spot;
    begin(member);
    Object.assign(figures[member.n], {
      ax: x, az: z, yaw, dir: yaw, ground: heightAt(x, z), footing: heightAt,
      at: member.task, doing: member.task ? 1 : 0, settled: 1, home: isOn() ? 1 : -1, out: isOn() ? 1 : 0,
    }); // prettier-ignore
  }

  return {
    ...{ figures, bodies: [], middle, reach },
    told: () => ({ stop, isGoing: lead.state !== STAYS }),
    update(dt, given = hour) {
      hour = given;
      now += dt;
      const home = isOn() ? 1 : -1;
      let visible = false;
      for (let i = 0; i < figures.length; i++) {
        figures[i].home = home; // crowd-update.js keeps them from appearing or disappearing in sight
        if (figures[i].out > 0) visible = true;
      }
      if (home < 0 && !visible) return;
      if (now >= leaves && !free?.isKept()) {
        leaves = Infinity;
        setOut();
      }
      steps.begin(); // (those who listen are gone round too)
      if (leaves !== Infinity) {
        for (let i = 0; i < members.length; i++) listen(members[i], dt);
        return;
      }
      // Those who are already walking go together. Anyone still standing is walked round.
      party.members.length = 0;
      for (let i = 0; i < members.length; i++) if (figures[i].speed > WALKS) party.members.push(members[i]);
      for (let i = 0; i < members.length; i++) {
        const member = members[i];
        if (member.state === GOES) go(member, dt);
        else if (member.state === COMES) come(member, dt);
        else listen(member, dt);
      }
      giveWay(dt);
    },
  };
}
