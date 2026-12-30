/**
 * Bilkent Center. The street and the travelator hall as seen in the photographs, the outside corners from way 267154230.
 * Interior spans and the rise and fall of the crowd by the hour are estimates. Metres from the north-west of the plan.
 * @module
 */

/** Heights of the glazed street and the suspended ceilings beside it. */
export const HEIGHT = 9,
  LID = 6;
/** North and south edges of the shopping street. */
export const STREET = [68, 80];
/** West and east walls of the travelator hall, and where the upper floor ends. */
export const HALL = [47, 62, 99];
/** Bays of the market. Its south wall opens onto the shopping street. */
export const DECK = { x: [26.4, 48.65, 79.65, 106], z: [7.8, 30.75, 49.2, STREET[0]], gap: [0.28, 0.26] };
/** Dark metal roofs above the café and restaurant terraces. */
export const CANOPY = { under: 3.75, thick: 0.3, surface: 'metal', colour: 0x1e2022 };

/** Shoppers, diners, café guests and staff, as shares of the busiest hour. */
export const OPEN = [[9.8, 0], [10.2, 0.35], [12.4, 0.75], [14.5, 0.7], [17.5, 1], [20, 0.9], [21.6, 0.35], [22, 0]]; // prettier-ignore
export const MEALS = [[9.9, 0], [11.5, 0.3], [12.4, 1], [14, 0.6], [16, 0.35], [18.6, 0.95], [20.5, 0.6], [22, 0]]; // prettier-ignore
export const COFFEE = [[9.9, 0], [10.6, 0.5], [13, 0.8], [16, 1], [20, 0.9], [22, 0]]; // prettier-ignore
export const DAY = [[9.4, 0], [9.6, 1], [22.2, 1], [22.4, 0]]; // prettier-ignore
