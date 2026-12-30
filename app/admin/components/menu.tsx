'use client';

import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';

// A mouse press would otherwise move the focus, and the selection with it, out of the text.
export const keepSelection = (event: MouseEvent) => event.preventDefault();

type MenuProps = {
  label: string;
  title: string;
  active?: boolean;
  className?: string;
  children: (close: () => void) => ReactNode;
};

/** A button that opens a small panel. Escape, a press outside, or moving on closes it. */
export function ToolbarMenu({ label, title, active = false, className = '', children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };
  // The focus can stay in the text while the panel is open, so the whole page is watched.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      if (box.current?.contains(document.activeElement)) button.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);
  return (
    <div ref={box} className={`rich-text-popover${className === 'is-right' ? ' is-right' : ''}`} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        className={`rich-text-menu-button${active ? ' is-active' : ''}`}
        title={title}
        aria-expanded={open}
        onMouseDown={keepSelection}
        onClick={() => setOpen(!open)}
      >
        {label} ▾
      </button>
      {open && <div className={`rich-text-menu ${className}`}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function MenuItem({
  children,
  onSelect,
  style,
  disabled,
}: {
  children: ReactNode;
  onSelect: () => void;
  style?: { fontFamily: string };
  disabled?: boolean;
}) {
  return (
    <button type="button" style={style} disabled={disabled} onMouseDown={keepSelection} onClick={onSelect}>
      {children}
    </button>
  );
}
