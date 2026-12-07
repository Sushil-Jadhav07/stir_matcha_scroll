// ONE colour map for everything that identifies the selected flavour in the Mixing Desk: the flavour pill, the third-channel
// recess (strip), the pour stream, the base liquid in the glass and the saved recipe all read from here.
//   fruit  : the third ingredient (liquid + strip + stream)
//   ink    : text colour on a selected pill filled with `fruit`
export const FLAVOUR_COLORS = Object.freeze({
  classic: { fruit: '#eee3ca', ink: '#143f26' }, // neutral cream; the third channel is disabled for Classic
  strawberry: { fruit: '#d9697d', ink: '#2f0d16' },
  mango: { fruit: '#e8ad34', ink: '#143f26' },
  vanilla: { fruit: '#dfcba1', ink: '#143f26' },
  blueberry: { fruit: '#78548a', ink: '#fbf1dd' },
});

export const fruitHex = (flavourId) => (FLAVOUR_COLORS[flavourId] ?? FLAVOUR_COLORS.classic).fruit;
export const hexToRgb01 = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
