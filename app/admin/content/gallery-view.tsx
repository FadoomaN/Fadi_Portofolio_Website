'use client';

import type { NodeViewProps } from '@tiptap/core';
import { useEffect, useRef, useState } from 'react';
import { MAX_GALLERY_IMAGES, type GalleryImage } from '@/lib/content-document';
import { errorMessage, uploadMedia } from '../admin-request';
import OrderButtons, { moved } from '../components/order-buttons';
import AdjustButton from '../image-tool/adjust-button';
import LibraryButton from '../media/library-button';
import { Field, Frame } from './section-parts';

const FULL = `A gallery can have up to ${MAX_GALLERY_IMAGES} images.`;

export default function GalleryView(props: NodeViewProps) {
  const { node, updateAttributes } = props;
  const images = node.attrs.images as GalleryImage[];
  const [isUploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  // An upload can end after the list has changed, so it must add to the newest one.
  const latest = useRef<GalleryImage[] | null>(images);
  useEffect(() => {
    latest.current = images;
    return () => {
      latest.current = null;
    };
  }, [images]);

  const setImages = (next: GalleryImage[]) => {
    latest.current = next;
    updateAttributes({ images: next });
  };
  const add = (src: string, alt = '') => {
    if (!latest.current) return;
    if (latest.current.length >= MAX_GALLERY_IMAGES) throw new Error(FULL);
    setImages([...latest.current, { src, alt, caption: '' }]);
  };
  const upload = async (files: File[]) => {
    setUploading(true);
    setError('');
    try {
      if (images.length + files.length > MAX_GALLERY_IMAGES) throw new Error(FULL);
      for (const file of files) add(await uploadMedia(file));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setUploading(false);
    }
  };
  const change = (index: number, part: Partial<GalleryImage>) =>
    setImages(images.map((image, place) => (place === index ? { ...image, ...part } : image)));

  /** The gallery can have changed while the new picture was stored. */
  const replace = (index: number, before: string, src: string) => {
    if (latest.current?.[index]?.src !== before) return;
    setImages(latest.current.map((image, place) => (place === index ? { ...image, src } : image)));
  };

  return (
    <Frame name="Gallery" props={props}>
      <div className="document-section-fields" contentEditable={false}>
        {images.length > 0 && (
          <ol className="gallery-images is-wide">
            {images.map((image, index) => (
              <li key={`${image.src} ${index}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.src} alt="" />
                <div>
                  <Field
                    label="Description for screen readers"
                    value={image.alt}
                    max={300}
                    onChange={(alt) => change(index, { alt })}
                  />
                  <Field
                    label="Caption"
                    value={image.caption}
                    max={500}
                    onChange={(caption) => change(index, { caption })}
                  />
                </div>
                <div className="admin-actions">
                  <OrderButtons
                    name={`image ${index + 1}`}
                    index={index}
                    count={images.length}
                    onMove={(direction) => setImages(moved(images, index, direction))}
                  />
                  <AdjustButton
                    src={image.src}
                    name={image.alt}
                    label={`Crop and rotate image ${index + 1}`}
                    disabled={isUploading}
                    onAdjusted={async (file) => replace(index, image.src, await uploadMedia(file))}
                  />
                  <button
                    type="button"
                    className="admin-button"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() => setImages(images.filter((_, place) => place !== index))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <div className="admin-actions is-wide">
          <label className="admin-button admin-file-button" aria-disabled={isUploading}>
            {isUploading ? 'Uploading…' : 'Upload images'}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={isUploading}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = '';
                if (files.length) void upload(files);
              }}
            />
          </label>
          <LibraryButton
            disabled={isUploading || images.length >= MAX_GALLERY_IMAGES}
            onChoose={({ src, alt }) => {
              setError('');
              add(src, alt);
            }}
          />
        </div>
        {error && (
          <p className="admin-save-error is-wide" role="alert">
            {error}
          </p>
        )}
        <div className="is-wide">
          <Field
            label="Caption of the gallery"
            value={node.attrs.caption}
            max={500}
            onChange={(caption) => updateAttributes({ caption })}
          />
        </div>
      </div>
    </Frame>
  );
}
