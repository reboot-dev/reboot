// Whether the reader asked their system for less motion. The
// stylesheet's `prefers-reduced-motion` rule stops what the
// stylesheet animates; what script animates, the call graph's view
// and a scroll to a scenario, the rule does not reach, so each asks
// here.
export const reducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
