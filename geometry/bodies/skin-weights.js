/**
 * What a creature's skin follows: every point of it begins with the parts of the body it lies on, and its shares are then spread over the
 * skin from point to neighbour, so that at a shoulder, a hip or the root of a neck the skin gives over a hand's breadth and nowhere folds
 * at a line.
 *
 * ```js
 * const field = { eachNear: (x, y, z, visit) => visit({ bone: [0, 1] }, 0, y) }; // the parts of the body near a point
 * const skin = { position: new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), index: new Uint32Array([0, 1, 2]) };
 * const { bones, shares } = atOnce(skinWeights({ field, bones: 2, supple: () => 0.1 }, skin));
 * ```
 *
 * @level matter
 * @need skin that bends softly at a joint and does not fold
 * @module
 */

/** How many bones a point may follow while its shares are spread over the skin. */
const NEARNESS = 0.012, // how close to the skin a part must lie to have a say in what moves it, in the creature's own lengths
  SPREADS = 24, // times the shares are passed from each point to its neighbours
  MOST_GIVEN = 0.9, // of a point's own share, at each pass
  /** The bones a point may follow while its shares are spread. */
  SHARES = 8,
  LEAST = 1e-4, // the least share that counts
  TURN = 512; // points between two yields

// The points each point has an edge to, one list after another: point i's run from begin[i] to begin[i + 1].
function neighboursOf(index, count) {
  const begin = new Uint32Array(count + 1);
  for (let c = 0; c < index.length; c++) begin[index[c] + 1]++;
  for (let i = 0; i < count; i++) begin[i + 1] += begin[i];
  const next = new Uint32Array(index.length),
    filled = begin.slice();
  for (let c = 0; c < index.length; c++) next[filled[index[c]]++] = index[c % 3 === 2 ? c - 2 : c + 1];
  return { begin, next };
}

/**
 * The bones each point of a skin follows and its share of each, SHARES of them to a point; a list that ends early ends with bone -1.
 * @param {{ field: object, bones: number, supple: (x: number, y: number, z: number) => number }} plan
 * @param {{ position: Float64Array, index: Uint32Array }} skin One half of the body, as it is before it is mirrored.
 * @returns {Generator<void, { bones: Int16Array, shares: Float32Array }>}
 */
function* skinWeights(plan, { position, index }) {
  const count = position.length / 3,
    sum = new Float64Array(plan.bones), // one point's shares, gathered bone by bone
    held = new Int16Array(plan.bones); // and which bones have one
  let holds = 0,
    bones = new Int16Array(count * SHARES).fill(-1),
    shares = new Float32Array(count * SHARES);
  const give = (bone, w) => {
    if (sum[bone] === 0) held[holds++] = bone;
    sum[bone] += w;
  };
  // writes the greatest of the gathered shares, made to add up to one
  function keep(i, bonesOut, sharesOut) {
    while (holds > SHARES) {
      let least = 0;
      for (let n = 1; n < holds; n++) if (sum[held[n]] < sum[held[least]]) least = n;
      sum[held[least]] = 0;
      held[least] = held[--holds];
    }
    let all = 0,
      entry = i * SHARES;
    const end = entry + SHARES;
    for (let n = 0; n < holds; n++) all += sum[held[n]];
    for (let n = 0; n < holds; n++) {
      const bone = held[n],
        w = sum[bone] / all;
      sum[bone] = 0;
      if (w <= LEAST) continue;
      bonesOut[entry] = bone;
      sharesOut[entry++] = w;
    }
    if (entry < end) bonesOut[entry] = -1;
    holds = 0;
  }
  const visit = ({ bone }, d, at) => {
    if (bone === undefined) return;
    const w = Math.exp(-Math.max(0, d) / NEARNESS) + 1e-9;
    if (typeof bone === 'number') return give(bone, w);
    const b = Math.min(bone.length - 2, at | 0),
      t = Math.min(1, at - b);
    if (t < 1) give(bone[b], w * (1 - t));
    if (t > 0) give(bone[b + 1], w * t);
  };
  for (let i = 0; i < count; i++) {
    if (i % TURN === 0) yield;
    plan.field.eachNear(position[i * 3], position[i * 3 + 1], position[i * 3 + 2], visit);
    keep(i, bones, shares);
  }
  const { begin, next } = neighboursOf(index, count),
    given = new Float32Array(count); // what each point takes from its neighbours at a pass, by how far the skin gives there
  for (let i = 0; i < count; i++) {
    const x = position[i * 3],
      y = position[i * 3 + 1],
      z = position[i * 3 + 2];
    let apart = 0;
    for (let k = begin[i]; k < begin[i + 1]; k++) {
      const o = next[k] * 3;
      apart += (position[o] - x) ** 2 + (position[o + 1] - y) ** 2 + (position[o + 2] - z) ** 2;
    }
    apart /= begin[i + 1] - begin[i] || 1;
    given[i] = apart ? Math.min(MOST_GIVEN, (2 * plan.supple(x, y, z) ** 2) / (apart * SPREADS)) : 0;
  }
  let bones2 = new Int16Array(bones.length),
    shares2 = new Float32Array(shares.length);
  for (let pass = 0; pass < SPREADS; pass++) {
    for (let i = 0; i < count; i++) {
      if (i % (TURN * 4) === 0) yield;
      const from = begin[i],
        to = begin[i + 1],
        g = given[i],
        each = g / (to - from),
        own = i * SHARES;
      for (let q = own; q < own + SHARES && bones[q] >= 0; q++) give(bones[q], shares[q] * (1 - g));
      if (g > 0)
        for (let k = from; k < to; k++)
          for (let q = next[k] * SHARES, end = q + SHARES; q < end && bones[q] >= 0; q++) give(bones[q], shares[q] * each);
      keep(i, bones2, shares2);
    }
    [bones, bones2] = [bones2, bones];
    [shares, shares2] = [shares2, shares];
  }
  return { bones, shares };
}

export { SHARES, skinWeights };
