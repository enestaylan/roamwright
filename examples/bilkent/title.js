/** The title of Bilkent's campus: the founder's statue on its square, the students about it and the faculties, late in the afternoon. @module */

/** The square at the end of an autumn day, taken from the world itself (`node scripts/world-pictures.mjs examples/bilkent`), for `openTitle`. */
export const TITLE = {
  name: 'Bilkent University',
  icon: 'tree',
  over: 'The main campus, Ankara',
  sub: 'The founder’s square and the faculties on their hill',
  light: 'night',
  theme: { accent: '#ffd49a' },
  // he and the statue stand in both, under the words
  picture: {
    src: './title.webp',
    from: { eye: [-26.5, 2, 15.7], look: [-24.7, 3.1, 25.7], hour: 17, fov: 42 },
    tall: { src: './title-tall.webp', from: { eye: [-26.9, 1.7, 15.7], look: [-29.2, 4.6, 25], hour: 17, fov: 62 } },
  },
  // the colours of that evening until the picture has come
  look: {
    // the least that the words need over the sky; the square and who stands on it keep their light
    '--tt-veil': 'radial-gradient(ellipse 46% 40% at 50% 44%, rgba(16, 18, 40, 0.46), rgba(16, 18, 40, 0.1) 74%, transparent 100%)',
    '--tt-ground': 'linear-gradient(#7d86b4 0%, #b9a3bd 38%, #dcbcb6 62%, #6d5a5c 72%, #3c3338 100%)',
  },
  backdrop: false,
};
