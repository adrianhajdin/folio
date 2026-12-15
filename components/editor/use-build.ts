"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics/client";
import type { Template } from "@/lib/analytics/events";
import type { Brief } from "@/lib/ai/brief";
import type { BuildEvent, BuildRefusal, RetrySectionRequest, RetrySectionResponse } from "@/lib/ai/build-events";
import type { AiLimit } from "@/lib/billing/plans";
import { insertSection, setPageInfo, setTheme } from "@/lib/site/ops";
import type { OpResult, Site } from "@/lib/site/types";
import type { Say } from "./chat-log";

/**
 * The first AI build, in the editor: posts the prompt to `/api/build`, reads
 * the stream, and applies each step through the site functions so the page
 * fills in section by section. Keeps the chat log and the planned sections
 * ("slots") the canvas shows placeholders for.
 */

/** Canvas key of a planned section's placeholder. */
export const slotKey = (index: number) => `slot-${index}`;

export type SlotState = "waiting" | "done" | "failed" | "retrying" | "skipped";
export type Slot = { index: number; name: string; state: SlotState; sectionId?: string };

/** idle: waiting for a prompt. planning: writing the brief. building: writing sections. */
export type BuildStatus = "idle" | "planning" | "building" | "done" | "failed";

type Options = {
  siteId: string;
  getSite: () => Site;
  /** Runs a site function on the current site. `undoable` keeps the old site for undo. */
  apply: (run: (site: Site) => OpResult, undoable: boolean) => OpResult | null;
  /** Swaps in canvas CSS the server compiled, covering `classes`. */
  adoptCss: (css: string, classes: string[]) => void;
  knownClasses: () => string[];
  /** Scrolls the canvas to a section id or a placeholder key. */
  follow: (key: string) => void;
  onNotice: (message: string) => void;
  /** Writes to the Agent panel's log. */
  say: Say;
  /** AI edits left this month, after the build took (or gave back) one. */
  onEditsLeft?: (left: number) => void;
  /** The month's AI edits are used up: the build didn't start. */
  onLimit?: (limit: AiLimit) => void;
};

const preview = (text: string) => (text.length > 240 ? `${text.slice(0, 240).trimEnd()}…` : text);

const SITE_TYPE: Record<Template, string> = { portfolio: "Portfolio", landing_page: "Landing page", link_page: "Link page" };

export function useBuild({
  siteId,
  getSite,
  apply,
  adoptCss,
  knownClasses,
  follow,
  onNotice,
  say,
  onEditsLeft,
  onLimit,
}: Options) {
  const [status, setStatusState] = useState<BuildStatus>("idle");
  const statusRef = useRef<BuildStatus>("idle");
  const setStatus = useCallback((next: BuildStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);
  const [slots, setSlotsState] = useState<Slot[]>([]);
  const slotsRef = useRef<Slot[]>([]);
  /** The current build. `id` changes with every build, so answers meant for an earlier one are dropped. */
  const run = useRef<{
    id: number;
    prompt: string;
    template: Template | null;
    brief: Brief | null;
    traceId: string | null;
    retryPass: string | null;
  }>({ id: 0, prompt: "", template: null, brief: null, traceId: null, retryPass: null });
  const abort = useRef<AbortController | null>(null);
  /** Section retries in flight, cancelled when a new build starts. */
  const retries = useRef(new Set<AbortController>());

  useEffect(() => {
    const pending = retries.current;
    return () => {
      abort.current?.abort();
      for (const c of pending) c.abort();
    };
  }, []);

  const setSlots = useCallback((update: (slots: Slot[]) => Slot[]) => {
    slotsRef.current = update(slotsRef.current);
    setSlotsState(slotsRef.current);
  }, []);

  const setSlot = useCallback(
    (index: number, patch: Partial<Slot>) => setSlots((list) => list.map((s) => (s.index === index ? { ...s, ...patch } : s))),
    [setSlots],
  );

  /** Where a planned section goes: right after the closest section above it in the plan that is on the page. */
  const positionFor = useCallback(
    (index: number) => {
      const sections = getSite().sections;
      for (let i = index - 1; i >= 0; i--) {
        const id = slotsRef.current.find((s) => s.index === i)?.sectionId;
        const at = id ? sections.findIndex((s) => s.id === id) : -1;
        if (at !== -1) return at + 1;
      }
      return 0;
    },
    [getSite],
  );

  /** Puts a written section on the page. Returns false if the site functions refused it. */
  const place = useCallback(
    (index: number, name: string, html: string, css: string, classes: string[], undoable: boolean) => {
      adoptCss(css, classes);
      const done = apply((site) => insertSection(site, { name, html, index: positionFor(index) }), undoable);
      if (!done?.ok || !done.change.sectionId) return false;
      setSlot(index, { state: "done", sectionId: done.change.sectionId });
      follow(done.change.sectionId);
      return true;
    },
    [adoptCss, apply, positionFor, setSlot, follow],
  );

  const handle = useCallback(
    (event: BuildEvent) => {
      switch (event.type) {
        case "start":
          run.current.traceId = event.traceId;
          onEditsLeft?.(event.editsLeft);
          return;
        case "brief": {
          const { brief } = event;
          run.current.brief = brief;
          apply((site) => setTheme(site, brief.theme), false);
          apply((site) => setPageInfo(site, brief.page), false);
          setSlots(() => brief.sections.map((s, index) => ({ index, name: s.name, state: "waiting" })));
          setStatus("building");
          say({ kind: "ai", text: brief.message });
          say({
            kind: "card",
            lines: [
              { tool: "designBrief", text: `${SITE_TYPE[brief.site_type]} for ${brief.audience.replace(/\.$/, "")}` },
              { tool: "direction", text: brief.direction },
              {
                tool: "setTheme",
                text: `${brief.theme.mode === "dark" ? "Dark" : "Light"}, ${brief.theme.fonts.display}${
                  brief.theme.fonts.body === brief.theme.fonts.display ? "" : ` and ${brief.theme.fonts.body}`
                }, ${brief.theme.corners} corners`,
              },
              { tool: "plan", text: brief.sections.map((s) => s.name).join(", ") },
            ],
          });
          follow(slotKey(0));
          return;
        }
        case "section":
          run.current.retryPass = event.retryPass;
          if (place(event.index, event.name, event.html, event.css, event.classes, false)) {
            say({ kind: "card", lines: [{ tool: "insertSection", text: `Added “${event.name}”` }] });
          } else {
            setSlot(event.index, { state: "failed" });
          }
          return;
        case "section_failed":
          setSlot(event.index, { state: "failed" });
          say({ kind: "ai", text: `I couldn’t write “${event.name}”. I marked its spot on the page so you can try again.` });
          return;
        case "done": {
          setStatus("done");
          const failed = slotsRef.current.filter((s) => s.state === "failed").length;
          // Also what shows the first-draft survey (set up in PostHog, once per person).
          track("build_finished", { site_id: siteId, template: run.current.template, sections: event.sections, failed });
          say({
            kind: "ai",
            text:
              "Your first draft is ready. Click anything on the page to change it. Nothing is live until you publish." +
              (failed ? ` ${failed === 1 ? "One section needs" : `${failed} sections need`} another try.` : ""),
          });
          return;
        }
        case "error": {
          if (event.editsLeft !== undefined) onEditsLeft?.(event.editsLeft);
          const placed = slotsRef.current.some((s) => s.state === "done");
          // Keep what made it; whatever didn't gets a placeholder to try again.
          setSlots((list) => list.map((s) => (s.state === "waiting" ? { ...s, state: "failed" } : s)));
          setStatus(placed ? "done" : "failed");
          say({ kind: "error", text: event.message });
          return;
        }
      }
    },
    [apply, follow, onEditsLeft, place, say, setSlot, setSlots, setStatus, siteId],
  );

  /** Starts the build. Resolves true when the draft is done (even with a section left to retry). */
  const start = useCallback(
    async (prompt: string, template: Template | null): Promise<boolean> => {
      abort.current?.abort();
      for (const c of retries.current) c.abort();
      retries.current.clear();
      const controller = new AbortController();
      abort.current = controller;
      run.current = { id: run.current.id + 1, prompt, template, brief: null, traceId: null, retryPass: null };
      setSlots(() => []);
      setStatus("planning");
      say({ kind: "user", text: preview(prompt) });

      let finished = false;
      const onEvent = (event: BuildEvent) => {
        if (event.type === "done") finished = true;
        if (event.type === "error") finished = true;
        handle(event);
      };

      try {
        const response = await fetch("/api/build", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ siteId, prompt, template }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          const body = (await response.json().catch(() => null)) as BuildRefusal | null;
          if (body?.limit) {
            // Out of AI edits: nothing was built, so there's nothing to keep or retry.
            setStatus("failed");
            say({ kind: "ai", text: body.message });
            onLimit?.(body.limit);
            return false;
          }
          onEvent({ type: "error", message: body?.message ?? "I couldn’t start the build. Try again." });
          return false;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          buffer += decoder.decode(value, { stream: !done });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as BuildEvent);
          if (done) break;
        }
        if (buffer.trim()) onEvent(JSON.parse(buffer) as BuildEvent);
        if (!finished) onEvent({ type: "error", message: "The connection dropped before your page was finished." });
      } catch {
        if (controller.signal.aborted) return false;
        if (!finished) onEvent({ type: "error", message: "The connection dropped before your page was finished." });
      }
      return slotsRef.current.some((s) => s.state === "done");
    },
    [handle, onLimit, say, setSlots, setStatus, siteId],
  );

  /**
   * "Try again" on a placeholder. Undoable like any change made after the
   * build; during the build it isn't, since undo would also drop the sections
   * that arrived after it.
   */
  const retry = useCallback(
    async (index: number) => {
      const { id, brief, traceId, prompt, template, retryPass } = run.current;
      const slot = slotsRef.current.find((s) => s.index === index);
      if (!brief || !traceId || !slot || slot.state === "retrying") return;
      if (!retryPass) {
        onNotice("Nothing from that build reached the page, so it didn’t use an AI edit. Describe your site again to start over.");
        return;
      }
      setSlot(index, { state: "retrying" });
      const request: RetrySectionRequest = { siteId, traceId, prompt, template, brief, retryPass, index, classes: knownClasses() };
      const controller = new AbortController();
      retries.current.add(controller);
      let result: RetrySectionResponse;
      try {
        const response = await fetch("/api/build/section", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          signal: controller.signal,
        });
        result = (await response.json()) as RetrySectionResponse;
      } catch {
        result = { ok: false, message: "Couldn’t reach the server. Check your connection and try again." };
      } finally {
        retries.current.delete(controller);
      }
      // A new build started meanwhile: this answer belongs to the old one, whose slots are gone.
      if (controller.signal.aborted || run.current.id !== id) return;
      if (result.ok && place(index, result.name, result.html, result.css, result.classes, statusRef.current === "done")) {
        say({ kind: "card", lines: [{ tool: "insertSection", text: `Added “${result.name}”` }] });
        return;
      }
      setSlot(index, { state: "failed" });
      onNotice(result.ok ? "That section didn’t fit on the page." : result.message);
    },
    [knownClasses, onNotice, place, say, setSlot, siteId],
  );

  const skip = useCallback((index: number) => setSlot(index, { state: "skipped" }), [setSlot]);

  return { status, slots, start, retry, skip };
}
