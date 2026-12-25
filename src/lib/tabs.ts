/** Return the next tab index for left/right arrow keys, wrapping at both ends. */
export function nextTabIndex(current: number, length: number, key: string): number | null {
  if (length <= 0 || current < 0) return null;
  if (key === "ArrowRight") return (current + 1) % length;
  if (key === "ArrowLeft") return (current - 1 + length) % length;
  return null;
}
