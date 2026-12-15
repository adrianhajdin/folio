import type { PublishState } from "@/lib/db/publish";

/**
 * What the publishing endpoints answer with, and browser helpers to call them.
 * Every failure carries a message written for the person, ready to show.
 *
 * - POST   /api/sites/[siteId]/publish  `{ revision, slug? }` publishes the saved draft.
 * - DELETE /api/sites/[siteId]/publish  takes the site offline.
 * - GET    /api/sites/[siteId]/slug?slug=  says whether a name is free.
 * - PUT    /api/sites/[siteId]/slug  `{ slug }` changes the name.
 */

export type { PublishState };

export type PublishFailureReason =
  | "signed_out"
  | "not_found"
  /** A team site, and the person isn't one of the team's admins. */
  | "forbidden"
  | "conflict"
  | "needs_slug"
  | "taken"
  | "empty"
  | "invalid"
  | "busy"
  | "error";

export type Failure<R extends string = PublishFailureReason> = { ok: false; reason: R; message: string };

/** Why a teammate who isn't an admin can't publish, unpublish or rename a team's site, ready to show. */
export const ADMINS_ONLY = "Only team admins can publish, unpublish or rename a team’s site. Ask an admin on your team.";

export type PublishResponse = { ok: true; state: PublishState } | Failure;
export type UnpublishResponse = { ok: true; state: PublishState } | Failure;
export type SlugCheckResponse = { ok: true; slug: string; free: boolean } | Failure;
export type SlugChangeResponse = { ok: true; state: PublishState } | Failure;

const offline: Failure = { ok: false, reason: "error", message: "Couldn’t reach Folio. Check your connection and try again." };

async function call<T>(url: string, init: RequestInit): Promise<T | Failure> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
    });
    return (await res.json()) as T | Failure;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return offline;
  }
}

const base = (siteId: string) => `/api/sites/${encodeURIComponent(siteId)}`;

export const publishSite = (siteId: string, revision: number, slug: string | null) =>
  call<PublishResponse>(`${base(siteId)}/publish`, { method: "POST", body: JSON.stringify({ revision, slug }) });

export const unpublishSite = (siteId: string) =>
  call<UnpublishResponse>(`${base(siteId)}/publish`, { method: "DELETE" });

export const checkSlugFree = (siteId: string, slug: string, signal?: AbortSignal) =>
  call<SlugCheckResponse>(`${base(siteId)}/slug?slug=${encodeURIComponent(slug)}`, { method: "GET", signal });

export const changeSiteSlug = (siteId: string, slug: string) =>
  call<SlugChangeResponse>(`${base(siteId)}/slug`, { method: "PUT", body: JSON.stringify({ slug }) });
