import type { PrismTheme } from "prism-react-renderer";

// Code colors, from the custom properties in `tokens.css`.
export const codeTheme: PrismTheme = {
  plain: {
    color: "var(--code-text)",
    backgroundColor: "var(--code-background)",
  },
  styles: [
    {
      types: ["comment", "prolog", "cdata"],
      style: { color: "var(--code-comment)" },
    },
    {
      types: ["string", "char", "attr-value", "regex", "inserted"],
      style: { color: "var(--code-string)" },
    },
    {
      types: ["keyword", "atrule", "tag", "selector", "important", "rule"],
      style: { color: "var(--code-keyword)" },
    },
  ],
};
