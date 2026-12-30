'use client';

import { useState } from 'react';

const CONFIRMATION_TIME = 1800;

/** Copies the address of this page, for sharing. */
export default function CopyLink() {
  const [message, setMessage] = useState('Copy link');

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      setMessage('Link copied');
    } catch {
      setMessage('Copy it from the address bar');
    }
    setTimeout(() => setMessage('Copy link'), CONFIRMATION_TIME);
  }

  return (
    <button className="text-link" type="button" onClick={copy}>
      <span aria-live="polite">{message}</span>
    </button>
  );
}
