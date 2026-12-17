// Whether the window is taller than it is wide, which is when panels
// that sit side by side have more room one above the other.
import { useSyncExternalStore } from "react";

// A square window counts: a media query's `portrait` is a height no
// less than the width.
const PORTRAIT = "(orientation: portrait)";

const subscribe = (changed: () => void): (() => void) => {
  const query = window.matchMedia(PORTRAIT);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

// Follows the window as it is resized or turned.
export const usePortrait = (): boolean =>
  useSyncExternalStore(subscribe, () => window.matchMedia(PORTRAIT).matches);
