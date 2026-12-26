/**
 * Build, sample and refine regular terrain grids in local X/Z coordinates. Heights follow the triangles used to render the surface.
 *
 * ```js
 * const land = createHeightfieldMesh({
 *   size: 400,
 *   heightAt: (x, z) => 6 * Math.sin(x / 40) * Math.cos(z / 50),
 *   colorAt: (x, y, z, up, out) => out.set(up > 0.9 ? 0x6b7f4b : 0x7c7970), // grass where it is level, rock where it is steep
 * });
 * scene.add(land);
 * ```
 *
 * @level place
 * @need ground from a function that gives its height
 * @module
 */
import * as THREE from 'three';

/**
 * A square of rolling ground: a regular grid lifted by a height function and painted per vertex, lit and taking shadows.
 * @param {object} options
 * @param {number} [options.size=400] - Side of the square in metres, centred on the origin.
 * @param {number} [options.segs=160] - Grid cells along each side.
 * @param {(x: number, z: number) => number} options.heightAt - Ground height at a local X/Z.
 * @param {(x: number, y: number, z: number, upness: number, out: THREE.Color) => void} options.colorAt - Paints a vertex into
 *   `out` from its place and the Y of its normal (1 on the flat, less on a slope).
 * @param {number} [options.roughness=0.95] - The standard material's roughness.
 * @param {THREE.Material} [options.material] - What it is drawn with instead, reading the colours in its vertices.
 * @param {number[][]} [options.lines] - `[xs, zs]`, where its lines run instead of evenly over a square, each rising: a coast surveyed closely where it
 *   is seen, whose sea floor runs out to the horizon in one last cell. {@link heightfieldSampler} reads even grids alone.
 * @param {Object<string, (x: number, z: number, y: number) => number>} [options.marks] - More of what its material reads at each vertex, one number to an
 *   attribute of that name.
 * @returns {THREE.Mesh} The ground, with vertex colours and `receiveShadow` set; sample it with {@link heightfieldSampler}.
 */
export function createHeightfieldMesh({
  size = 400,
  segs = 160,
  heightAt,
  colorAt,
  roughness = 0.95,
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness }),
  lines: [xs, zs] = [],
  marks = {},
}) {
  const geo = new THREE.PlaneGeometry(size, size, xs ? xs.length - 1 : segs, zs ? zs.length - 1 : segs).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  if (xs) for (let i = 0; i < pos.count; i++) pos.setXYZ(i, xs[i % xs.length], 0, zs[Math.floor(i / xs.length)]);
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorAt(pos.getX(i), pos.getY(i), pos.getZ(i), norm.getY(i), tint);
    tint.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  for (const [name, markAt] of Object.entries(marks)) {
    const told = Float32Array.from({ length: pos.count }, (_, i) => markAt(pos.getX(i), pos.getZ(i), pos.getY(i)));
    geo.setAttribute(name, new THREE.BufferAttribute(told, 1));
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Interpolate height on the same triangle that the renderer draws.
 * @param {import('three').PlaneGeometry} geometry - Regular X/Z grid whose first vertex has the smallest X and Z.
 * @param {(x: number, z: number) => number} [outside] - Fallback height beyond the grid.
 * @returns {(x: number, z: number) => (number | undefined)} A sampler in local geometry coordinates. Outside the grid it returns the fallback height, or undefined.
 */
export function heightfieldSampler(geometry, outside) {
  const { widthSegments: columns, heightSegments: rows } = geometry.parameters;
  const positions = geometry.getAttribute('position');
  const x0 = positions.getX(0);
  const z0 = positions.getZ(0);
  const width = positions.getX(columns) - x0;
  const depth = positions.getZ(rows * (columns + 1)) - z0;
  if (!(width > 0 && depth > 0)) throw new RangeError('Expected a regular heightfield in the X/Z plane');
  return (x, z) => {
    const gridX = ((x - x0) / width) * columns;
    const gridZ = ((z - z0) / depth) * rows;
    if (gridX < 0 || gridZ < 0 || gridX > columns || gridZ > rows) return outside?.(x, z);
    const col = Math.min(Math.floor(gridX), columns - 1);
    const row = Math.min(Math.floor(gridZ), rows - 1);
    const columnFraction = gridX - col,
      rowFraction = gridZ - row;
    const cornerIndex = row * (columns + 1) + col;
    const farLeft = positions.getY(cornerIndex + columns + 1);
    const nearRight = positions.getY(cornerIndex + 1);
    if (columnFraction + rowFraction <= 1) {
      const nearLeft = positions.getY(cornerIndex);
      return nearLeft + (nearRight - nearLeft) * columnFraction + (farLeft - nearLeft) * rowFraction;
    }
    const farRight = positions.getY(cornerIndex + columns + 2);
    return farRight + (farLeft - farRight) * (1 - columnFraction) + (nearRight - farRight) * (1 - rowFraction);
  };
}

/**
 * Replace a square of regular cells by a finer patch. The caller builds its mesh, materials and attributes with the supplied height
 * function and returns its geometry. Call during construction.
 *
 * @param {object} base The field that is refined.
 * @param {object} o
 * @param {number} o.x The middle of the patch, metres; it is moved to the nearest place where its edges meet the cells'.
 * @param {number} o.z
 * @param {number} o.cells How many of the field's cells it is wide.
 * @param {number} o.subdivisions Pieces a cell is cut into along each side.
 * @param {Function} o.createPatch Builds the finer mesh and gives its geometry.
 */
export function refineHeightfield(base, { x, z, cells, subdivisions, height, createPatch }) {
  const { widthSegments: columns, heightSegments: rows } = base.parameters;
  if (
    !(
      Number.isInteger(cells) &&
      cells > 0 &&
      cells <= Math.min(columns, rows) &&
      Number.isInteger(subdivisions) &&
      subdivisions >= 2 &&
      Number.isFinite(x) &&
      Number.isFinite(z)
    )
  ) {
    throw new RangeError('Invalid heightfield patch dimensions or position');
  }
  if (!base.index || base.index.count !== rows * columns * 6) throw new TypeError('Expected an indexed PlaneGeometry');
  const positions = base.getAttribute('position');
  const x0 = positions.getX(0),
    z0 = positions.getZ(0);
  const dx = (positions.getX(columns) - x0) / columns;
  const dz = (positions.getZ(rows * (columns + 1)) - z0) / rows;
  const col = Math.round((x - x0) / dx - cells / 2);
  const row = Math.round((z - z0) / dz - cells / 2);
  if (col < 0 || row < 0 || col + cells > columns || row + cells > rows) {
    throw new RangeError('Heightfield patch extends past the base grid');
  }
  const coarse = heightfieldSampler(base, height);
  const cx = x0 + (col + cells / 2) * dx,
    cz = z0 + (row + cells / 2) * dz;
  const width = cells * dx,
    depth = cells * dz;
  const patch = createPatch({
    x: cx,
    z: cz,
    width,
    depth,
    segments: cells * subdivisions,
    height(px, pz) {
      const weight = Math.min((width / 2 - Math.abs(px - cx)) / dx, (depth / 2 - Math.abs(pz - cz)) / dz);
      if (weight >= 1) return height(px, pz);
      const edge = coarse(px, pz);
      return weight <= 0 ? edge : edge + (height(px, pz) - edge) * weight;
    },
  });
  const sample = heightfieldSampler(patch, coarse);
  // Keep the base vertex and index layout for other disjoint patches and external attributes.
  for (let patchRow = row; patchRow < row + cells; patchRow++) {
    const start = (patchRow * columns + col) * 6;
    base.index.array.fill(0, start, start + cells * 6);
  }
  base.index.needsUpdate = true;
  return sample;
}
