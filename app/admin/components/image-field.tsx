'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { errorMessage, uploadMedia } from '../admin-request';
import AdjustButton from '../image-tool/adjust-button';
import LibraryButton from '../media/library-button';
import { FieldFrame } from './field';

export type ImageValue = { src: string; alt: string; focalX: number; focalY: number };
export type ImageShape = keyof typeof SHAPES;

const SHAPES = {
  wide: { name: 'Wide', ratio: '16 / 9' },
  landscape: { name: 'Landscape', ratio: '16 / 10' },
  portrait: { name: 'Portrait', ratio: '4 / 5' },
  square: { name: 'Square', ratio: '1' },
};

type Props = {
  label: string;
  value: ImageValue | null;
  /** The crops to show. Without any, the image is never cropped and has no focus point. */
  shapes?: ImageShape[];
  hint?: string;
  problem?: string;
  /** For an image whose place on the page has no description of its own. */
  isDecorative?: boolean;
  /** For an image that can only be replaced. */
  isRequired?: boolean;
  altMax?: number;
  /** What the page shows without an image, and what the button that removes it says. */
  emptyText?: string;
  removeLabel?: string;
  /** Told when an upload starts and ends, for a page that must not be sent in between. */
  onUploading?: (isUploading: boolean) => void;
  onChange: (value: ImageValue | null) => void;
};

const percent = (part: number, whole: number) => Math.min(100, Math.max(0, Math.round((part / whole) * 100)));

/** The one way to choose, describe and position an image. */
export default function ImageField({
  label,
  value,
  shapes = [],
  hint,
  problem,
  isDecorative,
  isRequired,
  altMax = 300,
  emptyText = 'No image',
  removeLabel = 'Remove',
  onUploading,
  onChange,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // An upload can end after other fields have changed, so it must call the newest handler.
  const latest = useRef<Pick<Props, 'value' | 'onChange'> | null>({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
    return () => {
      latest.current = null;
    };
  });

  const place = (src: string, alt = '') => {
    const { value: current, onChange: change } = latest.current ?? {};
    change?.({ src, alt: current?.alt || alt, focalX: 50, focalY: 50 });
  };
  const upload = async (file: File) => {
    setBusy(true);
    onUploading?.(true);
    setError('');
    try {
      place(await uploadMedia(file));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
      onUploading?.(false);
    }
  };

  return (
    <div className={`admin-field image-field${error || problem ? ' has-problem' : ''}`} role="group" aria-label={label}>
      <span>{label}</span>
      {!value && <div className="image-field-empty">{emptyText}</div>}
      {value && !shapes.length && (
        <div className="image-field-whole">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value.src} alt={value.alt} />
        </div>
      )}
      {value && shapes.length > 0 && (
        <FocusPicker
          value={value}
          shapes={shapes}
          onChange={(focalX, focalY) => onChange({ ...value, focalX, focalY })}
        />
      )}
      <div className="admin-actions">
        <label className="admin-button admin-file-button" aria-disabled={busy}>
          {busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void upload(file);
            }}
          />
        </label>
        <LibraryButton
          disabled={busy}
          onChoose={({ src, alt }) => {
            setError('');
            place(src, alt);
          }}
        />
        {value && (
          <AdjustButton
            src={value.src}
            name={value.alt}
            disabled={busy}
            onAdjusted={async (file) => place(await uploadMedia(file))}
          />
        )}
        {value && !isRequired && (
          <button type="button" className="admin-button" onClick={() => onChange(null)}>
            {removeLabel}
          </button>
        )}
      </div>
      {(error || problem || hint) && (
        <small role={error || problem ? 'alert' : undefined}>{error || problem || hint}</small>
      )}
      {value && !isDecorative && (
        <FieldFrame label="Description for screen readers">
          <input
            value={value.alt}
            maxLength={altMax}
            onChange={(event) => onChange({ ...value, alt: event.target.value })}
          />
        </FieldFrame>
      )}
    </div>
  );
}

type FocusProps = { value: ImageValue; shapes: ImageShape[]; onChange: (x: number, y: number) => void };

/** Shows the whole image with the point that stays visible, and beside it every crop. */
function FocusPicker({ value: { src, focalX: x, focalY: y }, shapes, onChange }: FocusProps) {
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    onChange(percent(event.clientX - left, width), percent(event.clientY - top, height));
  };
  return (
    <>
      <div className="image-focus">
        <div
          className="image-focus-whole"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            move(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" draggable={false} />
          {/* The keyboard moves the point through these, which also announce it. */}
          <input
            type="range"
            min={0}
            max={100}
            value={x}
            aria-label="Focus point from the left, in percent"
            onChange={(event) => onChange(Number(event.target.value), y)}
          />
          <input
            type="range"
            min={0}
            max={100}
            value={y}
            aria-label="Focus point from the top, in percent"
            onChange={(event) => onChange(x, Number(event.target.value))}
          />
          <i aria-hidden="true" style={{ left: `${x}%`, top: `${y}%` }} />
        </div>
        <div className="image-focus-crops" aria-hidden="true">
          {shapes.map((shape) => (
            <figure key={shape}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" style={{ aspectRatio: SHAPES[shape].ratio, objectPosition: `${x}% ${y}%` }} />
              <figcaption>{SHAPES[shape].name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      <small>Click the part that must stay visible when the image is cropped.</small>
    </>
  );
}
