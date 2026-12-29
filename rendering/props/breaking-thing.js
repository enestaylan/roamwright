/**
 * A standing thing of stone that comes down: it leans, breaks across where it is weak, its pieces turn over as they fall, strike, go to
 * blocks and rubble by size, and what lies bears what comes after it. It heaps up and stays. How long that takes is its height's doing
 * (motion/physics/topple.js, motion/physics/broken-fall.js); the stones are the one maker's (geometry/stones/stones.js).
 *
 * The meshes given are cut across once, the first time it goes; until then nothing is made. The frame's step allocates nothing but when
 * a piece breaks up.
 *
 * ```js
 * const tower = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3).translate(0, 6, 0).toNonIndexed(), material);
 * scene.add(tower);
 * const fall = createBreakingThing({ meshes: [tower], parent: scene, ground: groundAt, material });
 * fall.go({ way: [0, 1] });
 * fall.step(dt); // each frame, false once it lies
 * ```
 *
 * @level whole
 * @need a tower, a statue or a wall that breaks and comes down in pieces
 * @module
 */
import * as THREE from 'three';
import { brokenSize } from '../../geometry/stones/broken-rock.js';
import { cutMesh } from '../../geometry/meshes/cut-mesh.js';
import { keepArrays } from '../../geometry/meshes/geometry-view.js';
import { stoneShape } from '../../geometry/stones/stones.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { BrokenFall } from '../../motion/physics/broken-fall.js';
import { toppling } from '../../motion/physics/topple.js';

/**
 * Defaults of `createBreakingThing`'s `look`: how many blocks and stones it can go to at most (`stones`), the smallest and the largest
 * across (`least`, `most`, metres; the largest is cut down to the piece it comes from); the share of a piece's bulk they fill
 * (`fills`: the rest was hollow, or is dust); what kind of stone they are (`made`, geometry/stones/stones.js: 'block' for masonry, 'broken'
 * for what was carved of one stone); the speed at which a piece that strikes goes to them (`strength`, metres a second); and how far it
 * leans before it breaks across (`breaks`, radians).
 */
export const BREAKING = { stones: 120, least: 0.18, most: 1.1, fills: 0.4, made: 'block', strength: 5, breaks: 0.3 };
const LAGS = 0.35, // how much slower than its foot the top of a thing turns once it is broken across
  SPALLS = 4, // stones that fly out of each break
  SPREADS = 0.22, // of the speed a piece strikes with, what its stones go outward with
  ROUGH_CUT = 0.18, // how far a break across is out of level, radians or so
  PLUG = 0.45, // the depth of the rough end put into a break, for half its breadth,
  IN_BREAK = [0.97, 1.2], // and how far out it goes in a round break and in a square one, for half their breadth: never past the skin
  SHAPE = [1, 0.64, 0.76], // a stone's sizes for its length (geometry/stones/stone-body.js)
  SETTLES = 1 / 30, // seconds a step, and
  SETTLES_IN = 12; // seconds at most, as one is laid down that fell before anybody looked
const _matrix = new THREE.Matrix4(),
  _own4 = new THREE.Matrix4(),
  _normals = new THREE.Matrix3(),
  _turn = new THREE.Quaternion(),
  _own = new THREE.Quaternion(),
  _colour = new THREE.Color(),
  _at = new THREE.Vector3(),
  _size = new THREE.Vector3(),
  _axis = new THREE.Vector3(),
  _arm = new THREE.Vector3(),
  _spin = new THREE.Vector3();

// How far a stone's outermost corner is from its upright axis.
function breadthOf(stone) {
  const { array } = stone.attributes.position;
  let far = 0;
  for (let i = 0; i < array.length; i += 3) far = Math.max(far, Math.hypot(array[i], array[i + 2]));
  return far;
}

// What the meshes' corners carry, in the frame of `parent`, as cutMesh takes it: only what all of them have, read as plain numbers
// whatever a mesh keeps them in.
function cornersOf(meshes, parent) {
  parent.updateWorldMatrix(true, false);
  const names = Object.keys(meshes[0].geometry.attributes).filter(name => meshes.every(({ geometry }) => geometry.attributes[name])),
    from = _matrix.copy(parent.matrixWorld).invert(),
    all = meshes.reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.attributes.position).count, 0),
    corners = {};
  for (const name of names) {
    const size = meshes[0].geometry.attributes[name].itemSize,
      array = new Float32Array(all * size);
    let to = 0;
    for (const mesh of meshes) {
      const { index, attributes } = mesh.geometry,
        numbers = attributes[name],
        first = to;
      for (let i = 0; i < (index ?? numbers).count; i++)
        for (let k = 0; k < size; k++) array[to++] = numbers.getComponent(index ? index.getX(i) : i, k);
      if (name !== 'position' && name !== 'normal') continue;
      mesh.updateWorldMatrix(true, false);
      const part = new THREE.BufferAttribute(array.subarray(first, to), size);
      _own4.multiplyMatrices(from, mesh.matrixWorld);
      if (name === 'position') part.applyMatrix4(_own4);
      else part.applyNormalMatrix(_normals.getNormalMatrix(_own4));
    }
    corners[name] = { array, size };
  }
  return corners;
}

class BreakingThing {
  constructor({ meshes, stands, parent, ground, material, weak, stays, foot, reach, colours, seed, look, struck }) {
    Object.assign(this, { meshes, stands, parent, ground, material, weak, stays, foot, reach, colours, struck });
    for (const mesh of meshes) keepArrays(mesh);
    this.look = { ...BREAKING, ...look };
    this.seed = seed;
    this.phase = 'stands';
    this.pieces = null;
    this.broken = []; // which pieces have struck hard enough to go to stones, until the step is over
    this.fall = null;
  }

  /** Cuts it across and makes its stones, once. */
  make() {
    const random = mulberry32(this.seed),
      corners = cornersOf(this.meshes, this.parent),
      box = new THREE.Box3().setFromArray(corners.position.array),
      height = box.max.y - box.min.y;
    this.foot ??= [(box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2];
    this.top = box.max.y;
    const planes = this.weak.map(share => {
      const a = ROUGH_CUT * (random() - 0.5) * 2,
        b = ROUGH_CUT * (random() - 0.5) * 2,
        long = Math.hypot(a, 1, b),
        up = [a / long, 1 / long, b / long];
      return [...up, up[0] * this.foot[0] + up[1] * (box.min.y + share * height) + up[2] * this.foot[2]];
    });
    this.group = new THREE.Group();
    this.group.visible = false;
    this.pieces = cutMesh(corners, planes).map((cut, i) => this.pieceOf(cut, i));
    if (this.stays) this.foot = [this.foot[0], box.min.y + this.weak[0] * height, this.foot[2]];
    this.bulk = this.pieces.reduce((sum, piece) => sum + piece.bulk, 0);
    const { stones, made } = this.look;
    this.stones = [0, 1].map(i => {
      const mesh = new THREE.InstancedMesh(stoneShape(made, { seed: this.seed + i, family: 1 }), this.material, Math.ceil(stones / 2));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false; // they leave the bounds they began in
      const colour = new THREE.Color();
      for (let k = 0; k < mesh.count; k++) mesh.setColorAt(k, colour.setHex(this.colours[Math.floor(random() * this.colours.length)]));
      this.group.add(mesh);
      return mesh;
    });
    this.fall = new BrokenFall(this.pieces.length + stones, { struck: (piece, speed) => this.strikes(piece, speed) });
    this.parent.add(this.group);
    this.height = height;
  }

  /**
   * One piece as it is drawn: the skin that was cut, and rough stone in its breaks.
   * @param {ReturnType<typeof cutMesh>[number]} cut What `cutMesh` gave.
   * @param {number} which Which it is, from the lowest.
   * @returns {{ mesh: THREE.Mesh, middle: number[], half: number[], bulk: number }}
   */
  pieceOf({ corners, low, high, ends }, which) {
    const middle = low.map((v, k) => (v + high[k]) / 2),
      half = low.map((v, k) => Math.max(0.02, (high[k] - v) / 2)),
      geometry = new THREE.BufferGeometry();
    for (const [name, { array, size }] of Object.entries(corners)) geometry.setAttribute(name, new THREE.BufferAttribute(array, size));
    geometry.translate(-middle[0], -middle[1], -middle[2]);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, this.meshes[0].material);
    mesh.castShadow = mesh.receiveShadow = true;
    ends.forEach((end, endIndex) => {
      if (!end) return;
      const rough = stoneShape(this.look.made, {
          seed: this.seed + 7 * which + endIndex,
          family: 1,
          form: { skin: 24, breaks: 9 },
        }).clone(),
        plug = new THREE.Mesh(rough, this.material),
        { color } = rough.attributes,
        inside = _colour.setHex(this.colours[(which + endIndex) % this.colours.length]);
      for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * inside.r, color.getY(i) * inside.g, color.getZ(i) * inside.b);
      // as broad as goes into the break, and thinner than broad
      const wide = (end.high[0] - end.low[0]) / 2,
        deep = (end.high[2] - end.low[2]) / 2,
        within = lerp(...IN_BREAK, clamp((end.square - Math.SQRT1_2) / (1 - Math.SQRT1_2), 0, 1)) / breadthOf(rough);
      plug.scale.set(wide * within, (PLUG * Math.min(wide, deep)) / SHAPE[1], deep * within);
      plug.position.set((end.low[0] + end.high[0]) / 2, (end.low[1] + end.high[1]) / 2, (end.low[2] + end.high[2]) / 2);
      plug.position.sub(_at.fromArray(middle));
      plug.castShadow = plug.receiveShadow = true;
      mesh.add(plug);
    });
    this.group.add(mesh);
    return { mesh, middle, half, bulk: 8 * half[0] * half[1] * half[2] };
  }

  go({ way = [0, 1], from = 0.04, push = 0, lift = 0, quiet = false } = {}) {
    if (!this.pieces) this.make();
    const long = Math.hypot(way[0], way[1]) || 1;
    this.way = [way[0] / long, way[1] / long];
    this.lift = lift;
    this.quiet = quiet;
    this.random = mulberry32(this.seed + 1);
    this.lean = from;
    this.turns = push;
    this.phase = 'leans';
    this.broken.length = 0;
    const { foot, height, ground } = this;
    this.fall.begin({
      x: foot[0] + 0.45 * height * this.way[0],
      z: foot[2] + 0.45 * height * this.way[1],
      reach: this.reach ?? height,
      ground,
    });
    for (const object of this.stands) object.visible = false;
    for (const { mesh } of this.pieces) mesh.visible = true;
    this.showBreaks(false);
    for (const mesh of this.stones) mesh.count = 0;
    this.group.visible = true;
    this.placeLeaning();
  }

  step(dt) {
    if (this.phase === 'leans') {
      this.turns += toppling(this.top - this.foot[1], this.lean) * dt;
      this.lean += this.turns * dt;
      if (this.lean >= this.look.breaks) this.breaks();
      else this.placeLeaning();
      return true;
    }
    if (this.phase !== 'falls') return false;
    const moves = this.fall.step(dt);
    for (const piece of this.broken) this.goesToStones(piece);
    this.broken.length = 0;
    this.draw();
    if (!moves && !this.fall.moving) this.phase = 'lies';
    return this.phase === 'falls';
  }

  // About its foot, whole: the turn of a post that goes over.
  readLean() {
    _axis.set(this.way[1], 0, -this.way[0]);
    _turn.setFromAxisAngle(_axis, this.lean);
  }

  placeLeaning() {
    this.readLean();
    this.pieces.forEach(({ mesh, middle }, i) => {
      mesh.position.fromArray(middle);
      mesh.quaternion.identity();
      if (this.stays && i === 0) return;
      _at.fromArray(this.foot);
      mesh.position.sub(_at).applyQuaternion(_turn).add(_at);
      mesh.quaternion.copy(_turn);
    });
  }

  // The rough stone in the breaks: none is to be seen while the thing is whole.
  showBreaks(seen) {
    for (const { mesh } of this.pieces) for (const rough of mesh.children) rough.visible = seen;
  }

  // Broken across: each piece goes on by itself with the speed its height gave it, the top slower to turn than the foot.
  breaks() {
    this.placeLeaning();
    this.showBreaks(true);
    this.phase = 'falls';
    const loose = this.stays ? 1 : 0;
    for (let i = loose; i < this.pieces.length; i++) {
      const { mesh, half } = this.pieces[i],
        turns = this.turns * (1 - (LAGS * (i - loose)) / this.pieces.length);
      _arm.copy(mesh.position).sub(_at.fromArray(this.foot));
      _spin.copy(_axis).multiplyScalar(this.turns);
      _arm.crossVectors(_spin, _arm);
      _arm.y += this.lift;
      this.fall.add({
        at: mesh.position.toArray(),
        half,
        turn: mesh.quaternion.toArray(),
        speed: _arm.toArray(),
        spin: _axis.toArray().map(v => v * turns),
      });
    }
    for (let i = 1; i < this.pieces.length; i++) this.spall(i);
    if (!this.stays) this.goesToStones(0); // the foot has borne it all on one edge, and is crushed
    this.draw();
  }

  /**
   * A few stones out of the break under a piece.
   * @param {number} piece Which.
   */
  spall(piece) {
    const { mesh, half } = this.pieces[piece],
      { random } = this;
    for (let n = 0; n < SPALLS; n++) {
      const a = 2 * Math.PI * random(),
        size = lerp(this.look.least, 0.5 * this.look.most, random() ** 2);
      _at
        .set(Math.cos(a) * half[0], -half[1], Math.sin(a) * half[2])
        .applyQuaternion(mesh.quaternion)
        .add(mesh.position);
      this.stone(_at, size, [1.5 * Math.cos(a), random(), 1.5 * Math.sin(a)]);
    }
  }

  /**
   * One stone more, turned as chance has it.
   * @param {THREE.Vector3} at Its middle.
   * @param {number} size Metres long.
   * @param {number[]} speed Metres a second.
   */
  stone(at, size, speed) {
    const { random } = this,
      n = this.fall.count - this.pieces.length + (this.stays ? 1 : 0),
      mesh = this.stones[n % 2];
    if (n >= this.look.stones) return;
    _own.set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    this.fall.add({
      at: at.toArray(),
      half: SHAPE.map(v => 0.5 * v * size),
      turn: _own.toArray(),
      speed,
      spin: [0, 0, 0].map(() => 5 * (random() - 0.5)),
    });
    mesh.count = Math.max(mesh.count, (n >> 1) + 1);
  }

  /**
   * Something struck the ground.
   * @param {number} piece Which of the fall's.
   * @param {number} speed Metres a second.
   */
  strikes(piece, speed) {
    const { fall, look } = this,
      own = piece + (this.stays ? 1 : 0),
      whole = own < this.pieces.length,
      j = 3 * piece;
    if (whole && speed > look.strength && !this.broken.includes(piece)) this.broken.push(piece);
    if (this.quiet || !this.struck) return;
    this.struck({ x: fall.at[j], y: fall.at[j + 1], z: fall.at[j + 2], speed, bulk: fall.weight[piece], whole });
  }

  /**
   * A piece that struck too hard goes to stones where it is: those above still come down, those below go outward.
   * @param {number} piece Which of the fall's.
   */
  goesToStones(piece) {
    const { fall, look, random } = this,
      own = piece + (this.stays ? 1 : 0),
      { half, bulk, mesh } = this.pieces[own],
      j = 3 * piece,
      count = Math.max(4, Math.floor((look.stones * bulk) / this.bulk) - SPALLS),
      most = Math.max(look.least * 1.5, Math.min(look.most, 1.4 * Math.min(...half))),
      sizes = Array.from({ length: count }, () => brokenSize(random, look.least, most)),
      filled = sizes.reduce((sum, size) => sum + size ** 3 * SHAPE[1] * SHAPE[2], 0),
      grown = clamp(Math.cbrt((look.fills * bulk) / filled), 0.8, 2.2),
      fast = Math.hypot(fall.speed[j], fall.speed[j + 1], fall.speed[j + 2]);
    fall.drop(piece);
    mesh.visible = false;
    _turn.fromArray(fall.turn, 4 * piece);
    const speed = [0, 0, 0];
    for (const size of sizes.sort((a, b) => b - a)) {
      const long = size * grown;
      _arm.fromArray(half.map(v => Math.max(0, v - 0.35 * long) * (2 * random() - 1))).applyQuaternion(_turn);
      const out = SPREADS * (2 + fast) * random();
      speed[0] = 0.7 * fall.speed[j] + (out * _arm.x) / (Math.hypot(_arm.x, _arm.z) || 1);
      speed[1] = Math.min(0, 0.8 * fall.speed[j + 1]) - 1.5 * Math.max(0, _arm.y) * random();
      speed[2] = 0.7 * fall.speed[j + 2] + (out * _arm.z) / (Math.hypot(_arm.x, _arm.z) || 1);
      this.stone(_at.fromArray(fall.at, j).add(_arm), long, speed);
    }
  }

  draw() {
    const { fall } = this,
      loose = this.stays ? 1 : 0,
      whole = this.pieces.length - loose;
    for (let i = 0; i < fall.count; i++) {
      if (i < whole) {
        const { mesh } = this.pieces[i + loose];
        mesh.position.fromArray(fall.at, 3 * i);
        mesh.quaternion.fromArray(fall.turn, 4 * i);
        continue;
      }
      const n = i - whole;
      _size.setScalar(2 * fall.half[3 * i]);
      _matrix.compose(_at.fromArray(fall.at, 3 * i), _turn.fromArray(fall.turn, 4 * i), _size);
      this.stones[n % 2].setMatrixAt(n >> 1, _matrix);
    }
    for (const mesh of this.stones) mesh.instanceMatrix.needsUpdate = true;
  }

  carry(point) {
    if (this.phase === 'stands') return true;
    const { mesh, middle } = this.pieces.at(-1);
    point.sub(_at.fromArray(middle)).applyQuaternion(mesh.quaternion).add(mesh.position);
    return mesh.visible;
  }

  reset() {
    this.phase = 'stands';
    for (const object of this.stands) object.visible = true;
    if (this.group) this.group.visible = false;
  }

  dispose() {
    if (!this.group) return;
    this.group.removeFromParent();
    this.group.traverse(node => node.geometry?.dispose());
    for (const mesh of this.stones) mesh.dispose();
    this.pieces = this.group = this.fall = null;
  }
}

/**
 * Makes ready to bring down a thing of stone.
 * @param {object} options
 * @param {THREE.Mesh[]} options.meshes What is cut to pieces, as they stand in the world: one drawn before this is made has to have been
 *   told to keep its corners (geometry/meshes/geometry-view.js `keepArrays`).
 * @param {THREE.Object3D[]} [options.stands=options.meshes] What is hidden while the pieces are shown: the meshes, or what holds them.
 * @param {THREE.Object3D} options.parent Whose children the pieces become: they fall down its y.
 * @param {(x: number, z: number) => number} options.ground The height of what the pieces come down on, in that frame.
 * @param {THREE.Material} options.material What the stones and the breaks are drawn with: it reads vertex colours and instance colours.
 * @param {number[]} [options.weak=[0.36, 0.68]] Where it breaks across, as shares of its height, from the lowest.
 * @param {boolean} [options.stays=false] Whether what is under the lowest of those stays standing.
 * @param {number[]} [options.foot] Where it turns about as it goes over: the middle of its foot.
 * @param {number} [options.reach] Metres to each side in which it heaps: its height.
 * @param {number[]} [options.colours=[0x8d8a82]] Colours drawn at random for the stones.
 * @param {number} [options.seed=1] Seed of its breaks and stones.
 * @param {Partial<typeof BREAKING>} [options.look] Overrides of `BREAKING`.
 * @param {(blow: { x: number, y: number, z: number, speed: number, bulk: number, whole: boolean }) => void} [options.struck] Told as a
 *   piece or a stone strikes, for dust and sound: where, at how many metres a second, how many cubic metres, and whether it was a piece.
 * @returns {{ ready: () => void, go: (how?: { way?: number[], from?: number, push?: number, lift?: number }) => void, step: (dt: number) => boolean,
 *   settle: (how?: object) => void, carry: (point: THREE.Vector3) => boolean, reset: () => void, phase: () => string,
 *   dispose: () => void }} `ready` cuts it beforehand, some tens of milliseconds that the first `go` else takes; `go` lets it lean toward `way` (x, z),
 *   `from` radians out of balance, sent over at `push` radians a second and thrown up at `lift` metres a second as it breaks; `step`
 *   moves it on and answers whether it still moves; `settle` lays it down as it would come to lie; `carry` moves a point that stood on
 *   its top, given as it was in the parent's frame, to where that is now, and answers false once the top has gone to stones; `reset`
 *   stands it up again; `phase`
 *   is 'stands', 'leans', 'falls' or 'lies'.
 */
export function createBreakingThing({
  meshes,
  stands = meshes,
  parent,
  ground,
  material,
  weak = [0.36, 0.68],
  stays = false,
  foot,
  reach,
  colours = [0x8d8a82],
  seed = 1,
  look = {},
  struck = null,
}) {
  const thing = new BreakingThing({ meshes, stands, parent, ground, material, weak, stays, foot, reach, colours, seed, look, struck });
  return {
    ready() {
      if (!thing.pieces) thing.make();
    },
    go: how => thing.go(how),
    step: dt => thing.step(dt),
    settle(how) {
      thing.go({ ...how, quiet: true });
      for (let t = 0; t < SETTLES_IN && thing.step(SETTLES); t += SETTLES);
    },
    carry: point => thing.carry(point),
    reset: () => thing.reset(),
    phase: () => thing.phase,
    dispose: () => thing.dispose(),
  };
}
