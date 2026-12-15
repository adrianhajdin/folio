import type { ImageResponse } from "./api";
import {
  formatBytes,
  IMAGE_FORMATS_TEXT,
  isImageType,
  MAX_IMAGE_BYTES,
  NOT_AN_IMAGE_MESSAGE,
  RESIZE_TO,
  TOO_BIG_MESSAGE,
  type ImageKind,
} from "./rules";

/**
 * Browser-only: gets an image from the user's device or a link into our Blob
 * store. Uploads are resized here first (a profile photo to 480px, a project
 * image to 1600px), which also drops camera metadata like GPS location.
 */

export type ImageResult = ImageResponse;

const QUALITY = 0.86;
/** Formats that can have transparent pixels. */
const TRANSPARENT_TYPES = new Set(["image/png", "image/webp", "image/avif"]);

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/** Resizes and re-encodes an image file. Returns the file itself when it can't do better (an animated GIF). */
async function prepare(file: File, kind: ImageKind): Promise<Blob> {
  // Re-encoding would keep only the first frame of an animation.
  if (file.type === "image/gif") return file;

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) throw new Error(NOT_AN_IMAGE_MESSAGE);
  const max = RESIZE_TO[kind];
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // WebP keeps transparency and is small. A browser that can't write it hands back PNG,
  // which also keeps transparency: use it for formats that can have any, JPEG for the rest.
  const webp = await canvasToBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") return webp;
  const transparent = TRANSPARENT_TYPES.has(file.type);
  if (transparent && webp?.type === "image/png") return webp;
  const fallback = await canvasToBlob(canvas, transparent ? "image/png" : "image/jpeg");
  return fallback ?? file;
}

const failed = (message: string): ImageResult => ({ ok: false, message });

async function send(url: string, init: RequestInit): Promise<ImageResult> {
  try {
    const res = await fetch(url, init);
    const body = (await res.json().catch(() => null)) as ImageResult | null;
    if (body && typeof body.ok === "boolean") return body;
    if (res.status === 413) return failed(TOO_BIG_MESSAGE);
    return failed("We couldn’t save that image. Try again.");
  } catch {
    return failed("We couldn’t reach Folio. Check your connection and try again.");
  }
}

/** Checks, resizes and uploads a file. Never throws: failures come back with a message for people. */
export async function uploadImageFile(file: File, kind: ImageKind): Promise<ImageResult> {
  if (!isImageType(file.type)) return failed(`That isn’t an image we can use. Try a ${IMAGE_FORMATS_TEXT} file.`);
  if (file.size > MAX_IMAGE_BYTES) {
    return failed(`That image is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_IMAGE_BYTES)}, so pick a smaller one.`);
  }
  let blob: Blob;
  try {
    blob = await prepare(file, kind);
  } catch (error) {
    return failed(error instanceof Error ? error.message : NOT_AN_IMAGE_MESSAGE);
  }
  const form = new FormData();
  form.append("file", blob, file.name);
  form.append("kind", kind);
  return send("/api/images", { method: "POST", body: form });
}

/** Has our server download the image at a link into our storage. */
export function importImageLink(url: string, kind: ImageKind): Promise<ImageResult> {
  return send("/api/images/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, kind }),
  });
}

/**
 * What someone pasted in the image link box, as a full URL, or an error.
 * Accepts a bare `example.com/photo.jpg` too.
 */
export function normalizeImageLink(input: string): { ok: true; url: string } | { ok: false; message: string } {
  const value = input.trim();
  if (!value) return { ok: false, message: "Paste a link to an image, or press Escape." };
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if ((url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".")) return { ok: true, url: url.href };
  } catch {
    // falls through
  }
  return { ok: false, message: "That doesn’t look like a web link. It should start with https://" };
}
