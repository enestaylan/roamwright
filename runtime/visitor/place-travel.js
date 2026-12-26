/**
 * Journeys to a named place, wherever it stands: at a point of a land that is there, on a land that must be raised first, or inside a space
 * of its own (a ship, a cellar, a town of a few streets), which is entered on the way. A label, a choice on the map and a shared address all
 * end at the same spot.
 *
 * ```js
 * const { travelTo } = createPlaceTravel({
 *   ...{ page, spaces, isBuilt, current, ensure, pageOf, pathOf, land, view, journey, stand, enter, show },
 *   ...{ first: 'world', beside: 2, isInside: place => place.space !== undefined },
 * });
 * travelTo({ id: 'mill', name: 'The mill', x: 40, z: 12 });
 * ```
 *
 * @level world
 * @need a named place that a label, a map and an address all lead to
 * @module
 */
import { TRAVEL_WORDS } from './land-travel.js';

const BESIDE_EVENT = { x: 5, z: 6 }; // metres from the marker of a place that is a scene's own

/**
 * @typedef {object} TravelPlace A place as the world's data gives it.
 * @property {string} id
 * @property {string} name
 * @property {string} [land] The land it stands on; else `space`.
 * @property {string} [space] The space of its own that it lies in.
 * @property {number} [x] In the world's metres, and `z`.
 * @property {number} [z]
 * @property {[number, number]} [off] Inside a space: metres from the space's origin.
 * @property {number} [ax] A surveyed spot to be set down at, and `az`; `aup` says how high over the ground a flyer is.
 * @property {number} [az]
 * @property {number | object} [aup]
 * @property {boolean} [fly] It is come to in flight.
 * @property {boolean} [event] It is a scene's own place, with a marker.
 */

/**
 * @param {object} options
 * @param {{ mode: string, fly: boolean }} options.page The page's own state; in the mode `choosing` no land stands yet.
 * @param {Record<string, object>} options.spaces The spaces that stand, by id.
 * @param {(id: string) => boolean} options.isBuilt
 * @param {() => { id: string }} options.current The space the visitor is in.
 * @param {(id: string, arrival: object) => any} options.ensure Keeps its promise once a space stands, on another page if need be.
 * @param {(id: string) => string} options.pageOf The land whose page holds a space.
 * @param {(place: TravelPlace) => string} options.pathOf The place's own address.
 * @param {string} options.first The land of a place that names none.
 * @param {number} options.beside Metres beside a place, on both axes, where a visitor is set down unless it says where.
 * @param {(place: TravelPlace) => boolean} options.isInside Whether it lies in a space of its own.
 * @param {{ travel: Function, travelToMarker: Function }} options.land The journeys to a point, by `createLandTravel`.
 * @param {(place: TravelPlace, built: object, from: object) => object | null} options.view Where a place is better seen from, where the way it
 *   says is blocked: `changed`, the pose and the `marker` that is faced.
 * @param {(told: object) => any} options.journey By `createGuidedJourneys`.
 * @param {{ stand: (at: object) => void, spotOf: (space: object, place: TravelPlace, options: object) => object, fly: (isFlying: boolean) => void }}
 *   options.stand By `createVisitorStand`, and what brings the visitor into flight.
 * @param {(id: string, options: { stand: () => any }) => Promise<any>} options.enter Goes into a space, and stands the visitor there.
 * @param {(place: TravelPlace, options: { at?: { x: number, z: number }, hasArrived: boolean }) => void} options.show Shows the card of the
 *   place the visitor was set down at, as `createPlaceCards`' `show` does; `at` is where it stands within a space of its own.
 * @param {Record<string, (place: TravelPlace, show: () => void) => void>} [options.kinds={}] Journeys of their own, by a place's `kind`: to
 *   what does not stand still.
 * @param {() => void} [options.onChoose] Called where no land stands yet, before one is raised for the journey.
 * @param {(line: string, land: string) => void} [options.onCross] Told before a journey to a land that does not stand yet.
 * @param {typeof TRAVEL_WORDS} [options.words]
 * @returns {{ travelTo: (place: TravelPlace, aim?: string) => void, travelInto: (place: TravelPlace) => void,
 *   spot: (place: TravelPlace) => { x: number, z: number },
 *   setDownAt: (place: TravelPlace) => { x: number, z: number, yaw: number, lx?: number, lz?: number, up?: { y: number, pitch: number } } }}
 *   `travelTo(place, 'place')` calls that arrival at its end; `travelInto` goes to a place in a space; `spot` is where such a place stands, in
 *   the world's metres, and `setDownAt` where the visitor is set down there, the last three only where the view was framed anew.
 */
export function createPlaceTravel({
  page,
  spaces,
  isBuilt,
  current,
  ensure,
  pageOf,
  pathOf,
  first,
  beside,
  isInside,
  land: { travel, travelToMarker },
  view,
  journey,
  stand: { stand, spotOf, fly },
  enter,
  show,
  kinds = {},
  onChoose = () => {},
  onCross = () => {},
  words,
}) {
  const told = { ...TRAVEL_WORDS, ...words },
    byAddress = place => ({ kind: 'path', path: pathOf(place) });

  // To a place's own approach, or a spot beside it, or to where it is better seen from. The arrival's `fly` brings the visitor in flight,
  // who else comes as they went.
  function travelToApproach(place, land, arrival) {
    const at = { ax: place.ax ?? place.x + beside, az: place.az ?? place.z + beside, lx: place.x, lz: place.z },
      flying = arrival.fly ?? page.fly,
      framed = isBuilt(land) && view(place, spaces[land], { ...at, aup: place.aup, flying, aim: arrival.kind }),
      from = framed?.changed
        ? { x: framed.x, z: framed.z, lookX: framed.marker.x, lookZ: framed.marker.z, up: { y: framed.y, pitch: framed.pitch } }
        : { x: at.ax, z: at.az, lookX: at.lx, lookZ: at.lz, up: place.aup };
    travel({ ...from, name: place.name, aim: arrival, land });
  }

  function travelTo(place, aim = 'place') {
    const land = place.land ?? place.space ?? first,
      arrival = { kind: aim, id: place.id };
    if (page.mode === 'choosing') {
      // no land yet: the place's own (or its space alone) is raised on the far side of a crossing, as its address would
      onChoose();
      ensure(pageOf(land), byAddress(place));
    } else if (isInside(place)) travelInto(place);
    else if (place.event && isBuilt(land)) {
      const marker = { x: place.x, y: spaces[land].ground(place.x, place.z), z: place.z },
        from = { x: place.ax ?? place.x + BESIDE_EVENT.x, z: place.az ?? place.z + BESIDE_EVENT.z };
      travelToMarker(land, marker, from, place.name, arrival);
    }
    // a surveyed approach is known before its land stands, so it crosses there as a spot of the map does, heading and all
    else if (place.fly && place.ax !== undefined) travelToApproach(place, land, { ...arrival, fly: true });
    else if (!isBuilt(land)) {
      // its places are set out when it is raised, so the crossing carries the place's address, and the other page counts the rest
      const line = told.crossing(place.name);
      onCross(line, land);
      journey({ name: place.name, steps: [[line, () => ensure(land, byAddress(place))]], count: 2, lifts: false });
    } else if (kinds[place.kind]) kinds[place.kind](place, () => show(place, { hasArrived: true }));
    else travelToApproach(place, land, arrival);
  }

  function spot(place) {
    const origin = spaces[place.space]?.origin ?? { x: 0, z: 0 };
    return { x: origin.x + place.off[0], z: origin.z + place.off[1] };
  }
  function setDownAt(place) {
    const { x, y, z, yaw, pitch, lookX: lx, lookZ: lz } = spotOf(spaces[place.space], place, { flying: true });
    return lx === undefined ? { x, z, yaw } : { x, z, yaw, lx, lz, up: { y, pitch } };
  }
  // In the space they are in. One of several levels puts them on the place's own and may raise that level first: the promise is kept when
  // the place is drawn.
  function setDown(place) {
    const within = spaces[place.space];
    if (place.fly && within.flyable) fly(true);
    const ready = within.arriveAt?.(place);
    stand(spotOf(within, place, { flying: page.fly, clear: true }));
    show(place, { at: spot(place), hasArrived: true });
    return ready;
  }
  function travelInto(place) {
    const { name, space } = place,
      line = told.entering(name);
    async function goIn() {
      await ensure(space, byAddress(place));
      await enter(space, { stand: () => setDown(place) });
    }
    if (current().id === space) journey({ name, steps: [[line, () => setDown(place)]], arrived: told.arrived(name) });
    else journey({ name, steps: [[line, goIn]], count: 2, lifts: false }); // the passage into the space ends the journey
  }

  return { travelTo, travelInto, spot, setDownAt };
}
