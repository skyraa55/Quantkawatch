export function timestampDelta(nowMs: number, timestampMs: number): number {
  return Math.abs(nowMs - timestampMs);
}

export function isTimestampWithinWindow(deltaMs: number, maxSkewMs: number): boolean {
  return deltaMs <= maxSkewMs;
}
