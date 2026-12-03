/** Bounded pointer-edge velocity; pointer must remain within the viewport. */
export function schedulerEdgeScroll(position: number, start: number, end: number): number {
  if (position < start || position > end) return 0;
  const edge=Math.min(40,(end-start)/3);
  if (position < start+edge) return -16;
  if (position > end-edge) return 16;
  return 0;
}
