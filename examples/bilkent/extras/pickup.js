/**
 * The cab facing west outside the dormitories (dorms/96). The depth of the recess is estimated, leaving the two lanes free and the path to 81 open.
 * @module
 */
/** The asphalt up to the kerb and the directed bay of the waiting driver. */
export const PICKUP = {
  points: [[-203.6, 617.7], [-201.3, 614.65], [-195.95, 615.1], [-194.7, 618.4]],
  bay: { x: -198.55, z: 616.15, yaw: Math.atan2(-42.9, -3.6), directed: true, vehicle: 'taxi', crew: 1 },
}; // prettier-ignore

/** The warm yellow of the saloon seen from across the lawn. */
export const CABS = { taxi: { paint: [[0xe98600, 1, 0]] } };
