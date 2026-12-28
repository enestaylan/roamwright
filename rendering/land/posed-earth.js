/**
 * Forms of heaped earth that a rising water takes: ramps, a road's bank, ridges, each laid once from its rows and set for any level of the water, with the
 * decks filed from them. A form is settled into the land as the water nears and dives into it at the water's edge (geometry/land/earth-drowning.js).
 *
 * ```js
 * import { MeshBasicMaterial, Group } from 'three';
 * import { rampRows } from 'roamwright/geometry/land/earth-rows.js';
 * import { createPosedEarth } from 'roamwright/rendering/land/posed-earth.js';
 *
 * const ground = x => Math.max(0, 8 - x * 0.2), group = new Group(), earth = createPosedEarth(ground);
 * earth.take('ramp', [rampRows({ from: [0, 0], to: [40, 0], wide: [8, 14], level: [8.2, 0], ground })], () => [0.5, 0.4, 0.3]);
 * earth.mesh({ ramp: new MeshBasicMaterial({ vertexColors: true }) }, group);
 * earth.at(3); // the water stands three metres high
 * ```
 *
 * @level part
 * @need a flood that comes up over ramps and banks, a causeway a tide covers
 * @module
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';
import { drowning } from '../../geometry/land/earth-drowning.js';
import { earthRowArrays, layPosedRows } from '../../geometry/land/earth-forms.js';
import { EARTH_FORM } from '../../geometry/land/earth-rows.js';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';
import { stillMesh } from '../../geometry/meshes/still-mesh.js';

const REACH = 6, // metres of ground over the water within which a form settles into the land
  CLEAR = 0.7; // how high over the ground the water's edge holds a thin corner up: over the error of the ground's coarser meshes

const taken = (p, ground) => ground - p[1] >= EARTH_FORM.sink - 1e-4;

/**
 * @param {(x: number, z: number) => number} ground The land's ground, decks left out.
 * @returns {{ take: Function, mesh: Function, ridges: Function, at: Function }}
 */
export function createPosedEarth(ground) {
  const forms = [],
    banks = [],
    filed = [];

  // What a deck's place is read from: the ground under each end, which of its corners were laid under it, and the lowest of it.
  function file(links) {
    for (const link of links) {
      const lows = link.lows ?? link.ends.map(end => end.map(p => ground(p[0], p[2])));
      filed.push({
        ...link,
        lows,
        sunk: link.ends.map((end, e) => end.map((p, k) => taken(p, lows[e][k]))),
        lowest: Math.min(...lows.flat()),
      });
    }
  }

  function poseForms(level) {
    for (const { drownings, laid, positions, normals } of forms) {
      let moved = false;
      for (const rows of drownings) {
        rows.at(level);
        moved ||= rows.changed;
      }
      if (!moved) continue; // the water is out of its reach, as it was
      laid.pose();
      positions.needsUpdate = normals.needsUpdate = true;
    }
  }

  function poseBanks(level) {
    for (const { strips, drownings, position } of banks) {
      let [corner, moved] = [0, false];
      for (let s = 0; s < strips.length; s++) {
        drownings[s].at(level);
        const { changed } = drownings[s];
        moved ||= changed;
        for (const row of strips[s])
          if (changed)
            for (const p of row) position.array[corner++ * 3 + 1] = p[1]; // its corners lie as earthRowArrays laid them
          else corner += row.length;
      }
      if (moved) position.needsUpdate = true;
    }
  }

  function poseDecks() {
    for (const { deck, ends, lows, span, sunk, lowest } of filed) {
      const under = ends.some((end, e) => end.some((p, k) => !sunk[e][k] && taken(p, lows[e][k])));
      if (under) {
        deck.y = lowest - EARTH_FORM.drown.deep - 1; // off it: the ground under the water is walked
        continue;
      }
      const [from, to] = ends.map(end => end.reduce((sum, p) => sum + p[1], 0) / end.length);
      deck.y = (from + to) / 2;
      deck.k = (to - from) / span;
    }
  }

  return {
    /**
     * Lays a form of a colour of its own at each corner.
     * @param {string} name For its material.
     * @param {number[][][][]} strips Its rows.
     * @param {(x: number, y: number, z: number, across: number) => number[]} tone
     * @param {object} [water] What `drowning` is told besides.
     */
    take(name, strips, tone, water = {}) {
      const drownings = strips.map(rows => drowning(rows, { ground, reach: REACH, clear: CLEAR, ...water }));
      forms.push({ name, laid: layPosedRows(strips, tone, ground), drownings });
    },
    /**
     * Makes the meshes of the forms taken so far.
     * @param {Object<string, object>} materials By a form's name.
     * @param {object} parent
     * @returns {object[]} The meshes.
     */
    mesh(materials, parent) {
      return forms.map(form => {
        const { position, normal, color } = form.laid.parts,
          faces = new BufferGeometry();
        form.positions = new BufferAttribute(position, 3).setUsage(DynamicDrawUsage);
        form.normals = new BufferAttribute(normal, 3, true).setUsage(DynamicDrawUsage);
        faces.setAttribute('position', form.positions);
        faces.setAttribute('normal', form.normals);
        faces.setAttribute('color', new BufferAttribute(color, 3, true).onUpload(releaseArray));
        faces.computeBoundingSphere();
        faces.boundingSphere.radius += EARTH_FORM.drown.deep; // a pose only lowers a corner
        const mesh = stillMesh(faces, materials[form.name]);
        parent.add(mesh);
        return mesh;
      });
    },
    /**
     * Lays ridges as one mesh in the land's own ground: under the water each ends at its shore. Their normals stay as built, for what is lowered is under the
     * ground.
     * @param {number[][][][]} strips
     * @param {(arrays: object) => object} meshOf Makes the mesh from `earthRowArrays`' arrays.
     * @param {object} [options]
     * @param {number} [options.grain] Metres to a repeat of the ground's texture.
     * @param {{ deck: object, ends: number[][][], span: number }[]} [options.links] What `fileRidgeDecks` gave.
     * @returns {object} The mesh.
     */
    ridges(strips, meshOf, { grain = 9, links = [] } = {}) {
      const mesh = meshOf(earthRowArrays(strips, { grain })),
        position = mesh.geometry.getAttribute('position');
      position.setUsage(DynamicDrawUsage).onUpload(() => {}); // kept: a pose writes the heights again
      mesh.geometry.boundingSphere.radius += EARTH_FORM.drown.deep;
      banks.push({ strips, position, drownings: strips.map(rows => drowning(rows, { ground, reach: REACH, clear: 0 })) });
      file(links);
      return mesh;
    },
    /**
     * Sets them all for a water at `level`. Nothing is made: it may run every frame.
     * @param {number} level
     */
    at(level) {
      poseForms(level);
      poseBanks(level);
      poseDecks();
    },
  };
}
