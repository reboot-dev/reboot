// One docs page: its words, then the pages before and after it, with
// its headings listed on the right where there is room.
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import DocItemContent from "@theme/DocItem/Content";
import DocItemPaginator from "@theme/DocItem/Paginator";
import DocItemTOCMobile from "@theme/DocItem/TOC/Mobile";
import TOC from "@theme/TOC";
import clsx from "clsx";
import type { ReactNode } from "react";
import styles from "./styles.module.css";

export default function DocItemLayout({ children }: { children: ReactNode }) {
  const { toc, frontMatter } = useDoc();
  const hasContents = !frontMatter.hide_table_of_contents && toc.length > 0;

  return (
    <div className={clsx(hasContents && styles.withContents)}>
      <div className={styles.page}>
        {hasContents && <DocItemTOCMobile />}
        <article>
          <DocItemContent>{children}</DocItemContent>
        </article>
        <DocItemPaginator />
      </div>
      {hasContents && (
        <aside className={styles.contents} aria-label="On this page">
          <TOC
            toc={toc}
            minHeadingLevel={frontMatter.toc_min_heading_level}
            maxHeadingLevel={frontMatter.toc_max_heading_level}
          />
        </aside>
      )}
    </div>
  );
}
