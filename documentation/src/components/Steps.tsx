import MDXComponents from "@theme/MDXComponents";
import type { ReactNode } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import rehypeReact from "rehype-react";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import styles from "./Steps.module.css";

// Turns a `:::tip` block into the element that `MDXComponents` renders
// as a callout. Docusaurus's own plugin for this is asynchronous, and
// a step's text has to be ready in time for the page's static HTML.
function admonition(state: any, node: any): any {
  const [first, ...rest] = node.children;
  const hasTitle = first?.data?.directiveLabel === true;

  return {
    type: "element",
    tagName: "admonition",
    properties: {
      type: node.name,
      ...(hasTitle && {
        title: first.children.map((child: any) => child.value).join(""),
      }),
    },
    children: state.wrap(
      state.all({ ...node, children: hasTitle ? rest : node.children }),
      true
    ),
  };
}

const markdown = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkDirective)
  .use(remarkRehype, { handlers: { containerDirective: admonition } })
  .use(rehypeReact, { Fragment, jsx, jsxs, components: MDXComponents } as any)
  .freeze();

export function CodeStepByStep({ children }: { children: ReactNode }) {
  return <ol className={styles.steps}>{children}</ol>;
}

// One step: its title, its explanation in markdown, then its code.
export function Step({
  children,
  description = "",
  title,
}: {
  title: ReactNode;
  description?: string;
  children: ReactNode;
}) {
  return (
    <li className={styles.step}>
      <div className={styles.title}>{title}</div>
      <div className={styles.description}>
        {markdown.processSync(description).result as ReactNode}
      </div>
      {children}
    </li>
  );
}
