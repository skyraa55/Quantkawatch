export const validateTimestampSkew = (
  timestampMs: number,
  nowMs: number,
  allowedSkewMs: number
): boolean => {
  return Math.abs(nowMs - timestampMs) <= allowedSkewMs;
};
