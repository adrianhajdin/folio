/** What `/api/images` and `/api/images/import` answer with. */
export type ImageResponse = { ok: true; url: string } | { ok: false; message: string };
