/** A problem the person editing can fix. The message is shown to them, beside the field when it is named. */
export class InputError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}
