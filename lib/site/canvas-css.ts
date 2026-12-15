import "server-only";

import { classCandidates, compileClassesCss } from "./css";
import { EDITOR_CLASSES } from "./edits";

/** At most this many classes are compiled for one canvas, whatever a client sends. */
export const MAX_CANVAS_CLASSES = 4000;

/**
 * Canvas CSS for the editor: every class in these sections' HTML (hidden ones
 * too), the toolbar's classes, and any `known` classes the canvas already has
 * styles for, so swapping in the result never unstyles anything.
 */
export async function canvasCss(htmls: readonly string[], known: readonly string[] = []): Promise<{ css: string; classes: string[] }> {
  const classes = [
    ...new Set([...known.slice(0, MAX_CANVAS_CLASSES), ...classCandidates(htmls.join("\n")), ...EDITOR_CLASSES]),
  ];
  return { css: await compileClassesCss(classes), classes };
}
