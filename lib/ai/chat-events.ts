import type { AiEditScope } from "@/lib/analytics/events";
import type { AiLimit } from "@/lib/billing/plans";
import type { SiteOp } from "@/lib/site/batch";
import type { PageInfo, Section, Theme } from "@/lib/site/types";

/**
 * What the editor sends to `/api/chat` and gets back. The editor sends its
 * copy of the site with each request, not just the id: autosave runs a moment
 * behind, and the AI must change the page the user is looking at. The server
 * checks the site is theirs and cleans the copy through the site functions
 * before the AI sees it.
 */

/** What's selected on the canvas. `path` null means the whole section. */
export type ChatSelection = {
  sectionId: string;
  path: number[] | null;
  /** The selected element's HTML, when `path` is set. */
  html: string | null;
  /** What the editor calls it, e.g. Heading or Button. */
  label?: string;
};

/** An earlier message in this chat, so follow-ups like "a bit more" make sense. */
export type ChatTurn = { role: "user" | "assistant"; text: string };

export type ChatRequest = {
  siteId: string;
  message: string;
  site: { page: PageInfo; theme: Theme; sections: Section[] };
  selection: ChatSelection | null;
  history: ChatTurn[];
  /** Classes the canvas CSS already covers, so the reply's CSS covers them too. */
  classes: string[];
};

/** One line of a change card: the site function and what it did. */
export type ChangeLine = { tool: string; text: string };

export type ChatResponse =
  | {
      ok: true;
      /** The agent's reply, in a sentence or two. */
      message: string;
      scope: AiEditScope;
      /** Replay these, in order, through `applySiteOps`. Empty when nothing changed. */
      ops: SiteOp[];
      changes: ChangeLine[];
      /** Canvas CSS covering the page after the change, and the classes it covers. */
      css: string;
      classes: string[];
      /** AI edits left this month after this request. */
      editsLeft: number;
    }
  | {
      ok: false;
      message: string;
      /** Set (with HTTP 402) when the month's AI edits are used up. */
      limit?: AiLimit;
      /** AI edits left, when the request got its edit back after failing. */
      editsLeft?: number;
    };

export const MAX_CHAT_MESSAGE = 2000;
export const MAX_CHAT_HISTORY = 6;
