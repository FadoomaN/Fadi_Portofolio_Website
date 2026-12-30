const LAST_PAGE = 1000;

/** A page number from an address. Anything that is not one leads to the first page. */
export function validPage(page: unknown) {
  const number = Number(page);
  return Number.isInteger(number) && number >= 1 && number <= LAST_PAGE ? number : 1;
}
