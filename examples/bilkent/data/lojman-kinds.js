/**
 * What each wall of the staff's houses is, by the photographs. The houses were built after a few drawings, many of them mirrored or turned: one drawing is told by how many corners the map gives it.
 * @module
 */
/**
 * The drawings. `corners`: how many the outline has; `walls`: of the wall from each corner to the next what it is, a word of the looks in `lojmans/houses.js`; `number`: the wall that bears the
 * house's number; `rise`: how high the door's floor lies over the ground before it, metres; `chimneys`: how many; `door`: the wall it is in, where no path of the map tells;
 * `made`: the walls, roof and storeys it is of (`lojmans/houses.js`).
 */
export const LOJMAN_KINDS = [
  {
    // the east half of a pair, one flank of it blank but for the number (14, 22)
    ...{ corners: 14, made: 'plaster', number: 3, rise: 0.17, chimneys: 1 },
    walls: 'small blank rooms blank blank rooms loggia blank loggia small blank blank small small',
  },
  {
    // the west half, its stair an open loggia
    ...{ corners: 19, made: 'plaster', number: 12, rise: 0.17, chimneys: 1 },
    walls: 'blank blank blank blank small broad blank loggia rooms blank small blank rooms blank small loggia blank stair blank',
  },
  {
    // two flats a floor behind a long front, balconies that go round in the two corners of it (36, 37)
    ...{ corners: 12, made: 'plaster', number: 6, rise: 1.15, chimneys: 2, like: [8.7, 9.3] },
    walls: 'rooms rooms blank loggia blank rooms rooms roundRight blank tall blank roundLeft',
  },
  {
    // single houses down the hill (40)
    ...{ corners: 8, made: 'plaster', number: 2, rise: 0.17, chimneys: 2 },
    walls: 'rooms tall rooms roundRight blank rooms blank roundLeft',
  },
  {
    // the open stair in the middle of its longest wall, small windows on either side (18, 81)
    ...{ corners: 12, made: 'plaster', number: 5, rise: 0.17, chimneys: 1, like: [7.6, 7.9] },
    walls: 'rooms loggia blank loggia openStair rooms blank broadLoggia rooms blank blank blank',
  },
  {
    ...{ corners: 10, made: 'plaster', number: 5, rise: 0.17, chimneys: 1 },
    walls: 'rooms loggia blank loggia openStair rooms blank broadLoggia rooms blank',
  },
  {
    // four storeys faced with travertine, a dark roof on slanting timbers (58, 63, 64)
    ...{ corners: 16, made: 'travertine', number: 9, rise: 0.17, chimneys: 1 },
    walls: 'rooms blank stair blank rooms blank small rooms blank small boxes small blank blank small blank',
  },
  {
    // the villa at the head of the street: cream, its door under a porch of its own (42)
    ...{ corners: 17, made: 'villa', number: 12, rise: 0.34, chimneys: 3, door: 13 },
    walls: 'rooms blank rooms rooms blank rooms blank rooms rooms blank rooms rooms blank upstairs blank rooms blank',
  },
];
