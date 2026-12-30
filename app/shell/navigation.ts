export const NAVIGATION = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/journey', label: 'Journey' },
  { href: '/projects', label: 'Projects' },
  { href: '/experiences', label: 'Experience' },
  { href: '/contact', label: 'Contact' },
] as const;

/** Whether an address belongs to a section, so that a project also marks Projects. */
export const isWithin = (pathname: string, href: string) =>
  pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
