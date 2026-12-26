export function estimateStateCount(startMs: number, endMs: number, stepMs: number): number {
  if (!(stepMs > 0) || endMs < startMs) {
    return 0;
  }
  return Math.floor((endMs - startMs) / stepMs) + 1;
}

export function defaultStepSeconds(meanMotion: number): number {
  if (meanMotion > 0.98 && meanMotion < 1.03) {
    return 300;
  }
  if (meanMotion < 6) {
    return 120;
  }
  return 30;
}

export function estimateOemBytes(stateCount: number): number {
  return 1200 + stateCount * 96;
}
