/** How large the logo is and where it sits. All of it is in percent, and what is not set has its normal place. */
export type LogoPlacement = {
  headerSize: number;
  processorSize: number;
  /** To the right, or to the left below zero. */
  processorX: number;
  /** Down, or up below zero. */
  processorY: number;
};

/** The picture that stands in for the letters FAH. Null, wherever it is asked for, means the letters. */
export type Logo = {
  src: string;
  /** Only its shape is used, in the colour of the text, so that it shows on both light and dark. */
  followsTheme: boolean;
} & Partial<LogoPlacement>;

export const NORMAL_PLACEMENT: LogoPlacement = { headerSize: 100, processorSize: 100, processorX: 0, processorY: 0 };

/** The smallest and the largest value that the owner can choose. */
export const PLACEMENT_LIMITS: Record<keyof LogoPlacement, readonly [min: number, max: number]> = {
  headerSize: [50, 140],
  processorSize: [40, 130],
  processorX: [-30, 30],
  processorY: [-30, 30],
};
