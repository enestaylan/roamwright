/**
 * Journeys to a point of a land: the dark, the crossing to another land where one is needed, the ground and houses made ready behind the
 * dark, and the visitor set down facing what they came to see. A journey that crosses is noted, and taken up again on the far side.
 *
 * ```js
 * const { travel } = createLandTravel({ page, lands, notes, stand, journey, stage, prepare });
 * travel({ land: 'north', x: 40, z: 12, lookX: 60, lookZ: 12, name: 'the mill' });
 * ```
 *
 * @level world
 * @need a map, a list or a search that takes the visitor to a point, on this land or another
 * @module
 */

const BESIDE_MARKER = 10, // metres: a journey that ends nearer than this to a scene's marker is stepped back to frame it
  AT_MARKER = 0.5; // metres within which what is faced is the marker itself

/** What a journey says, each to be replaced by a world's own. */
export const TRAVEL_WORDS = Object.freeze({
  going: name => `Travelling to ${name}`,
  preparing: name => `Preparing ${name}`,
  crossing: name => `Crossing to ${name}`,
  entering: name => `Going to ${name}`,
  arrived: name => `You arrive at ${name}.`,
});

/**
 * @typedef {object} LandJourney
 * @property {number} x Where the visitor is set down, in the world's metres, and `z`.
 * @property {number} z
 * @property {number} lookX What is faced, in metres, and `lookZ`.
 * @property {number} lookZ
 * @property {string} name What the journey is said to go to.
 * @property {{ kind: string, id: string, fly?: boolean } | (() => any)} [aim] What to do on arriving, before the dark lifts: an arrival by
 *   its name, or a function where the journey cannot leave the land. `fly`: whether to arrive in flight.
 * @property {string} [land] The land's id; the world's own first land unless given.
 * @property {number | { y?: number, pitch?: number }} [up=0] How far over the ground a flyer is set down, in metres, where the place is best
 *   seen from the air; or the eye's own height and pitch (radians).
 */

/**
 * @param {object} options
 * @param {{ mode: string, fly: boolean }} options.page The page's own state; in the mode `choosing` no land stands yet.
 * @param {object} options.lands `spaces` by id, `first` (the id a journey means unless it says), `ensure(land, arrival)` (keeps its promise
 *   once the land stands, on another page if need be), `isBuilt(land)`, `enter(land)`.
 * @param {object} options.notes The journey's note over a crossing (`createJourneyStore`): `note`, `take`, `arrive`.
 * @param {object} options.stand Where a visitor stands: `eyeAt`, `face` (`createVisitorStand`), `fly(isFlying)`, `view(built, marker, pose,
 *   options)`, which gives where a marker is well seen from.
 * @param {(told: object) => any} options.journey Takes the visitor behind the dark, step by step (`createGuidedJourneys`).
 * @param {(told: { prepare: Array<() => any>, place: () => any }) => Promise<any>} options.stage Makes ready and sets down, frame by frame.
 * @param {(land: string, spot: { x: number, z: number }, eyes: () => object) => Array<() => any>} options.prepare What is made before the
 *   view is shown.
 * @param {{ from: () => any, offer: (from: any, land: string) => void } | null} [options.wayBack=null] Where the visitor set out from, and the
 *   way back to it.
 * @param {(land: string, x: number, z: number, within: number) => { x: number, z: number } | undefined} [options.markerAt] The marker of a
 *   scene within so many metres of a point.
 * @param {(line: string, land: string) => void} [options.onCross] Told before a journey to a land that does not stand yet, with the line the visitor will
 *   read first.
 * @param {() => void} [options.onChoose] Called where no land stands yet, before one is raised for the journey.
 * @param {() => void} [options.onPlaced] Called once the visitor has been set down, still in the dark.
 * @param {() => void} [options.onArrived] Called once all is ready, before the dark lifts.
 * @param {(name: string) => boolean} [options.isTold] Whether the page says already where the visitor is.
 * @param {typeof TRAVEL_WORDS} [options.words]
 * @returns {{ travel: (to: LandJourney) => void, travelToMarker: (land: string, marker: { x: number, y: number, z: number },
 *   from: { x: number, z: number }, name: string, aim?: { kind: string, id: string }) => void }} `travelToMarker` ends where a scene's marker
 *   is well seen, sought from a point beside it.
 */
export function createLandTravel({
  page,
  lands,
  notes,
  stand,
  journey,
  stage,
  prepare,
  wayBack = null,
  markerAt = () => undefined,
  onCross = () => {},
  onChoose = () => {},
  onPlaced = () => {},
  onArrived = () => {},
  isTold = () => false,
  words,
}) {
  const told = { ...TRAVEL_WORDS, ...words },
    { spaces } = lands;
  // Where a visitor who comes to a point sees a marker well from: a pose of their eyes, and whether they fly there.
  const facing = (built, marker, { x, z }, flying) =>
    stand.view(
      built,
      marker,
      { ...stand.eyeAt(built, x, z, { fly: flying }), yaw: Math.atan2(-(marker.x - x), -(marker.z - z)), pitch: -0.02 },
      { flying },
    );

  // Where the journey ends once its land stands: stepped back from a marker until that is well seen.
  function endOf({ land, x, z, lookX, lookZ, aim, up, fly }) {
    const built = spaces[land],
      isBeside = !aim && !up && built?.flyable && Math.hypot(lookX - x, lookZ - z) < BESIDE_MARKER,
      at = isBeside && markerAt(land, lookX, lookZ, AT_MARKER);
    if (!at) return { x, z, up, fly };
    const framed = facing(built, { x: at.x, y: built.ground(at.x, at.z), z: at.z }, { x, z }, fly);
    if (!framed?.changed) return { x, z, up, fly };
    return { x: framed.x, z: framed.z, up: { y: framed.y, pitch: framed.pitch }, fly: framed.flying }; // on foot, before a marker under a roof
  }

  function travel({ x, z, lookX, lookZ, name, aim, land = lands.first, up = 0 }) {
    const arrival = { kind: 'travel', x, z, lx: lookX, lz: lookZ, name };
    if (page.mode === 'choosing') {
      // no land yet: it is raised on the far side of a crossing, which travels there; no way back
      onChoose();
      lands.ensure(land, arrival);
      return;
    }
    const crossed = notes.take(land, x, z),
      from = crossed ? crossed.from : wayBack?.from();
    if (crossed) ({ aim, up } = crossed);
    const fly = crossed ? crossed.fly : (aim?.fly ?? page.fly);
    notes.note({ land, x, z, up, fly, aim: typeof aim === 'function' ? null : (aim ?? null), from });

    let end = { x, z };
    async function setDown() {
      end = endOf({ land, x, z, lookX, lookZ, aim, up, fly });
      await stage({
        prepare: prepare(land, end, () => stand.eyeAt(spaces[land], end.x, end.z, { fly: end.fly, up: end.up })),
        async place() {
          notes.take(land, end.x, end.z); // not crossed after all: the note is not needed
          lands.enter(land);
          if (end.fly !== page.fly) stand.fly(end.fly);
          stand.face({ x: end.x, z: end.z, lookX, lookZ, up: end.up });
          const ready = typeof aim === 'function' ? aim() : aim ? notes.arrive(aim) : null;
          onPlaced();
          wayBack?.offer(from, land);
          await ready;
          onArrived();
        },
      });
    }
    if (!lands.isBuilt(land)) onCross(told.going(name), land);
    journey({
      name,
      steps: [
        [told.going(name), () => lands.ensure(land, arrival)],
        [told.preparing(name), setDown],
      ],
      arrived: () => (isTold(name) ? null : told.arrived(name)),
      onFail: () => notes.take(land, end.x, end.z), // a failed journey leaves no note for a later page to mistake for a crossing
    });
  }

  function travelToMarker(land, marker, from, name, aim) {
    const { x, y, z, pitch, flying } = facing(spaces[land], marker, from, page.fly);
    travel({ x, z, lookX: marker.x, lookZ: marker.z, name, aim: aim && { ...aim, fly: flying }, land, up: { y, pitch } });
  }

  return { travel, travelToMarker };
}
