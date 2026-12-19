// How the page is dressed: in which colour scheme, and as a page in
// a browser or as a panel of a development environment. Both are
// said on `<html>`, where `dashboard.css` reads them; every colour
// and size that differs is a token there, so nothing here names one.
import { useMcpApp } from "@reboot-dev/reboot-react";
import { useEffect } from "react";

// What an MCP host says about itself that bears on how the page
// should look, from its host context.
interface HostAppearance {
  theme?: "light" | "dark";
  platform?: "web" | "desktop" | "mobile";
  styles?: {
    variables?: Record<string, string | undefined>;
    css?: { fonts?: string };
  };
}

// Whether the address the page was opened at asks for the
// development environment's dress, `?skin=ide`. This is for whatever
// opens the dashboard inside a desktop application without being an
// MCP host, which has no host context to say so in, and for looking
// at that dress in a browser.
const IDE_BY_URL =
  new URLSearchParams(window.location.search).get("skin") === "ide";

// Dresses the page as a panel of a development environment, or as a
// page again.
const setIde = (ide: boolean): void => {
  document.documentElement.classList.toggle("ide", ide);
};

// The typefaces are the one part of a host's styles the page takes
// from it. Its colours are not taken: `dashboard.css` has one
// palette, set to belong in each of the hosts it is shown in, so the
// page is the same in all of them and in a browser. A typeface
// cannot be met halfway like that, and it is what most makes a panel
// look like a part of the window it is in. `dashboard.css` sets its
// text in `--font-sans` and `--font-mono` where they are set.
const FONT_VARIABLES = ["--font-sans", "--font-mono"];
const FONT_FACES_ID = "host-font-faces";

const setFonts = (styles: NonNullable<HostAppearance["styles"]>): void => {
  for (const variable of FONT_VARIABLES) {
    const value = styles.variables?.[variable];
    if (value !== undefined) {
      document.documentElement.style.setProperty(variable, value);
    }
  }
  const faces = styles.css?.fonts;
  if (faces !== undefined && document.getElementById(FONT_FACES_ID) === null) {
    const style = document.createElement("style");
    style.id = FONT_FACES_ID;
    style.textContent = faces;
    document.head.appendChild(style);
  }
};

// Before the first paint, so a page asked for by its address never
// shows in the other dress first.
setIde(IDE_BY_URL);

// Keeps the page's dress in step with the MCP host showing it, if
// one is.
//
// The colour scheme is the system's unless a host names a theme:
// `dashboard.css` follows `prefers-color-scheme`, and a host's theme
// overrides that, since a host can be set to a theme the system is
// not in, and a light page in a dark window is the worse mistake.
//
// The page is dressed as a panel of a development environment in a
// desktop host: there it sits beside a conversation that is writing
// the application's code, as one more panel of the window.
export const useAppearance = (): void => {
  const mcpApp = useMcpApp();
  useEffect(() => {
    if (mcpApp === null) {
      return;
    }
    // The host sends the whole context on connecting and only what
    // changed afterwards.
    const changed = (context: HostAppearance): void => {
      if (context.theme !== undefined) {
        document.documentElement.dataset.theme = context.theme;
      }
      if (context.platform !== undefined) {
        setIde(IDE_BY_URL || context.platform === "desktop");
      }
      if (context.styles !== undefined) {
        setFonts(context.styles);
      }
    };
    changed(mcpApp.getHostContext() ?? {});
    mcpApp.addEventListener("hostcontextchanged", changed);
    return () => mcpApp.removeEventListener("hostcontextchanged", changed);
  }, [mcpApp]);
};
