/** Whether an address belongs to a section, so that a project also marks Projects. */
export const isWithin = (pathname: string, href: string) =>
  pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
