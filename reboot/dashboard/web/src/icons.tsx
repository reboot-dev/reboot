// The dashboard's icons and the Reboot mark, drawn inline rather than
// loaded: an MCP host shows the page as one file, with no address to
// fetch an image from, and a drawing in the page takes its colour
// from the text around it, so it is right in either colour scheme
// without a second copy.
import type { FC, ReactNode } from "react";

// What every icon shares: a 16 pixel grid, stroked in the text's
// colour, sized by `dashboard.css`. Decorative unless it is given a
// title: the control it stands in names itself.
const Icon: FC<{
  className?: string;
  title?: string;
  children: ReactNode;
}> = ({ className, title, children }) => (
  <svg
    className={className === undefined ? "icon" : `icon ${className}`}
    viewBox="0 0 16 16"
    role={title === undefined ? undefined : "img"}
    aria-label={title}
    aria-hidden={title === undefined ? true : undefined}
  >
    {children}
  </svg>
);

interface IconProps {
  className?: string;
  title?: string;
}

export const ChevronRightIcon: FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M6 3.5 10.5 8 6 12.5" />
  </Icon>
);

export const ChevronLeftIcon: FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="M10 3.5 5.5 8 10 12.5" />
  </Icon>
);

export const CloseIcon: FC<IconProps> = (props) => (
  <Icon {...props}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </Icon>
);

// A browser: what a feature that drives the web app runs in.
export const GlobeIcon: FC<IconProps> = (props) => (
  <Icon {...props}>
    <circle cx="8" cy="8" r="6" />
    <path d="M2 8h12M8 2c1.8 1.6 2.7 3.7 2.7 6S9.8 12.4 8 14M8 2C6.2 3.6 5.3 5.7 5.3 8S6.2 12.4 8 14" />
  </Icon>
);

// An agent, wherever one is named: on its card in the graph, before
// its name in the types pane, in the legend.
export const AgentIcon: FC<IconProps> = (props) => (
  <Icon {...props}>
    <rect x="3" y="5.5" width="10" height="7.5" rx="2" />
    <path d="M8 5.5V3.4M6.3 8.7v1.2M9.7 8.7v1.2M1.4 8.4v2M14.6 8.4v2" />
    <circle cx="8" cy="2.7" r="0.7" />
  </Icon>
);

// The Reboot wordmark, in the colour `dashboard.css` gives it: the
// brand's navy on a light background and its green on a dark one,
// which are the two the brand's own logo files come in. The three
// arcs of its second "o" are blues beside the navy and the one green
// beside the green, as in those files.
export const Logo: FC<{ className?: string }> = ({ className }) => (
  <svg
    className={className}
    viewBox="0 0 924 247"
    fill="none"
    role="img"
    aria-label="Reboot"
  >
    <path
      d="M81.8761 82.8232C98.9505 82.8232 114.795 88.1208 127.876 97.1714L107.285 132.836C100.312 127.123 91.4465 123.722 81.8761 123.722C59.8126 123.722 41.4889 141.791 41.4884 164.62H41.4931V246.417H0.589844V164.62C0.590406 119.445 36.9833 82.8237 81.8761 82.8232Z"
      fill="currentColor"
    />
    <path
      d="M128.679 164.998C128.679 209.964 165.132 246.417 210.098 246.417V206.506C187.174 206.506 168.59 187.922 168.59 164.998C168.59 142.074 187.174 123.491 210.098 123.491C225.461 123.491 238.875 131.838 246.052 144.244H210.098V184.954H289.053C290.662 178.568 291.516 171.883 291.516 164.998C291.516 120.032 255.064 83.5796 210.098 83.5796C165.132 83.5796 128.679 120.032 128.679 164.998Z"
      fill="currentColor"
    />
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M349.603 0V164.108C349.603 186.978 368.143 205.518 391.013 205.518C413.883 205.518 432.423 186.978 432.423 164.108C432.423 141.237 413.883 122.697 391.013 122.697H380.788V81.7981H391.013C436.471 81.7981 473.322 118.649 473.322 164.108C473.322 209.566 436.471 246.417 391.013 246.417C345.555 246.417 308.704 209.566 308.704 164.108V0H349.603Z"
      fill="currentColor"
    />
    <path
      d="M502.609 207.794C506.061 213.358 510.239 218.591 515.153 223.345L543.481 193.702C542.494 192.734 541.569 191.725 540.702 190.681L502.609 207.794Z"
      style={{ fill: "light-dark(#266AB2, currentColor)" }}
    />
    <path
      d="M552.342 243.963C558.534 245.521 565.006 246.375 571.668 246.417V205.414C570.372 205.397 569.088 205.314 567.822 205.176L552.342 243.963Z"
      style={{ fill: "light-dark(#A4D1FF, currentColor)" }}
    />
    <path
      d="M524.048 230.785C529.281 234.598 535.051 237.843 541.312 240.386L556.509 202.303C555.266 201.789 554.063 201.216 552.898 200.592L524.048 230.785Z"
      style={{ fill: "light-dark(#3285DE, currentColor)" }}
    />
    <path
      d="M572.308 82.8203C617.484 82.8208 654.106 119.444 654.106 164.619C654.106 176.319 651.648 187.444 647.223 197.508L609.917 180.705C612.032 175.767 613.206 170.331 613.206 164.619C613.206 142.032 594.895 123.721 572.308 123.721C549.721 123.721 531.41 142.032 531.41 164.619C531.41 170.331 532.582 175.769 534.697 180.707L497.404 197.537C492.971 187.465 490.509 176.33 490.509 164.619C490.509 119.443 527.132 82.8203 572.308 82.8203Z"
      fill="currentColor"
    />
    <path
      d="M833.861 163.596C833.865 163.937 833.867 164.278 833.867 164.619C833.867 209.795 797.474 246.417 752.58 246.417C707.687 246.417 671.293 209.795 671.293 164.619C671.293 119.615 707.411 83.099 752.069 82.8223V123.723C730.234 124 712.192 141.965 712.192 164.619C712.192 187.449 730.516 205.518 752.58 205.518C774.644 205.518 792.968 187.449 792.968 164.619C792.968 164.277 792.964 163.936 792.956 163.596H833.861Z"
      fill="currentColor"
    />
    <path
      d="M891.953 160.68C891.953 181.093 905.247 198.402 923.65 204.421V246.417C882.462 239.591 851.054 203.803 851.054 160.68V43.9712L891.953 43.9712V82.4759H923.65V123.375H891.953V160.68Z"
      fill="currentColor"
    />
  </svg>
);
