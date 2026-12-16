// The docs' frame: search and the side menu beside the page, held in
// view as it scrolls. On a narrow window the menu folds under a
// "Contents" button above the page.
import {
  useDocsSidebar,
  useDocsVersion,
} from "@docusaurus/plugin-content-docs/client";
import { useLocation } from "@docusaurus/router";
import DocSidebarItems from "@theme/DocSidebarItems";
import SearchBar from "@theme/SearchBar";
import clsx from "clsx";
import { ReactNode, useEffect, useState } from "react";
import styles from "./styles.module.css";

export default function DocRootLayout({ children }: { children: ReactNode }) {
  // A page outside every menu shows the first one.
  const { docsSidebars } = useDocsVersion();
  const items = useDocsSidebar()?.items ?? Object.values(docsSidebars)[0];
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className={clsx("wrap", styles.docs)}>
      <aside className={styles.side}>
        <div className={styles.tools}>
          <SearchBar />
          <button
            type="button"
            className={styles.contents}
            aria-expanded={open}
            aria-controls="docs-menu"
            onClick={() => setOpen(!open)}
          >
            Contents
          </button>
        </div>
        <nav
          id="docs-menu"
          className={clsx("menu", styles.menu, open && styles.menuOpen)}
          aria-label="Docs"
        >
          <ul className="menu__list">
            <DocSidebarItems items={items} activePath={pathname} level={1} />
          </ul>
        </nav>
      </aside>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
