// Inline icons: the web app takes no icon dependency.
import type { SVGProps } from 'react';

const base: SVGProps<SVGSVGElement> = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

/**
 * The logo lockup: the app icon's rings and "ShotLedger" as outlines, the
 * same geometry as branding/shotledger-horizontal-*.svg. Colours come from
 * the theme (styles.css), so it follows the colour scheme.
 */
export function Wordmark() {
  return (
    <svg
      height={26}
      viewBox="0 0 460.13 100"
      role="img"
      aria-label="ShotLedger"
      className="wordmark"
    >
      <g className="wordmark-accent" fill="none" stroke="currentColor" strokeWidth={10}>
        <circle cx={50} cy={50} r={45} />
        <circle cx={50} cy={50} r={25} />
      </g>
      <circle className="wordmark-accent" cx={50} cy={50} r={10} fill="currentColor" />
      <path
        className="wordmark-ink"
        fill="currentColor"
        d="M146.69 74C157.71 74 164.6 68.51 164.6 59.83C164.6 53 160.27 48.97 150.62 46.82L145.91 45.72C139.86 44.32 137.45 42.57 137.45 39.45C137.45 35.64 141.1 32.99 146.25 32.99C151.68 32.99 155.24 35.96 155.59 40.86H163.42C163.14 31.62 156.68 26 146.29 26C136.02 26 129.18 31.56 129.18 39.86C129.18 46.38 133.46 50.47 142.76 52.59L147.75 53.71C153.96 55.15 156.4 57.05 156.4 60.33C156.4 64.42 152.56 67.04 146.75 67.04C140.29 67.04 136.42 63.7 136.36 58.08H128.28C128.28 68.04 135.18 74 146.69 74ZM177.6 54.62C177.6 49 180.69 46.54 184.81 46.54C189.03 46.54 191.46 49.06 191.46 53.9V73.25H199.36V52.65C199.36 44.2 194.49 39.64 187.59 39.64C183.16 39.64 179.85 41.54 177.6 45.13V26.75H169.74V73.25H177.6ZM220.44 74C230.14 74 236.7 67.04 236.7 56.8C236.7 46.57 230.14 39.55 220.44 39.55C210.73 39.55 204.18 46.57 204.18 56.8C204.18 67.04 210.73 74 220.44 74ZM220.44 67.41C215.35 67.41 212.14 63.39 212.14 56.8C212.14 50.19 215.38 46.13 220.44 46.13C225.46 46.13 228.71 50.22 228.71 56.8C228.71 63.36 225.49 67.41 220.44 67.41ZM258.87 40.29H252.16V31.31H244.26V40.29H238.52V46.63H244.26V64.95C244.26 70.6 247.42 73.25 254.13 73.25H258.87V66.91H255.5C252.94 66.91 252.16 66.13 252.16 63.79V46.63H258.87Z"
      />
      <path
        className="wordmark-accent"
        fill="currentColor"
        d="M263.57 73.25H293.37V66.1H271.81V26.75H263.57ZM312.24 74C319.95 74 326.06 69.54 327.31 63.08H319.95C319.04 65.88 316.39 67.79 312.42 67.79C307.12 67.79 304.06 64.2 303.87 58.83H327.72V56.68C327.72 46.57 321.41 39.55 311.93 39.55C302.69 39.55 296.17 46.79 296.17 56.8C296.17 66.79 302.34 74 312.24 74ZM303.94 53.4C304.47 48.69 307.49 45.79 312.05 45.79C316.61 45.79 319.66 48.69 320.16 53.4ZM345.15 73.91C349.45 73.91 353.07 72.03 355.13 68.23H355.2V73.25H362.94V26.75H355.07V44.98H355.01C352.89 41.36 349.36 39.64 345.08 39.64C336.63 39.64 330.88 46.6 330.88 56.74C330.88 67.01 336.53 73.91 345.15 73.91ZM346.99 67.32C342.12 67.32 338.84 63.58 338.84 56.74C338.84 49.94 342.12 46.16 346.99 46.16C352.14 46.16 355.51 50.34 355.51 56.74C355.51 63.17 352.14 67.32 346.99 67.32ZM384.24 86.73C393.16 86.73 399.81 82.61 399.81 72.41V40.29H392.04V45.19H392.01C389.82 41.42 386.23 39.64 381.96 39.64C373.5 39.64 367.76 46.6 367.76 56.62C367.76 66.54 373.41 73.47 382.02 73.47C386.36 73.47 389.85 71.72 391.98 67.85H392.01V72.88C392.01 77.93 389.17 80.65 384.24 80.65C380.55 80.65 377.84 79.15 377.09 76.31H369.38C370.25 82.71 375.53 86.73 384.24 86.73ZM383.86 66.98C378.99 66.98 375.72 63.26 375.72 56.52C375.72 49.81 378.99 46.07 383.86 46.07C389.01 46.07 392.38 50.19 392.38 56.52C392.38 62.86 389.01 66.98 383.86 66.98ZM420.7 74C428.41 74 434.53 69.54 435.78 63.08H428.41C427.51 65.88 424.85 67.79 420.89 67.79C415.58 67.79 412.53 64.2 412.34 58.83H436.18V56.68C436.18 46.57 429.88 39.55 420.39 39.55C411.15 39.55 404.63 46.79 404.63 56.8C404.63 66.79 410.81 74 420.7 74ZM412.4 53.4C412.93 48.69 415.96 45.79 420.52 45.79C425.07 45.79 428.13 48.69 428.63 53.4ZM440.88 73.25H448.74V54.59C448.74 49.44 451.65 46.85 455.39 46.85C456.95 46.85 458.51 47 459.1 47.1V40.11C458.48 40.04 457.61 39.98 456.55 39.98C452.3 39.98 449.77 41.98 448.56 45.76H448.46V40.29H440.88Z"
      />
    </svg>
  );
}

/** The phone's InfoIcon (app/src/components/icons.tsx). */
export function InfoIcon() {
  return (
    <svg {...base}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.6h.01" />
      <path d="M12 11v6" />
    </svg>
  );
}

export function ChartIcon() {
  return (
    <svg {...base}>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  );
}

export function ListIcon() {
  return (
    <svg {...base}>
      <path d="M8 6h13" />
      <path d="M8 12h13" />
      <path d="M8 18h13" />
      <path d="M3 6h.01" />
      <path d="M3 12h.01" />
      <path d="M3 18h.01" />
    </svg>
  );
}

/** The phone's Firearms tab glyph (app/src/components/tab-icons.tsx). */
export function FirearmIcon() {
  return (
    <svg {...base}>
      <path d="M2.6 5H22v5.6H9.8l-1.7 7.6.9 2.2H2.4l1-2.2 1.8-6.6L2 10.2l.6-1z" />
      <path d="M13.8 10.6V14q0 1.2-1.2 1.2H8.9" />
    </svg>
  );
}

export function KeyboardIcon() {
  return (
    <svg {...base}>
      <rect x={2} y={6} width={20} height={12} rx={2} />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
    </svg>
  );
}

export function SlidersIcon() {
  return (
    <svg {...base}>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
      <circle cx={16} cy={6} r={2} />
      <circle cx={10} cy={12} r={2} />
      <circle cx={18} cy={18} r={2} />
    </svg>
  );
}

export function ListChecksIcon() {
  return (
    <svg {...base}>
      <path d="M3 6l2 2 3-3M3 13l2 2 3-3M11 6h10M11 13h10M11 20h10M4 20h.01" />
    </svg>
  );
}

export function UserIcon() {
  return (
    <svg {...base}>
      <circle cx={12} cy={8} r={4} />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

export function ChevronDownIcon() {
  return (
    <svg {...base}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function SignOutIcon() {
  return (
    <svg {...base}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function CodeIcon() {
  return (
    <svg {...base}>
      <path d="M16 18l6-6-6-6" />
      <path d="M8 6l-6 6 6 6" />
    </svg>
  );
}
