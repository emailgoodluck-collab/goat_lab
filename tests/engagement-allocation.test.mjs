import assert from "node:assert/strict";
import test from "node:test";
import { allocateEngagementPool } from "../dist/engagement-allocation.js";

test("distributes a funded pool proportionally to qualifying engagement units", () => {
  const result = allocateEngagementPool(10_000, [
    { userId: "manager-a", units: 250 },
    { userId: "manager-b", units: 750 },
  ]);

  assert.deepEqual(result, {
    poolMinor: 10_000,
    totalUnits: 1_000,
    allocations: [
      { userId: "manager-a", units: 250, amountMinor: 2_500 },
      { userId: "manager-b", units: 750, amountMinor: 7_500 },
    ],
  });
});

test("uses deterministic largest-remainder rounding and allocates every cent", () => {
  const result = allocateEngagementPool(10_001, [
    { userId: "manager-c", units: 1 },
    { userId: "manager-a", units: 1 },
    { userId: "manager-b", units: 1 },
  ]);

  assert.deepEqual(result.allocations, [
    { userId: "manager-a", units: 1, amountMinor: 3_334 },
    { userId: "manager-b", units: 1, amountMinor: 3_334 },
    { userId: "manager-c", units: 1, amountMinor: 3_333 },
  ]);
  assert.equal(result.allocations.reduce((sum, item) => sum + item.amountMinor, 0), 10_001);
});

test("leaves a pool unallocated when there are no qualifying units", () => {
  assert.deepEqual(allocateEngagementPool(10_000, [
    { userId: "inactive-user", units: 0 },
  ]), {
    poolMinor: 10_000,
    totalUnits: 0,
    allocations: [],
  });
});

test("does not create allocations when the funded pool is empty", () => {
  assert.deepEqual(allocateEngagementPool(0, [
    { userId: "active-user", units: 5 },
  ]), {
    poolMinor: 0,
    totalUnits: 5,
    allocations: [],
  });
});

test("rejects malformed pools, participant identifiers, duplicate users, and units", () => {
  assert.throws(() => allocateEngagementPool(-1, []), /invalid_engagement_pool/);
  assert.throws(() => allocateEngagementPool(1.5, []), /invalid_engagement_pool/);
  assert.throws(() => allocateEngagementPool(1, [{ userId: " ", units: 1 }]), /invalid_engagement_participant/);
  assert.throws(() => allocateEngagementPool(1, [
    { userId: "same-user", units: 1 },
    { userId: "same-user", units: 1 },
  ]), /invalid_engagement_participant/);
  assert.throws(() => allocateEngagementPool(1, [{ userId: "user", units: -1 }]), /invalid_engagement_units/);
  assert.throws(() => allocateEngagementPool(1, [{ userId: "user", units: 0.5 }]), /invalid_engagement_units/);
  assert.throws(() => allocateEngagementPool(1, [
    { userId: "manager-a", units: Number.MAX_SAFE_INTEGER },
    { userId: "manager-b", units: 1 },
  ]), /engagement_units_overflow/);
});
