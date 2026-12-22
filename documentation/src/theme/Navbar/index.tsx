// The header of reboot.dev: its menu, then "Log in" and "Sign up". A
// dropdown is a native `<details>`, so it opens without a script; the
// script only closes it on Escape, on an outside click, and when
// another opens. On phones every link folds into one menu, grouped by
// dropdown.
import clsx from "clsx";
import { useEffect, useRef } from "react";
import {
  CLOUD_URL,
  isDocs,
  MENU,
  SITE_URL,
  useLinkAttributes,
} from "../../site/links";
import Wordmark from "../../site/Wordmark";
import GitHubMark from "./GitHubMark";
import styles from "./styles.module.css";

// Keeps at most one of a header's dropdowns open.
function useDropdowns() {
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    const drops = Array.from(header.current?.querySelectorAll("details") ?? []);

    const closeOthers = (event: Event) => {
      const opened = event.currentTarget as HTMLDetailsElement;
      if (!opened.open) return;
      for (const drop of drops) {
        if (drop !== opened) drop.open = false;
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      const drop = event.currentTarget as HTMLDetailsElement;
      if (event.key === "Escape" && drop.open) {
        drop.open = false;
        drop.querySelector("summary")?.focus();
      }
    };
    const closeOnOutsideClick = (event: MouseEvent) => {
      for (const drop of drops) {
        if (drop.open && !drop.contains(event.target as Node)) {
          drop.open = false;
        }
      }
    };

    for (const drop of drops) {
      drop.addEventListener("toggle", closeOthers);
      drop.addEventListener("keydown", closeOnEscape);
    }
    document.addEventListener("click", closeOnOutsideClick);
    return () => {
      for (const drop of drops) {
        drop.removeEventListener("toggle", closeOthers);
        drop.removeEventListener("keydown", closeOnEscape);
      }
      document.removeEventListener("click", closeOnOutsideClick);
    };
  }, []);

  return header;
}

export default function Navbar() {
  const header = useDropdowns();
  const linkAttributes = useLinkAttributes();
  const current = (url: string): "page" | undefined =>
    isDocs(url) ? "page" : undefined;

  return (
    <header className={styles.header} ref={header}>
      <div className="wrap">
        <nav className={styles.nav} aria-label="Main">
          <a
            className={styles.home}
            href={`${SITE_URL}/`}
            aria-label="Reboot home"
          >
            <Wordmark height={24} />
          </a>
          <ul className={styles.links} role="list">
            {MENU.filter((item) => !item.button).map((item) => (
              <li key={item.label}>
                {item.links.length > 0 ? (
                  <details className={styles.drop}>
                    <summary
                      className={clsx(
                        styles.link,
                        item.links.some(({ url }) => isDocs(url)) &&
                          styles.isCurrent
                      )}
                    >
                      {item.label}
                      <svg
                        className={styles.caret}
                        width="10"
                        height="10"
                        viewBox="0 0 10 10"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 3.5 5 6.5 8 3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </summary>
                    <ul className={styles.panel} role="list">
                      {item.links.map((link) => (
                        <li key={link.url}>
                          <a
                            className={styles.panelLink}
                            {...linkAttributes(link.url)}
                            aria-current={current(link.url)}
                          >
                            <span className={styles.panelLabel}>
                              {link.label}
                            </span>
                            {link.blurb && (
                              <span className={styles.panelBlurb}>
                                {link.blurb}
                              </span>
                            )}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <a
                    className={styles.link}
                    {...linkAttributes(item.url)}
                    aria-current={current(item.url)}
                    aria-label={item.icon ? item.label : undefined}
                  >
                    {item.icon === "github" ? <GitHubMark /> : item.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            {MENU.filter((item) => item.button).map((item) => (
              <a
                key={item.label}
                className={clsx(styles.login, styles.wide)}
                {...linkAttributes(item.url)}
              >
                {item.label}
              </a>
            ))}
            <a
              className="btn btn-primary btn-small"
              {...linkAttributes(CLOUD_URL)}
            >
              Sign up
            </a>
            <details className={styles.phone}>
              <summary className={styles.toggle}>
                <span className="visually-hidden">Menu</span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  fill="currentColor"
                >
                  <rect x="1" y="3" width="14" height="1.5" />
                  <rect x="1" y="7.25" width="14" height="1.5" />
                  <rect x="1" y="11.5" width="14" height="1.5" />
                </svg>
              </summary>
              <div className={styles.phonePanel}>
                {MENU.map((item) =>
                  item.links.length > 0 ? (
                    <div key={item.label}>
                      <p className={styles.phoneHeading}>{item.label}</p>
                      <ul role="list">
                        {item.links.map((link) => (
                          <li key={link.url}>
                            <a
                              className={styles.phoneLink}
                              {...linkAttributes(link.url)}
                              aria-current={current(link.url)}
                            >
                              {link.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <a
                      key={item.label}
                      className={styles.phoneLink}
                      {...linkAttributes(item.url)}
                      aria-current={current(item.url)}
                    >
                      {item.label}
                    </a>
                  )
                )}
              </div>
            </details>
          </div>
        </nav>
      </div>
    </header>
  );
}
