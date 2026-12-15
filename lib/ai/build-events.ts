import type { Template } from "@/lib/analytics/events";
import type { AiLimit } from "@/lib/billing/plans";
import type { Brief } from "./brief";

/**
 * What `/api/build` streams to the editor: one JSON object per line
 * (newline-delimited JSON), in this order: `start`, `brief`, then one
 * `section` or `section_failed` per planned section in page order, then
 * `done`. `error` can come at any point and ends the stream.
 */

export type BuildRequest = {
  siteId: string;
  prompt: string;
  template: Template | null;
};

export type BuildEvent =
  /** The build's trace id. Send it back with a section retry so it joins the same trace. */
  /** `editsLeft`: AI edits left this month, after this build took one. */
  | { type: "start"; traceId: string; editsLeft: number }
  | { type: "brief"; brief: Brief }
  | {
      type: "section";
      /** Position in `brief.sections`. */
      index: number;
      name: string;
      /** Already cleaned by the site functions on the server. */
      html: string;
      /** Canvas CSS for every section so far plus the editor's toolbar classes. */
      css: string;
      /** The classes `css` covers. */
      classes: string[];
      /**
       * Proof for a section retry that it belongs to this build. Comes with
       * the sections, since a build that put none on the page gave its AI edit
       * back, and then its retries aren't free.
       */
      retryPass: string;
    }
  | { type: "section_failed"; index: number; name: string }
  | { type: "done"; sections: number; failed: number; durationMs: number }
  /** `editsLeft` is set when the build gave its AI edit back. */
  | { type: "error"; message: string; editsLeft?: number };

/** The JSON body of a build that didn't start (any non-2xx). `limit` comes with HTTP 402. */
export type BuildRefusal = { message: string; limit?: AiLimit };

export type RetrySectionRequest = {
  siteId: string;
  traceId: string;
  prompt: string;
  template: Template | null;
  brief: Brief;
  /** From the build's `brief` event. */
  retryPass: string;
  index: number;
  /** Classes the canvas CSS already covers, so the reply's CSS covers them too. */
  classes: string[];
};

export type RetrySectionResponse =
  | { ok: true; name: string; html: string; css: string; classes: string[] }
  | { ok: false; message: string };
