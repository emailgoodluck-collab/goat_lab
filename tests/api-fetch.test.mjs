import assert from "node:assert/strict";
import test from "node:test";
import { fetchWithTransientRetry } from "../public/firestorm/api-fetch.js";

test("retries temporary service errors until the player API is ready", async () => {
    const statuses = [503, 502, 200];
    const waits = [];
    const response = await fetchWithTransientRetry("/players", {
        fetchImpl: async () => ({ status: statuses.shift() }),
        wait: async (delay) => waits.push(delay),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(waits, [1_000, 2_000]);
});

test("does not retry permanent API errors", async () => {
    let attempts = 0;
    const response = await fetchWithTransientRetry("/players", {
        fetchImpl: async () => {
            attempts++;
            return { status: 404 };
        },
        wait: async () => assert.fail("permanent errors should not be retried"),
    });

    assert.equal(response.status, 404);
    assert.equal(attempts, 1);
});

test("stops retrying after the service wake-up window", async () => {
    let attempts = 0;
    const waits = [];
    const response = await fetchWithTransientRetry("/players", {
        fetchImpl: async () => {
            attempts++;
            return { status: 503 };
        },
        wait: async (delay) => waits.push(delay),
    });

    assert.equal(response.status, 503);
    assert.equal(attempts, 7);
    assert.deepEqual(waits, [1_000, 2_000, 4_000, 6_000, 8_000, 8_000]);
});

test("retries transient network failures but propagates other exceptions", async () => {
    let attempts = 0;
    const response = await fetchWithTransientRetry("/players", {
        fetchImpl: async () => {
            attempts++;
            if (attempts === 1) throw new TypeError("network unavailable");
            return { status: 200 };
        },
        wait: async () => {},
    });

    assert.equal(response.status, 200);
    assert.equal(attempts, 2);
});
