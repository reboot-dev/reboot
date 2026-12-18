// The footer of reboot.dev: wordmark, tagline, links and the legal
// line.
import { FOOTER_LINKS, SITE_URL, useLinkAttributes } from "../../site/links";
import Wordmark from "../../site/Wordmark";
import styles from "./styles.module.css";

export default function Footer() {
  const linkAttributes = useLinkAttributes();

  return (
    <footer className={styles.siteFooter}>
      <div className="wrap">
        <div className={styles.footer}>
          <div>
            <a
              className={styles.home}
              href={`${SITE_URL}/`}
              aria-label="Reboot home"
            >
              <Wordmark height={22} />
            </a>
            <p className={styles.tagline}>
              The backend framework where your domain model <em>is</em> the
              application.
            </p>
          </div>
          <nav aria-label="Footer">
            <ul className={styles.links} role="list">
              {FOOTER_LINKS.map(({ label, url }) => (
                <li key={label}>
                  <a className={styles.link} {...linkAttributes(url)}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <p className={styles.legal}>© Reboot, Inc.</p>
        </div>
      </div>
    </footer>
  );
}
