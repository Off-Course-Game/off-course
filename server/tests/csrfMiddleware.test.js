
import { after, test } from "node:test";
import assert from "node:assert/strict";

import { requireCsrfProtection } from "../src/middleware/csrfMiddleware.js";

const CLIENT_ORIGIN = "http://localhost:5173";

const originalClientUrl = process.env.CLIENT_URL;
process.env.CLIENT_URL = CLIENT_ORIGIN;

after(() => {
    if (originalClientUrl === undefined) {
        delete process.env.CLIENT_URL;
    } else {
        process.env.CLIENT_URL = originalClientUrl;
    }
});

// Creates mock request and response objects.
function runMiddleware(method, headers = {}) {
    const normalizedHeaders = Object.fromEntries(
        Object.entries(headers).map(([key, value]) => [
            key.toLowerCase(),
            value
        ])
    );

    const req = {
        method,
        get(name) {
            return normalizedHeaders[name.toLowerCase()];
        }
    };

    const res = {
        statusCode: null,
        body: null,

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(body) {
            this.body = body;
            return this;
        }
    };

    let nextCalled = false;

    requireCsrfProtection(req, res, () => {
        nextCalled = true;
    });

    return { req, res, nextCalled };
}

// 1. Safe methods bypass CSRF validation.

test("GET, HEAD and OPTIONS bypass CSRF validation", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
        const { nextCalled, res } = runMiddleware(method);

        assert.equal(nextCalled, true);
        assert.equal(res.statusCode, null);
    }
});

// 2. Valid modifying requests are accepted.

test("Valid POST, PATCH, PUT and DELETE requests are accepted", () => {
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
        const { nextCalled, res } = runMiddleware(method, {
            Origin: CLIENT_ORIGIN,
            "X-CSRF-Protection": "1"
        });

        assert.equal(nextCalled, true);
        assert.equal(res.statusCode, null);
    }
});

// 3. Missing Origin is rejected.

test("Request without Origin is rejected", () => {
    const { nextCalled, res } = runMiddleware("POST", {
        "X-CSRF-Protection": "1"
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.error.code, "CSRF_VALIDATION_FAILED");
});

// 4. Untrusted Origin is rejected.

test("Request from an unauthorized Origin is rejected", () => {
    const { nextCalled, res } = runMiddleware("POST", {
        Origin: "http://evil.example",
        "X-CSRF-Protection": "1"
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
});

// 5. Missing CSRF header is rejected.

test("Request without CSRF header is rejected", () => {
    const { nextCalled, res } = runMiddleware("POST", {
        Origin: CLIENT_ORIGIN
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
});

// 6. Incorrect CSRF header is rejected.

test("Request with incorrect CSRF header is rejected", () => {
    const { nextCalled, res } = runMiddleware("POST", {
        Origin: CLIENT_ORIGIN,
        "X-CSRF-Protection": "invalid"
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
});

// 7. Missing server configuration is rejected.

test("Request is rejected when CLIENT_URL is missing", () => {
    delete process.env.CLIENT_URL;

    try {
        const { nextCalled, res } = runMiddleware("POST", {
            Origin: CLIENT_ORIGIN,
            "X-CSRF-Protection": "1"
        });

        assert.equal(nextCalled, false);
        assert.equal(res.statusCode, 403);

    } finally {
        process.env.CLIENT_URL = CLIENT_ORIGIN;
    }
});
