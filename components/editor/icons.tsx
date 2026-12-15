/** Editor icons, copied from docs/prototype/editor.html. */

type IconProps = { className?: string };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export const DesktopIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={1.8} className={className} aria-hidden="true">
    <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
    <path d="M8 20.5h8M12 16.5v4" />
  </svg>
);

export const PhoneIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={1.8} className={className} aria-hidden="true">
    <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
    <path d="M11 18h2" />
  </svg>
);

export const PanelIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={1.8} className={className} aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M15 4v16" />
  </svg>
);

export const AlignIcon = ({ align, className }: IconProps & { align: "left" | "center" | "right" }) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <path d={{ left: "M4 6h16M4 12h10M4 18h13", center: "M4 6h16M7 12h10M5.5 18h13", right: "M4 6h16M10 12h10M7 18h13" }[align]} />
  </svg>
);

export const EditIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </svg>
);

export const HideIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.9 9.9 0 0112 5c5 0 9 5 10 7a14 14 0 01-3 3.9M6.6 6.6C4.4 8 2.9 10.2 2 12c1 2 5 7 10 7 1.8 0 3.4-.6 4.8-1.4" />
  </svg>
);

export const UpIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
);

export const DownIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);

export const LinkIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1.2-1.2" />
  </svg>
);

export const ImageIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={2} className={className} aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <circle cx="9" cy="10" r="1.8" />
    <path d="M21 15.5l-4.5-4.5L7 20" />
  </svg>
);

/** Site settings. Not in the prototype; drawn in the same 24px, 1.8 stroke style. */
export const SettingsIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" {...stroke} strokeWidth={1.8} className={className} aria-hidden="true">
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);
