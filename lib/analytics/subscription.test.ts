import { beforeEach, expect, test, vi } from "vitest";
import { recordPlan } from "./subscription";

const now = vi.hoisted(() => ({
  user: null as { id: string; publicMetadata: Record<string, unknown> } | null,
  since: null as Date | null,
  events: [] as unknown[],
  tags: [] as string[],
}));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => now.user,
  clerkClient: async () => ({
    users: {
      updateUserMetadata: async (_id: string, { publicMetadata }: { publicMetadata: object }) => {
        now.user!.publicMetadata = { ...now.user!.publicMetadata, ...publicMetadata };
      },
    },
  }),
}));
vi.mock("next/cache", () => ({ updateTag: (tag: string) => void now.tags.push(tag) }));
vi.mock("@/lib/billing/owner", () => ({ planTag: (id: string) => `plan:${id}`, proSince: async () => now.since }));
vi.mock("./server", () => ({ trackServer: (...event: unknown[]) => void now.events.push(event) }));

beforeEach(() => {
  now.user = { id: "user_maya", publicMetadata: { signUpRecorded: true } };
  now.since = new Date(1000);
  now.events = [];
  now.tags = [];
});

test("sends the new subscription once, with a time that never changes", async () => {
  await recordPlan();
  await recordPlan();
  expect(now.events).toEqual([["user_maya", "subscription_started", { plan: "pro" }, new Date(1000)]]);
  expect(now.tags).toEqual(["plan:user_maya"]);
  expect(now.user!.publicMetadata).toEqual({ signUpRecorded: true, subscriptionRecorded: true, planSeen: "pro-1000" });
});

test("someone who comes back to Pro loses the badge again, without a second event", async () => {
  await recordPlan();
  now.since = null;
  expect(await recordPlan()).toBe("free");
  now.since = new Date(2000);
  expect(await recordPlan()).toBe("pro");
  expect(now.tags).toEqual(["plan:user_maya", "plan:user_maya", "plan:user_maya"]);
  expect(now.events).toHaveLength(1);
});

test("Pro that ended and began again unnoticed counts as a change", async () => {
  await recordPlan();
  now.since = new Date(2000);
  await recordPlan();
  await recordPlan();
  expect(now.tags).toEqual(["plan:user_maya", "plan:user_maya"]);
  expect(now.events).toHaveLength(1);
});

test("a start date that isn't one is sent as now", async () => {
  now.since = new Date(NaN);
  expect(await recordPlan()).toBe("pro");
  const [, , , at] = now.events[0] as [string, string, object, Date];
  expect(Math.abs(at.getTime() - Date.now())).toBeLessThan(5000);
});

test("sends nothing when Clerk says they aren't Pro, or nobody is signed in", async () => {
  now.since = null;
  await recordPlan();
  now.user = null;
  await recordPlan();
  expect(now.events).toEqual([]);
  expect(now.tags).toEqual([]);
});
