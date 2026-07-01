// "Corrected" current time = our clock + the offset learned from the
// server's stamped timestamps. Using this instead of raw Date.now() keeps
// countdowns accurate even if the client's clock is skewed.
export function correctedNow(offset = 0) {
  return Date.now() + offset;
}
