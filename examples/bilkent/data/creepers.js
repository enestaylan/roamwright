/**
 * The walls of the campus that lie under ivy and Virginia creeper, after Street View of May 2014 and May 2021 and visitors' pictures: by the name of each house's file in `buildings/`, places at the
 * foot of its walls as in `map.js`, and what grows there as `coverFronts` takes it. Their colours are measured in the photographs.
 * @module
 */

const DARK = [0.86, 0.9, 0.86], // the ivy of the shaded north courts
  // MA's green wall at the avenue, half as light as the render beside it (south-middle 49)
  DEEP = [0.65, 0.66, 0.66],
  LIGHT = [1.12, 1.06, 0.9]; // creeper in the sun, a little yellow

/** What climbs each house: rows of `coverFronts`, by the name of its file. */
export const CREEPERS = {
  'a-h-ma': [
    // the north wall towards the court: a column up to the eaves at its east end, one mass in the corner with T, its windows clear between them
    { along: '52.6,103 48.2,102.8', full: 0.96, over: 0.5, top: 0.1, dead: 0.2, colour: DARK },
    { along: '32.4,102 28.1,101.8', full: 1, over: 0.7, top: 0.2, colour: DARK },
    // over the lane, dense from the wall of its bank to the roof
    { along: '93.9,114.4 91.3,114.1 92,106.7 86.4,106.3 86.5,104.6 81.6,104.5', full: 1, over: 0.5, top: 0.1, colour: DARK },
    { along: '78,106.7 64,106', full: 0.12, tongue: 5, top: -3, colour: DARK },
    // the corner by the crossing, a rounded mass that comes over the edge of the roof and runs along the bands of windows
    { along: '105,181.5 105.1,173.4 95,172.9', full: 0.9, over: 0.9, top: 0.7, dead: 0.2 },
    { along: '104.9,189 105,181.5', full: 0.2, tongue: 4, over: 0.3, top: -1, dead: 0.2 },
    { along: '95,172.9 82.6,172.3', full: 0.2, tongue: 5, over: 0.3, top: -1.4, dead: 0.3 },
    // Stop on the return, clear of both lines of the business faculty's name (south-middle 49).
    { along: '95.2,199.9 99.7,200.1', full: 0.9, over: 0.4, top: -1.5, plant: 'creeper', colour: DEEP },
    // and the whole wall over the benches beside it
    { along: '94.8,207 95.2,199.9', full: 1, over: 0.3, top: -2.2, plant: 'creeper', colour: DEEP },
  ],
  t: [
    // its west side: over the porch and the café the concrete and the panes are bare, and the green begins south of them (south-middle/18, 132)
    { along: '-5.6,104.6 -5.45,100.3', full: 1, over: 0.6, from: 4.2, top: 0.1 },
    { along: '-3.2,75.6 4,76', full: 0.6, over: 0.4, top: -0.6 },
    { along: '3,110.9 -3.5,110.6 -3.3,104.9', full: 1, over: 0.6, top: 0.1 },
    // its east side by the court's corner
    { along: '29.2,77.4 28.8,87', full: 0.1, tongue: 5, top: -1.5, colour: DARK },
    { along: '28.6,92 28.1,101.7', full: 0.9, over: 0.6, top: 0.1, colour: DARK },
  ],
  g: [
    // green tongues up the ribs between the bays towards the lane, two and three storeys high
    { along: '27.5,54.1 27.5,51.1 32.2,51.4', full: 0.5, tongue: 3, top: -5, plant: 'creeper', colour: LIGHT },
    { along: '36.6,60.3 39.1,62.6 42.6,62.8', full: 0.62, tongue: 5, top: -4, over: 0.4, plant: 'creeper', colour: LIGHT },
    { along: '47.6,63 52,63.2', full: 0.4, tongue: 4.4, top: -2.6, over: 0.5, plant: 'creeper', colour: LIGHT },
    { along: '55.6,63.4 57.3,63.5 60,61.3', full: 0.6, tongue: 4, top: -5, over: 0.4, plant: 'creeper', colour: LIGHT },
    { along: '64.6,59.4 67.8,62.8 71,62.8', full: 0.6, tongue: 5, top: -3.4, over: 0.4, plant: 'creeper', colour: LIGHT },
    { along: '75.6,62.8 80,62.8', full: 0.4, tongue: 4.4, top: -4.6, over: 0.4, plant: 'creeper', colour: LIGHT },
    { along: '83.8,62.8 86.4,62.8 88.6,60.9', full: 0.6, tongue: 4, top: -3, over: 0.4, plant: 'creeper', colour: LIGHT },
    // over the service lane
    { along: '83.9,95.5 80.4,90.6', full: 0.7, tongue: 5, top: -0.6, over: 0.5 },
    { along: '89.8,100.1 96,100.2', full: 0.5, tongue: 5, top: -2, over: 0.4 },
  ],
  fc: [
    { along: '39.5,261 39.9,249.4 34,249.2', full: 0.86, tongue: 5, over: 0.4, top: -0.4, plant: 'creeper' },
    { along: '46,239.6 54.6,239.9', full: 0.3, tongue: 4.5, top: -3, over: 0.3, plant: 'creeper' },
  ],
  'sports-hall': [
    // the blind north wall, green from end to end
    { along: '-42.7,253.4 -87.2,250.9', full: 0.96, top: 0.1, dead: 0.2, plant: 'creeper' },
  ],
  eb: [
    // the blind west side of the lecture hall, thickest by the lawn
    { along: '43.2,-285.8 52,-302', full: 0.94, top: -0.6, plant: 'creeper', colour: LIGHT },
    { along: '52,-302 49.6,-308 54.6,-316.7', full: 0.85, top: -0.8, plant: 'creeper', colour: LIGHT },
    { along: '54.6,-316.7 60.6,-318.6', full: 0.3, top: -4, plant: 'creeper', colour: LIGHT },
  ],
};

/** The concrete over the way between MA and the platform before V, all green but for a pier here and there (south-middle/50). */
export const TERRACE_IVY = [{ along: '58.5,214.1 100.1,215.6', full: 0.96, top: 0.1, dead: 0.14, colour: DARK }];

/** Ivy at the feet of the houses of stone behind their green screen, up to about the sills of the first floor (lojmans/56, 58, 63): `floor` and `high` in metres. */
export const STONE_IVY = [
  { way: 423422511, floor: -38, high: 5, along: '150.1,-554 155.9,-554.1 155.9,-556.3 162.8,-556.3 162.8,-554 166.6,-554' },
  { way: 423422512, floor: -40, high: 4.6, along: '185.5,-550.7 185.5,-548.4 189.2,-548.5 189.2,-550.7 196.1,-550.8' },
  { way: 423422514, floor: -42.6, high: 4.6, along: '214.7,-535.8 214.7,-542.7 216.9,-542.8 216.8,-546.5' },
  { way: 423422513, floor: -41.2, high: 4.6, along: '209.2,-523.9 211.4,-523.9 211.4,-520.2 209.1,-520.2 209.2,-513.3' },
].map(row => ({ ...row, full: 0.62, tongue: 3, top: -0.4, over: 0.05, dead: 0.2, colour: DARK }));
