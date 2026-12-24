/**
 * Names that hang on the picture, at things that may stand close to one
 * another. Pure and unit tested.
 */
export type Label = {
  /** The middle of its text and the top of its line, in px. */
  x: number;
  y: number;
  /** Half its text's width. */
  half: number;
};

/** From one name to the next under it. */
export const LINE = 20;
/** The least air between two names on one line. */
const AIR = 12;

/** How far down each has to go to stay clear of all the ones before it: nothing, or as little as it takes. */
export function drops(labels: Label[]): number[] {
  const placed: Label[] = [];
  return labels.map((label) => {
    let { y } = label;
    // The half pixel keeps a sum's rounding from finding the same one again.
    const hits = () => placed.filter((p) => Math.abs(p.x - label.x) < p.half + label.half + AIR && Math.abs(p.y - y) < LINE - 0.5);
    for (let over = hits(); over.length > 0; over = hits()) y = Math.max(...over.map((p) => p.y)) + LINE;
    placed.push({ ...label, y });
    return y - label.y;
  });
}
