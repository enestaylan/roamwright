/**
 * How far a shot may step aside to see whom it is about (shot-sight-solver.js), and in what words it says that it cannot.
 *
 * ```js
 * const { turn, lift } = SHOT_SIGHT_BOUNDS;
 * ```
 *
 * @level matter
 * @need how far a film's camera may step aside to see past a post
 * @module
 */

/** How far a shot may be moved, and what it must keep to when it is. Lengths are metres. */
export const SHOT_SIGHT_BOUNDS = Object.freeze({
  turn: (28 * Math.PI) / 180, // round the one it looks at, to either side
  lift: 1.5, // up or down
  nearest: 2 / 3, // of its distance; never further off
  shrink: 1.04, // how many times further off the ones it is about may come to stand
  pivot: 22, // a shot aimed further off than this turns about a point this far ahead at most
  roomyFaces: [0.16, 0.1, 0.06], // a moved camera has so much more than a face free, the first of these that it can: nobody stands quite where they are foretold
  spareFace: 0.01, // and this much at the least
  grazes: 0.04, // a shot as it is written is taken to be blocked as well where somebody or something stands so near the edge of a face
  grazesFor: 1, // for so many seconds: they are not foretold to the centimetre
  cutFor: 0.5, // seconds for which a head may be cut off by the edge of the picture: somebody walks past
  grazeWorth: 0.5, // what a move for a graze alone may cost (`movesOf`; 14 degrees to the side are as much)
  bodyRoom: 0.3, // from the lens to anybody
  mountRoom: 0.85, // and to a horse
  wallRoom: 0.11,
  roofRoom: 0.13,
  groundRoom: 0.15,
  edge: 0.88, // of the picture's half width or height, that a face must stay within
  turnsFrom: 0.3, // how much less of somebody a move may show before those that show more are tried
  others: 0.25, // what somebody the shot is not about is worth to its picture, of what one it is about is
  movesRoom: 0.6, // from a line of sight to where a thing that moves by itself hung as the film opened: a moved camera stays so clear of it
  worth: 0.75, // a move that leaves something in the way must bring it down to this share at most: what is foretold is not quite what comes
});

/** Why no move was found, in words, by what stood in the way. */
export const WHY = {
  wall: 'a wall or a set piece stands on every side it could step to',
  body: 'others stand on every side it could step to',
  line: 'it would cross the line between two who talk',
  ground: 'the ground is in the way',
  roof: 'the roof is in the way',
  frame: 'the one it is about would leave the picture',
  size: 'the one it is about would look smaller',
  blocked: 'it is hidden from every side the camera may step to',
  moves: 'a thing that moves by itself hangs near, and where it will be is not known',
};
