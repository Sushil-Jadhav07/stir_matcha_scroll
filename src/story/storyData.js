// Editorial demo captions (not verified sourcing or ingredient claims). `focus` is the horizontal focal point kept in view while a panel is narrow.
export const CHAPTERS = Object.freeze([
  { id: 'grown', name: 'Grown', image: '01-grown.webp', focus: 0.47, eyebrow: 'The leaf', title: 'It starts with a little green.', body: 'Fresh leaves, and the beginning of a daily ritual.', alt: 'A hand picking a young tea leaf on terraced green fields' },
  { id: 'whisked', name: 'Whisked', image: '02-whisked.webp', focus: 0.62, eyebrow: 'The whisk', title: 'A little care changes everything.', body: 'Whisked into a smooth, foamy green moment.', alt: 'A bamboo whisk making foamy matcha in a speckled ceramic bowl' },
  { id: 'blended', name: 'Blended', image: '03-blended.webp', focus: 0.49, eyebrow: 'The blend', title: 'Two textures. One good mood.', body: 'Creamy milk meets matcha in a swirl worth slowing down for.', alt: 'Milk pouring into matcha and swirling' },
  { id: 'yours', name: 'Yours', image: '04-yours.webp', focus: 0.5, eyebrow: 'Your moment', title: 'Made for your kind of pause.', body: 'Choose your flavour and make the next sip yours.', alt: 'An iced matcha latte in an open STIR Cloud Glass on a stone' },
]);

export const INITIAL_CHAPTER = 1;

/** Desktop column shares: the active panel takes 50, the other three keep their order of 16 / 16 / 18. */
export function columnsFor(active) {
  const rest = [16, 16, 18];
  return CHAPTERS.map((_, i) => (i === active ? 50 : rest.shift()));
}
