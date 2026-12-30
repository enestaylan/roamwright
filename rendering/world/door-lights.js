/**
 * The doors one can go in by, told by light: a warm glow along the case of the leaves that open and on the ground before it, and one pillar of light for each building at its main door, which is seen
 * from afar and from the air. Close by both are faint, so that the door is a door. A building with no light on it is not entered.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createDoorLights } from 'roamwright/rendering/world/door-lights.js';
 *
 * const lights = createDoorLights({
 *   parent: new THREE.Group(),
 *   camera: new THREE.PerspectiveCamera(),
 *   doors: [{ x: 4, y: 0, z: 8, nx: 0, nz: 1, wide: 1.8, high: 2.3, isMain: true }],
 * });
 * lights.update(1 / 60, { night: 0 }); // each frame
 * ```
 *
 * @level part
 * @need doors one can enter by, told from the others by light
 * @module
 */
import * as THREE from 'three';
import { createWaypointBeacons } from '../marks/waypoint-beacons.js';

/** How they look unless a world says otherwise: colours are linear, over 1 for light. */
export const DOOR_LIGHTS = Object.freeze({
  color: Object.freeze([1, 0.66, 0.3]), // of the door's glow, as lamplight,
  strength: 1, //   how strong that is,
  close: 0.08, // keep the frames and handles legible as one steps through
  fill: null, // share left on the leaf at close range, the same as the frame unless given
  near: Object.freeze([6, 30]), // metres over which it rises from that share to full strength
  far: Object.freeze([260, 420]), // and over which it is gone
  pillar: Object.freeze([0.45, 0.8, 1.6]), // of the pillar, or null for none: a clear blue
  pillarHeight: 22, // metres it stands at the least
});

/** How the pillars stand: slim and soft, gone beside whoever comes to them, where the door's own glow tells it, and few at once near the eye. For `createWaypointBeacons`. */
export const DOOR_PILLARS = Object.freeze({
  footRadius: 0.48,
  topRadius: 0.35,
  fades: Object.freeze({ near: [16, 48], foot: [14, 44], edge: 1, far: [60, 420], farLeft: 1, strength: 1.3, night: 0.45, gone: [1500, 3000], aloft: [400, 900] }), // prettier-ignore
  crowding: Object.freeze({ shortHeight: 7, shortReach: [45, 260], reach: 260, most: 5, apart: 0.06, fadeSeconds: 0.6 }),
});

const REACH = 1.3, // metres the glow goes past the door's case, and out over the ground
  OFF = 0.3, // metres before the middle of the wall the glow hangs
  LAID = 0.05, // and over the ground
  BEFORE = 3.2, // metres of ground that are lit before a door
  PULL = 0.004, // of its distance that it is drawn towards the eye, before the door's own handles and mouldings
  BREATH = 0.9, // radians a second of its slow breathing
  OPEN = Object.freeze({ from: 0.9, to: 9, step: 0.6, over: 0.8 }), // metres before a door at which its pillar looks for the open sky, and over the ground that still count as open
  SETTLES = 160; // metres from the eye within which it does, as the houses there are standing by then

const VERTEX = /* glsl */ `
attribute vec3 aDoor;
attribute vec4 aSize; // the way out, x and z; its width and its height
varying vec2 vAt, vHalf;
varying float vLaid, vFar;
void main() {
  vec3 way = vec3(aSize.x, 0.0, aSize.y), along = vec3(-aSize.y, 0.0, aSize.x);
  vLaid = position.z;
  vHalf = vec2(aSize.z * 0.5, aSize.w);
  vec3 w;
  if (vLaid > 0.5) { // on the ground before it
    vAt = vec2(position.x * (vHalf.x + ${REACH.toFixed(2)}), position.y * ${BEFORE.toFixed(2)});
    w = aDoor + along * vAt.x + way * (vAt.y + ${OFF.toFixed(2)}) + vec3(0.0, ${LAID.toFixed(2)}, 0.0);
  } else {
    vAt = vec2(position.x * (vHalf.x + ${REACH.toFixed(2)}), position.y * (vHalf.y + ${REACH.toFixed(2)}));
    w = aDoor + along * vAt.x + way * ${OFF.toFixed(2)} + vec3(0.0, vAt.y, 0.0);
  }
  vec4 seen = viewMatrix * vec4(w, 1.0);
  vFar = length(seen.xyz);
  seen.xyz *= 1.0 - ${PULL} - 0.03 / max(vFar, 1.0);
  gl_Position = projectionMatrix * seen;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform float strength, closeGlow, fill, night, breath;
uniform vec4 spans; // near, near, far, far
varying vec2 vAt, vHalf;
varying float vLaid, vFar;
void main() {
  float distant = smoothstep(spans.x, spans.y, vFar), light;
  float glow = mix(closeGlow, 1.0, distant);
  if (vLaid > 0.5) {
    float beside = max(0.0, abs(vAt.x) - vHalf.x * 0.8) / ${REACH.toFixed(2)}, out_ = vAt.y / ${BEFORE.toFixed(2)};
    light = 0.5 * exp(-3.5 * beside * beside) * (1.0 - out_) * (1.0 - out_) * (1.0 - smoothstep(0.75, 1.0, beside));
  } else {
    vec2 out2 = vec2(abs(vAt.x) - vHalf.x, vAt.y - vHalf.y);
    float past = max(out2.x, out2.y), // metres past the case, under 0 within it
      halo = length(max(out2, 0.0)),
      line = exp(-past * past / 0.0049), // no pow: of a number under 0, as within the case, it is undefined, and lit the whole pane
      within = past < 0.0 ? 0.38 * exp(18.0 * past) : 0.0, // the pane keeps its own colour, the light lies along its case
      round_ = past >= 0.0 ? 0.38 * exp(-8.0 * halo) * (1.0 - smoothstep(0.6, 1.0, halo / ${REACH.toFixed(2)})) : 0.0;
    // Fade the inner edge first so the glass stays clear on approach.
    light = within * mix(fill, 1.0, distant) + round_ + 0.52 * line;
  }
  light *= strength * breath * glow * (1.0 - smoothstep(spans.z, spans.w, vFar));
  // by day a light that is only added is lost on a sunlit wall: there it covers some of what is under it too
  gl_FragColor = vec4(color * light * mix(1.5, 0.62, night), clamp(light * mix(0.62, 0.15, night), 0.0, 0.85));
}`;

function glowOf(doors, { color, strength, close, fill, near, far }) {
  const quad = new THREE.InstancedBufferGeometry();
  // the sheet at the door, and that on the ground
  quad.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0, -1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1]), 3),
  );
  quad.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  quad.setAttribute('aDoor', new THREE.InstancedBufferAttribute(new Float32Array(doors.flatMap(({ x, y, z }) => [x, y, z])), 3));
  quad.setAttribute(
    'aSize',
    new THREE.InstancedBufferAttribute(new Float32Array(doors.flatMap(({ nx, nz, wide, high }) => [nx, nz, wide, high])), 4),
  );
  quad.instanceCount = doors.length;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      color: { value: new THREE.Color(...color) },
      strength: { value: strength },
      closeGlow: { value: close },
      fill: { value: fill ?? close },
      night: { value: 0 },
      breath: { value: 1 },
      spans: { value: new THREE.Vector4(...near, ...far) },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending, // light added, and what is under it dimmed by its alpha
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(quad, material);
  mesh.name = 'door lights';
  mesh.frustumCulled = false; // they stand all over a world
  mesh.renderOrder = 17;
  return mesh;
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {THREE.Camera} o.camera
 * @param {{ x: number, y: number, z: number, nx: number, nz: number, wide: number, high: number, isMain?: boolean }[]} o.doors In the world: the middle of each at its sill, the way out of the house,
 *   its size, and whether it is the one of its building with the pillar.
 * @param {(x: number, z: number) => number} [o.topAt] The height of whatever stands at a point, for the pillars to rise over it.
 * @param {(x: number, z: number) => number} [o.groundAt] The ground's.
 * @param {Partial<typeof DOOR_LIGHTS>} [o.look] At the near end of `near`, `fill` is the fraction of the glow left across the leaf. Zero lights only the case and paving there.
 * @returns {{ update: (seconds: number, now: { night?: number, isShown?: boolean }) => void, dispose: () => void }} `night` is 0 by day and 1 by night; not shown, as to one who is indoors,
 *   there is no light at all.
 */
export function createDoorLights({ parent, camera, doors, topAt = () => 0, groundAt = () => 0, look = {} }) {
  const how = { ...DOOR_LIGHTS, ...look },
    glow = glowOf(doors, how),
    { uniforms } = glow.material,
    time = { value: 0 },
    group = new THREE.Group(),
    beacons = createWaypointBeacons({
      ...{ camera, ground: groundAt, time, night: uniforms.night, defaultHeight: how.pillarHeight, ...DOOR_PILLARS },
      async heightProbe(x, y, z, radius) {
        let top = topAt(x, z);
        for (let i = 0; i < 12; i++) top = Math.max(top, topAt(x + Math.cos(i * 0.524) * radius, z + Math.sin(i * 0.524) * radius));
        return top;
      },
    }),
    pillars = how.pillar === null ? [] : doors.filter(({ isMain }) => isMain).map(({ x, y, z, nx, nz }) => {
      const pillar = beacons.beacon(new THREE.Color(...how.pillar));
      pillar.position.set(x + nx * 0.9, y, z + nz * 0.9);
      return pillar;
    }); // prettier-ignore
  // A pillar under a porch would run through its roof: once the house stands it goes out to the first open sky before the door.
  const mains = doors.filter(({ isMain }) => isMain),
    waiting = new Set(pillars.keys());
  const settle = () => {
    for (const i of waiting) {
      const { x, y, z, nx, nz } = mains[i];
      if (Math.hypot(camera.position.x - x, camera.position.z - z) > SETTLES || topAt(x - nx * 0.6, z - nz * 0.6) < y + 2) continue;
      waiting.delete(i);
      for (let d = OPEN.from; d <= OPEN.to; d += OPEN.step) {
        const at = [x + nx * d, z + nz * d],
          foot = groundAt(...at);
        if (topAt(...at) > foot + OPEN.over) continue;
        pillars[i].position.set(at[0], Math.min(y, foot), at[1]);
        break;
      }
      return; // one a time, as each reads the ground some fifteen times
    }
  };
  let sinceSettled = 0;
  group.name = 'doors one can enter';
  group.add(glow, ...pillars);
  parent.add(group);
  return {
    update(seconds, { night = 0, isShown = true }) {
      group.visible = isShown;
      time.value += seconds;
      uniforms.night.value = night;
      uniforms.breath.value = 1 + 0.12 * Math.sin(time.value * BREATH);
      if ((sinceSettled += seconds) > 0.25 && waiting.size > 0) {
        sinceSettled = 0;
        settle();
      }
      if (isShown) beacons.updateBeacons(seconds);
    },
    dispose() {
      group.removeFromParent();
      glow.geometry.dispose();
      glow.material.dispose();
      for (const pillar of pillars) beacons.release(pillar);
      for (const { geometry, material } of pillars.slice(0, 1)) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
