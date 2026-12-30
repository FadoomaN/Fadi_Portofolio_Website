'use client';

// Import each grammar by name: Prism's own loader would put all 300 in the bundle.
// The core includes markup, CSS and JavaScript. Order matters where one extends another.
import Prism from 'prismjs';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-nasm';

const prismGrammar: Record<string, string> = {
  c: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  csharp: 'csharp',
  'c#': 'csharp',
  java: 'java',
  javascript: 'javascript',
  js: 'javascript',
  typescript: 'typescript',
  ts: 'typescript',
  python: 'python',
  sql: 'sql',
  bash: 'bash',
  shell: 'bash',
  json: 'json',
  html: 'markup',
  markup: 'markup',
  css: 'css',
  rust: 'rust',
  go: 'go',
  assembly: 'nasm',
  asm: 'nasm',
};

export function highlightCode(code: string, language: string) {
  const key = prismGrammar[language.toLowerCase()];
  if (key && Prism.languages[key]) return Prism.highlight(code, Prism.languages[key], key);
  return code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/\u00a0/g, ' ');
}
