import "server-only";
import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { normalizeImageHost } from "@/lib/site/sanitize";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, NOT_AN_IMAGE_MESSAGE, sniffImageType, TOO_BIG_MESSAGE, type ImageKind } from "./rules";

/**
 * Puts an image in our public Blob store. Every image a site shows comes
 * through here (or is a template photo), so the sanitizer can allow exactly
 * one image host.
 */

export class ImageError extends Error {
  constructor(
    message: string,
    /** HTTP status for the route to answer with. */
    readonly status = 400,
  ) {
    super(message);
  }
}

const FOLDER: Record<ImageKind, string> = { photo: "photos", project: "images" };

/** A year: every upload gets a new name, so a stored file never changes. */
const CACHE_SECONDS = 365 * 24 * 60 * 60;

export const STORAGE_MISSING_MESSAGE = "Image uploads aren’t set up yet. Try again later.";

/** The Blob token and the host the sanitizer allows. Without both, an upload would be removed on save. */
export function storageHost(): string | null {
  const host = normalizeImageHost(process.env.NEXT_PUBLIC_BLOB_HOST);
  return process.env.BLOB_READ_WRITE_TOKEN && host ? host : null;
}

/** Checks the bytes are an image we accept, stores them, and returns the public URL. */
export async function storeImage(bytes: Uint8Array, kind: ImageKind): Promise<string> {
  const host = storageHost();
  if (!host) {
    console.error("Image storage is not configured: set BLOB_READ_WRITE_TOKEN and NEXT_PUBLIC_BLOB_HOST.");
    throw new ImageError(STORAGE_MISSING_MESSAGE, 503);
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new ImageError(TOO_BIG_MESSAGE, 413);
  const type = sniffImageType(bytes);
  if (!type) throw new ImageError(NOT_AN_IMAGE_MESSAGE, 415);

  const pathname = `${FOLDER[kind]}/${randomUUID()}.${IMAGE_TYPES[type]}`;
  const blob = await put(pathname, Buffer.from(bytes), {
    access: "public",
    contentType: type, // what the bytes are, never what the client said
    addRandomSuffix: false,
    cacheControlMaxAge: CACHE_SECONDS,
  });

  // A token for one store and a host for another would save images that are then removed.
  if (new URL(blob.url).hostname !== host) {
    console.error(`Uploaded to ${new URL(blob.url).hostname}, but NEXT_PUBLIC_BLOB_HOST is ${host}.`);
    // Nothing will ever show it, so don't leave it behind.
    await del(blob.url).catch((error) => console.error("Couldn't delete the stray upload", error));
    throw new ImageError(STORAGE_MISSING_MESSAGE, 503);
  }
  return blob.url;
}
