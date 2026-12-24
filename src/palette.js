// In hue order, including all nine original photo-derived accents.
export const palette = [
  '#ff405f', '#ff7629', '#ffbf18', '#ffeb36',
  '#deff42', '#79dc26', '#00c889', '#20edbc',
  '#08cde8', '#389bff', '#253fff', '#5e4bec',
  '#8541ff', '#bd54f9', '#ff49b2', '#ff85a1',
];

// Keep the photo's preferred color when possible. On repeats, advance
// around the wheel by a coprime stride so even similar photos get variety.
export function colorDeck(deck, preferred) {
  const frames = {};
  const used = new Set();
  let previous;
  for (const { image } of deck) {
    if (used.size === palette.length) used.clear();
    let index = Math.max(0, palette.indexOf(preferred[image]));
    while (used.has(index) || index === previous) index = (index + 5) % palette.length;
    frames[image] = palette[index];
    used.add(index);
    previous = index;
  }
  return frames;
}
