import assert from "node:assert/strict";
import test from "node:test";
import { settleRedirectResult } from "../public/firestorm/auth-redirect.js";

test("reports a failed redirect result without rejecting auth initialization", async () => {
    const auth = {};
    const error = new Error("redirect failed");
    let reportedError;

    await settleRedirectResult(auth, async (receivedAuth) => {
        assert.equal(receivedAuth, auth);
        throw error;
    }, (receivedError) => {
        reportedError = receivedError;
    });

    assert.equal(reportedError, error);
});

test("does not report an error when redirect sign-in completes", async () => {
    let reported = false;

    await settleRedirectResult({}, async () => ({ user: { uid: "manager" } }), () => {
        reported = true;
    });

    assert.equal(reported, false);
});
