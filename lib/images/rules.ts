/**
 * What an uploaded image may be, shared by the browser (to fail fast with a
 * clear message) and the server (which decides). The server never trusts a
 * file's name or declared type: it reads the first bytes.
 */

/** Largest image we accept, uploaded or downloaded from a link. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/**
 * A profile photo or a project image. Decides the size the browser resizes an
 * upload to (docs/spec.md → Images) and the folder it's stored in.
 */
export type ImageKind = "photo" | "project";

export const IMAGE_KINDS: readonly ImageKind[] = ["photo", "project"];

/** Longest side, in pixels, an upload is resized to before it's sent. */
export const RESIZE_TO: Record<ImageKind, number> = { photo: 480, project: 1600 };

/** Raster formats every browser shows. No SVG: it can carry scripts. */
export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
} as const;

export type ImageType = keyof typeof IMAGE_TYPES;

/** For file pickers and messages. */
export const IMAGE_ACCEPT = Object.keys(IMAGE_TYPES).join(",");
export const IMAGE_FORMATS_TEXT = "JPG, PNG, WebP, GIF or AVIF";

export const isImageKind = (value: unknown): value is ImageKind => value === "photo" || value === "project";
export const isImageType = (value: string): value is ImageType => value in IMAGE_TYPES;

/** "4 MB", "820 KB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const TOO_BIG_MESSAGE = `That image is over ${formatBytes(MAX_IMAGE_BYTES)}. Pick a smaller one.`;
export const NOT_AN_IMAGE_MESSAGE = `That isn’t an image we can use. Try a ${IMAGE_FORMATS_TEXT} file.`;

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((b, i) => bytes[offset + i] === b);

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

/** The image type the bytes really are, from their signature, or null if they aren't one we accept. */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  if (bytes.length >= 6 && /^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return "image/gif";
  // ISO base media: a box of type "ftyp" whose major brand is AVIF (still or sequence).
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp" && /^avi[fs]$/.test(ascii(bytes, 8, 12))) return "image/avif";
  return null;
}
