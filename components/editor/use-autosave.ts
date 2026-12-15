"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveSite, type SaveResponse } from "@/app/editor/[siteId]/actions";
import type { SiteEditKind } from "@/lib/analytics/events";
import type { Site } from "@/lib/site/types";

/**
 * Autosave for the editor. Saves a moment after the last change, not on every
 * change, with one save in flight at a time.
 *
 * It also keeps the server's copy of the undo stack in step with the editor's:
 * each save says which saved versions are still undo steps (the rest are
 * dropped, as undo would drop them), and whether the draft it replaces is one
 * (then it's kept as a version). After a reload, ⌘Z walks back through the same
 * states it would have before, one save at a time.
 */

/** Wait this long after the last change. */
const DEBOUNCE_MS = 1000;
/** Changes that keep coming (the AI build streaming sections in) still save at least this often. */
const MAX_WAIT_MS = 5000;
/** Saves `flush` makes in a row to catch up with changes made while it saved. */
const MAX_FLUSH_ROUNDS = 5;
/** Waits between retries after a failed save. */
const RETRY_MS = [2000, 5000, 10_000, 30_000];

export type SavedState = {
  revision: number;
  /** Earlier drafts, oldest first, exactly as the editor holds them on its undo stack. */
  versions: { id: number; site: Site }[];
};

/** idle: nothing to do or waiting to save. blocked: saving can't work until a reload (another tab saved, signed out). */
type Phase = "idle" | "saving" | "error" | "blocked";

export type SaveStatus = "off" | "new" | "saved" | "pending" | "saving" | "error" | "blocked";

type Options = {
  /** False for the demo, which is never saved. */
  enabled: boolean;
  siteId: string;
  /** The site and undo stack as they are now. */
  site: Site;
  getHistory: () => { site: Site; past: readonly Site[] };
  /** What the server has. Missing for a new site that hasn't been saved yet. */
  saved?: SavedState;
  initialSite: Site;
  /** A save was refused for good; `message` says why and what to do. */
  onBlocked: (message: string) => void;
  /** The account the editor was opened in (a team's id, or null): where a new site is created. */
  account: string | null;
  /** A save was refused until the person does something (switch account back); it keeps retrying. */
  onWaiting: (message: string) => void;
};

export function useAutosave({ enabled, siteId, site, getHistory, saved, initialSite, onBlocked, account, onWaiting }: Options) {
  /** Version id of each undo step the server also has. Keyed by the editor's own site objects. */
  const [ids] = useState(() => new WeakMap(saved?.versions.map((v) => [v.site, v.id])));
  const [savedSite, setSavedSite] = useState(initialSite);
  const [phase, setPhaseState] = useState<Phase>("idle");
  const phaseRef = useRef<Phase>("idle");
  const savedRef = useRef(initialSite);
  const persisted = useRef(!!saved);
  const [isPersisted, setIsPersisted] = useState(!!saved);
  const revision = useRef(saved?.revision ?? 0);
  const editKind = useRef<SiteEditKind | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirtySince = useRef<number | null>(null);
  const retries = useRef(0);
  const running = useRef<Promise<boolean> | null>(null);
  const flushRef = useRef<() => Promise<boolean>>(async () => true);

  const setPhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const schedule = useCallback((ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), ms);
  }, []);

  const save = useCallback(async (): Promise<boolean> => {
    const { site: current, past } = getHistory();
    if (current === savedRef.current) return true;

    const previous = savedRef.current;
    const keep = past.flatMap((s) => {
      const id = ids.get(s);
      return id === undefined ? [] : [id];
    });
    const pushPrevious = persisted.current && past.includes(previous) && !ids.has(previous);
    const kind = editKind.current;
    dirtySince.current = null;
    setPhase("saving");

    let result: SaveResponse;
    try {
      result = await saveSite({
        siteId,
        baseRevision: revision.current,
        content: { page: current.page, theme: current.theme, sections: current.sections },
        keep,
        pushPrevious,
        editKind: kind,
        account,
      });
    } catch {
      result = { ok: false, reason: "error", message: "Couldn’t reach the server." };
    }

    if (!result.ok) {
      if (result.reason === "error" || result.reason === "account") {
        if (result.reason === "account" && retries.current === 0) onWaiting(result.message);
        setPhase("error");
        schedule(RETRY_MS[Math.min(retries.current++, RETRY_MS.length - 1)]);
      } else {
        setPhase("blocked");
        onBlocked(result.message);
      }
      return false;
    }

    revision.current = result.revision;
    if (result.versionId !== null) ids.set(previous, result.versionId);
    ids.delete(current); // it's the draft now, not a version
    if (editKind.current === kind) editKind.current = null;
    retries.current = 0;
    savedRef.current = current;
    setSavedSite(current);
    setPhase("idle");

    if (!persisted.current) {
      persisted.current = true;
      setIsPersisted(true);
      // From now on a reload opens this site.
      window.history.replaceState(null, "", `/editor/${siteId}`);
    }
    // Changed again while saving: save that too, after the usual pause.
    if (getHistory().site !== current) schedule(DEBOUNCE_MS);
    return true;
  }, [account, getHistory, ids, onBlocked, onWaiting, schedule, setPhase, siteId]);

  /**
   * Saves now if anything changed, and again for changes made while that save
   * ran. Resolves true only once the page as it is now is saved, so leaving or
   * publishing never goes ahead with a newer change still unsaved.
   */
  const flush = useCallback(async (): Promise<boolean> => {
    for (let round = 0; round < MAX_FLUSH_ROUNDS; round++) {
      clearTimeout(timer.current);
      if (!enabled || phaseRef.current === "blocked") return false;
      if (running.current) {
        await running.current;
        continue;
      }
      if (getHistory().site === savedRef.current) return true;
      const run = save();
      running.current = run;
      let ok: boolean;
      try {
        ok = await run;
      } finally {
        running.current = null;
      }
      if (!ok) return false;
    }
    // Changes kept coming (the agent still writing): what's there now isn't all saved yet.
    return getHistory().site === savedRef.current;
  }, [enabled, getHistory, save]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // Every change: save after a pause, or sooner if changes have kept coming for a while.
  useEffect(() => {
    if (!enabled || site === savedRef.current || phaseRef.current === "blocked") return;
    const now = Date.now();
    dirtySince.current ??= now;
    // While a failed save waits to retry, the retry picks this change up.
    if (phaseRef.current === "error") return;
    schedule(Math.max(0, Math.min(DEBOUNCE_MS, dirtySince.current + MAX_WAIT_MS - now)));
  }, [enabled, site, schedule]);

  // Save when the tab is hidden or the editor closes, rather than waiting out the pause.
  useEffect(() => {
    if (!enabled) return;
    const onHide = () => {
      if (document.visibilityState === "hidden") void flushRef.current();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flushRef.current();
    };
  }, [enabled]);

  const dirty = site !== savedSite;
  const status: SaveStatus = !enabled
    ? "off"
    : phase === "blocked"
      ? "blocked"
      : phase === "error"
        ? "error"
        : phase === "saving"
          ? "saving"
          : dirty
            ? "pending"
            : isPersisted
              ? "saved"
              : "new";

  /** Remembers the latest hand edit, so the next save can send `site_edited`. */
  const noteEdit = useCallback((kind: SiteEditKind) => {
    editKind.current = kind;
  }, []);

  /** The revision the server has for what was last saved: what publishing copies. */
  const getRevision = useCallback(() => revision.current, []);

  return { status, unsaved: enabled && (dirty || phase === "saving"), flush, noteEdit, getRevision };
}
