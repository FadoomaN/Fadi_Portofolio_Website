const NO_CONNECTION = 'The website could not be reached. Please check your connection and try again.';
const NO_USABLE_ANSWER = 'The website did not answer as it should. Please try again in a moment.';

/** The website refused the request. The code says why, when the page can do something about it. */
export class RefusedError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Asks the website's own API. What goes wrong is an error with a sentence that a visitor can read. */
export async function fetchAnswer<Answer>(address: string, request: RequestInit, refused: string): Promise<Answer> {
  const response = await fetch(address, request).catch((reason: Error) => {
    if (reason.name === 'AbortError') throw reason;
    throw new Error(NO_CONNECTION);
  });
  // The web server in front of the application answers with a page of its own when the application is down.
  const isJson = response.headers.get('Content-Type')?.includes('application/json');
  if (!isJson) throw new Error(NO_USABLE_ANSWER);
  const answer = (await response.json()) as Answer & { error?: string; code?: string };
  if (!response.ok) throw new RefusedError(answer.error ?? refused, answer.code);
  return answer;
}
