/**
 * A body wrenched out of its shape by a power running through it (a sorcery, a curse): the arms swell and lengthen into
 * misshapen limbs, one more than the other, their muscles heaving, and the trunk hunches and writhes, the chest rolling one
 * way as the hips roll the other, like a snake on hot stones. An actor's `warp` (0 to 1) eases towards its `warpTo`, which a
 * scene sets; at 0 the body is its own again. A look's `knobs` ({ count, colour }) also pushes knobs of bone out along the
 * warped arms, under the skin or the sleeve (colour: what covers the arm there).
 *
 * ```js
 * const victim = Object.assign(actor, { warp: 0, warpTo: 1 }); // how far it is to go, 0 to 1
 * warpFigure(victim, dt, seconds); // each frame, after its pose
 * ```
 *
 * @level part
 * @need a body twisted by magic, its arms swollen out of shape
 * @module
 */
import * as THREE from 'three';

/**
 * How a warped body moves at a full warp: how fast it comes on and goes (`rate`, a second), how far the chest hunches forward
 * (`hunch`, radians) and writhes (`writhe`: roll, turn and pitch, radians, at their `pace` in radians a second), how far the hips
 * roll against it (`hips`); and each arm's upper and fore bones' swell across and length (`armR`, `armL`: [[across, along]
 * upper, [across, along] fore]), heaving by `heave` of the swell at `heavePace`. The trunk broadens by `broad`.
 */
const WARP = {
  rate: 0.9,
  hunch: 0.34,
  writhe: [0.2, 0.3, 0.09],
  pace: [2.3, 1.7, 3.1],
  hips: 0.12,
  armR: [
    [0.6, 0.26],
    [0.3, 0.1],
  ],
  armL: [
    [0.32, 0.12],
    [0.16, 0.05],
  ],
  heave: 0.16,
  heavePace: 6.5,
  broad: 0.12,
};
const SPENT = 0.002; // a warp this small has passed: the body is put back as it was built
const ROUND = 6.283; // about once round, radians: a figure's seed turns its knobs and its writhing by so much at most

/**
 * The knobs of bone a look's `knobs` pushes out along the arms as they warp: spread from `from` to `to` of each bone's length
 * (the upper arm's share of a side's `count` is `upper`; the left arm, warped less, has `left` of the right's), each `size` of
 * the limb's round (the limb's round taken as `round` of its bone's length: upper, fore), lying `sink` of the round out from the
 * bone at the warp's start, so it is under the skin, and `out` more at a full warp, pushing it out. Below a warp of `show` they
 * are not drawn.
 */
const KNOBS = { from: 0.15, to: 0.9, upper: 0.55, left: 0.6, size: 0.42, round: [0.17, 0.15], sink: 0.72, out: 0.5, show: 0.03 };
const knobMaterials = new Map(); // one material for each colour of knob
const UNIT_KNOB = new THREE.IcosahedronGeometry(1, 1); // a polyhedron is built non-indexed already

// The knobs along one bone, `length` long, as one mesh: `n` of them, turned round the bone in a draw of their own.
function knobMesh(n, length, round, colour, seed) {
  const unit = UNIT_KNOB.attributes,
    count = unit.position.count,
    position = new Float32Array(n * count * 3),
    normal = new Float32Array(n * count * 3),
    matrix = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    radius = round * length;
  for (let i = 0; i < n; i++) {
    const t = KNOBS.from + ((KNOBS.to - KNOBS.from) * (i + 0.5)) / n,
      angle = seed * ROUND + i * 2.4, // the golden turn, so no two knobs line up
      size = radius * KNOBS.size * (0.75 + 0.5 * ((i * 0.618 + seed) % 1));
    matrix.compose(
      v.set(Math.cos(angle) * radius, -t * length, Math.sin(angle) * radius),
      new THREE.Quaternion(),
      new THREE.Vector3(size, size * 1.5, size),
    );
    for (let j = 0; j < count; j++) {
      v.fromBufferAttribute(unit.position, j)
        .applyMatrix4(matrix)
        .toArray(position, (i * count + j) * 3);
      v.fromBufferAttribute(unit.normal, j).toArray(normal, (i * count + j) * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (!knobMaterials.has(colour)) knobMaterials.set(colour, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.85 }));
  const mesh = new THREE.Mesh(geometry, knobMaterials.get(colour));
  mesh.castShadow = true;
  mesh.visible = false;
  return mesh;
}

// Grows the knobs of an actor whose look asks for them, once, on the bones of its arms: [mesh, ...] or null.
function growKnobs(a) {
  const want = a.def?.look?.knobs;
  if (!want) return null;
  const meshes = [];
  for (const [arm, fore, hand, share] of [
    [a.armR, a.foreR, a.handR, 1],
    [a.armL, a.foreL, a.handL, KNOBS.left],
  ]) {
    if (!arm || !fore) continue;
    const n = Math.max(1, Math.round(want.count * share)),
      upper = Math.round(n * KNOBS.upper),
      armLength = -fore.position.y || 0.3,
      foreLength = -(hand?.position.y ?? 0) || armLength * 0.85;
    for (const [bone, k, length, round] of [
      [arm, upper, armLength, KNOBS.round[0]],
      [fore, n - upper, foreLength, KNOBS.round[1]],
    ]) {
      if (k <= 0) continue;
      const mesh = knobMesh(k, length, round, want.colour ?? 0xc9bfb2, (a.seed + meshes.length * 0.37) % 1);
      bone.add(mesh);
      meshes.push(mesh);
    }
  }
  return meshes;
}

// Swells a limb's bone across and along by its share of the warp, heaving.
function swell(bone, [across, along], k, heave) {
  const wide = 1 + across * k * heave;
  bone.scale.set(wide, 1 + along * k, wide);
}

/**
 * Grows the knobs a look asks for now, hidden, on a body that has its arm bones, once: a scene calls it as it prepares its
 * cast, so the knobs' geometry is uploaded and their pipeline built behind its curtain and not in the frame the warp first
 * shows them (a phone held an 811 ms frame there). A body without them, or one warped already, is left alone.
 * @param {object} a - The actor, as `warpFigure` has it.
 * @returns {boolean} Whether knobs were grown now.
 */
function growWarpKnobs(a) {
  if (a.knobs !== undefined || !a.def?.look?.knobs || !a.armR || !a.foreR) return false;
  a.knobs = growKnobs(a);
  return true;
}

/**
 * Warps a posed body (after its arms, chest and head are placed for the frame): eases `a.warp` towards `a.warpTo`, then
 * hunches and writhes the chest against the hips and swells the arms, pushing out the knobs of bone its look asks for
 * (`def.look.knobs`: { count: knobs along each arm, colour: what covers the arm }, grown on the arm bones the first time it
 * warps; KNOBS). An actor never warped is left alone.
 * @param {object} a - The actor (figure-pose.js figureActor): `warp`, `warpTo`, `seed`, `def.look`, and its `chest`, `head`,
 *   `pelvis`, `armL`/`armR`, `foreL`/`foreR`, `handL`/`handR` bones.
 * @param {number} dt - Seconds since the last frame.
 * @param {number} t - The page's clock, in seconds.
 */
function warpFigure(a, dt, t) {
  if (!a.warp && !a.warpTo) return;
  a.warp += (a.warpTo - a.warp) * Math.min(1, dt * WARP.rate);
  if (a.warpTo === 0 && a.warp < SPENT) {
    a.warp = 0;
    for (const bone of [a.armL, a.armR, a.foreL, a.foreR]) if (bone) bone.scale.set(1, 1, 1);
    if (a.knobs) for (const mesh of a.knobs) mesh.visible = false;
    return;
  }
  if (a.knobs === undefined) a.knobs = growKnobs(a);
  const k = a.warp,
    shift = a.seed * ROUND,
    { chest, pelvis, head } = a;
  if (chest) {
    chest.rotation.z += k * WARP.writhe[0] * Math.sin(t * WARP.pace[0] + shift);
    chest.rotation.y += k * WARP.writhe[1] * Math.sin(t * WARP.pace[1] + shift * 0.7);
    chest.rotation.x += k * (WARP.hunch + WARP.writhe[2] * Math.sin(t * WARP.pace[2] + shift * 1.3));
    const broad = 1 + WARP.broad * k;
    chest.scale.x *= broad;
    if (head) head.scale.x /= broad; // the head keeps its own size on the broader chest
  }
  if (pelvis) pelvis.rotation.z -= k * WARP.hips * Math.sin(t * WARP.pace[0] + shift);
  const heave = 1 + WARP.heave * Math.sin(t * WARP.heavePace + shift);
  if (a.armR) swell(a.armR, WARP.armR[0], k, heave);
  if (a.foreR) swell(a.foreR, WARP.armR[1], k, heave);
  const heaveL = 1 + WARP.heave * Math.sin(t * WARP.heavePace * 0.8 + shift + 2);
  if (a.armL) swell(a.armL, WARP.armL[0], k, heaveL);
  if (a.foreL) swell(a.foreL, WARP.armL[1], k, heaveL);
  if (a.knobs)
    for (const mesh of a.knobs) {
      const out = KNOBS.sink + KNOBS.out * k * heave;
      mesh.visible = k > KNOBS.show;
      mesh.scale.set(out, 1, out);
    }
}

export { growWarpKnobs, KNOBS, WARP, warpFigure };
