'use client';

import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import {
  moveFrame,
  resizeFrame,
  scaleOf,
  stageOf,
  type Adjustment,
  type Corner,
  type Point,
  type Size,
} from './crop-geometry';

const CORNERS: Corner[] = ['top left', 'top right', 'bottom left', 'bottom right'];
const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -0.01, y: 0 },
  ArrowRight: { x: 0.01, y: 0 },
  ArrowUp: { x: 0, y: -0.01 },
  ArrowDown: { x: 0, y: 0.01 },
};

type Grip = 'picture' | 'frame' | Corner;
type Props = {
  src: string;
  image: RefObject<HTMLImageElement | null>;
  /** The size of the picture, once it has loaded. */
  picture: Size | null;
  adjustment: Adjustment;
  shape: number | null;
  onLoaded: (picture: Size) => void;
  onFailed: () => void;
  onAdjust: (changes: Partial<Adjustment>) => void;
};

const percent = (part: number) => `${part * 100}%`;

/** The picture with the frame over it. Everything is moved with a pointer or with the arrow keys. */
export default function CropStage({ src, image, picture, adjustment, shape, onLoaded, onFailed, onAdjust }: Props) {
  const area = useRef<HTMLDivElement>(null);
  /** Where a drag began. Every step is counted from there, so that nothing is lost at the edges. */
  const drag = useRef<{ grip: Grip; at: Point; from: Adjustment } | null>(null);
  const stage = picture && stageOf(picture, adjustment.turns);
  const { frame } = adjustment;

  const move = (grip: Grip, { frame: start, pan }: Adjustment, by: Point) => {
    if (!stage) return;
    // A frame around everything has nowhere to go, so there the picture moves behind it.
    const isWhole = start.width === 1 && start.height === 1;
    if (grip === 'picture' || (grip === 'frame' && isWhole))
      onAdjust({ pan: { x: pan.x + by.x * stage.width, y: pan.y + by.y * stage.height } });
    else if (grip === 'frame') onAdjust({ frame: moveFrame(start, by) });
    else onAdjust({ frame: resizeFrame(start, grip, by, shape) });
  };

  const begin = (event: PointerEvent, grip: Grip) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { grip, at: { x: event.clientX, y: event.clientY }, from: adjustment };
  };
  const follow = (event: PointerEvent) => {
    if (!drag.current || !area.current) return;
    const { width, height } = area.current.getBoundingClientRect();
    const { grip, at, from } = drag.current;
    move(grip, from, { x: (event.clientX - at.x) / width, y: (event.clientY - at.y) / height });
  };
  const end = () => {
    drag.current = null;
  };
  const press = (event: KeyboardEvent, grip: Grip) => {
    const by = ARROWS[event.key];
    if (!by) return;
    event.preventDefault();
    event.stopPropagation();
    move(grip, adjustment, by);
  };

  return (
    <div
      ref={area}
      className="crop-stage"
      style={stage ? { aspectRatio: `${stage.width} / ${stage.height}`, ...widthFor(stage) } : undefined}
      onPointerDown={(event) => begin(event, 'picture')}
      onPointerMove={follow}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {/* Without crossOrigin the browser would not let the finished picture be read. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={image}
        src={src}
        alt=""
        crossOrigin="anonymous"
        draggable={false}
        style={picture ? placeOf(picture, adjustment) : undefined}
        onLoad={({ currentTarget }) =>
          onLoaded({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })
        }
        onError={onFailed}
      />
      {picture && (
        <div
          className="crop-frame"
          style={{
            left: percent(frame.x),
            top: percent(frame.y),
            width: percent(frame.width),
            height: percent(frame.height),
          }}
        >
          <button
            type="button"
            className="crop-move"
            aria-label="Frame. Move it with the arrow keys. While it covers everything, they move the picture."
            onPointerDown={(event) => begin(event, 'frame')}
            onKeyDown={(event) => press(event, 'frame')}
          />
          {CORNERS.map((corner) => (
            <button
              key={corner}
              type="button"
              className={`crop-corner is-${corner.replace(' ', '-')}`}
              aria-label={`Corner at the ${corner}. Move it with the arrow keys.`}
              onPointerDown={(event) => begin(event, corner)}
              onKeyDown={(event) => press(event, corner)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** As wide as there is room for, and never higher than half of the window. */
const widthFor = ({ width, height }: Size) => ({ width: `min(100%, ${(50 * width) / height}svh)` });

function placeOf(picture: Size, adjustment: Adjustment) {
  const { turns, tilt, pan } = adjustment;
  const stage = stageOf(picture, turns);
  return {
    left: percent(0.5 + pan.x / stage.width),
    top: percent(0.5 + pan.y / stage.height),
    width: percent(picture.width / stage.width),
    height: percent(picture.height / stage.height),
    transform: `translate(-50%, -50%) rotate(${turns * 90 + tilt}deg) scale(${scaleOf(picture, adjustment)})`,
  };
}
