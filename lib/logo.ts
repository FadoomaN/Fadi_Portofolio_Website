/** The picture that stands in for the letters FAH. Null, wherever it is asked for, means the letters. */
export type Logo = {
  src: string;
  /** Only its shape is used, in the colour of the text, so that it shows on both light and dark. */
  followsTheme: boolean;
};
