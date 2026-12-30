import { line, verticalFillings, type BoardLayout, type Corner, type Filling, type Lane, type Point } from './wires';

/** How far below its components the wire of a row runs. */
const DROP = 8;
const CORNER = 5;
/** From the last wire of a row to the outside of its component. */
const EDGE = 20;
const LONGEST_PIN_DISTANCE = 13;

type Drawing = { copper: string[]; lanes: Lane[]; fillings: Filling[] };

/** On a small screen, the processor stands above the components instead of beside them. */
const isAbove = ({ processor, pads }: BoardLayout) => pads[0].y > processor.bottom;

/** The wires of a board with many components. There is one lane for each component. */
export const drawFullBoard = (layout: BoardLayout): Drawing => (isAbove(layout) ? drawTrunk(layout) : drawRows(layout));

/** The components in a row share a wire below them, and every row has a pin of its own on the processor. */
function drawRows(layout: BoardLayout): Drawing {
  const { processor, output, pads } = layout;
  const levels = [...new Set(pads.map((pad) => pad.y))];
  const rowEnds = levels.map((level, row) => wayToProcessor(layout, levels, level, row));
  const toRow = ({ x, y }: Point): Corner[] => [
    [x, y],
    [x + DROP, y + DROP],
  ];
  const outputWire = line([
    [processor.right, processor.y],
    [output.x, output.y],
  ]);
  const lanes = pads.map((pad) => ({
    input: line([...toRow(pad), ...rowEnds[levels.indexOf(pad.y)]]),
    output: outputWire,
  }));
  const isFirstInRow = (index: number) => index === 0 || pads[index].y !== pads[index - 1].y;
  const inputs = pads.map((pad, index) => (isFirstInRow(index) ? lanes[index].input : line(toRow(pad))));
  return { copper: [...inputs, outputWire], lanes, fillings: verticalFillings(layout) };
}

/** From the end of a row to its pin. The outer rows turn last, so that no wire crosses another. */
function wayToProcessor({ processor, pads }: BoardLayout, levels: number[], padLevel: number, row: number): Corner[] {
  const count = levels.length;
  const pinDistance = Math.min(LONGEST_PIN_DISTANCE, ((processor.bottom - processor.top) * 0.8) / count);
  const pinOf = (index: number) => processor.y + (index - (count - 1) / 2) * pinDistance;
  const above = levels.filter((level, index) => level + DROP <= pinOf(index)).length;

  const start = Math.max(...pads.map((pad) => pad.x)) + EDGE;
  const room = processor.left - start - 3 * CORNER;
  const turnDistance = Math.min(10, room / Math.max(above, count - above));
  const turnsBefore = row < above ? above - 1 - row : row - above;
  const turn = start + CORNER + turnsBefore * turnDistance;

  const level = padLevel + DROP;
  const pin = pinOf(row);
  const down = Math.sign(pin - level);
  const corner = Math.min(CORNER, Math.abs(pin - level) / 2);
  return [
    [turn - corner, level],
    [turn, level + down * corner],
    [turn, pin - down * corner],
    [turn + corner, pin],
    [processor.left, pin],
  ];
}

/** One wire runs down between two columns. The details open under the chosen component, where the output is. */
function drawTrunk({ processor, output, pads }: BoardLayout): Drawing {
  const trunk = processor.x;
  const branch = ({ x, y }: Point): Corner[] => [
    [x, y],
    [trunk + Math.sign(x - trunk) * CORNER, y],
    [trunk, y - CORNER],
  ];
  const lanes = pads.map((pad) => ({
    input: line([...branch(pad), [trunk, processor.bottom]]),
    output: line([
      [trunk, processor.bottom],
      [trunk, output.y],
    ]),
  }));
  const lowest = Math.max(...pads.map((pad) => pad.y));
  const wholeTrunk = line([
    [trunk, processor.bottom],
    [trunk, lowest - CORNER],
  ]);
  return { copper: [wholeTrunk, ...pads.map((pad) => line(branch(pad)))], lanes, fillings: [] };
}
