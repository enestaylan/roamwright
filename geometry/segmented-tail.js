import { C, TRS } from './primitives.js';

/**
 * Add a tapering tail along -z, with coloured bands, a ring at each joint and a pointed tip.
 * The segment centreline eases from the root height towards the tip height.
 *
 * @param {import('./builder.js').GB} builder The geometry builder receiving the parts.
 * @param {object} options
 * @param {number} options.from Root z in metres.
 * @param {number} options.to Tip base z in metres, less than `from`.
 * @param {[number, number]} options.radii Root and tip radii in metres.
 * @param {[number, number]} options.height Root and tip y in metres.
 * @param {number} options.segments Positive number of segments between root and tip.
 * @param {number[]} options.hues One or more sRGB hex colours blended along the tail.
 * @param {number} options.ringColour sRGB hex colour of the joints.
 * @param {number} options.ringWidth Joint width along z, in metres.
 * @param {number} options.tipLength Length of the tip beyond its base, in metres.
 * @param {Pick<ReturnType<typeof import('./primitives.js').createUnitShapes>, 'cyl' | 'cone'>} shapes Unit cylinder and cone.
 */
export function addSegmentedTail(builder, { from, to, radii, height, segments, hues, ringColour, ringWidth, tipLength }, shapes) {
  const length = (from - to) / segments,
    ring = C(ringColour);
  for (let i = 0; i < segments; i++) {
    const u = (i + 0.5) / segments,
      r = radii[0] + (radii[1] - radii[0]) * u,
      z = from - i * length,
      y = height[0] + (height[1] - height[0]) * u * u,
      h = (i / segments) * (hues.length - 1),
      a = C(hues[Math.floor(h)]),
      c = C(hues[Math.min(hues.length - 1, Math.floor(h) + 1)]),
      k = h - Math.floor(h),
      shade = i % 2 ? 0.88 : 1;
    builder.add(
      shapes.cyl,
      [(a[0] + (c[0] - a[0]) * k) * shade, (a[1] + (c[1] - a[1]) * k) * shade, (a[2] + (c[2] - a[2]) * k) * shade],
      TRS(0, y, z, 2 * r, length, 1.8 * r, 0, -Math.PI / 2),
    );
    builder.add(shapes.cyl, ring, TRS(0, y, z + ringWidth / 2, 2.16 * r, ringWidth, 1.96 * r, 0, -Math.PI / 2));
  }
  builder.add(shapes.cone, C(hues[hues.length - 1]), TRS(0, height[1], to, 2 * radii[1], tipLength, 1.8 * radii[1], 0, -Math.PI / 2));
}
