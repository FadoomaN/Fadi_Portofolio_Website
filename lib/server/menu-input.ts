import { InputError } from '@/lib/input-error';
import { completeMenu, isMenuPage, SITE_MENU, type MenuItem } from '@/lib/menu';
import { readText } from './form-fields';

type Body = Record<string, unknown>;

const MAX_LABEL = 16;

function readItem(item: Body | null): MenuItem {
  if (!isMenuPage(item?.page) || typeof item.label !== 'string' || typeof item.visible !== 'boolean') {
    throw new InputError('A page in the menu is invalid.', 'items');
  }
  const label = readText({ items: item.label }, 'items', 'The name', MAX_LABEL) ?? '';
  return { page: item.page, label, visible: item.visible };
}

/** Reads the menu of the website. Pages that the form leaves out stay as the site has them. */
export function readMenu({ items }: Body): { items: MenuItem[] } {
  if (!Array.isArray(items) || items.length > SITE_MENU.length) {
    throw new InputError('The menu is invalid. Reload the page.', 'items');
  }
  const menu = items.map(readItem);
  if (new Set(menu.map(({ page }) => page)).size < menu.length) {
    throw new InputError('A page can be in the menu once.', 'items');
  }
  if (!completeMenu(menu).some(({ visible }) => visible)) {
    throw new InputError('Show at least one page in the menu.', 'items');
  }
  return { items: menu };
}
