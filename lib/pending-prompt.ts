import { TEMPLATES, type Template } from "@/lib/analytics/events";

/**
 * Hands the landing-page prompt to the first screen after sign-up.
 *
 * Kept in localStorage, not sessionStorage, so it survives sign-up flows that
 * leave the tab (an email verification link opened in a new tab, OAuth popups).
 * It expires after a day so a stale prompt never shows up weeks later.
 * Browser only.
 */

export type PendingPrompt = {
  prompt: string;
  template: Template | null;
  savedAt: number;
};

const KEY = "folio:pending-prompt";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Longest prompt we keep: room for a pasted resume. */
export const MAX_PROMPT_LENGTH = 10_000;

export function savePendingPrompt(prompt: string, template: Template | null): void {
  const value: PendingPrompt = { prompt: prompt.slice(0, MAX_PROMPT_LENGTH), template, savedAt: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage blocked (private mode, quota): sign-up still works, the prompt is just not prefilled.
  }
}

/** The saved prompt, or `null` if there is none or it has expired. */
export function readPendingPrompt(): PendingPrompt | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingPrompt>;
    if (typeof value.prompt !== "string" || typeof value.savedAt !== "number") return null;
    if (Date.now() - value.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    const template = TEMPLATES.find((t) => t === value.template) ?? null;
    return { prompt: value.prompt, template, savedAt: value.savedAt };
  } catch {
    return null;
  }
}

/** Call once the prompt has been used to start a build. */
export function clearPendingPrompt(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
