/**
 * Where the people of a place go next: by what the hour has in use and how much, by what stands free, by who they are and how many go together. `createPlacePeople` asks it for each party that gets
 * up, comes out or has been served; it moves nobody itself.
 *
 * ```js
 * const doors = [{ busy: 1, told: { x: 0, z: 0, yaw: 0 } }, { busy: 1, told: { x: 30, z: 0, yaw: 0 } }],
 *   party = { at: doors[0], size: 1, members: [{ n: 0 }] };
 * const { nextFor } = createPlaceChoice({
 *   places: { doorways: doors, stayPlaces: [], queuePlaces: [], houses: doors },
 *   parties: [party],
 *   figures: [{ ax: 0, az: 0 }],
 *   about: { hour: 12, isWet: false, out: 1, isPlacing: false },
 *   day: { stay: 0 },
 *   manners: { minutes: [2, 9] },
 *   random: Math.random,
 * });
 * nextFor(party); // the other door
 * ```
 *
 * @level part
 * @need where whoever gets up goes next: another seat, a line or a door, as the hour, the rain and their company have it
 * @module
 */
import { drawByHour, shareAt } from './place-hours.js';
import { STANDING } from './seat-measures.js';

const STAYS = 0.5, // the share of those about who stay somewhere, where a day says none
  ONE_WAY_IN = 2; // metres within which all doors are the halves of one

/**
 * @param {object} o
 * @param {{ doorways: object[], stayPlaces: object[], queuePlaces: object[], houses: object[] }} o.places As `layPlaces` laid them (place-layout.js): the doors ways lead to, where one stays, the lines, and those doors that lead into a house.
 * @param {object[]} o.parties All of them, as `partiesOf` makes them. @param {object[]} o.figures Where each is: `ax` and `az`.
 * @param {{ hour: number, isWet: boolean, out: number, isPlacing: boolean }} o.about What changes as the day goes on, kept by whoever asks: the hour, whether it rains, how many parties are out, and whether all are being set down
 *   at once.
 * @param {{ out?: number | [number, number][], stay?: number | [number, number][] }} [o.day={}] By the hour, 0 to 1: how many are out (1), and how many of those stay somewhere (0.5).
 * @param {boolean} [o.roundTrips=false] Whether each party goes out to its own `visit` and back through the one door.
 * @param {?ReturnType<typeof import('./kept-free.js').keepFree>} [o.free=null] What is kept free for a while: nobody is sent there.
 * @param {{ minutes: readonly number[] }} o.manners How long one stays where nothing else is told. @param {() => number} o.random Seeded random numbers.
 * @returns {{ allowed: () => number, doorFor: Function, isDry: Function, isInKept: Function, nearDoorOf: Function, nextFor: Function }} `allowed`, how many parties the hour has out; `doorFor`, `nearDoorOf` and `nextFor` the place a party
 *   goes to: any door, the nearest one, or whatever comes next; `isDry` and `isInKept` whether a place may be used in this weather, and whether it lies in what is kept free.
 */
export function createPlaceChoice({
  places: { doorways, stayPlaces, queuePlaces, houses },
  parties,
  figures,
  about,
  day = {},
  roundTrips = false,
  free = null,
  manners,
  random,
}) {
  const drawn = (places, isOpen, weigh) =>
      drawByHour(
        places.filter(place => isOpen(place) && !isInKept(place)),
        about.hour,
        random,
        weigh,
      ),
    // Where one stays long fewer come for as many to be there; as all are set down at once, as many are put there as are to be.
    lasts = ({ told: { minutes: [from, to] = manners.minutes } }) => (from + to) / 2,
    fills = place => (about.isPlacing ? place.busy * lasts(place) : place.busy),
    isInKept = ({ told: { x, z, spots, line } }) =>
      !!free?.isKept() && (spots ?? line?.map(([px, pz]) => ({ x: px, z: pz })) ?? [{ x, z }]).some(spot => free.holds(spot.x, spot.z));
  const doorFor = party => drawn(doorways, place => place !== party.at) ?? doorways[0],
    isDry = ({ told }) => !about.isWet || told.roofed || told.inRain;
  function stayFor(party) {
    const isFor = place => {
      const { spots, rest = 'sit', dressedFor } = place.told;
      return place !== party.at && !place.taken && dressedFor === party.dressedFor && spots.length >= party.size && spots.length <= party.size + 2 && isDry(place) && (party.settles || STANDING.has(rest)) && (rest !== 'talk' || party.size > 1);
    }; // prettier-ignore
    return drawn(stayPlaces, isFor, fills);
  }
  const queueFor = party =>
    party.size > 2
      ? null
      : drawn(queuePlaces, place => place !== party.at && isDry(place) && place.waits.length + party.size <= place.line.length);
  const allowed = () => {
    const wanted = shareAt(day.out ?? 1, about.hour) * parties.length;
    return roundTrips ? Math.round(wanted) : wanted;
  };
  // The door nearest to them, a true one if there is any.
  function nearDoorOf(party) {
    const { ax, az } = figures[party.members[0].n];
    let [best, least] = [null, Infinity];
    for (const place of houses.length ? houses : doorways) {
      const { told } = place,
        far = Math.hypot(told.x - ax, told.z - az);
      if (far < least && place !== party.at && shareAt(told.hours ?? 1, about.hour) > 0 && !isInKept(place)) [best, least] = [place, far];
    }
    return best ?? doorFor(party);
  }
  // Where all come by one stair or door, whoever has just come in goes somewhere first, or a knot of them would stand there coming and going.
  const isOneWayIn =
    doorways.length > 0 && doorways.every(({ told: { x, z } }) => Math.hypot(x - doorways[0].told.x, z - doorways[0].told.z) < ONE_WAY_IN);
  // How many of them stay, as the hour has it, and otherwise a door.
  function nextFor(party) {
    if (roundTrips) return party.at === doorways[0] ? party.visit : doorways[0];
    if (party.isSent || about.out >= allowed() + 1) return nearDoorOf(party);
    if ((isOneWayIn && doorways.includes(party.at)) || random() < shareAt(day.stay ?? STAYS, about.hour)) {
      const lines = queuePlaces.length ? 0.25 : 0,
        place = random() < lines ? (queueFor(party) ?? stayFor(party)) : stayFor(party);
      if (place) return place;
    }
    return doorFor(party);
  }
  return { allowed, doorFor, isDry, isOneWayIn, isInKept, nearDoorOf, nextFor };
}
