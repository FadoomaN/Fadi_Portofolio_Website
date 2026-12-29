/** Answers no sooner than `duration` after `startedAt`, so timing does not show which part was wrong. */
export async function atSteadyPace<T>(startedAt: number, answer: T, duration = 1_000) {
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, startedAt + duration - Date.now())));
  return answer;
}
