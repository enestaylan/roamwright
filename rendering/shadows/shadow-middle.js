/**
 * Where the sun's near shadow is laid: about the viewer, or about what a film looks at while it is near enough to be all in one map.
 *
 * ```js
 * const middleOf = createShadowMiddle({ eye: camera.position, ground: () => 0 });
 * middleOf({ range: 90, focus: { x: 40, z: 0, r: 12, frame: 7 } }, 8); // about the forty metres off that a shot was set on
 * ```
 *
 * @level part
 * @need a sharp shadow under the people a film looks at
 * @module
 */

const LASTS = 2; // frames a focus holds after it was last named

/**
 * Makes what finds the middle.
 * @param {object} options
 * @param {{ x: number, y: number, z: number }} options.eye The viewer's place, read as it is then.
 * @param {(x: number, z: number) => number} options.ground The ground's height.
 * @returns {(shadow: { range: number, focus: { x: number, z: number, r: number, frame: number } }, frame: number) => { x: number, y: number, z: number }}
 *   Give it the shadow's `range` in metres, the `focus` with its radius `r` and the `frame` it was named in, and the frame now. It gives a point
 *   on the ground, always the same object.
 */
export function createShadowMiddle({ eye, ground }) {
  const middle = { x: 0, y: 0, z: 0 };
  return ({ focus, range }, frame) => {
    const about = focus.frame >= frame - LASTS && focus.r < range ? focus : eye,
      height = ground(about.x, about.z);
    middle.x = about.x;
    middle.y = Number.isFinite(height) ? height : eye.y;
    middle.z = about.z;
    return middle;
  };
}
