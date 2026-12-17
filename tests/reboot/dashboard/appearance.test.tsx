import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAppearance } from "../../../reboot/dashboard/web/src/appearance";

type Listener = (context: Record<string, unknown>) => void;

// An MCP host's side of the page, as much of it as the hook uses:
// the context it had on connecting, and a way to say it changed.
const hostWith = (context: Record<string, unknown> | undefined) => {
  const listeners = new Set<Listener>();
  return {
    app: {
      getHostContext: () => context,
      addEventListener: (_event: string, listener: Listener) =>
        listeners.add(listener),
      removeEventListener: (_event: string, listener: Listener) =>
        listeners.delete(listener),
    },
    change: (changed: Record<string, unknown>) =>
      listeners.forEach((listener) => listener(changed)),
    listeners,
  };
};

const mocks = vi.hoisted(() => ({ app: null as unknown }));
vi.mock("@reboot-dev/reboot-react", () => ({
  useMcpApp: () => mocks.app,
}));

const Page = () => {
  useAppearance();
  return null;
};

const root = document.documentElement;

afterEach(() => {
  cleanup();
  mocks.app = null;
  delete root.dataset.theme;
  root.classList.remove("ide");
});

describe("useAppearance", () => {
  it("leaves the colour scheme to the system outside an MCP host", () => {
    render(<Page />);
    expect(root.dataset.theme).toBeUndefined();
    expect(root.classList.contains("ide")).toBe(false);
  });

  it("takes the theme an MCP host names", () => {
    mocks.app = hostWith({ theme: "dark" }).app;
    render(<Page />);
    expect(root.dataset.theme).toBe("dark");
  });

  it("leaves the colour scheme to the system in a host that names no theme", () => {
    mocks.app = hostWith(undefined).app;
    render(<Page />);
    expect(root.dataset.theme).toBeUndefined();
  });

  it("is a panel of a development environment in a desktop host only", () => {
    mocks.app = hostWith({ platform: "web" }).app;
    render(<Page />);
    expect(root.classList.contains("ide")).toBe(false);
    cleanup();

    mocks.app = hostWith({ platform: "desktop" }).app;
    render(<Page />);
    expect(root.classList.contains("ide")).toBe(true);
  });

  it("follows a host that changes its theme, keeping what the change leaves out", () => {
    const host = hostWith({ theme: "light", platform: "desktop" });
    mocks.app = host.app;
    render(<Page />);
    expect(root.dataset.theme).toBe("light");

    // A host sends only what changed.
    act(() => host.change({ theme: "dark" }));
    expect(root.dataset.theme).toBe("dark");
    expect(root.classList.contains("ide")).toBe(true);
  });

  it("stops listening to the host when the page is gone", () => {
    const host = hostWith({ theme: "light" });
    mocks.app = host.app;
    const { unmount } = render(<Page />);
    expect(host.listeners.size).toBe(1);
    unmount();
    expect(host.listeners.size).toBe(0);
  });
});
