import "server-only";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { db } from "@/lib/db/client";

/**
 * Who may do what to a site (docs/spec.md → Teams).
 *
 * A site belongs to whoever was active when it was created: the person, or
 * their team (a Clerk organization). Everyone on a team can see and edit the
 * team's sites; only its admins can publish, unpublish, rename or delete them.
 * AI edits always count against the person making them, whoever owns the site.
 *
 * The session's active team is the fast path. A team site opened while another
 * account is active (a shared link, or a second tab after switching) is checked
 * against the person's memberships in Clerk instead, so switching in one tab
 * never breaks autosave in another.
 */

/** Clerk's default admin role. Admins manage a team's sites. */
export const TEAM_ADMIN_ROLE = "org:admin";

/** The signed-in person and the account they have active. */
export type Actor = {
  userId: string;
  /** The active team, or null while their personal account is active. */
  orgId: string | null;
  /** Their role in the active team. */
  orgRole: string | null;
};

/** The signed-in person, or null when signed out. */
export async function currentActor(): Promise<Actor | null> {
  const { userId, orgId, orgRole } = await auth();
  if (!userId) return null;
  return { userId, orgId: orgId ?? null, orgRole: orgRole ?? null };
}

/**
 * Narrows a database query to sites the actor can open. Every read and write in
 * lib/db adds it, so a site id on its own never reaches anyone else's site.
 */
export type SiteScope = { ownerId: string; orgId: null } | { orgId: string };

/** The sites of the account that is active right now: what the dashboard lists. */
export const activeScope = (actor: Actor): SiteScope =>
  actor.orgId ? { orgId: actor.orgId } : { ownerId: actor.userId, orgId: null };

export type SiteAccess = {
  scope: SiteScope;
  /** The team the site belongs to, or null for a personal site. */
  orgId: string | null;
  /** May publish, unpublish, rename and delete it: the owner of a personal site, or a team admin. */
  canManage: boolean;
};

export type AccessResult =
  | ({ kind: "allowed" } & SiteAccess)
  /** No site has this id: a new site, saved with its first change. */
  | { kind: "missing" }
  /** Someone else's site. Answer as if it didn't exist. */
  | { kind: "denied" };

/** What the actor may do with the site `siteId`. */
export async function siteAccess(siteId: string, actor: Actor): Promise<AccessResult> {
  const row = await db.site.findUnique({ where: { id: siteId }, select: { ownerId: true, orgId: true } });
  if (!row) return { kind: "missing" };

  if (!row.orgId) {
    return row.ownerId === actor.userId
      ? { kind: "allowed", scope: { ownerId: actor.userId, orgId: null }, orgId: null, canManage: true }
      : { kind: "denied" };
  }

  const role = row.orgId === actor.orgId ? actor.orgRole : await teamRole(actor.userId, row.orgId);
  if (!role) return { kind: "denied" };
  return { kind: "allowed", scope: { orgId: row.orgId }, orgId: row.orgId, canManage: role === TEAM_ADMIN_ROLE };
}

/** What a new site gets: it belongs to the active account. */
export const newSiteOwner = (actor: Actor) => ({ ownerId: actor.userId, orgId: actor.orgId });

/** Whether the actor will manage a site they create now: always on their own account, as an admin on a team. */
export const managesNewSite = (actor: Actor) => !actor.orgId || actor.orgRole === TEAM_ADMIN_ROLE;

/** The team's name, for headings. Null if Clerk can't be reached (the page says "Team" instead). */
export async function teamName(orgId: string): Promise<string | null> {
  try {
    const clerk = await clerkClient();
    return (await clerk.organizations.getOrganization({ organizationId: orgId })).name;
  } catch (error) {
    console.error(`Couldn't load the name of team ${orgId}`, error);
    return null;
  }
}

// --- Memberships outside the active team -------------------------------------

/**
 * Short, so someone removed from a team loses access within seconds, while an
 * editor saving every second in an inactive team's site doesn't ask Clerk every time.
 */
const MEMBERSHIP_TTL_MS = 15_000;
const memberships = new Map<string, { at: number; roles: Map<string, string> }>();

/** The person's role in a team, or null if they aren't on it. */
async function teamRole(userId: string, orgId: string): Promise<string | null> {
  const cached = memberships.get(userId);
  if (cached && Date.now() - cached.at < MEMBERSHIP_TTL_MS) return cached.roles.get(orgId) ?? null;

  const clerk = await clerkClient();
  const roles = new Map<string, string>();
  // Pages of 100; almost everyone is on far fewer teams than that.
  for (let offset = 0; ; offset += 100) {
    const page = await clerk.users.getOrganizationMembershipList({ userId, limit: 100, offset });
    for (const m of page.data) roles.set(m.organization.id, m.role);
    if (page.data.length < 100 || offset + 100 >= page.totalCount) break;
  }
  if (memberships.size > 10_000) memberships.clear();
  memberships.set(userId, { at: Date.now(), roles });
  return roles.get(orgId) ?? null;
}
