/**
 * Scripts that touch the page directly (the count-up, walkthrough highlights) must wait until React has
 * taken over that part of the page. Changing server-rendered markup first makes React throw the section
 * away and draw it again, which shows as a flash and a jump on load.
 */
export function isHydrated(element: Element | null | undefined): boolean {
  if (!element) return false;
  return Object.keys(element).some(key => key.startsWith('__reactFiber$') || key.startsWith('__reactProps$'));
}

/** Runs the callback once every element is hydrated, checking each frame; gives up quietly after the limit. */
export function whenHydrated(elements: () => Element[], run: () => void, limitMs = 4000): () => void {
  let frame = 0;
  const started = performance.now();
  const check = () => {
    const list = elements();
    if (list.every(isHydrated)) { run(); return; }
    if (performance.now() - started > limitMs) return;
    frame = requestAnimationFrame(check);
  };
  frame = requestAnimationFrame(check);
  return () => cancelAnimationFrame(frame);
}
