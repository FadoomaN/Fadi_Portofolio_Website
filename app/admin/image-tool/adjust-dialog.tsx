'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RangeField, SelectField } from '../components/field';
import { useAction } from '../use-action';
import {
  filled,
  largestFrame,
  MAX_TILT,
  MAX_ZOOM,
  stageOf,
  UNCHANGED,
  type Adjustment,
  type Size,
} from './crop-geometry';
import CropStage from './crop-stage';
import { drawPicture } from './draw-picture';
import './image-tool.css';

const SHAPES = [
  ['free', 'Any shape'],
  ['1', 'Square'],
  ['1.7778', 'Wide, 16:9'],
  ['1.5', 'Landscape, 3:2'],
  ['0.8', 'Portrait, 4:5'],
] as const;

type Props = { src: string; name: string; onAdjusted: (file: File) => Promise<void>; onClose: () => void };

/** Stands outside the form or text that opened it, so that Enter and typing stay in the dialog. */
export default function AdjustDialog({ src, name, onAdjusted, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [picture, setPicture] = useState<Size | null>(null);
  const [adjustment, setAdjustment] = useState(UNCHANGED);
  const [shape, setShape] = useState('free');
  const action = useAction();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  /** The shape in parts of the stage, which is seldom square itself. */
  const shapeOnStage = (chosen: string, turns: number) => {
    if (chosen === 'free' || !picture) return null;
    const stage = stageOf(picture, turns);
    return (Number(chosen) * stage.height) / stage.width;
  };
  const adjust = (changes: Partial<Adjustment>) => {
    if (picture) setAdjustment((current) => filled(picture, { ...current, ...changes }));
    action.clear();
  };
  const turn = (by: number) => {
    const turns = (adjustment.turns + by + 4) % 4;
    adjust({ turns, pan: { x: 0, y: 0 }, frame: largestFrame(shapeOnStage(shape, turns)) });
  };
  const chooseShape = (chosen: string) => {
    setShape(chosen);
    adjust({ frame: largestFrame(shapeOnStage(chosen, adjustment.turns)) });
  };
  const reset = () => {
    setShape('free');
    setAdjustment(UNCHANGED);
    action.clear();
  };

  const save = async () => {
    const isSaved = await action.run(async () => {
      if (image.current) await onAdjusted(await drawPicture(image.current, adjustment, name));
    });
    if (isSaved) dialog.current?.close();
  };

  return createPortal(
    <dialog
      ref={dialog}
      className="admin-dialog image-tool"
      aria-label="Crop and rotate"
      onClose={onClose}
      onCancel={(event) => {
        // The picture is on its way, and nobody would see how it ended.
        if (action.busy) event.preventDefault();
      }}
    >
      <h2>Crop and rotate</h2>
      {/* A change made before the picture is there would be lost. */}
      <div inert={action.busy || !picture}>
        <CropStage
          src={src}
          image={image}
          picture={picture}
          adjustment={adjustment}
          shape={shapeOnStage(shape, adjustment.turns)}
          onLoaded={setPicture}
          onFailed={() => action.fail('The picture could not be opened. Upload it here first, and then adjust it.')}
          onAdjust={adjust}
        />
        <div className="image-tool-controls">
          <RangeField
            label="Zoom"
            value={Math.round(adjustment.zoom * 100)}
            limits={[100, MAX_ZOOM * 100]}
            onChange={(zoom) => adjust({ zoom: zoom / 100 })}
          />
          <RangeField
            label="Straighten"
            unit="°"
            value={adjustment.tilt}
            limits={[-MAX_TILT, MAX_TILT]}
            onChange={(tilt) => adjust({ tilt })}
          />
          <SelectField label="Shape" value={shape} options={SHAPES} onChange={chooseShape} />
          <div className="admin-actions">
            <button type="button" className="admin-button" onClick={() => turn(-1)}>
              Turn left
            </button>
            <button type="button" className="admin-button" onClick={() => turn(1)}>
              Turn right
            </button>
            <button type="button" className="admin-button" onClick={reset}>
              Start over
            </button>
          </div>
        </div>
      </div>
      <p className="content-quiet">
        Drag the corners to crop, and the picture to move what you see. Your original stays in the library.
      </p>
      <p className="admin-save-error" role="alert">
        {action.error}
      </p>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" disabled={action.busy} onClick={() => dialog.current?.close()}>
          Cancel
        </button>
        <button
          type="button"
          className="admin-button is-primary"
          disabled={action.busy || !picture || adjustment === UNCHANGED}
          onClick={() => void save()}
        >
          {action.busy ? 'Saving…' : 'Use this picture'}
        </button>
      </div>
    </dialog>,
    document.querySelector('.admin-canvas') ?? document.body,
  );
}
