/**
 * The looks the kit's heads are shown and measured in (test/animal-heads.js, test/feline-face.test.js).
 * @module
 */

/** The looks a head can be asked for by name, beside the breeds of the kit. `h`: the height at the withers, metres; `build`: a hoofed one's. */
export const HEADS = {
  cat: { breed: 'cat', h: 0.24, c1: 0xb8a68a, c2: 0x5a4636 }, // as the kit's streets have it
  tabby: { breed: 'cat', h: 0.24, c1: 0x8d7859, c2: 0x2c2218, eye: 0x9a9a48 },
  ginger: { breed: 'cat', h: 0.25, c1: 0xc98a4e, c2: 0x9a5524 },
  silver: { breed: 'cat', h: 0.24, c1: 0xa9a8a4, c2: 0x3c3a3a, eye: 0x9db04a },
  plain: { breed: 'plainCat', h: 0.25, c1: 0x6f7480, c2: 0x5a5f6b, eye: 0xc98a2c },
  black: { breed: 'plainCat', h: 0.24, c1: 0x231f1e, c2: 0x141212, pale: 0, eye: 0xb7a03a },
  patched: { breed: 'patchedCat', h: 0.24, c1: 0x9c8468, c2: 0x40332a },
  tiger: { breed: 'tiger', h: 0.95, c1: 0xc9803a, c2: 0x1c1512 },
  panther: { breed: 'panther', h: 0.68, c1: 0x201d1d, c2: 0x0f0e0e, eye: 0xb9a848 },
  lioness: { breed: 'lioness', h: 0.95, c1: 0xb98f5c, c2: 0x8a6438, eye: 0xb98a34 },
  wolf: { breed: 'wolf', h: 0.75, c1: 0xb2a38c, c2: 0x554c42 },
  cur: { breed: 'streetDog', h: 0.5, c1: 0xc8b090, c2: 0x8a7050 },
  hound: { breed: 'hound', h: 0.6, c1: 0xb47647, c2: 0x35251e, c3: 0xffedd3 },
  fox: { breed: 'redFox', h: 0.37, c1: 0xb86a34, c2: 0x2e2320 },
  arctic: { breed: 'arcticFox', h: 0.3, c1: 0xe6e3da, c2: 0xb9b4a8, eye: 0xb08a40 },
  jackal: { breed: 'jackal', h: 0.42, c1: 0xb08a5c, c2: 0x3a3028 },
  herder: { breed: 'mastiff', h: 0.74, c1: 0x8a7048, c2: 0x3a3024 },
  // the cats' kin, whose heads are made as theirs are
  bear: { breed: 'bear', h: 1.0, c1: 0x5a4030, c2: 0x2a1c14 },
  rat: { breed: 'rat', h: 0.12, c1: 0x6a5a48, c2: 0x2a221a },
  ape: { breed: 'ape', h: 0.9, c1: 0x3a3028, c2: 0x1a1512 },
  boar: { breed: 'boar', h: 0.85, c1: 0x4a3c30, c2: 0x1c1612 },
  cow: { build: 'cow', seed: 3 },
  ox: { build: 'ox', seed: 2 },
  sheep: { build: 'sheep', seed: 1 },
  goat: { build: 'goat', seed: 2 },
  reindeer: { build: 'reindeer', seed: 1 },
  bison: { build: 'bison', seed: 1 },
  camel: { build: 'camel', seed: 1 },
};
