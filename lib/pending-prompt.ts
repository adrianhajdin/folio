import { TEMPLATES, type Template } from "@/lib/analytics/events";

/**
 * Hands the landing-page prompt to the first screen after sign-up.
 *
 * Kept in localStorage, not sessionStorage, so it survives sign-up flows that
 * leave the tab (an email verification link opened in a new tab, OAuth popups).
 * It expires after a day so a stale prompt never shows up weeks later.
 * It belongs to one account: the one signed in when it was written, or else the
 * first account that opens it after sign-up. Other accounts never see it, and
 * signing out removes it. Browser only.
 */

export type PendingPrompt = {
  prompt: string;
  template: Template | null;
  savedAt: number;
  /** Clerk user ID of the account it belongs to; `null` until an account claims it. */
  ownerId: string | null;
  /**
   * The editor already started a build from it once. The dashboard then stops
   * sending people to the editor by itself, so a build that failed (out of AI
   * edits, say) never keeps them from their sites; it offers the prompt instead.
   */
  tried: boolean;
};

export const PENDING_PROMPT_KEY = "folio:pending-prompt";
const KEY = PENDING_PROMPT_KEY;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Longest prompt we keep: room for a pasted resume. */
export const MAX_PROMPT_LENGTH = 10_000;

/** `ownerId`: the signed-in account, or `null` for a visitor who hasn't signed up yet. */
export function savePendingPrompt(prompt: string, template: Template | null, ownerId: string | null): void {
  const value: PendingPrompt = { prompt: prompt.slice(0, MAX_PROMPT_LENGTH), template, savedAt: Date.now(), ownerId, tried: false };
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage blocked (private mode, quota): sign-up still works, the prompt is just not prefilled.
  }
}

/**
 * The saved prompt, or `null` if there is none, it has expired, or it belongs
 * to a different account than `viewerId`.
 */
export function readPendingPrompt(viewerId: string): PendingPrompt | null {
  const value = readStored();
  if (!value || (value.ownerId !== null && value.ownerId !== viewerId)) return null;
  return value;
}

/** Makes an unclaimed prompt belong to this account, so no other account can see it. */
export function claimPendingPrompt(userId: string): void {
  const value = readStored();
  if (!value || value.ownerId !== null) return;
  write({ ...value, ownerId: userId });
}

/** Marks the prompt as tried (the editor started a build from it), or not, to send them to the editor again. */
export function markPendingPromptTried(tried: boolean): void {
  const value = readStored();
  if (value && value.tried !== tried) write({ ...value, tried });
}

function write(value: PendingPrompt): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
    changed();
  } catch {
    // Storage blocked: nothing to keep.
  }
}

/** Other tabs hear about a change from the browser; this one needs telling, for screens that show the prompt. */
function changed(): void {
  window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
}

function readStored(): PendingPrompt | null {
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
    const ownerId = typeof value.ownerId === "string" ? value.ownerId : null;
    return { prompt: value.prompt, template, savedAt: value.savedAt, ownerId, tried: value.tried === true };
  } catch {
    return null;
  }
}

/** While signed out, clear any account's prompt but keep the anonymous sign-up handoff. */
export function clearOwnedPendingPrompt(): void {
  const pending = readStored();
  if (pending && pending.ownerId !== null) clearPendingPrompt();
}

/** Clear a prompt after a successful build or when it is dismissed. */
export function clearPendingPrompt(): void {
  try {
    localStorage.removeItem(KEY);
    changed();
  } catch {
    // Nothing to clear.
  }
}
