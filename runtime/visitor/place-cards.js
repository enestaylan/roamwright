/**
 * The card of a place: what it is, how far off, the way there, and more to read. A visitor who is there already is told so and offered no
 * way: they stand where one arrives at it, or were just set down at it.
 *
 * ```js
 * const cards = createPlaceCards({
 *   card: createInfoCard(),
 *   visitor: () => ({ space: 'haven', x: 0, z: 9 }),
 *   kindOf: place => (place.kind === 'mill' ? 'Mill' : 'Place'),
 *   travel: place => console.log('to ' + place.name),
 * });
 * cards.show({ id: 'mill', name: 'The Old Mill', kind: 'mill', desc: 'It grinds for the whole shore.', x: 40, z: -20, ax: 44, az: -12 });
 * // "The Old Mill · Mill · 49 paces away", with its way there
 * ```
 *
 * @level page
 * @need a card that says what a place is, how far off it is, and takes me there
 * @module
 */

/** What the card says over a place, each to be replaced by a world's own. */
export const PLACE_CARD_WORDS = Object.freeze({
  here: 'You are here',
  /** @param {number} paces */
  away: paces => `${paces} paces away`,
});

/**
 * @param {object} options
 * @param {{ show: (told: object) => void }} options.card The page's card, by `createInfoCard`.
 * @param {() => { space?: string, x: number, z: number }} options.visitor Where the visitor stands.
 * @param {(place: object) => string} [options.idOf] What the card is of, for whoever asks it (`card.of()`).
 * @param {(place: object) => string} [options.kindOf] The line under the name.
 * @param {(place: object) => boolean} [options.leads] Whether there is a way to it: one that says where one arrives (`ax`, `az`) unless given.
 * @param {(place: object) => void} [options.travel] Takes the visitor there; a page may give it later (`leadBy`).
 * @param {((place: object) => void) | null} [options.read] Opens what more there is to read of it.
 * @param {(place: object) => boolean} [options.canRead] Whether there is more: one with a description (`desc`) unless given.
 * @param {number} [options.near=15] Metres from where one arrives at a place, within which the visitor is there.
 * @param {number} [options.seconds=14] How long the card stays unless closed.
 * @param {Partial<typeof PLACE_CARD_WORDS>} [options.words]
 * @returns {{ show: (place: object, options?: { at?: { x: number, z: number }, hasArrived?: boolean, seconds?: number }) => void,
 *   standsAt: (place: object) => boolean, arrivedAt: () => string | undefined, leadBy: (travel: (place: object) => void) => void }}
 *   `show` shows a place's card: `at` is where its name stands if not where it does, and `hasArrived` says that the visitor was just set down
 *   at it, whatever the distance to its middle. `arrivedAt` is the name of the place they were last set down at, until they have gone some
 *   paces: a gate can be nearer to another landmark than to the city it serves.
 */
export function createPlaceCards({
  card,
  visitor,
  idOf = ({ id, name }) => id ?? name,
  kindOf = ({ kind }) => kind ?? '',
  leads = ({ ax }) => ax !== undefined,
  travel = () => {},
  read = null,
  canRead = ({ desc }) => !!desc,
  near = 15,
  seconds = 14,
  words = {},
}) {
  const say = { ...PLACE_CARD_WORDS, ...words },
    awayFrom = (x, z) => {
      const at = visitor();
      return Math.hypot(x - at.x, z - at.z);
    };
  let lead = travel,
    arrival = null;

  function arrivedAt() {
    if (arrival && (visitor().space !== arrival.space || awayFrom(arrival.x, arrival.z) >= near)) arrival = null;
    return arrival?.name;
  }
  const standsAt = ({ name, ax, az }) => arrivedAt() === name || (ax !== undefined && awayFrom(ax, az) < near);

  function show(place, { at = place, hasArrived = false, seconds: stays = seconds } = {}) {
    if (hasArrived) arrival = { ...visitor(), name: place.name };
    card.show({
      of: idOf(place),
      name: place.name,
      sub: kindOf(place),
      tag: { text: () => (standsAt(place) ? say.here : say.away(Math.round(awayFrom(at.x, at.z)))) },
      text: place.desc,
      acts: {
        go: !standsAt(place) && leads(place) && (() => lead(place)),
        read: !!read && canRead(place) && (() => read(place)),
      },
      seconds: stays,
    });
  }
  return { show, standsAt, arrivedAt, leadBy: way => void (lead = way) };
}
