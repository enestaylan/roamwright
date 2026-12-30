/**
 * The walls round the north court, that A, H and T share: an olive frame under a thin eave, in it bays of three panes over pale panels, and on top a floor of
 * narrow windows between white fins.
 *
 * @module
 */
import { framedBays } from 'roamwright/geometry/premises/framed-bays.js';

/** An olive wall without windows, as at the returns between them. */
export const COURT_WALL = Object.freeze({ wall: { colour: 0x77715c }, crown: { kind: 'eave', high: 0.35, out: 0.5, colour: 0x5c5444 } });

/**
 * The rows of `fronts` for one such wall.
 *
 * @param {number[]} near As in a plan.
 * @param {object} o What `framedBays` takes: `long`, `bays`, `top`, `cellars`, `free`.
 * @returns {object[]} Two rows: the whole wall with its bays, then its top storey.
 */
export const courtFront = (near, o) => framedBays(near, { frame: 0x77715c, panel: 0xe2e4e6, more: COURT_WALL, ...o });
