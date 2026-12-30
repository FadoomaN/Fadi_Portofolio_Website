/** Narrower pictures would turn blurred when they fill a card. */
const NARROWEST_TO_FILL = 320;

/** How far from a perfect square a picture may be and still count as one. */
const SQUARE_MARGIN = 0.1;

/** Small and square pictures are mostly icons and logos. A card shows them whole instead of cropping them. */
export function showsWhole(width: number, height: number) {
  const isSmall = width < NARROWEST_TO_FILL;
  const isSquare = Math.abs(width / height - 1) <= SQUARE_MARGIN;
  return isSmall || isSquare;
}
