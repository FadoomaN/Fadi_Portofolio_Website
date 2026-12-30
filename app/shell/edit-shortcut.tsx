'use client';

import { ADMIN_ORIGIN } from '@/lib/hosts';
import { useTypedWord } from './use-typed-word';

/** Typing "edit" leads the owner to the editor of this page. The admin asks for sign-in like always. */
export default function EditShortcut() {
  useTypedWord('edit', () => {
    const editor = new URL('/edit', ADMIN_ORIGIN);
    editor.searchParams.set('page', window.location.pathname);
    window.location.assign(editor);
  });
  return null;
}
