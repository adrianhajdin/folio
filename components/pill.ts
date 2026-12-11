/** Rounded call-to-action buttons and links from the prototypes. */

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border font-semibold no-underline transition-[filter,border-color] hover:brightness-105";

// Each variant sets its own border color so no two border colors ever compete.
const variants = {
  /** Primary on dark backgrounds. */
  lime: "border-transparent bg-lime text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,.2),0_10px_30px_-10px_rgba(214,247,107,.6)]",
  /** Secondary on dark backgrounds. */
  ghost: "border-white/25 bg-white/[.03] text-[#EAF5EC] hover:border-white/40",
  /** Primary on light backgrounds. */
  green: "border-transparent bg-[linear-gradient(180deg,#24894C,#155F33)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.2)]",
  /** Secondary on light backgrounds. */
  light: "border-line bg-white text-ink hover:border-[#C5D6C4]",
  dark: "border-transparent bg-ink text-white",
} as const;

const sizes = {
  md: "px-5 py-[11px] text-[14.5px]",
  /** Nav bar. */
  sm: "px-[15px] py-2 text-[13.5px]",
  /** Inside illustrations and tight rows. */
  xs: "px-3 py-1.5 text-[12px]",
} as const;

export type PillVariant = keyof typeof variants;
export type PillSize = keyof typeof sizes;

export function pill(variant: PillVariant, { size = "md", className = "" }: { size?: PillSize; className?: string } = {}): string {
  return `${base} ${sizes[size]} ${variants[variant]} ${className}`;
}
