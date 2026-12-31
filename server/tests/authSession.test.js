
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

import {
    SESSION_DURATION_SECONDS,
    SESSION_COOKIE_NAME,
    createSessionToken,
    getSessionCookieOptions,
    setSessionCookie,
    clearSessionCookie
} from "../src/utils/authSession.js";

const originalSecret = process.env.JWT_SECRET;
const originalEnvironment = process.env.NODE_ENV;

const TEST_SECRET = "d02-test-secret-at-least-32-bytes-long";

process.env.JWT_SECRET = TEST_SECRET;
process.env.NODE_ENV = "development";

after(() => {
    if (originalSecret === undefined) {
        delete process.env.JWT_SECRET;
    } else {
        process.env.JWT_SECRET = originalSecret;
    }

    if (originalEnvironment === undefined) {
        delete process.env.NODE_ENV;
    } else {
        process.env.NODE_ENV = originalEnvironment;
    }
});

test("JWT contains correct user identity and expiry", () => {
    const token = createSessionToken("user-123");

    const payload = jwt.verify(
        token,
        TEST_SECRET,
        { algorithms: ["HS256"] }
    );

    assert.equal(payload.sub, "user-123");
    assert.ok(payload.iat);
    assert.ok(payload.exp);
    assert.equal(
        payload.exp - payload.iat,
        SESSION_DURATION_SECONDS
    );
});

test("JWT rejects missing or weak secret", () => {
    process.env.JWT_SECRET = "short";

    assert.throws(
        () => createSessionToken("user-123"),
        /JWT_SECRET/
    );

    process.env.JWT_SECRET = TEST_SECRET;
});

test("Cookie has the agreed security settings", () => {
    const options = getSessionCookieOptions();

    assert.equal(options.httpOnly, true);
    assert.equal(options.secure, false);
    assert.equal(options.sameSite, "lax");
    assert.equal(options.path, "/api");
    assert.equal(
        options.maxAge,
        SESSION_DURATION_SECONDS * 1000
    );
});

test("Cookie is Secure in production", () => {
    process.env.NODE_ENV = "production";

    assert.equal(
        getSessionCookieOptions().secure,
        true
    );

    process.env.NODE_ENV = "development";
});

test("setSessionCookie attaches the JWT to the response", () => {
    let captured;

    const response = {
        cookie(...args) {
            captured = args;
        }
    };

    setSessionCookie(response, "test-token");

    assert.equal(captured[0], SESSION_COOKIE_NAME);
    assert.equal(captured[1], "test-token");
    assert.equal(captured[2].httpOnly, true);
});

test("clearSessionCookie clears the correct cookie", () => {
    let captured;

    const response = {
        clearCookie(...args) {
            captured = args;
        }
    };

    clearSessionCookie(response);

    assert.equal(captured[0], SESSION_COOKIE_NAME);
    assert.equal(captured[1].path, "/api");
    assert.equal(captured[1].httpOnly, true);
    assert.equal(captured[1].maxAge, undefined);
});
