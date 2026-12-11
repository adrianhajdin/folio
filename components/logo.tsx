import Link from "next/link";

/** The Folio mark: a green tile with a glowing lime dot. */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block size-[22px] shrink-0 rounded-[7px] bg-[linear-gradient(145deg,#1E8A4A,#0B3A1E)] shadow-[inset_0_1px_0_rgba(255,255,255,.25)] ${className}`}
    >
      <span className="absolute top-1 right-1 size-[7px] rounded-full bg-lime shadow-[0_0_8px_var(--color-lime)]" />
    </span>
  );
}

/** Mark plus the wordmark, linking home. */
export function Logo({ size = "md", className = "" }: { size?: "md" | "sm"; className?: string }) {
  return (
    <Link
      href="/"
      className={`flex items-center gap-[9px] font-serif font-medium ${size === "md" ? "text-[24px]" : "text-[20px]"} tracking-[-.01em] no-underline ${className}`}
    >
      <LogoMark />
      Folio
    </Link>
  );
}
