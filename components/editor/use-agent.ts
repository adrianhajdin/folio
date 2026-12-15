"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatRequest, ChatResponse, ChatTurn } from "@/lib/ai/chat-events";
import type { AiLimit } from "@/lib/billing/plans";
import { MAX_CHAT_HISTORY } from "@/lib/ai/chat-events";
import type { SiteOp } from "@/lib/site/batch";
import { elementHtml } from "@/lib/site/element-edit";
import type { Site } from "@/lib/site/types";
import type { Say } from "./chat-log";
import type { Target } from "./canvas-dom";

/**
 * Chat edits in the editor: sends the request with the site and what's
 * selected to `/api/chat`, then replays the ops it gets back through the site
 * functions as one undoable step, and logs the reply and a change card.
 */

/** The before and after of one chat edit, for its card's Undo. */
export type AppliedEdit = { before: Site; after: Site };

type Options = {
  siteId: string;
  getSite: () => Site;
  /** Replays the ops on the current site as one undoable step. */
  applyOps: (ops: readonly SiteOp[]) => { ok: true; edit: AppliedEdit } | { ok: false; message: string };
  adoptCss: (css: string, classes: string[]) => void;
  knownClasses: () => string[];
  say: Say;
  /** AI edits left this month, after a request took (or gave back) one. */
  onEditsLeft?: (left: number) => void;
  /** The month's AI edits are used up: the request didn't run. */
  onLimit?: (limit: AiLimit) => void;
};

const history = (turns: ChatTurn[], turn: ChatTurn) => [...turns, turn].slice(-MAX_CHAT_HISTORY);

export function useAgent({ siteId, getSite, applyOps, adoptCss, knownClasses, say, onEditsLeft, onLimit }: Options) {
  const [busy, setBusyState] = useState(false);
  const busyRef = useRef(false);
  const turns = useRef<ChatTurn[]>([]);
  /** Each edit card's before and after, by chat item id. */
  const edits = useRef(new Map<number, AppliedEdit>());
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const setBusy = useCallback((value: boolean) => {
    busyRef.current = value;
    setBusyState(value);
  }, []);

  /** Asks for a change to the selection (an element or a section), or to the whole page. */
  const ask = useCallback(
    async (text: string, target: Target | null, label: string | null) => {
      const message = text.trim();
      if (!message || busyRef.current) return;
      setBusy(true);
      say({ kind: "user", text: message, context: label ?? undefined });

      const site = getSite();
      const request: ChatRequest = {
        siteId,
        message,
        site: { page: site.page, theme: site.theme, sections: site.sections },
        selection: target
          ? {
              sectionId: target.sectionId,
              path: target.path,
              html: target.path ? elementHtml(site, target.sectionId, target.path) : null,
              label: label ?? undefined,
            }
          : null,
        history: turns.current,
        classes: knownClasses(),
      };
      turns.current = history(turns.current, { role: "user", text: label ? `@${label} ${message}` : message });

      const controller = new AbortController();
      abort.current = controller;
      let result: ChatResponse;
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        result = (await response.json().catch(() => null)) ?? { ok: false, message: "The server sent back something I couldn’t read. Try again." };
      } catch {
        // Only aborted when the editor closes: nothing left to update.
        if (controller.signal.aborted) return;
        result = { ok: false, message: "Couldn’t reach the server. Check your connection and try again." };
      }

      try {
        if (!result.ok) {
          if (result.editsLeft !== undefined) onEditsLeft?.(result.editsLeft);
          if (result.limit) {
            say({ kind: "ai", text: result.message });
            onLimit?.(result.limit);
          } else {
            say({ kind: "error", text: result.message });
          }
          return;
        }
        onEditsLeft?.(result.editsLeft);
        if (result.ops.length) {
          adoptCss(result.css, result.classes);
          const applied = applyOps(result.ops);
          if (!applied.ok) {
            say({ kind: "error", text: `That change couldn’t be applied here: ${applied.message} Nothing changed.` });
            return;
          }
          say({ kind: "ai", text: result.message });
          const id = say({ kind: "edit", lines: result.changes, undone: false });
          edits.current.set(id, applied.edit);
        } else {
          say({ kind: "ai", text: result.message });
        }
        turns.current = history(turns.current, { role: "assistant", text: result.message });
      } finally {
        setBusy(false);
      }
    },
    [adoptCss, applyOps, getSite, knownClasses, onEditsLeft, onLimit, say, setBusy, siteId],
  );

  const editFor = useCallback((itemId: number) => edits.current.get(itemId) ?? null, []);

  return { busy, ask, editFor };
}
