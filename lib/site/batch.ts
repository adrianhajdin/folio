import { replaceElement } from "./element-edit";
import {
  deleteSection,
  duplicateSection,
  insertSection,
  moveSection,
  setPageInfo,
  setSectionHidden,
  setTheme,
  updateSection,
  type ThemePatch,
} from "./ops";
import type { Change, OpResult, PageInfo, Site } from "./types";

/**
 * A site function call written down as data, so a change made in one place can
 * be replayed somewhere else. The AI's chat edits run on the server, and the
 * editor replays the same list on its own copy of the site, through the same
 * site functions. New sections carry the id the server gave them, so both
 * copies end up identical.
 */
export type SiteOp =
  | { op: "setTheme"; patch: ThemePatch }
  | { op: "setPageInfo"; info: Partial<PageInfo> }
  /** `id`: the id the section got where the change was first made. Without it, a fresh one. */
  | { op: "insertSection"; id?: string; name: string; html: string; index: number }
  | { op: "updateSection"; id: string; name?: string; html?: string }
  | { op: "moveSection"; id: string; toIndex: number }
  | { op: "duplicateSection"; id: string; copyId?: string }
  | { op: "deleteSection"; id: string }
  | { op: "setSectionHidden"; id: string; hidden: boolean }
  /** One element in a section, addressed by its path (browser only, see `lib/site/element-edit.ts`). */
  | { op: "updateElement"; sectionId: string; path: number[]; html: string };

export function applySiteOp(site: Site, op: SiteOp): OpResult {
  switch (op.op) {
    case "setTheme":
      return setTheme(site, op.patch);
    case "setPageInfo":
      return setPageInfo(site, op.info);
    case "insertSection":
      return insertSection(site, { id: op.id, name: op.name, html: op.html, index: op.index });
    case "updateSection":
      return updateSection(site, op.id, { name: op.name, html: op.html });
    case "moveSection":
      return moveSection(site, op.id, op.toIndex);
    case "duplicateSection":
      return duplicateSection(site, op.id, op.copyId);
    case "deleteSection":
      return deleteSection(site, op.id);
    case "setSectionHidden":
      return setSectionHidden(site, op.id, op.hidden);
    case "updateElement":
      return replaceElement(site, op.sectionId, op.path, op.html);
  }
}

export type BatchResult = { ok: true; site: Site; changes: Change[] } | { ok: false; message: string };

/** Applies every op in order, or none of them: the first refusal stops the batch and nothing changes. */
export function applySiteOps(site: Site, ops: readonly SiteOp[]): BatchResult {
  let current = site;
  const changes: Change[] = [];
  for (const op of ops) {
    const result = applySiteOp(current, op);
    if (!result.ok) return { ok: false, message: result.error.message };
    current = result.site;
    changes.push(result.change);
  }
  return { ok: true, site: current, changes };
}
