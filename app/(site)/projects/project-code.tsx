'use client';

import { useState } from 'react';
import { highlightCode } from '@/lib/prism';
import styles from './project-code.module.css';

type Props = { code: string; language: string; filename?: string; lineNumbers?: boolean };

const CONFIRMATION_TIME = 1600;

/** Code with its file name, and a button that copies it. */
export default function ProjectCode({ code, language, filename, lineNumbers = false }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), CONFIRMATION_TIME);
  }

  return (
    <section className={styles.panel} aria-label={filename || 'Code'}>
      <header>
        <span>{filename || 'Code'}</span>
        {language && language.toLowerCase() !== 'other' && <small>{language}</small>}
        <button type="button" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </header>
      <div className={styles.code}>
        {lineNumbers && <LineNumbers count={code.split('\n').length} />}
        <pre tabIndex={0}>
          {/* highlightCode escapes the code before it adds colours. */}
          <code dangerouslySetInnerHTML={{ __html: highlightCode(code, language) }} />
        </pre>
      </div>
    </section>
  );
}

function LineNumbers({ count }: { count: number }) {
  const numbers = Array.from({ length: count }, (_, index) => index + 1);
  return (
    <pre className={styles.numbers} aria-hidden="true">
      {numbers.join('\n')}
    </pre>
  );
}
