import type { ReactNode } from "react";

/** Eyebrow, serif title and lead paragraph used at the top of each landing section. */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "center",
  titleClassName = "text-[clamp(34px,4.2vw,54px)]",
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "center" | "left";
  titleClassName?: string;
}) {
  const center = align === "center";
  return (
    <>
      <span className={`block text-[13px] font-semibold tracking-[.02em] text-green ${center ? "text-center" : ""}`}>
        {eyebrow}
      </span>
      <h2
        className={`mt-2.5 mb-3.5 max-w-[15em] font-serif leading-[1.06] font-normal tracking-[-.014em] [&_em]:italic ${titleClassName} ${center ? "mx-auto text-center" : ""}`}
      >
        {title}
      </h2>
      {lead && <p className="mx-auto max-w-[34em] text-center text-ink-2">{lead}</p>}
    </>
  );
}
