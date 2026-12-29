/**
 * Hull dimensions, hydrostatics and natural oscillation periods for vessel seakeeping.
 * Depends strictly on scalar length, beam, draught and displacement (never on hull or rig mesh shape).
 *
 * Published sources:
 * - Roll period: IMO 2008 Intact Stability Code (Resolution MSC.267(85), Part A §2.3.4) and
 *   Rawson & Tupper, *Basic Ship Theory* (5th ed., Vol. 2, Ch. 12): T_roll = 2 * C * B / sqrt(GM_T),
 *   C = 0.373 + 0.023*(B/T) - 0.043*(L/100).
 * - Pitch & heave periods: Bhattacharyya, *Dynamics of Marine Vehicles* (Ch. 2);
 *   Lewis, *Principles of Naval Architecture* (SNAME, Vol. III, Ch. 8);
 *   Faltinsen, *Sea Loads on Ships and Offshore Structures* (§3.2).
 *
 * ```js
 * const { rollPeriod } = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 })); // seconds
 * ```
 *
 * @level matter
 * @need how slowly a ship of a given length and weight rolls and pitches
 * @module
 */
import { clamp, TAU } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../physics/free-fall.js';

const SEAWATER_DENSITY = 1.025; // metric tons / m³
const BLOCK_COEFF = 0.52; // C_B, displacement block coefficient of a wooden hull
const WATERPLANE_COEFF = 0.72; // C_wp, waterplane area coefficient
const TRANSVERSE_INERTIA_COEFF = 0.052; // C_IT, transverse waterplane second moment I_T = C_IT * L * B³
const LONGITUDINAL_INERTIA_COEFF = 0.044; // C_IL, longitudinal waterplane second moment I_L = C_IL * L³ * B
const PITCH_GYRATION_SHARE = 0.25; // k_yy / L (Bhattacharyya Ch. 2; Lewis PNA Vol. III)
const PITCH_ADDED_INERTIA = 0.85; // a_55 longitudinal added moment of inertia ratio
const ROLL_DAMPING = 0.26; // viscous bilge and eddy roll damping ratio at moderate angles
const PITCH_DAMPING = 0.52; // radiation-dominated pitch damping ratio
const HEAVE_DAMPING = 0.5; // radiation-dominated heave damping ratio

/**
 * Extract scalar physical dimensions from a ship specification without depending on hull or rig geometry.
 * A specification holds half her length, `L`, and half her breadth, `beam`; what is given here is whole.
 *
 * @param {object} spec - Vessel specification of the ship kit.
 * @param {number} [scale=1] - Uniform linear scale factor applied to the hull.
 * @returns {{
 *   length: number,
 *   beam: number,
 *   draught: number,
 *   weight: number | undefined,
 *   gm: number | undefined,
 *   freeboard: number,
 *   sailArea: number,
 *   centreOfEffort: number
 * }} Full dimensions in metres (and metric tons for `weight`).
 */
export function hullDimensions(spec, scale = 1) {
  const k = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const baseLength = spec.L * 2;
  const length = Math.max(0.01, baseLength * k);
  const beam = Math.max(0.003, spec.beam * 2 * k);
  const baseDraught = spec.draught ?? baseLength * 0.08;
  const draught = Math.max(0.001, baseDraught * k);
  const weight = spec.weight !== undefined ? spec.weight * k * k * k : undefined;
  const stability = spec.gm !== undefined ? spec.gm * k : undefined;
  const deckWaist = spec.waist !== undefined ? spec.waist * k : draught * 0.65;
  const gunwale = deckWaist + (spec.rail !== undefined ? spec.rail * k : Math.max(0.4, draught * 0.45));
  const freeboard = spec.freeboard !== undefined ? spec.freeboard * k : Math.max(0.25, spec.open ? gunwale : deckWaist);

  // Sail area and heeling arm: explicit caller values first, else estimated from mast parameters or hull proportions.
  let sailArea = spec.sailArea !== undefined ? spec.sailArea * k * k : 0;
  let centreOfEffort = spec.centreOfEffort !== undefined ? spec.centreOfEffort * k : 0;
  if (!sailArea && Array.isArray(spec.masts) && spec.masts.length) {
    let moment = 0;
    for (let i = 0; i < spec.masts.length; i++) {
      const mast = spec.masts[i];
      if (!mast || !mast.height) continue;
      let area = 0;
      const arm = deckWaist + mast.height * 0.55 * k;
      if (Array.isArray(mast.yards)) {
        for (let j = 0; j < mast.yards.length; j++) {
          const [up, halfWidth, drop] = mast.yards[j];
          const a = halfWidth * 2 * drop * k * k;
          area += a;
          moment += a * (deckWaist + (mast.height * up - drop * 0.5) * k + draught * 0.5);
        }
      } else if (Array.isArray(mast.yard)) {
        const yLen = mast.yard[0] * k;
        area = yLen * yLen * 0.28;
        moment += area * (arm + draught * 0.5);
      } else {
        area = mast.height * mast.height * 0.18 * k * k;
        moment += area * (arm + draught * 0.5);
      }
      sailArea += area;
    }
    if (sailArea > 0) centreOfEffort = moment / sailArea;
  }
  if (!sailArea) sailArea = 0.36 * length * beam;
  if (!centreOfEffort) centreOfEffort = 0.28 * length + draught * 0.5;
  return { length, beam, draught, weight, gm: stability, freeboard, sailArea, centreOfEffort };
}

/**
 * Compute natural roll, pitch and heave periods and hydrostatic stability properties from hull dimensions
 * using the IMO 2008 IS Code (§2.3.4), Rawson & Tupper, Bhattacharyya and Lewis formulas.
 *
 * @param {{
 *   length: number,
 *   beam?: number,
 *   draught?: number,
 *   weight?: number,
 *   gm?: number,
 *   freeboard?: number,
 *   sailArea?: number,
 *   centreOfEffort?: number
 * }} dimensions - Full hull length, beam and draught in metres, optional displacement weight in metric tons.
 * @returns {{
 *   length: number,
 *   beam: number,
 *   draught: number,
 *   weight: number,
 *   gm: number,
 *   kg: number,
 *   freeboard: number,
 *   sailArea: number,
 *   centreOfEffort: number,
 *   rollCoeff: number,
 *   rollPeriod: number,
 *   pitchPeriod: number,
 *   heavePeriod: number,
 *   rollFreq: number,
 *   pitchFreq: number,
 *   heaveFreq: number,
 *   rollDamping: number,
 *   pitchDamping: number,
 *   heaveDamping: number
 * }} Precomputed hull dynamics record suitable for reuse every frame.
 */
export function hullPeriods(dimensions) {
  const length = Math.max(0.01, dimensions.length ?? 12);
  const beam = Math.max(0.003, dimensions.beam ?? length * 0.3);
  const draught = Math.max(0.001, dimensions.draught ?? length * 0.08);
  const nominalDisp = SEAWATER_DENSITY * BLOCK_COEFF * length * beam * draught;
  const weight = Math.max(1e-6, dimensions.weight ?? nominalDisp);

  // Heave natural period (Bhattacharyya Ch. 2; Faltinsen §3.2): T_z = 2*pi * sqrt(Delta*(1 + a_33) / (rho * g * A_wp))
  const waterplane = WATERPLANE_COEFF * length * beam;
  const addedHeave = clamp(0.4 + 0.25 * (beam / (2 * draught)), 0.5, 1.35);
  const heavePeriod = TAU * Math.sqrt((weight * (1 + addedHeave)) / (SEAWATER_DENSITY * GRAVITY * waterplane));

  // Pitch natural period (Bhattacharyya Ch. 2; Lewis PNA Vol. III, Ch. 8): T_theta = 2*pi * sqrt(Delta*k_yy^2*(1+a_55) / (rho*g*I_L))
  const kyy = PITCH_GYRATION_SHARE * length;
  const longitudinalInertia = LONGITUDINAL_INERTIA_COEFF * length * length * length * beam;
  const pitchPeriod =
    TAU * Math.sqrt((weight * kyy * kyy * (1 + PITCH_ADDED_INERTIA)) / (SEAWATER_DENSITY * GRAVITY * longitudinalInertia));

  // Roll natural period (IMO 2008 Intact Stability Code MSC.267(85) §2.3.4; Rawson & Tupper Vol. 2, Ch. 12)
  const rollCoeff = clamp(0.373 + 0.023 * (beam / draught) - 0.043 * (length / 100), 0.37, 0.48);
  const kb = 0.53 * draught; // Morrish's formula for vertical centre of buoyancy
  const bm = (TRANSVERSE_INERTIA_COEFF * SEAWATER_DENSITY * length * beam * beam * beam) / weight;
  const km = kb + bm;
  // Larger multi-decked rigged vessels carry weight higher relative to KM than shallow open boats.
  const cgShare = 0.52 + 0.3 * (length / (length + 10));
  const stability = Math.max(0.01, dimensions.gm ?? clamp(km * (1 - cgShare), 0.06 * beam, 0.4 * beam));
  const weightHeight = Math.max(0.55 * draught, km - stability);
  const rollPeriod = (2 * rollCoeff * beam) / Math.sqrt(stability);

  const freeboard = dimensions.freeboard ?? Math.max(0.25, draught * 0.9);
  const sailArea = dimensions.sailArea ?? 0.36 * length * beam;
  const centreOfEffort = dimensions.centreOfEffort ?? 0.28 * length + draught * 0.5;

  return {
    length,
    beam,
    draught,
    weight,
    gm: stability,
    kg: weightHeight,
    freeboard,
    sailArea,
    centreOfEffort,
    rollCoeff,
    rollPeriod,
    pitchPeriod,
    heavePeriod,
    rollFreq: TAU / rollPeriod,
    pitchFreq: TAU / pitchPeriod,
    heaveFreq: TAU / heavePeriod,
    rollDamping: ROLL_DAMPING,
    pitchDamping: PITCH_DAMPING,
    heaveDamping: HEAVE_DAMPING,
  };
}
