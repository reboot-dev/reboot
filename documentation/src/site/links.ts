import useBaseUrl from "@docusaurus/useBaseUrl";
import menu from "./menu.json";

export interface MenuLink {
  label: string;
  url: string;
  blurb?: string;
}

export interface MenuItem extends MenuLink {
  links: MenuLink[];
  icon: string;
  button: boolean;
}

export const MENU: MenuItem[] = menu.nav;
export const FOOTER_LINKS: MenuLink[] = menu.footer_links;

export const SITE_URL = "https://reboot.dev";
export const CLOUD_URL = "https://cloud.reboot.dev";

// The address the menu gives the docs.
const DOCS = "https://docs.reboot.dev";

// Whether a menu link is the one to the docs.
export function isDocs(url: string): boolean {
  return url === DOCS;
}

// The attributes for a menu link: the docs open in place, a page of
// reboot.dev opens in place under its full address, and a link to
// another site opens in a new tab.
export function useLinkAttributes(): (url: string) => {
  href: string;
  target?: "_blank";
  rel?: string;
} {
  const docsHome = useBaseUrl("/");
  return (url) => {
    if (isDocs(url)) {
      return { href: docsHome };
    }
    if (url.startsWith("/")) {
      return { href: `${SITE_URL}${url}` };
    }
    return { href: url, target: "_blank", rel: "noopener noreferrer" };
  };
}
