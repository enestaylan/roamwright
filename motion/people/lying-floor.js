/**
 * What somebody who lies has under and beside their arms: the ground, or the floor, deck or bed they lie on, and on it what stands
 * about their shoulders. A low stone is a floor an arm lies over; a high one, or a wall, is an edge it stays before.
 *
 * @level part
 * @module
 */
import { Vector3 } from 'three';
import { offTop, topsWithin } from '../../geometry/props/furniture-tops.js';

const REACH = 1, // figure units from the middle of the shoulders within which a top counts: an arm and what it goes round,
  LOWEST = 0.05, // metres over their floor from which it is one,
  OVER = 0.45, // figure units over it up to which an arm at rest lies on it, and not before it,
  HIGHEST = 0.8, // and how far over it a top may begin for an arm to meet it at all
  LOOKS_AGAIN = 0.4, // seconds after which what stands there is looked up again,
  MOVED = 0.05; // or metres the shoulders go

const _middle = new Vector3(),
  _about = { x: 0, z: 0, reach: 0, low: 0, high: 0 },
  _from = { x: 0, z: 0, far: 0 },
  _off = { x: 0, z: 0, far: 0 };

/** The floor under who lies: one kept for each of them. */
export class LyingFloor {
  constructor() {
    this.tops = [];
    this.next = 0; // seconds until they are looked up again
    this.x = this.z = NaN;
    this.y = 0; // the height they lie at, metres
    this.over = 0; // up to which an arm lies on a top
    this.ground = null; // the ground's height, where it is that they lie on
    /** @type {(x: number, z: number) => number} The height an arm rests at there. */
    this.at = (x, z) => this.height(x, z);
  }

  /**
   * Finds what is about their shoulders this frame.
   * @param {object} a The figure, posed.
   * @param {number} dt Seconds.
   * @param {?object[]} tops The tops of the place (geometry/props/furniture-tops.js), or none.
   * @param {?(x: number, z: number) => number} ground The ground they lie on; null on a floor of its own height.
   */
  find(a, dt, tops, ground) {
    const size = a.group.scale.y;
    this.ground = ground;
    this.y = a.y;
    this.over = a.y + OVER * size;
    if (!tops?.length) {
      this.tops.length = 0;
      return;
    }
    _middle.setFromMatrixPosition(a.armL.parent.matrixWorld);
    this.next -= dt;
    if (this.next > 0 && Math.hypot(_middle.x - this.x, _middle.z - this.z) < MOVED) return;
    this.next = LOOKS_AGAIN;
    this.x = _middle.x;
    this.z = _middle.z;
    _about.x = this.x;
    _about.z = this.z;
    _about.reach = REACH * size;
    _about.low = a.y + LOWEST;
    _about.high = a.y + HIGHEST * size;
    topsWithin(tops, _about, this.tops);
  }

  /**
   * The floor under a spot: the ground, or the highest of the low tops that lie over it.
   * @param {number} x Metres in the world.
   * @param {number} z
   * @returns {number} Metres in the world.
   */
  height(x, z) {
    let high = this.ground ? this.ground(x, z) : this.y;
    for (let i = 0; i < this.tops.length; i++) {
      const it = this.tops[i];
      if (it.top > high && it.top <= this.over && offTop(it, x, z, _off).far < 0) high = it.top;
    }
    return high;
  }

  /**
   * Brings a point of an arm out before what stands too high to lie on, toward the shoulder.
   * @param {Vector3} p Moved.
   * @param {number} thick How far it stays off, metres.
   * @param {Vector3} shoulder One that is in the thing itself says nothing of the way out.
   * @returns {boolean} Whether it was in something.
   */
  holdBefore(p, thick, shoulder) {
    let held = false;
    for (let i = 0; i < this.tops.length; i++) {
      const it = this.tops[i];
      if (it.top <= this.over || p.y > it.top + thick || p.y < it.under - thick) continue;
      if (offTop(it, p.x, p.z, _off).far >= thick || offTop(it, shoulder.x, shoulder.z, _from).far <= 0) continue;
      const deep = thick - (_from.far + (p.x - shoulder.x) * _from.x + (p.z - shoulder.z) * _from.z);
      if (deep <= 0) continue;
      p.x += _from.x * deep;
      p.z += _from.z * deep;
      held = true;
    }
    return held;
  }
}
