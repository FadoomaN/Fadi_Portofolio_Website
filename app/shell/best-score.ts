/** A best score of a hidden game. It stays in the visitor's own browser. */
export function readBest(game: string) {
  try {
    return Number(window.localStorage.getItem(game)) || 0;
  } catch {
    return 0;
  }
}

export function storeBest(game: string, score: number) {
  try {
    window.localStorage.setItem(game, String(score));
  } catch {
    // A browser without storage still plays. It only forgets the best score.
  }
}
