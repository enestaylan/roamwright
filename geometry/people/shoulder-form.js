/**
 * The shoulders and back a head stands on, as long hair meets them: one rounded form, in the head's millimetres, that hair is
 * laid over and falls before or behind.
 *
 * @level part
 * @module
 */
const TOP = -132, // the height of the foot of the neck,
  SLOPE = 165, //   and how far below it the shoulders are at their full breadth
  BACK = -12,
  NAPE = 1.3; // how much fuller it is behind the neck, where a collar stands up, than a ball would be

/**
 * @param {number} wide - Half the breadth over the shoulders (millimetres), with what is worn on them.
 * @param {number} deep - Half the depth of the chest.
 * @returns {function(number[], number): boolean} Moves a point that lies within the form, or nearer than so far off it, out onto
 *   it; whether it had to.
 */
function shoulderForm(wide, deep) {
  const middle = TOP - SLOPE;
  return (point, off) => {
    const [rx, ry, rz] = [wide + off, SLOPE + off, deep + off],
      up = Math.max(0, point[1] - middle),
      [x, z] = [point[0] / rx, (point[2] - BACK) / rz],
      behind = z < 0 ? (z * z) / (x * x + z * z) : 0,
      y = (up / ry) ** (1 + NAPE * behind),
      q = Math.hypot(x, y, z);
    if (q >= 1 || point[1] > TOP + off) return false;
    // out by the way the form faces there, and off the ridge of the shoulder to the side the hair is on
    const n = [x / rx, y / ry, z / rz + (z < 0.12 ? -0.35 : 0.35) / rz],
      l = Math.hypot(...n),
      far = (1 - q) / (l * Math.max(0.2, q));
    for (let k = 0; k < 3; k++) point[k] += (n[k] / l) * Math.min(18, far);
    return true;
  };
}

export { shoulderForm };
