/** The title of Bilkent's campus: the founder's statue on its square, the students about it and the faculties, as the sun goes down. @module */

/** The square at the end of an autumn day, taken from the world itself (`node scripts/title-pictures.mjs examples/bilkent`), for `openTitle`. */
export const TITLE = {
  name: 'Bilkent University',
  icon: 'tree',
  over: 'The main campus, Ankara',
  sub: 'The founder’s square and the faculties on their hill',
  light: 'night',
  theme: { accent: '#ffd49a' },
  picture: { src: './title.webp', from: { eye: [-22.5, 1.5, 14.5], look: [-25.4, 6.3, 32], hour: 17.45 } },
  // the colours of that evening until the picture has come
  look: { '--tt-ground': 'linear-gradient(#7d86b4 0%, #b9a3bd 38%, #dcbcb6 62%, #6d5a5c 72%, #3c3338 100%)' },
  backdrop: false,
};
