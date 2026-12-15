"use client";

import { useCallback, useState } from "react";
import { publishSite, unpublishSite, type Failure, type PublishState } from "@/lib/site/publish-api";

const NOT_LIVE: PublishState = { slug: null, publishedAt: null, key: null };

/**
 * Publishing from the editor. What gets published is what the server has
 * saved, never what the browser sends, so publishing first saves any change
 * still waiting, then publishes exactly that saved revision.
 */
export function usePublish({
  siteId,
  initial,
  flush,
  getRevision,
}: {
  siteId: string;
  initial?: PublishState;
  /** Autosave's flush: true once everything up to now is saved. */
  flush: () => Promise<boolean>;
  getRevision: () => number;
}) {
  const [state, setState] = useState<PublishState>(initial ?? NOT_LIVE);
  const [busy, setBusy] = useState(false);

  /** Publishes the draft as it is now, claiming `slug` on the first publish. Resolves with the failure, if any. */
  const publish = useCallback(
    async (slug: string | null): Promise<Failure | null> => {
      setBusy(true);
      try {
        for (let attempt = 0; ; attempt++) {
          if (!(await flush())) {
            return { ok: false, reason: "error", message: "Couldn’t save your latest changes, so nothing was published. Try again in a moment." };
          }
          const result = await publishSite(siteId, getRevision(), slug);
          if (result.ok) {
            setState(result.state);
            return null;
          }
          // An autosave of our own can land between the save and the publish: publish that one instead.
          if (result.reason !== "conflict" || attempt > 0) return result;
        }
      } finally {
        setBusy(false);
      }
    },
    [siteId, flush, getRevision],
  );

  const unpublish = useCallback(async (): Promise<Failure | null> => {
    setBusy(true);
    try {
      const result = await unpublishSite(siteId);
      if (!result.ok) return result;
      setState(result.state);
      return null;
    } finally {
      setBusy(false);
    }
  }, [siteId]);

  return { state, setState, busy, publish, unpublish };
}
