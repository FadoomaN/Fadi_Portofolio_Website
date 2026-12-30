const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LONGEST = 254;

/** Finds typing mistakes. Only a mail that arrives proves that an address is right. */
export const isEmailAddress = (text: string) => text.length <= LONGEST && EMAIL.test(text);
