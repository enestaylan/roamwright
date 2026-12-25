// The least flier a flock can be made of: a body of one face and two wings of one each, for tests.
const corners = [
    ...[0, 0, 0.9, 0.05, 0, -0.5, -0.05, 0, -0.5],
    ...[0.16, 0, 0.2, 1.6, 0, 0, 0.16, 0, -0.3],
    ...[-0.16, 0, 0.2, -0.16, 0, -0.3, -1.6, 0, 0],
  ],
  position = () => Float32Array.from(corners);

/** What `createFlock` takes as its look. */
export const wingedLook = () => ({
  beat: 3.4,
  shape: {
    position: position(),
    normal: Float32Array.from(corners, (_, i) => (i % 3 === 1 ? 1 : 0)),
    color: new Float32Array(corners.length).fill(0.25),
    aW: Float32Array.from([0, 0, 0, 1, 2, 1, 1, 1, 2]),
    hinges: [0.16, 0.8],
  },
});
