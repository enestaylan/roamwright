import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { buildCattle } from '../rendering/animal-cattle-figure.js';
import { packPose, skinArrays, weldOf } from './animal-herd-cast.js';
import { strideFrames } from './animal-bearing.js';
import { rigHorse } from '../rendering/animal-horse-figure.js';

// ════════════════════════════════════════════════════════════════════════
//  A marching troop's beasts (a column of riders, its baggage oxen) as the moments they are drawn from, cast as arrays on a pool's
//  workers or, where there are none, on the page: its saddled horse standing, fallen and at the moments of each pace, or its ox standing and
//  at the moments of its walk, from the skin of detail q (0 the far one, 1 the middle one, for a beast close by).
// ════════════════════════════════════════════════════════════════════════
const SADDLE_CLOTH = 0x5a3a2e, // a brown cloth, unless the world gives its troops their own (`troop` of animal-options.js)
  PALE_COAT = 0xa9a39a; // a pale coat, which each horse's tint colours

/**
 * A troop's saddled horse or ox cast as arrays: the skin's colours and tags, the beast standing (and, a horse, fallen) with how
 * high its back stands, and each pace's moments with how far one stride carries it and, at each moment, its back's rise and
 * pitch and the stride's phase (for a rider to sit).
 * @param {{ beast: string, q: number, paces: number[][] }} input beast: 'horse' or a cattle build ('ox'); q: the skin's detail
 *   (0 the far one, 1 the middle one, for a beast close by); paces: [[speed in metres a second, moments], ...].
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options] The troop's saddle cloth and coat, and the world's
 *   builds.
 */
function troopArrays({ beast, q, paces }, options = NO_ANIMAL_OPTIONS) {
  const cloth = options.troop?.saddleCloth ?? SADDLE_CLOTH,
    coat = options.troop?.coat ?? PALE_COAT,
    H = beast === 'horse' ? rigHorse(null, coat, cloth, true, 'riding', false, [q, q], null, options) : buildCattle(beast, [q, q], options);
  H.graze = 0;
  const stand = strideFrames(H, 0, 1),
    weld = weldOf(H.far); // the skin's repeated points drawn once (animal-herd-cast.js)
  return {
    ...skinArrays(H, H.far, weld),
    stand: packPose(stand.frames[0], weld),
    standRise: stand.rises[0],
    fallen: beast === 'horse' ? packPose(strideFrames(H, 0, 1, true).frames[0], weld) : null,
    paces: paces.map(([speed, moments]) => {
      const { frames, stride, rises, pitches, phases } = strideFrames(H, speed, moments);
      return { frames: frames.map(frame => packPose(frame, weld)), stride, rises, pitches, phases };
    }),
  };
}

export { troopArrays };
