"use client";

import { useEffect, useRef } from "react";
import { fontStack, googleFontsHref } from "@/lib/site/fonts";
import type { ThemePatch } from "@/lib/site/ops";
import type { Corners, Theme, ThemeMode } from "@/lib/site/types";
import { ACCENTS, CORNER_OPTIONS, PAIRINGS } from "./look-presets";

type Props = {
  theme: Theme;
  /** Shown in each font pairing, e.g. the person's first name. */
  sample: string;
  onTheme: (patch: ThemePatch) => void;
  onMode: (mode: ThemeMode) => void;
  /** Live accent while the color picker is open; null when it closes. */
  onAccentPreview: (hex: string | null) => void;
};

const PAIRING_FONTS_ID = "folio-pairing-fonts";

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-studio-line px-4 py-3.5">
      <h4 className="mt-0 mb-2.5 flex justify-between text-[12.5px] font-semibold">
        {title}
        {note && <small className="font-normal text-studio-muted">{note}</small>}
      </h4>
      {children}
    </section>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-[9px] border border-studio-line bg-black/25 p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-[7px] p-1.5 ${value === o.value ? "bg-white/10 text-studio-ink" : "text-studio-muted hover:text-studio-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The Look tab: accent, font pairing, corners and light/dark. */
export function LookPanel({ theme, sample, onTheme, onMode, onAccentPreview }: Props) {
  const colorRef = useRef<HTMLInputElement>(null);

  // The pairings preview in their own fonts. One stylesheet for all of them, loaded once.
  useEffect(() => {
    if (document.getElementById(PAIRING_FONTS_ID)) return;
    const link = document.createElement("link");
    link.id = PAIRING_FONTS_ID;
    link.rel = "stylesheet";
    link.href = googleFontsHref([...new Set(PAIRINGS.flatMap((p) => [p.display, p.body]))]);
    document.head.appendChild(link);
  }, []);

  // React's onChange fires on every drag of the color picker; the native
  // change event fires once, when a color is picked. Preview on the first,
  // save on the second, so one pick is one undo step.
  useEffect(() => {
    const input = colorRef.current;
    if (!input) return;
    const commit = () => {
      onAccentPreview(null);
      onTheme({ accent: input.value });
    };
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [onTheme, onAccentPreview]);

  const accent = theme.accent.toLowerCase();

  return (
    <>
      <Group title="Accent color">
        <div className="flex flex-wrap items-center gap-2">
          {ACCENTS.map((a) => (
            <button
              key={a.hex}
              type="button"
              title={a.name}
              aria-label={a.name}
              aria-pressed={accent === a.hex}
              onClick={() => onTheme({ accent: a.hex })}
              className={`size-[26px] rounded-full ${
                accent === a.hex
                  ? "shadow-[0_0_0_2px_#0A1D11,0_0_0_3.5px_var(--color-lime)]"
                  : "shadow-[inset_0_0_0_1px_rgba(255,255,255,.2)]"
              }`}
              style={{ background: a.hex }}
            />
          ))}
          <input
            ref={colorRef}
            type="color"
            value={accent}
            onChange={(e) => onAccentPreview(e.target.value)}
            aria-label="Custom accent color"
            title="Custom color"
            className="size-7 cursor-pointer border-0 bg-transparent p-0"
          />
        </div>
      </Group>

      <Group title="Fonts" note="headline / text">
        <div className="grid grid-cols-2 gap-1.5">
          {PAIRINGS.map((p) => {
            const active = theme.fonts.display === p.display && theme.fonts.body === p.body;
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={active}
                aria-label={`${p.name}: ${p.display} and ${p.body}`}
                onClick={() => onTheme({ fonts: { display: p.display, body: p.body } })}
                className={`grid gap-0.5 overflow-hidden rounded-[10px] border bg-white/[.03] px-2.5 py-[9px] text-left text-studio-ink ${
                  active ? "border-lime shadow-[0_0_0_1px_var(--color-lime)]" : "border-studio-line-2 hover:border-lime/45"
                }`}
              >
                <span className="truncate text-[21px] leading-[1.1]" style={{ fontFamily: fontStack(p.display) }}>
                  {sample}
                </span>
                <b className="text-[11.5px] font-semibold">{p.name}</b>
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Corners">
        <Segmented<Corners> label="Corners" options={CORNER_OPTIONS} value={theme.corners} onChange={(corners) => onTheme({ corners })} />
      </Group>

      <Group title="Mode">
        <Segmented<ThemeMode>
          label="Mode"
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          value={theme.mode}
          onChange={onMode}
        />
      </Group>
    </>
  );
}
