/**
 * Concert beneath the lamps (Maps 23 and 24). The hours, string section and individual bookings are inferred.
 * The whole company comes from the people who spend the day here.
 * @module
 */
import { ensembleStrength } from 'roamwright/motion/people/ensemble-playing.js';
import { AT, LEVELS } from './figures.js';
import { LEADS, ORCHESTRA } from './dressing.js';
import { SEASON } from '../life/season.js';

const DECK = AT.y + LEVELS.stage,
  SCORES = [0, 2, 3, 5, 6, 8, 12, 14, 16, 20, 22, 24, 30, 36],
  SHIRTS =
    SEASON === 'cold'
      ? ['open shirt', 'roll neck', 'cardigan', 'jacketed']
      : ['open shirt', 'shirt and pixie', 'cardigan', 'beard and tee'],
  VISITORS = ['hooded', 'sweatshirt', ...SHIRTS, 'jersey and curls', 'hooded girl'];

// Row from the front, bearing from the axis, seats together. Keep the stairs
// free and leave the seats looking into the back of the sound booth empty.
const BOOKINGS = [
  [0, -0.63, 3], [1, 0.72, 2], [2, -0.2, 1],
  [3, 0.17, 2], [4, -1.15, 3], [5, 0.51, 2],
  [6, -0.56, 1], [8, 1.13, 2], [9, -0.75, 1],
  [10, 0.72, 3], [12, -0.52, 2], [14, -1.21, 2],
  [17, 0.79, 1], [20, 0.47, 3], [24, -0.81, 1],
]; // prettier-ignore

/**
 * The Odeon's visitors take their assigned places for the evening.
 * @param {ReturnType<typeof import('./figures.js').rows>} theatre The rows and seats in the bowl.
 * @returns {object} The gathering for the hall in `createPlacePeople`.
 */
export function concert(theatre) {
  const { seats } = theatre;
  const players = SCORES.map((index, i) => {
    const [x, z, yaw] = ORCHESTRA[index];
    return {
      ...seated({ x, y: LEVELS.stage, z, yaw }, 0.14, 0.15),
      at: 'violin',
      footAhead: 0.52,
      look: SHIRTS[(i + Math.floor(i / 5)) % SHIRTS.length],
    };
  });
  const listeners = BOOKINGS.flatMap(([row, bearing, count]) => {
    const first = seats.findIndex(seat => seat.row === row && Math.atan2(seat.z, -seat.x) >= bearing);
    return seats.slice(first, first + count).map((seat, i) => ({
      ...seated(seat, 0.2, 0.11),
      at: 'listen',
      footAhead: 0.43,
      look: VISITORS[(row * 3 + i) % VISITORS.length],
    }));
  });
  return {
    hours: [19, 22],
    playing: ensembleStrength,
    roofed: true,
    spots: [
      { x: AT.x + LEADS[0], y: DECK, z: AT.z + LEADS[1], yaw: Math.PI / 2, rest: 'wait', at: 'conduct', look: 'teacher in a blazer' },
      ...players,
      ...listeners,
    ],
  };
}

// The hips sit forward of the pose origin. Match the hollow of each chair
// and lower the shoes by the same amount as the seat lifts the pose.
function seated({ x, y, z, yaw }, behind, perch) {
  return { x: AT.x + x - Math.sin(yaw) * behind, y: AT.y + y + perch, z: AT.z + z - Math.cos(yaw) * behind, yaw, perch };
}
