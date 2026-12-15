import { auth } from "@clerk/nextjs/server";
import { allow } from "@/lib/ai/rate-limit";
import type { ImageResponse } from "@/lib/images/api";
import { downloadImage } from "@/lib/images/download";
import { isImageKind } from "@/lib/images/rules";
import { ImageError, storageHost, STORAGE_MISSING_MESSAGE, storeImage } from "@/lib/images/store";

/**
 * POST /api/images/import: `{ url, kind }`. Downloads the image a pasted link
 * points to and stores our own copy, so a page only ever loads images from
 * our storage. A link that is already in our store is returned as is.
 */

export const maxDuration = 30;

const MAX_URL_LENGTH = 2048;

const reply = (body: ImageResponse, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return reply({ ok: false, message: "Sign in to add images." }, 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  const kind = body?.kind;
  if (!url) return reply({ ok: false, message: "Paste a link to an image first." }, 400);
  if (url.length > MAX_URL_LENGTH) return reply({ ok: false, message: "That link is too long. Paste the image’s own address." }, 400);
  if (!isImageKind(kind)) return reply({ ok: false, message: "Select an image first." }, 400);

  const host = storageHost();
  if (!host) return reply({ ok: false, message: STORAGE_MISSING_MESSAGE }, 503);
  // Already ours (copied from another site of theirs, say): nothing to download.
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && parsed.hostname === host && parsed.port === "" && !parsed.username) {
      return reply({ ok: true, url: parsed.href });
    }
  } catch {
    // Not a full URL: downloadImage explains.
  }

  if (!allow("image", userId)) {
    return reply({ ok: false, message: "That’s a lot of images in a short time. Try again in a while." }, 429);
  }

  try {
    const stored = await storeImage(await downloadImage(url), kind);
    return reply({ ok: true, url: stored });
  } catch (error) {
    if (error instanceof ImageError) return reply({ ok: false, message: error.message }, error.status);
    console.error("Image import failed", error);
    return reply({ ok: false, message: "We couldn’t save that image. Try again." }, 500);
  }
}
