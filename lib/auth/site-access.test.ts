import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
const getOrganizationMembershipList = vi.fn();

vi.mock("@/lib/db/client", () => ({ db: { site: { findUnique: (...a: unknown[]) => findUnique(...a) } } }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(),
  clerkClient: async () => ({ users: { getOrganizationMembershipList } }),
}));

const { activeScope, managesNewSite, siteAccess } = await import("./site-access");

const memberships = (...list: [orgId: string, role: string][]) => ({
  data: list.map(([id, role]) => ({ organization: { id }, role })),
  totalCount: list.length,
});

beforeEach(() => {
  findUnique.mockReset();
  getOrganizationMembershipList.mockReset();
});

describe("siteAccess", () => {
  it("lets the owner manage a personal site", async () => {
    findUnique.mockResolvedValue({ ownerId: "user_a", orgId: null });
    const access = await siteAccess("s1", { userId: "user_a", orgId: null, orgRole: null });
    expect(access).toEqual({ kind: "allowed", scope: { ownerId: "user_a", orgId: null }, orgId: null, canManage: true });
  });

  it("hides someone else's personal site, even from a teammate", async () => {
    findUnique.mockResolvedValue({ ownerId: "user_a", orgId: null });
    expect(await siteAccess("s1", { userId: "user_b", orgId: "org_1", orgRole: "org:admin" })).toEqual({ kind: "denied" });
  });

  it("says a site that isn't saved yet is missing", async () => {
    findUnique.mockResolvedValue(null);
    expect(await siteAccess("s1", { userId: "user_a", orgId: null, orgRole: null })).toEqual({ kind: "missing" });
  });

  it("lets a member edit a team site but not manage it", async () => {
    findUnique.mockResolvedValue({ ownerId: "user_a", orgId: "org_1" });
    const access = await siteAccess("s1", { userId: "user_b", orgId: "org_1", orgRole: "org:member" });
    expect(access).toEqual({ kind: "allowed", scope: { orgId: "org_1" }, orgId: "org_1", canManage: false });
    expect(getOrganizationMembershipList).not.toHaveBeenCalled();
  });

  it("lets an admin manage a team site someone else created", async () => {
    findUnique.mockResolvedValue({ ownerId: "user_a", orgId: "org_1" });
    const access = await siteAccess("s1", { userId: "user_b", orgId: "org_1", orgRole: "org:admin" });
    expect(access).toMatchObject({ kind: "allowed", canManage: true });
  });

  it("checks Clerk when the site's team isn't the active account", async () => {
    findUnique.mockResolvedValue({ ownerId: "user_a", orgId: "org_2" });
    getOrganizationMembershipList.mockResolvedValue(memberships(["org_2", "org:admin"]));
    const access = await siteAccess("s1", { userId: "user_c", orgId: null, orgRole: null });
    expect(access).toMatchObject({ kind: "allowed", scope: { orgId: "org_2" }, canManage: true });
  });

  it("refuses a team site to someone who isn't on the team, its creator included once removed", async () => {
    findUnique.mockResolvedValue({ ownerId: "user_d", orgId: "org_3" });
    getOrganizationMembershipList.mockResolvedValue(memberships(["org_9", "org:admin"]));
    expect(await siteAccess("s1", { userId: "user_d", orgId: "org_9", orgRole: "org:admin" })).toEqual({ kind: "denied" });
  });
});

describe("new sites", () => {
  it("belong to the active account", () => {
    expect(activeScope({ userId: "user_a", orgId: null, orgRole: null })).toEqual({ ownerId: "user_a", orgId: null });
    expect(activeScope({ userId: "user_a", orgId: "org_1", orgRole: "org:member" })).toEqual({ orgId: "org_1" });
  });

  it("are managed by their creator on a personal account, and by admins on a team", () => {
    expect(managesNewSite({ userId: "user_a", orgId: null, orgRole: null })).toBe(true);
    expect(managesNewSite({ userId: "user_a", orgId: "org_1", orgRole: "org:admin" })).toBe(true);
    expect(managesNewSite({ userId: "user_a", orgId: "org_1", orgRole: "org:member" })).toBe(false);
  });
});
