// Reports a page view to Google Analytics on each client-side
// navigation; the first page view is reported when analytics loads.
// `window.gtag` exists only once reboot.dev's `cookie-consent.js` has
// loaded analytics, so nothing is reported before the visitor has
// consented where the law requires consent.
import type { ClientModule } from "@docusaurus/types";

declare global {
  interface Window {
    gtag?: (...parameters: unknown[]) => void;
  }
}

const clientModule: ClientModule = {
  onRouteDidUpdate({ location, previousLocation }) {
    if (
      previousLocation &&
      (location.pathname !== previousLocation.pathname ||
        location.search !== previousLocation.search ||
        location.hash !== previousLocation.hash)
    ) {
      // The document title updates on the next tick, and the page view
      // must carry the new page's title.
      setTimeout(() => {
        window.gtag?.(
          "set",
          "page_path",
          location.pathname + location.search + location.hash
        );
        window.gtag?.("event", "page_view");
      });
    }
  },
};

export default clientModule;
