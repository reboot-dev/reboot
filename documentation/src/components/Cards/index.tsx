import Link from "@docusaurus/Link";
import clsx from "clsx";
import { paramCase } from "param-case";
import type { ReactNode } from "react";
import styles from "./styles.module.css";

export function CardSection({
  id,
  title,
  children,
  description,
  className,
  HeadingTag = "h3",
}: {
  id?: string;
  title?: string;
  children: ReactNode;
  description?: ReactNode;
  HeadingTag?: keyof JSX.IntrinsicElements;
  className?: string;
}) {
  return (
    <div className={clsx(styles.section, className)}>
      {title && <HeadingTag id={id ?? paramCase(title)}>{title}</HeadingTag>}
      {description && <p>{description}</p>}
      <div className={styles.cards}>{children}</div>
    </div>
  );
}

export function Card({
  id,
  icon,
  title,
  description,
  to,
  tag,
  className,
}: {
  id?: string;
  icon?: JSX.Element;
  title: string;
  description?: string;
  to: string;
  tag?: {
    label: string;
    description: string;
  };
  className?: string;
}) {
  return (
    <Link to={to} className={clsx(styles.card, className)}>
      <div className={styles.head}>
        {icon && <span className={styles.icon}>{icon}</span>}
        <span className={styles.title} id={id && paramCase(title)}>
          {title}
        </span>
        {tag && (
          <span className={styles.tag} title={tag.description}>
            {tag.label}
          </span>
        )}
      </div>
      {description && <div className={styles.description}>{description}</div>}
    </Link>
  );
}
