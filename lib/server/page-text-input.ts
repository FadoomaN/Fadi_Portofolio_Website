import { InputError } from '@/lib/input-error';
import { longestText, mapPageTexts, type PageTexts } from '@/lib/page-texts';
import { readText } from './form-fields';

type Body = Record<string, unknown>;

/** Reads the texts of every page. The field of an error is the page and the text, such as "journey.heading". */
export function readPageTexts(body: Body): PageTexts {
  return mapPageTexts((page, name) => {
    const field = `${page}.${name}`;
    const texts = body[page] as Body | null | undefined;
    if (typeof texts?.[name] !== 'string') throw new InputError('The form is incomplete. Reload the page.', field);
    return readText({ [field]: texts[name] }, field, 'The text', longestText(name)) ?? '';
  });
}
