import assert from "node:assert/strict";
import test from "node:test";
import { getAuthErrorMessage } from "../public/firestorm/auth-errors.js";

test("explains invalid email/password without exposing provider internals", () => {
    assert.equal(
        getAuthErrorMessage({ code: "auth/invalid-credential" }),
        "The email or password is incorrect.",
    );
});

test("gives actionable account-conflict and domain messages", () => {
    assert.match(getAuthErrorMessage({ code: "auth/email-already-in-use" }), /Sign in instead/);
    assert.match(getAuthErrorMessage({ code: "auth/unauthorized-domain" }), /not authorized/);
    assert.match(getAuthErrorMessage({ code: "auth/unauthorized-domain" }), /Authorized domains/);
});

test("uses a safe generic message for unrecognized provider errors", () => {
    assert.equal(
        getAuthErrorMessage({ code: "auth/unknown-provider-error" }),
        "Sign-in could not be completed. Try again or contact support.",
    );
});
