/**
 * What everybody's body is made from and is nobody's own: the sculpted head in its coarser nets, the hand, and the forms that bodies and clothes are cut out of.
 * They take a worker two seconds before its first body; here they are made in shares, by several workers at once, and handed to all of them.
 *
 * ```js
 * // each share is made by a worker, and the page puts them together
 * const kit = Object.assign({}, ...Array.from({ length: KIT_SHARES }, (_, share) => peopleKit(share)));
 * takeKept(kit); // in every worker that is to make people: its first body takes little longer than the next
 * ```
 *
 * @level part
 * @need the first of my people made as quickly as those who come after
 * @module
 */
import { handOf } from '../../motion/people/figure-fingers.js';
import { keptBy } from '../../runtime/workers/kept-once.js';
import { NEAR_NET, bodyNet } from './body-net.js';
import { facingOf } from './far-face.js';
import { SKIRT_NET } from './garment-fit.js';
import { COARSE, FAR, FINE } from './garment-sew.js';
import { sculptedHand } from './hand-form.js';
import { headMesh } from './head-mesh.js';

const head = coarse => facingOf(headMesh(coarse), coarse),
  nets = fem => {
    bodyNet('body', fem, NEAR_NET);
    for (const form of ['legs', 'straight', 'gown']) for (const spacing of [FINE, FAR, COARSE]) bodyNet(form, fem, spacing);
    for (const form of ['straight', 'gown']) bodyNet(form, fem, SKIRT_NET);
  },
  // about as long each: some tenths of a second
  SHARES = [
    () => head(1.6),
    () => [2, 4].forEach(head),
    () => ['near', 'light', 'far'].forEach(fineness => sculptedHand(handOf(), fineness)),
    () => nets(0),
    () => nets(1),
  ];

/** In how many shares the kit is made. */
export const KIT_SHARES = SHARES.length;

/**
 * Makes one share of it.
 *
 * @param {number} share Which, below {@link KIT_SHARES}.
 * @returns {Record<string, unknown>} For `takeKept` (runtime/workers/kept-once.js).
 */
export const peopleKit = share => keptBy(SHARES[share]);
