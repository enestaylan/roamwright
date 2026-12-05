import { GLBufferAttribute } from 'three';
import { quadIndices } from '../geometry/quad-parts.js';

const rendererIndices = new WeakMap();

/** Shared face indices address whole four-vertex faces from an unindexed input. */
export function checkQuadGeometry(geometry, first, count) {
  if (geometry.index || first !== 0 || count !== geometry.attributes.position.count || count % 4) {
    throw new TypeError('Expected complete four-vertex faces');
  }
}

/** One GPU index pattern shared by a renderer's batches of four-vertex faces. */
export function quadIndexFor(renderer) {
  const existing = rendererIndices.get(renderer);
  if (existing) return existing;
  const sizes = new Map(),
    leases = new WeakMap();
  let attribute = null,
    faces = 0;
  function resize(count) {
    const gl = renderer.getContext();
    if (!attribute) {
      const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
      attribute = new GLBufferAttribute(buffer, gl.UNSIGNED_INT, 1, 4, 0);
    }
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, attribute.buffer);
    gl.bufferData(gl.COPY_WRITE_BUFFER, quadIndices(count), gl.STATIC_DRAW);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
    attribute.count = count * 6;
    faces = count;
  }
  const index = {
    attach(geometry, vertices) {
      const size = 2 ** Math.ceil(Math.log2(Math.max(1, Math.ceil(vertices / 4))));
      if (size > faces) resize(size);
      sizes.set(size, (sizes.get(size) || 0) + 1);
      leases.set(geometry, size);
      geometry.setIndex(attribute);
    },
    release(geometry) {
      const size = leases.get(geometry);
      if (!size) return;
      // Three disposes the index with its geometry unless it is detached first.
      geometry.setIndex(null);
      leases.delete(geometry);
      const count = sizes.get(size) - 1;
      if (count) sizes.set(size, count);
      else sizes.delete(size);
      if (!sizes.size) {
        renderer.getContext().deleteBuffer(attribute.buffer);
        attribute = null;
        faces = 0;
      } else if (!count) {
        const largest = Math.max(...sizes.keys());
        if (largest <= faces / 4) resize(largest);
      }
    },
  };
  rendererIndices.set(renderer, index);
  return index;
}
