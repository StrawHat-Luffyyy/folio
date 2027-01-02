import { beforeEach, expect, test, vi } from "vitest";
import { ownerPlan, proSince } from "./owner";

const ask = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({
  createClerkClient: () => ({ billing: { getUserBillingSubscription: ask } }),
}));

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));

const DAY = 24 * 60 * 60_000;
const item = (status: string, slug = "pro", ends = DAY) => ({ status, plan: { slug }, periodEnd: Date.now() + ends, createdAt: 1 });
const planWith = (...subscriptionItems: unknown[]) => {
  ask.mockResolvedValueOnce({ subscriptionItems });
  return ownerPlan("user_maya");
};

test.each(["active", "past_due", "canceled"])("Pro that is %s, until what was paid for ends", async (status) => {
  expect(await planWith(item("upcoming", "free_user"), item(status))).toBe("pro");
});

test.each([
  ["nothing", []],
  ["the free plan", [item("active", "free_user")]],
  ["a cancelled one that ran out", [item("canceled", "pro", -DAY), item("active", "free_user")]],
  ["an ended one", [item("ended")]],
  ["one that was never paid", [item("incomplete")]],
  ["one that hasn't begun", [item("upcoming")]],
])("%s is Free", async (_what, items) => {
  expect(await planWith(...items)).toBe("free");
});

test.each([undefined, null, NaN, "soon"])("Pro that began at %s is still Pro, without a made-up date", async (createdAt) => {
  const odd = { ...item("active"), createdAt };
  expect(await planWith(odd)).toBe("pro");
  ask.mockResolvedValueOnce({ subscriptionItems: [odd] });
  expect((await proSince("user_maya"))!.getTime()).toBeNaN();
});

test("no subscription is Free, and no answer is neither", async () => {
  ask.mockRejectedValueOnce({ status: 404 });
  expect(await ownerPlan("user_maya")).toBe("free");
  ask.mockRejectedValueOnce({ status: 500 });
  expect(await ownerPlan("user_maya")).toBeNull();
});
