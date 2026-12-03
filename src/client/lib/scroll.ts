/** Scroll to an element by id. Smooth scrolling is skipped when the user prefers reduced motion. */
export function scrollToId(id: string): void {
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
