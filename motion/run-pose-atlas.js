// The points of every pose in one texture, their position and signed-byte normal in one RGBA float texel.
// A 24-bit integer is exact in a float. Packing the three normal bytes into it keeps this to one vertex fetch.
/** Packs one cast body level and replaces its pace and cue poses with frame numbers, ready to transfer from a worker. */
export function packRunLevel(level) {
  const vertices = level.stand.position.length / 3,
    poses = [level.stand],
    add = series => series.map(s => ({ ...s, frames: s.frames.map(pose => poses.push(pose) - 1) })),
    paces = add(level.paces),
    cues = add(level.cues),
    points = vertices * poses.length,
    width = Math.min(2048, Math.max(1, vertices)),
    height = Math.ceil(points / width),
    data = new Float32Array(width * height * 4);
  let dest = 0;
  for (const { position, normal } of poses)
    for (let i = 0; i < position.length; i += 3) {
      data[dest++] = position[i];
      data[dest++] = position[i + 1];
      data[dest++] = position[i + 2];
      data[dest++] = normal[i] + 128 + (normal[i + 1] + 128) * 256 + (normal[i + 2] + 128) * 65536;
    }
  return { ...level, paces, cues, atlas: { data, width, height, vertices } };
}
