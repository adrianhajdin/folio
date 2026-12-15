"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compileCanvasCss } from "@/app/editor/[siteId]/actions";
import { Paywall } from "@/components/billing/paywall";
import { LogoMark } from "@/components/logo";
import type { PaywallReason, Template } from "@/lib/analytics/events";
import type { AiLimit, AiUsage } from "@/lib/billing/plans";
import { claimPendingPrompt, clearPendingPrompt, markPendingPromptTried, readPendingPrompt } from "@/lib/pending-prompt";
import { applySiteOps, type SiteOp } from "@/lib/site/batch";
import { withAlign, withBold, withHidden, withItalic } from "@/lib/site/edits";
import { importImageLink, uploadImageFile } from "@/lib/images/client";
import { classTokens, editElement, elementHtml, inspectElement, sectionClasses, setClasses, targetLabel } from "@/lib/site/element-edit";
import { imageKindOf, isSpot, placeImage } from "@/lib/site/images";
import {
  deleteSection,
  duplicateSection,
  moveSection,
  setPageInfo,
  setSectionHidden,
  setTheme,
  type ThemePatch,
} from "@/lib/site/ops";
import { ADMINS_ONLY, type PublishState } from "@/lib/site/publish-api";
import { publishKey } from "@/lib/site/publish-key";
import { suggestSlug } from "@/lib/site/slug";
import { isSafeClass } from "@/lib/site/sanitize";
import type { Change, OpResult, PageInfo, Site, ThemeColors, ThemeMode } from "@/lib/site/types";
import { Canvas, type Device, type DroppedImage, type Placeholder, type PlaceholderAction } from "./canvas";
import type { Target } from "./canvas-dom";
import { useChatLog } from "./chat-log";
import { ChatPanel } from "./chat-panel";
import { DesktopIcon, PanelIcon, PhoneIcon, SettingsIcon } from "./icons";
import { LookPanel } from "./look-panel";
import { MODE_PALETTES } from "./look-presets";
import { ClaimDialog, LiveDialog } from "./publish-dialogs";
import { SectionsPanel, type SectionCommand } from "./sections-panel";
import { SettingsDialog } from "./settings-dialog";
import { displayUrl, useOrigin } from "./slug-field";
import { Toast, useToast } from "./toast";
import type { ToolbarAction } from "./toolbar";
import { useAgent } from "./use-agent";
import { useAutosave, type SavedState, type SaveStatus } from "./use-autosave";
import { slotKey, useBuild, type BuildStatus, type Slot } from "./use-build";
import { usePublish } from "./use-publish";

/** Undo keeps this many steps per session (docs/spec.md → Editor). */
const UNDO_STEPS = 50;

type History = { site: Site; past: Site[] };
type Tab = "look" | "sections";
type MobileTab = "chat" | "page" | "look";

const btn =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-studio-line-2 bg-white/[.04] px-3.5 py-[7px] font-medium text-studio-ink no-underline hover:border-lime/45 disabled:cursor-default disabled:opacity-40 disabled:hover:border-studio-line-2";
const lime =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-lime bg-lime px-3.5 py-[7px] font-semibold text-ink shadow-[0_0_22px_-6px_rgba(214,247,107,.7)] disabled:cursor-default disabled:opacity-40 disabled:shadow-none";
const panel = "flex min-h-0 flex-col overflow-hidden bg-[linear-gradient(180deg,#0A1D11,#071509)]";

/** The canvas CSS, recompiled on the server when an edit adds a class it doesn't cover yet. */
function useCanvasCss(site: Site, initialCss: string, initialClasses: readonly string[], onError: () => void) {
  const [css, setCss] = useState(initialCss);
  const compiled = useRef(new Set(initialClasses));
  const latest = useRef(0);

  useEffect(() => {
    const missing = [...sectionClasses(site.sections)].filter((c) => !compiled.current.has(c) && isSafeClass(c));
    if (!missing.length) return;
    const classes = [...compiled.current, ...missing];
    const request = ++latest.current;
    startTransition(async () => {
      const result = await compileCanvasCss(classes).catch(() => ({ ok: false as const }));
      if (!result.ok) {
        onError();
        return;
      }
      for (const c of classes) compiled.current.add(c);
      if (request === latest.current) setCss(result.css);
    });
  }, [site.sections, onError]);

  /** Takes CSS the server already compiled (the AI build sends it with each section). */
  const adopt = useCallback((next: string, classes: readonly string[]) => {
    latest.current++; // any compile still running is now out of date
    compiled.current = new Set(classes);
    setCss(next);
  }, []);
  const known = useCallback(() => [...compiled.current], []);

  return { css, adopt, known };
}

/** The canvas placeholders for the build: planning, the next section being written, and failures. */
function buildPlaceholders(status: BuildStatus, slots: readonly Slot[], hasSections: boolean, building: boolean): Placeholder[] {
  if (!building) return [];
  if (status === "idle") return hasSections ? [] : [{ key: "empty", after: null, state: "empty" }];
  if (status === "planning") return [{ key: "planning", after: null, state: "planning" }];

  const result: Placeholder[] = [];
  let after: string | null = null;
  let writingShown = false;
  for (const slot of slots) {
    if (slot.state === "done") {
      after = slot.sectionId ?? after;
      continue;
    }
    if (slot.state === "skipped") continue;
    if (slot.state === "waiting") {
      // Sections arrive in order, so only the next one is shown as being written.
      if (status !== "building" || writingShown) continue;
      writingShown = true;
      result.push({ key: slotKey(slot.index), after, state: "writing", label: slot.name });
    } else {
      result.push({ key: slotKey(slot.index), after, state: slot.state, label: slot.name });
    }
  }
  return result;
}

/** The line under the site name: Draft, Live or Unpublished changes, and whether the draft is saved. */
function statusLabel(status: SaveStatus, live: boolean, changed: boolean): string {
  const state = !live ? "Draft" : changed ? "Unpublished changes" : "Live";
  switch (status) {
    case "off":
      return "Draft · demo";
    case "new":
      return state;
    case "saved":
      // Once live, "Live" already says the draft is safe; only a draft needs "Saved".
      return live ? state : `${state} · Saved`;
    case "pending":
    case "saving":
      return `${state} · Saving…`;
    case "error":
      return `${state} · Not saved, retrying`;
    case "blocked":
      return `${state} · Not saved`;
  }
}

type DialogName = "claim" | "live" | "settings";

export function Editor({
  initialSite,
  initialCss,
  initialClasses,
  saved,
  publish,
  demo = false,
  build = false,
  fromLanding = false,
  usage,
  team = false,
  account = null,
  canManage = true,
}: {
  initialSite: Site;
  initialCss: string;
  initialClasses: string[];
  /** What the database has for this site. Missing for a new site (saved with its first change) and the demo. */
  saved?: SavedState;
  /** The site's link name and live version. Missing for a new site and the demo. */
  publish?: PublishState;
  demo?: boolean;
  /** The site has no sections yet: the AI builds it from a prompt typed in the chat. */
  build?: boolean;
  /** Also start with the prompt waiting from the landing page, if there is one. */
  fromLanding?: boolean;
  /**
   * The user's plan and AI edits this month (plan from Clerk), and the Pro
   * plan's Clerk id for checkout. Missing for the demo, which shows no counter.
   */
  usage?: AiUsage & { planId: string | null };
  /** The site belongs to a team (a Clerk organization) rather than to one person. */
  team?: boolean;
  /** That team's id, or null for the person's own account. A new site is created there and nowhere else. */
  account?: string | null;
  /**
   * May publish, unpublish and rename it: always on a personal site, only
   * admins on a team site. Everyone on the team can still edit it.
   */
  canManage?: boolean;
}) {
  // Saved versions are the undo stack after a reload.
  const [history, setHistory] = useState<History>(() => ({ site: initialSite, past: saved?.versions.map((v) => v.site) ?? [] }));
  const historyRef = useRef(history);
  const site = history.site;

  const [selection, setSelection] = useState<Target | null>(null);
  const [reveal, setReveal] = useState(0);
  const [device, setDevice] = useState<Device>("desktop");
  const [preview, setPreview] = useState(false);
  const [rightOpen, setRightOpen] = useState(true);
  const [tab, setTab] = useState<Tab>("look");
  const [mobileTab, setMobileTab] = useState<MobileTab>(build ? "chat" : "page");
  const [follow, setFollow] = useState<{ key: string; n: number } | null>(null);
  const [accentPreview, setAccentPreview] = useState<string | null>(null);
  /** Each mode's colors from earlier in the session, so Light → Dark → Light comes back to the same palette. */
  const palettes = useRef<Partial<Record<ThemeMode, ThemeColors>>>({});
  /** True while the agent works on a change: hand edits wait, so its change lands on the page it saw. */
  const agentBusyRef = useRef(false);
  const [askFocus, setAskFocus] = useState(0);

  const { toast, show: showToast, hide: hideToast } = useToast();
  const onCssError = useCallback(() => showToast("Couldn’t load the styles for that change. It will look right after a reload."), [showToast]);
  const { css, adopt: adoptCss, known: knownClasses } = useCanvasCss(site, initialCss, initialClasses, onCssError);

  const getHistory = useCallback(() => historyRef.current, []);
  const [saveBlocked, setSaveBlocked] = useState<string | null>(null);
  /** A save refused for good (another tab saved a newer version, signed out): say why, with the way out. */
  const onSaveBlocked = useCallback(
    (message: string) => {
      setSaveBlocked(message);
      showToast(message, { label: "Reload", run: () => window.location.reload() });
    },
    [showToast],
  );
  const autosave = useAutosave({
    enabled: !demo,
    siteId: site.id,
    site,
    getHistory,
    saved,
    initialSite,
    onBlocked: onSaveBlocked,
    account,
    onWaiting: showToast,
  });
  const { noteEdit } = autosave;
  const published = usePublish({ siteId: site.id, initial: publish, flush: autosave.flush, getRevision: autosave.getRevision });
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const origin = useOrigin();

  /** A hand edit: the next save sends `site_edited` (at most once a minute per site, checked on the server). */
  const reportEdit = useCallback(
    (kind: Change["kind"]) => {
      if (kind !== "create") noteEdit(kind);
    },
    [noteEdit],
  );

  /**
   * Every change goes through here: run a site function on the current site,
   * keep the old one for undo, and count the edit. Returns the result, or null
   * if the function refused (the reason is shown as a toast).
   */
  const commit = useCallback(
    (run: (current: Site) => OpResult) => {
      if (agentBusyRef.current) {
        showToast("Hold on, the agent is still making your change.");
        return null;
      }
      const current = historyRef.current;
      const result = run(current.site);
      if (!result.ok) {
        showToast(result.error.message);
        return null;
      }
      const next = { site: result.site, past: [...current.past, current.site].slice(-UNDO_STEPS) };
      historyRef.current = next;
      setHistory(next);
      reportEdit(result.change.kind);
      return result;
    },
    [showToast, reportEdit],
  );

  const undo = useCallback(() => {
    if (agentBusyRef.current) {
      showToast("Hold on, the agent is still making your change.");
      return;
    }
    const current = historyRef.current;
    const previous = current.past.at(-1);
    if (!previous) {
      showToast("Nothing to undo");
      return;
    }
    const next = { site: previous, past: current.past.slice(0, -1) };
    historyRef.current = next;
    setHistory(next);
    setSelection(null);
  }, [showToast]);

  /** "Undo" on a toast: only if nothing else changed since, so it never undoes the wrong thing. */
  const undoAction = useCallback(
    (after: Site) => ({
      label: "Undo",
      run: () => {
        if (historyRef.current.site === after) undo();
      },
    }),
    [undo],
  );

  /**
   * Changes the AI build makes. Like `commit`, but not counted as a hand edit,
   * and the first draft itself isn't undoable step by step: it is where undo starts.
   */
  const apply = useCallback((run: (current: Site) => OpResult, undoable: boolean) => {
    const current = historyRef.current;
    const result = run(current.site);
    if (!result.ok) {
      console.error("The build's change was refused:", result.error.message);
      return null;
    }
    const next = { site: result.site, past: undoable ? [...current.past, current.site].slice(-UNDO_STEPS) : current.past };
    historyRef.current = next;
    setHistory(next);
    return result;
  }, []);

  const getSite = useCallback(() => historyRef.current.site, []);
  const followKey = useCallback((key: string) => setFollow((f) => ({ key, n: (f?.n ?? 0) + 1 })), []);

  const [editsLeft, setEditsLeft] = useState(usage?.left ?? 0);
  // A refresh (after upgrading, say) brings new numbers from the server: take them, keeping
  // the editor and its history. Between refreshes, the AI's answers keep the count.
  const serverUsage = usage ? `${usage.plan}:${usage.left}` : null;
  const [seenUsage, setSeenUsage] = useState(serverUsage);
  if (serverUsage !== seenUsage) {
    setSeenUsage(serverUsage);
    setEditsLeft(usage?.left ?? 0);
  }
  const [paywall, setPaywall] = useState<PaywallReason | null>(null);
  const free = usage?.plan !== "pro";
  /** Out of AI edits: the agent has said so; Free also gets the paywall. */
  const onLimit = useCallback((limit: AiLimit) => {
    setEditsLeft(0);
    if (limit.plan === "free") setPaywall("ai_limit");
  }, []);

  const log = useChatLog();
  const { start: startAi, retry: retryAi, skip: skipAi, ...ai } = useBuild({
    siteId: site.id,
    getSite,
    apply,
    adoptCss,
    knownClasses,
    follow: followKey,
    onNotice: showToast,
    say: log.say,
    onEditsLeft: setEditsLeft,
    onLimit,
  });

  /** A chat edit: the ops the server ran, replayed through the site functions as one undoable step. */
  const applyOps = useCallback(
    (ops: readonly SiteOp[]) => {
      const current = historyRef.current;
      const result = applySiteOps(current.site, ops);
      if (!result.ok) return result;
      const next = { site: result.site, past: [...current.past, current.site].slice(-UNDO_STEPS) };
      historyRef.current = next;
      setHistory(next);
      const changed = result.changes.find((c) => c.sectionId && result.site.sections.some((s) => s.id === c.sectionId));
      if (changed?.sectionId) followKey(changed.sectionId);
      return { ok: true as const, edit: { before: current.site, after: result.site } };
    },
    [followKey],
  );

  const agent = useAgent({
    siteId: site.id,
    getSite,
    applyOps,
    adoptCss,
    knownClasses,
    say: log.say,
    onEditsLeft: setEditsLeft,
    onLimit,
  });
  useEffect(() => {
    agentBusyRef.current = agent.busy;
  }, [agent.busy]);

  /** Undo on a change card. If more changed since, goes back to just before it, as a step ⌘Z can take back. */
  const undoAiEdit = useCallback(
    (itemId: number) => {
      const edit = agent.editFor(itemId);
      if (!edit) return;
      if (agentBusyRef.current) {
        showToast("Hold on, the agent is still making your change.");
        return;
      }
      const current = historyRef.current;
      if (current.site === edit.after) {
        undo();
      } else if (current.site !== edit.before) {
        const next = { site: edit.before, past: [...current.past, current.site].slice(-UNDO_STEPS) };
        historyRef.current = next;
        setHistory(next);
        setSelection(null);
        showToast("Undone, along with the changes made after it. ⌘Z brings those back.");
      }
      log.markUndone(itemId);
    },
    [agent, log, showToast, undo],
  );
  const building = ai.status === "planning" || ai.status === "building";
  const [lastPrompt, setLastPrompt] = useState("");
  const template = useRef<Template | null>(null);

  const startBuild = useCallback(
    async (prompt: string) => {
      setLastPrompt(prompt);
      setSelection(null);
      setMobileTab("page");
      const ok = await startAi(prompt, template.current);
      // The landing-page prompt has done its job once there is a draft.
      if (ok) clearPendingPrompt();
    },
    [startAi],
  );

  // Start with the prompt waiting from the landing page, if there is one.
  const { isLoaded, userId } = useAuth();
  const started = useRef(false);
  useEffect(() => {
    if (!build || !fromLanding || started.current || !isLoaded || !userId) return;
    started.current = true;
    const pending = readPendingPrompt(userId);
    if (!pending) return;
    if (pending.ownerId === null) claimPendingPrompt(userId);
    // If this build fails, the dashboard offers the prompt rather than sending them back here.
    markPendingPromptTried(true);
    template.current = pending.template;
    // Starting the build is a request to the server; its state updates belong after this effect.
    queueMicrotask(() => void startBuild(pending.prompt));
  }, [build, fromLanding, isLoaded, userId, startBuild]);

  const onPlaceholderAction = useCallback(
    (key: string, action: PlaceholderAction) => {
      const index = Number(key.replace(/^slot-/, ""));
      if (!Number.isInteger(index)) return;
      if (action === "retry") void retryAi(index);
      else skipAi(index);
    },
    [retryAi, skipAi],
  );

  // Leaving mid-build stops it, and leaving before a save lands loses the change: say so first.
  const unsaved = building || autosave.unsaved;
  useEffect(() => {
    if (!unsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [unsaved]);

  // ⌘Z and Escape outside the canvas (the canvas handles its own document).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key === "Escape") {
        setSelection(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [undo]);

  // --- Canvas ---------------------------------------------------------------

  const editAt = useCallback(
    (target: Target, change: (el: Element) => boolean | void) =>
      target.path ? commit((s) => editElement(s, target.sectionId, target.path ?? [], change)) : null,
    [commit],
  );

  const onCommitText = useCallback(
    (target: Target, html: string) =>
      !!editAt(target, (el) => {
        el.innerHTML = html;
      }),
    [editAt],
  );

  // One image upload or link import at a time. The selection's toolbar shows it running.
  const [uploading, setUploading] = useState<Target | null>(null);
  const uploadingRef = useRef(false);

  /** Uploads a file, or imports a link, into our storage, then shows it in the image or photo spot. */
  const putImage = useCallback(
    async (target: Target, image: DroppedImage) => {
      const path = target.path;
      if (!path) return;
      if (uploadingRef.current) {
        showToast("Hold on, an image is still uploading.");
        return;
      }
      const kind = inspectElement(historyRef.current.site, target.sectionId, path, (el) =>
        el.tagName === "IMG" || isSpot(el) ? imageKindOf(el) : null,
      );
      if (!kind) {
        showToast("That part of the page changed. Select it again.");
        return;
      }
      // What the section and the element were when the upload began, to find the same image after it.
      const sectionBefore = historyRef.current.site.sections.find((s) => s.id === target.sectionId)?.html;
      const elementBefore = elementHtml(historyRef.current.site, target.sectionId, path);
      uploadingRef.current = true;
      setUploading(target);
      setSelection(target);
      const result = "file" in image ? await uploadImageFile(image.file, kind) : await importImageLink(image.url, kind);
      uploadingRef.current = false;
      setUploading(null);
      if (!result.ok) {
        showToast(result.message);
        return;
      }
      // The section may have changed during the upload (undo, say), so the same path can now point at
      // another image. Edits elsewhere on the page don't matter; a different element here does.
      const now = historyRef.current.site;
      const sectionNow = now.sections.find((s) => s.id === target.sectionId)?.html;
      if (sectionNow !== sectionBefore && elementHtml(now, target.sectionId, path) !== elementBefore) {
        showToast("That part of the page changed while the image uploaded. Select the image again and add it once more.");
        return;
      }
      // placeImage still refuses anything that isn't an image or spot.
      const done = commit((s) => editElement(s, target.sectionId, path, (el) => placeImage(el, result.url)));
      if (done) showToast(kind === "photo" ? "Photo updated" : "Image updated", undoAction(done.site));
    },
    [commit, showToast, undoAction],
  );

  const onAction = useCallback(
    (target: Target, action: ToolbarAction) => {
      const id = target.sectionId;
      const restyle = (swap: (tokens: string[]) => string[]) => editAt(target, (el) => setClasses(el, swap(classTokens(el))));
      switch (action.type) {
        case "bold":
          return void restyle((t) => withBold(t, action.on));
        case "italic":
          return void restyle((t) => withItalic(t, action.on));
        case "align":
          return void restyle((t) => withAlign(t, action.align));
        case "link": {
          const done = editAt(target, (el) => {
            const a = el.tagName === "A" ? el : el.querySelector("a");
            if (!a) return false;
            a.setAttribute("href", action.href);
          });
          if (done) showToast("Link saved");
          return;
        }
        case "hide": {
          const done = restyle((t) => withHidden(t, true));
          if (done) {
            setSelection(null);
            showToast("Hidden. Bring it back under Sections.", undoAction(done.site));
          }
          return;
        }
        case "remove-image": {
          const done = editAt(target, (el) => el.remove());
          if (done) {
            setSelection(null);
            showToast("Image removed", undoAction(done.site));
          }
          return;
        }
        case "upload-image":
          return void putImage(target, { file: action.file });
        case "image-link":
          return void putImage(target, { url: action.url });
        case "select-section":
          return setSelection({ sectionId: id, path: null, kind: "section" });
        case "ask-ai":
          setMobileTab("chat");
          setAskFocus((n) => n + 1);
          return;
        case "move": {
          const index = historyRef.current.site.sections.findIndex((s) => s.id === id);
          return void commit((s) => moveSection(s, id, index + action.by));
        }
        case "duplicate": {
          const done = commit((s) => duplicateSection(s, id));
          if (done?.change.sectionId) setSelection({ sectionId: done.change.sectionId, path: null, kind: "section" });
          return;
        }
        case "delete": {
          const done = commit((s) => deleteSection(s, id));
          if (done) {
            setSelection(null);
            showToast(`${done.change.summary}.`, undoAction(done.site));
          }
          return;
        }
        case "hide-section": {
          const done = commit((s) => setSectionHidden(s, id, true));
          if (done) {
            setSelection(null);
            showToast("Hidden. Bring it back under Sections.", undoAction(done.site));
          }
          return;
        }
      }
    },
    [commit, editAt, putImage, showToast, undoAction],
  );

  // --- Panels ---------------------------------------------------------------

  const onTheme = useCallback((patch: ThemePatch) => void commit((s) => setTheme(s, patch)), [commit]);

  const onMode = useCallback(
    (mode: ThemeMode) => {
      const theme = historyRef.current.site.theme;
      if (theme.mode === mode) return;
      palettes.current[theme.mode] = theme.colors;
      commit((s) => setTheme(s, { mode, colors: palettes.current[mode] ?? MODE_PALETTES[mode] }));
    },
    [commit],
  );

  const onSectionCommand = useCallback(
    (command: SectionCommand) => {
      if (command.type === "show-element") {
        const { sectionId, path } = command.element;
        commit((s) => editElement(s, sectionId, path, (el) => setClasses(el, withHidden(classTokens(el), false))));
        return;
      }
      const id = command.id;
      const sections = historyRef.current.site.sections;
      const section = sections.find((s) => s.id === id);
      if (!section) return;
      switch (command.type) {
        case "select":
          setSelection({ sectionId: id, path: null, kind: "section" });
          setReveal((n) => n + 1);
          setMobileTab("page");
          return;
        case "toggle-hidden":
          commit((s) => setSectionHidden(s, id, !section.hidden));
          return;
        case "move":
          commit((s) => moveSection(s, id, sections.indexOf(section) + command.by));
          return;
        case "duplicate":
          commit((s) => duplicateSection(s, id));
          return;
        case "delete": {
          const done = commit((s) => deleteSection(s, id));
          if (done) showToast(`${done.change.summary}.`, undoAction(done.site));
          return;
        }
      }
    },
    [commit, showToast, undoAction],
  );

  // --- Saving ---------------------------------------------------------------

  const router = useRouter();
  const leaveToDashboard = useCallback(async () => {
    const ok = await autosave.flush();
    if (ok) {
      router.push("/dashboard");
      return;
    }
    // Saving can't work here any more (another tab saved, say): leaving loses the changes, so they choose.
    if (saveBlocked) {
      showToast(`${saveBlocked} Leaving now loses your latest changes.`, {
        label: "Leave anyway",
        run: () => router.push("/dashboard"),
      });
      return;
    }
    showToast("Couldn’t save your last change. Check your connection and try again.");
  }, [autosave, saveBlocked, router, showToast]);

  // --- Publishing -----------------------------------------------------------

  const live = published.state.publishedAt !== null;
  const liveUrl = origin && published.state.slug ? `${origin}/s/${published.state.slug}` : null;
  const draftKey = useMemo(() => publishKey(site), [site]);
  const changed = live && draftKey !== published.state.key;
  const reload = useMemo(() => ({ label: "Reload", run: () => window.location.reload() }), []);

  const onPublish = useCallback(async () => {
    if (!canManage) {
      showToast(ADMINS_ONLY);
      return;
    }
    if (saveBlocked) {
      showToast(saveBlocked, reload);
      return;
    }
    if (!historyRef.current.site.sections.some((s) => !s.hidden)) {
      showToast("There’s nothing to show yet. Add or show a section, then publish.");
      return;
    }
    if (!published.state.slug) {
      setDialog("claim");
      return;
    }
    const wasLive = published.state.publishedAt !== null;
    const failed = await published.publish(null);
    if (failed) {
      showToast(failed.message, failed.reason === "conflict" ? reload : undefined);
      return;
    }
    const url = `${window.location.origin}/s/${published.state.slug}`;
    if (wasLive) showToast("Your changes are live", { label: "View", run: () => window.open(url, "_blank", "noopener") });
    else setDialog("live");
  }, [canManage, saveBlocked, published, showToast, reload]);

  const onClaim = useCallback(
    async (slug: string) => {
      const failed = await published.publish(slug);
      if (failed) return failed.message;
      setDialog("live");
      return null;
    },
    [published],
  );

  const onUnpublish = useCallback(async () => {
    const failed = await published.unpublish();
    if (failed) return failed.message;
    showToast("Unpublished. Your site is offline.");
    return null;
  }, [published, showToast]);

  const onSavePage = useCallback((info: PageInfo) => !!commit((s) => setPageInfo(s, info)), [commit]);

  // --- Derived --------------------------------------------------------------

  const theme = useMemo(() => (accentPreview ? { ...site.theme, accent: accentPreview } : site.theme), [site.theme, accentPreview]);
  const siteName = site.page.title.split(/ · | \| | — /)[0] || "Untitled site";
  const sample = siteName.split(/\s+/)[0] || "Aa";
  // A change (by the agent, or undo) can take away what was selected.
  const label = selection ? targetLabel(site, selection.sectionId, selection.path) : null;
  const liveSelection = label ? selection : null;
  const context = liveSelection && label ? { label, kind: liveSelection.path ? ("element" as const) : ("section" as const) } : null;
  const canUndo = history.past.length > 0 && !building && !agent.busy;
  const placeholders = useMemo(
    () => buildPlaceholders(ai.status, ai.slots, site.sections.length > 0, build),
    [ai.status, ai.slots, site.sections.length, build],
  );

  const columns = preview
    ? "md:grid-cols-[0px_minmax(0,1fr)_0px]"
    : rightOpen
      ? "md:grid-cols-[340px_minmax(0,1fr)_300px]"
      : "md:grid-cols-[340px_minmax(0,1fr)_0px]";
  const onMobile = (t: MobileTab) => (preview || mobileTab !== t ? "max-md:hidden" : "");

  return (
    <div className="grid h-dvh grid-rows-[56px_minmax(0,1fr)] overflow-hidden bg-studio-bg text-[13.5px] leading-[1.45] text-studio-ink [color-scheme:dark] max-md:grid-rows-[56px_auto_minmax(0,1fr)]">
      <header className="flex min-w-0 items-center gap-2 border-b border-studio-line bg-[linear-gradient(180deg,#030C06,#071A0E)] px-3.5 md:gap-3">
        <Link
          href="/dashboard"
          title="Back to your sites"
          aria-label="Back to your sites"
          className="flex shrink-0 items-center"
          onClick={(e) => {
            if (!autosave.unsaved || e.metaKey || e.ctrlKey || e.shiftKey) return;
            // Save first, so the dashboard shows the latest version.
            e.preventDefault();
            void leaveToDashboard();
          }}
        >
          <LogoMark />
        </Link>
        <div className="flex min-w-0 flex-col border-l border-studio-line-2 pl-3 leading-[1.2]">
          <b className="truncate text-[13.5px]">{siteName}</b>
          <span className="truncate text-[12px] text-studio-muted" title={saveBlocked ?? undefined}>
            {team && "Team site · "}
            {published.state.slug && (
              <>
                {live && liveUrl ? (
                  <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="text-studio-muted underline-offset-2 hover:text-studio-ink hover:underline">
                    {displayUrl(origin, published.state.slug)}
                  </a>
                ) : (
                  displayUrl(origin, published.state.slug)
                )}
                {" · "}
              </>
            )}
            {ai.status === "planning"
              ? "Planning…"
              : building
                ? "Building…"
                : agent.busy
                  ? "Editing…"
                  : statusLabel(autosave.status, live, changed)}
          </span>
        </div>
        <span className="flex-1" />
        <div role="group" aria-label="Preview size" className="flex gap-0.5 rounded-[10px] border border-studio-line-2 bg-black/35 p-[3px]">
          {(
            [
              ["desktop", "Desktop preview", DesktopIcon],
              ["phone", "Phone preview", PhoneIcon],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-pressed={device === value}
              title={label}
              onClick={() => {
                setDevice(value);
                setMobileTab("page");
              }}
              className={`grid h-7 w-[38px] place-items-center rounded-[7px] ${device === value ? "bg-lime/15 text-lime" : "text-studio-muted hover:text-studio-ink"}`}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
        <span className="hidden flex-1 md:block" />
        {usage && (
          <span
            className="flex items-center gap-1.5 text-[12.5px] whitespace-nowrap text-studio-muted max-lg:hidden"
            title={`AI edits reset on the 1st of each month. ${free ? "Free" : "Pro"} includes ${usage.allowance}. Editing by hand is always free.`}
          >
            <i aria-hidden="true" className={`size-[7px] rounded-full ${editsLeft > 0 ? "bg-lime shadow-[0_0_6px_var(--color-lime)]" : "bg-danger"}`} />
            {editsLeft} AI {editsLeft === 1 ? "edit" : "edits"} left
          </span>
        )}
        <button type="button" className={btn} onClick={undo} disabled={!canUndo} title="Undo (⌘Z)" aria-label="Undo">
          ↶<span className="max-md:hidden"> Undo</span>
        </button>
        <button
          type="button"
          className={`${btn} max-md:hidden`}
          aria-pressed={preview}
          onClick={() => {
            setPreview((p) => !p);
            setSelection(null);
          }}
        >
          {preview ? "Exit preview" : "Preview"}
        </button>
        <button
          type="button"
          className={lime}
          onClick={() => void onPublish()}
          disabled={demo || building || agent.busy || published.busy || (live && !changed)}
          aria-busy={published.busy}
          title={
            demo
              ? "The demo can’t be published. Start your own site to publish it."
              : live && !changed
                ? "Everything is live"
                : !canManage
                  ? ADMINS_ONLY
                  : undefined
          }
        >
          {published.busy ? "Publishing…" : !live ? "Publish" : changed ? "Publish changes" : "Published ✓"}
        </button>
        <button
          type="button"
          onClick={() => setDialog("settings")}
          aria-label="Site settings"
          title="Site settings"
          className="inline-grid size-8 shrink-0 place-items-center rounded-lg text-studio-muted hover:bg-white/[.07] hover:text-studio-ink"
        >
          <SettingsIcon className="size-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => setRightOpen((o) => !o)}
          aria-label={rightOpen ? "Hide the Look panel" : "Show the Look panel"}
          aria-expanded={rightOpen}
          title="Toggle panel"
          className="hidden size-8 place-items-center rounded-lg text-studio-muted hover:bg-white/[.07] hover:text-studio-ink md:inline-grid"
        >
          <PanelIcon className="size-[18px]" />
        </button>
      </header>

      {/* Under 900px the editor is one pane at a time. */}
      <nav aria-label="Editor panes" className="flex gap-1 border-b border-studio-line bg-studio-panel p-2 md:hidden">
        {(
          [
            ["chat", "Chat"],
            ["page", "Page"],
            ["look", "Look"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mobileTab === value}
            onClick={() => setMobileTab(value)}
            className={`flex-1 rounded-lg p-[7px] font-medium ${mobileTab === value ? "bg-white/[.08] text-studio-ink" : "text-studio-muted"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className={`grid min-h-0 grid-cols-1 transition-[grid-template-columns] duration-250 ease-in-out ${columns}`}>
        <aside aria-label="Agent" className={`${panel} md:border-r md:border-studio-line ${onMobile("chat")} ${preview ? "md:border-0" : ""}`}>
          <ChatPanel
            items={log.items}
            context={context}
            onClearContext={() => setSelection(null)}
            demo={demo}
            build={build ? { status: ai.status, lastPrompt, onStart: startBuild } : undefined}
            agent={{
              busy: agent.busy,
              onAsk: (text) => void agent.ask(text, liveSelection, label),
              onUndo: undoAiEdit,
              focus: askFocus,
            }}
          />
        </aside>

        <div className={`min-h-0 min-w-0 ${preview ? "" : onMobile("page")}`}>
          <Canvas
            locked={agent.busy}
            sections={site.sections}
            theme={theme}
            css={css}
            device={device}
            interactive={!preview && !building}
            selection={liveSelection}
            reveal={reveal}
            onSelect={setSelection}
            onCommitText={onCommitText}
            onAction={onAction}
            onUndo={undo}
            onNotice={showToast}
            placeholders={placeholders}
            follow={follow}
            onPlaceholderAction={onPlaceholderAction}
            uploading={uploading}
            onDropImage={putImage}
          />
        </div>

        <aside
          aria-label="Look and sections"
          inert={building}
          className={`${panel} ${onMobile("look")} ${rightOpen && !preview ? "md:border-l md:border-studio-line" : ""}`}
        >
          <div role="tablist" className="flex gap-1 border-b border-studio-line p-2">
            {(
              [
                ["look", "Look"],
                ["sections", "Sections"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={`flex-1 rounded-lg p-[7px] font-medium ${tab === value ? "bg-white/[.08] text-studio-ink" : "text-studio-muted hover:text-studio-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="flex-1 overflow-auto pt-1 pb-15 md:min-w-[300px]">
            {tab === "look" ? (
              <LookPanel theme={site.theme} sample={sample} onTheme={onTheme} onMode={onMode} onAccentPreview={setAccentPreview} />
            ) : (
              <SectionsPanel sections={site.sections} onCommand={onSectionCommand} />
            )}
          </div>
        </aside>
      </div>

      <ClaimDialog
        open={dialog === "claim"}
        onClose={() => setDialog(null)}
        siteId={site.id}
        suggestion={suggestSlug(site.page.title)}
        onPublish={onClaim}
      />
      <LiveDialog
        open={dialog === "live"}
        onClose={() => setDialog(null)}
        slug={published.state.slug}
        onRemoveBadge={
          usage && free
            ? () => {
                setDialog(null);
                setPaywall("badge");
              }
            : undefined
        }
      />
      {usage && free && (
        <Paywall
          open={paywall !== null}
          onClose={() => setPaywall(null)}
          reason={paywall ?? "ai_limit"}
          planId={usage.planId}
          allowance={usage.allowance}
        />
      )}
      <SettingsDialog
        open={dialog === "settings"}
        onClose={() => setDialog(null)}
        siteId={site.id}
        demo={demo}
        state={published.state}
        page={site.page}
        onSavePage={onSavePage}
        onState={published.setState}
        onUnpublish={onUnpublish}
        canManage={canManage}
      />

      <Toast toast={toast} onDone={hideToast} />
    </div>
  );
}
