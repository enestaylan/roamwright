/**
 * Chains that lash down out of a sky (`createLashingChains`): each a line of huge iron links that snaps down from a point in
 * the clouds to strike a point below, cracks there, and draws back up whipping as it goes, as a god's storm, a spell's bonds or
 * a titan's flail would. All the chains are one instanced mesh of a link; a chain at rest draws nothing. The caller sends each
 * strike (`strike`) and is told when it lands (`onStrike`), to raise its spray, dust or thunder; `update(seconds)` moves them.
 * @module
 */

import * as THREE from 'three';

/** Default size, timing and look of lashing chains. */
export const LASHING_CHAINS_DEFAULTS = Object.freeze({
  chains: 12, // how many may be lashing at once
  links: 48, // links to a chain
  linkLength: 6, // metres: one link, end to end
  drop: 0.55, // seconds a strike takes to reach its point
  hold: 0.35, // seconds it lies cracked there
  rise: 1.6, // seconds it takes to draw back up
  whip: 0.18, // how far the chain swings out of its line as it falls and rises, as a share of its length
  color: 0x121214, // sRGB hex of the iron
  metalness: 0.55,
  roughness: 0.6,
});

/**
 * A point of a lashing chain, written into `out`: `along` (0 at the sky's end, 1 at the tip) of a chain whose tip has come
 * `reach` (0 to 1) of the way from `from` to `to`, its line bowed sideways by `sway` (metres at its middle, along `side`).
 * Pure: a worker or a test can run it.
 * @param {number[]} out - [x, y, z], filled in place.
 * @param {number[]} from - Where the chain hangs from, [x, y, z].
 * @param {number[]} to - Where it strikes, [x, y, z].
 * @param {number} reach - How far its tip has come, 0 to 1.
 * @param {number} sway - Metres its middle is bowed out of the straight line.
 * @param {number[]} side - The unit direction it is bowed in, [x, y, z].
 * @param {number} along - Where on the chain, 0 at its root to 1 at its tip.
 * @returns {number[]} `out`.
 */
export function lashPoint(out, from, to, reach, sway, side, along) {
  const t = along * reach,
    bow = Math.sin(Math.PI * along) * sway;
  for (let k = 0; k < 3; k++) out[k] = from[k] + (to[k] - from[k]) * t + side[k] * bow;
  return out;
}

/**
 * How far a strike's tip has come and how far its line swings, `seconds` after it was sent: down fast with an eased landing,
 * held, then drawn back up more slowly; `reach` is 0 once it has gone. Pure.
 * @param {number} seconds - Since the strike was sent.
 * @param {{ drop: number, hold: number, rise: number }} timing - Seconds of each part.
 * @returns {{ reach: number, swing: number, done: boolean }} `swing` from -1 to 1, the whip's side and share.
 */
export function lashPhase(seconds, { drop, hold, rise }) {
  if (seconds < drop) {
    const s = seconds / drop;
    return { reach: 1 - (1 - s) * (1 - s), swing: Math.sin(s * Math.PI) * 0.8, done: false };
  }
  if (seconds < drop + hold) return { reach: 1, swing: 0, done: false };
  const s = (seconds - drop - hold) / rise;
  if (s >= 1) return { reach: 0, swing: 0, done: true };
  return { reach: 1 - s * s * (3 - 2 * s), swing: -Math.sin(s * Math.PI * 2) * (1 - s), done: false };
}

/**
 * Creates lashing chains. Add its `mesh` to the scene, call `strike` to send one, and `update` every frame.
 *
 * @param {object} [options] - Any of {@link LASHING_CHAINS_DEFAULTS}, and:
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @param {(at: number[]) => void} [options.onStrike] - Called with the struck point when a chain lands.
 * @returns {{ mesh: THREE.InstancedMesh, strike: (from: number[], to: number[], side?: number[]) => boolean,
 *   update: (seconds: number) => void, busy: () => number, dispose: () => void }} `strike` returns false when every chain is
 *   already lashing.
 */
export function createLashingChains(options = {}) {
  const look = { ...LASHING_CHAINS_DEFAULTS, ...options },
    { chains, links, linkLength } = look,
    // an oval link a metre long and of a tenth its width in iron, scaled to its length per instance
    geometry = new THREE.TorusGeometry(0.5, 0.11, 6, 12).scale(1, 0.62, 1),
    material = new THREE.MeshStandardMaterial({ color: look.color, metalness: look.metalness, roughness: look.roughness }),
    mesh = new THREE.InstancedMesh(geometry, material, chains * links);
  mesh.frustumCulled = false; // the chains reach from the clouds to the sea: no one bound would hold them
  mesh.castShadow = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < chains * links; i++) mesh.setMatrixAt(i, zero);
  if (options.parent) options.parent.add(mesh);
  const strikes = Array.from({ length: chains }, () => ({
      on: false,
      landed: false,
      sent: 0,
      from: [0, 0, 0],
      to: [0, 0, 0],
      side: [1, 0, 0],
    })),
    a = [0, 0, 0],
    b = [0, 0, 0],
    m = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    quarter = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
    size = new THREE.Vector3(linkLength, linkLength, linkLength),
    X = new THREE.Vector3(1, 0, 0);
  let now = 0,
    lashing = 0,
    settling = false; // a frame still to write after the last chain went, to clear its links
  function strike(from, to, side = [1, 0, 0]) {
    const slot = strikes.find(s => !s.on);
    if (!slot) return false;
    slot.on = true;
    slot.landed = false;
    slot.sent = now;
    for (let k = 0; k < 3; k++) {
      slot.from[k] = from[k];
      slot.to[k] = to[k];
      slot.side[k] = side[k];
    }
    lashing++;
    return true;
  }
  function update(seconds) {
    now = seconds;
    if (!lashing && !settling) return; // nothing lashing, and the last one's links already cleared
    settling = lashing > 0;
    for (let c = 0; c < chains; c++) {
      const s = strikes[c];
      if (!s.on) continue;
      const phase = lashPhase(now - s.sent, look),
        length = Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2]),
        sway = phase.swing * look.whip * length,
        shown = Math.min(links, Math.ceil((phase.reach * length) / linkLength));
      if (!s.landed && phase.reach >= 1) {
        s.landed = true;
        options.onStrike?.(s.to);
      }
      for (let i = 0; i < links; i++) {
        if (phase.done || i >= shown) {
          mesh.setMatrixAt(c * links + i, zero);
          continue;
        }
        // each link from its own point to the next along the chain, every other one turned a quarter round its length
        lashPoint(a, s.from, s.to, phase.reach, sway, s.side, i / shown);
        lashPoint(b, s.from, s.to, phase.reach, sway, s.side, (i + 1) / shown);
        way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        turn.setFromUnitVectors(X, way);
        if (i % 2) turn.multiply(quarter);
        at.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        mesh.setMatrixAt(c * links + i, m.compose(at, turn, size));
      }
      if (phase.done) {
        s.on = false;
        lashing--;
        settling = true;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh,
    strike,
    update,
    busy: () => lashing,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
