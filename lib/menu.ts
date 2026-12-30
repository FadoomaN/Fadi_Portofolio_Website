/** The site's own menu. A page that is not `visible` here waits for the owner to show it. */
export const SITE_MENU = [
  { page: 'home', href: '/', label: 'Home', visible: true },
  { page: 'about', href: '/about', label: 'About', visible: true },
  { page: 'journey', href: '/journey', label: 'Journey', visible: true },
  { page: 'projects', href: '/projects', label: 'Projects', visible: true },
  { page: 'experiences', href: '/experiences', label: 'Experience', visible: true },
  { page: 'news', href: '/news', label: 'News', visible: false },
  { page: 'contact', href: '/contact', label: 'Contact', visible: true },
] as const;

export type MenuPage = (typeof SITE_MENU)[number]['page'];
/** An empty label means the site's own name for the page. */
export type MenuItem = { page: MenuPage; label: string; visible: boolean };
export type MenuLink = { href: string; label: string };

const sitePage = (page: unknown) => SITE_MENU.find((candidate) => candidate.page === page);

export const isMenuPage = (page: unknown): page is MenuPage => sitePage(page) !== undefined;

/** Every page, in the owner's order. Pages that the owner has not placed yet come last, as the site has them. */
export function completeMenu(chosen: MenuItem[]): MenuItem[] {
  const known = chosen.filter(({ page }) => isMenuPage(page));
  const added = SITE_MENU.filter(({ page }) => !known.some((item) => item.page === page));
  return [...known, ...added.map(({ page, visible }) => ({ page, label: '', visible }))];
}

/** What visitors see in the header. */
export function menuLinks(chosen: MenuItem[]): MenuLink[] {
  return completeMenu(chosen)
    .filter(({ visible }) => visible)
    .map(({ page, label }) => {
      const own = sitePage(page)!;
      return { href: own.href, label: label || own.label };
    });
}
