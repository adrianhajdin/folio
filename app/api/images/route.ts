import { auth } from "@clerk/nextjs/server";
import { allow } from "@/lib/ai/rate-limit";
import type { ImageResponse } from "@/lib/images/api";
import { isImageKind, MAX_IMAGE_BYTES, TOO_BIG_MESSAGE } from "@/lib/images/rules";
import { ImageError, storeImage } from "@/lib/images/store";

/**
 * POST /api/images: a signed-in user uploads one image (multipart: `file`,
 * `kind`). The editor resizes it first; we check it's really an image of at
 * most 4 MB, store it in our Blob store and return its URL.
 */

/** Room for the multipart wrapping around a 4 MB file. */
const MAX_BODY_BYTES = MAX_IMAGE_BYTES + 64 * 1024;

const reply = (body: ImageResponse, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return reply({ ok: false, message: "Sign in to upload images." }, 401);

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return reply({ ok: false, message: TOO_BIG_MESSAGE }, 413);
  }
  if (!allow("image", userId)) {
    return reply({ ok: false, message: "That’s a lot of images in a short time. Try again in a while." }, 429);
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const kind = form?.get("kind");
  if (!(file instanceof File) || !isImageKind(kind)) {
    return reply({ ok: false, message: "Pick an image to upload." }, 400);
  }
  if (file.size > MAX_IMAGE_BYTES) return reply({ ok: false, message: TOO_BIG_MESSAGE }, 413);

  try {
    const url = await storeImage(new Uint8Array(await file.arrayBuffer()), kind);
    return reply({ ok: true, url });
  } catch (error) {
    if (error instanceof ImageError) return reply({ ok: false, message: error.message }, error.status);
    console.error("Image upload failed", error);
    return reply({ ok: false, message: "We couldn’t save that image. Try again." }, 500);
  }
}
