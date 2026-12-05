import * as THREE from 'three';
import { sstep } from '../math/scalar.js';

// Soft contact shadows on horizontal receivers. Supply the height of the receiving
// surface in mesh-local coordinates. One quad per contact, in one draw.
export class ContactShadows {
  constructor({ capacity, opacity = 0.4, lift = 0.015 }) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('capacity must be a positive integer');
    this.capacity = capacity;
    this.count = 0;
    this.contacts = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', quad.getAttribute('position'));
    geometry.setIndex(quad.index);
    geometry.setAttribute('contact', this.contacts);
    geometry.setAttribute('intensity', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage));
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -6,
      uniforms: { opacityScale: { value: opacity }, lift: { value: lift } },
      vertexShader: `
        attribute vec4 contact;
        attribute float intensity;
        uniform float lift;
        varying vec2 offset;
        varying float weight;
        void main() {
          offset = position.xz;
          weight = intensity;
          vec3 contactPosition = contact.xyz + vec3(position.x * contact.w, lift, position.z * contact.w);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(contactPosition, 1.0);
        }`,
      fragmentShader: `
        uniform float opacityScale;
        varying vec2 offset;
        varying float weight;
        void main() {
          float fall = 1.0 - smoothstep(0.0, 1.0, length(offset));
          gl_FragColor = vec4(0.0, 0.0, 0.0, opacityScale * weight * fall * fall);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.count = 0;
  }

  add(x, y, z, radius, intensity = 1) {
    if (this.count >= this.capacity) return false;
    this.contacts.setXYZW(this.count, x, y, z, radius);
    this.mesh.geometry.attributes.intensity.setX(this.count, intensity);
    this.count++;
    return true;
  }

  end() {
    const geometry = this.mesh.geometry;
    geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.updateRange(this.contacts);
    this.updateRange(geometry.attributes.intensity);
  }

  updateRange(attribute) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, this.count * attribute.itemSize);
    attribute.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/**
 * Create a distance-culled and smoothly faded contact-shadow collector for feet, hooves, paws and
 * supine bodies, backed by a single {@link ContactShadows} draw call.
 *
 * @param {object} [options]
 * @param {THREE.Object3D | null} [options.scene=null] - Optional scene or group receiving the shadow mesh.
 * @param {number} [options.capacity=512] - Maximum contact quads per frame.
 * @param {number} [options.opacity=0.42] - Peak contact darkening opacity.
 * @param {number} [options.lift=0.03] - Vertical offset above the receiver surface in metres.
 * @param {number} [options.reach=42] - Distance in metres beyond which contacts are omitted.
 * @param {number} [options.fadeFrom=0.7] - Fraction of `reach` where distance fade begins.
 * @param {number} [options.renderOrder=2] - Three.js `renderOrder` for the contact shadow mesh.
 * @param {number | null} [options.layer=1] - Render layer index assigned to the mesh (`null` leaves default layer 0).
 * @param {string} [options.name='Foot shade'] - Scene-graph name for the contact shadow mesh.
 * @returns {{
 *   add: (x: number, y: number, z: number, size: number, distanceSquared: number, intensityScale?: number) => void,
 *   begin: () => void,
 *   end: () => void,
 *   batch: ContactShadows,
 *   mesh: THREE.Mesh,
 *   dispose: () => void,
 * }}
 */
export function createFootShadows({
  scene = null,
  capacity = 512,
  opacity = 0.42,
  lift = 0.03,
  reach = 42,
  fadeFrom = 0.7,
  renderOrder = 2,
  layer = 1,
  name = 'Foot shade',
} = {}) {
  const batch = new ContactShadows({ capacity, opacity, lift });
  batch.mesh.name = name;
  batch.mesh.renderOrder = renderOrder;
  if (layer !== null) batch.mesh.layers.set(layer);
  if (scene) scene.add(batch.mesh);
  const reachSq = reach * reach;
  const fadeStart = reach * fadeFrom;
  return {
    add(x, y, z, size, distanceSquared, intensityScale = 1) {
      if (distanceSquared >= reachSq) return;
      const strength = (1 - sstep(fadeStart, reach, Math.sqrt(distanceSquared))) * intensityScale;
      batch.add(x, y, z, size * 0.5, strength);
    },
    begin: () => batch.begin(),
    end: () => batch.end(),
    batch,
    mesh: batch.mesh,
    dispose: () => batch.dispose(),
  };
}
