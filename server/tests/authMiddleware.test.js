
import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import jwt from "jsonwebtoken";

import User from "../src/models/User.js";
import { requireAuth } from "../src/middleware/authMiddleware.js";
import { SESSION_COOKIE_NAME } from "../src/utils/authSession.js";

const JWT_SECRET = "d03-test-secret-that-is-at-least-32-bytes";
process.env.JWT_SECRET = JWT_SECRET;

const USER_ID = "507f1f77bcf86cd799439011";

const app = express();
app.use(cookieParser());

app.get("/protected", requireAuth, (req, res) => {
    res.status(200).json({
        success: true,
        data: { user: req.user }
    });
});

function createToken(secret = JWT_SECRET, options = {}) {
    return jwt.sign(
        { sub: USER_ID },
        secret,
        {
            algorithm: "HS256",
            expiresIn: 86400,
            ...options
        }
    );
}

// Mock the MongoDB user lookup.
async function withMockedUser(user, callback) {
    const originalFindById = User.findById;
    let requestedId = null;

    User.findById = (id) => {
        requestedId = id;

        return {
            select() {
                return this;
            },
            async lean() {
                if (user instanceof Error) {
                    throw user;
                }
                return user;
            }
        };
    };

    try {
        return await callback(() => requestedId);
    } finally {
        User.findById = originalFindById;
    }
}

function assertUnauthorized(response) {
    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
    assert.equal(response.body.error.code, "UNAUTHORIZED");
}

function createTestUser() {
    return {
        _id: { toString: () => USER_ID },
        username: "pirate123",
        email: "pirate@example.com",
        characterName: "Captain Maya",
        tutorialCompleted: false
    };
}

// 1. Valid authentication

test("Middleware accepts a valid JWT and attaches user to request", async () => {
    const user = createTestUser();
    const token = createToken();

    await withMockedUser(user, async (getRequestedId) => {
        const response = await request(app)
            .get("/protected")
            .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

        assert.equal(response.status, 200);
        assert.equal(getRequestedId(), USER_ID);

        assert.deepEqual(response.body.data.user, {
            id: USER_ID,
            username: "pirate123",
            email: "pirate@example.com",
            characterName: "Captain Maya",
            tutorialCompleted: false
        });
    });
});

// 2. Missing Cookie

test("Middleware rejects a request without authentication Cookie", async () => {
    const response = await request(app).get("/protected");

    assertUnauthorized(response);
});

// 3. Invalid JWT

test("Middleware rejects an invalid JWT", async () => {
    const response = await request(app)
        .get("/protected")
        .set("Cookie", `${SESSION_COOKIE_NAME}=invalid-token`);

    assertUnauthorized(response);
});

// 4. Invalid signature

test("Middleware rejects a JWT signed with another secret", async () => {
    const token = createToken("another-secret-that-is-also-long-enough");

    const response = await request(app)
        .get("/protected")
        .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

    assertUnauthorized(response);
});

// 5. Unsupported algorithm

test("Middleware rejects JWT signed with an unsupported algorithm", async () => {
    const token = jwt.sign(
        { sub: USER_ID },
        JWT_SECRET,
        { algorithm: "HS384", expiresIn: 86400 }
    );

    const response = await request(app)
        .get("/protected")
        .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

    assertUnauthorized(response);
});

// 6. Expired JWT

test("Middleware rejects an expired JWT", async () => {
    const issuedAt = Math.floor(Date.now() / 1000) - 86401;

    const token = jwt.sign(
        {
            sub: USER_ID,
            iat: issuedAt,
            exp: issuedAt + 86400
        },
        JWT_SECRET,
        { algorithm: "HS256" }
    );

    const response = await request(app)
        .get("/protected")
        .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

    assertUnauthorized(response);
});


// 7. Missing required JWT claims

test("Middleware rejects JWTs with missing required claims", async () => {
    const now = Math.floor(Date.now() / 1000);

    const tokens = [
        // Missing subject.
        jwt.sign(
            { iat: now, exp: now + 86400 },
            JWT_SECRET,
            { algorithm: "HS256" }
        ),

        // Missing expiration.
        jwt.sign(
            { sub: USER_ID, iat: now },
            JWT_SECRET,
            { algorithm: "HS256" }
        ),

        // Missing issued-at timestamp.
        jwt.sign(
            { sub: USER_ID, exp: now + 86400 },
            JWT_SECRET,
            { algorithm: "HS256", noTimestamp: true }
        )
    ];

    for (const token of tokens) {
        const response = await request(app)
            .get("/protected")
            .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

        assertUnauthorized(response);
    }
});

// 8. Invalid user ID

test("Middleware rejects JWT with an invalid user ID", async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = jwt.sign(
        {
            sub: "not-a-valid-object-id",
            iat: now,
            exp: now + 86400
        },
        JWT_SECRET,
        { algorithm: "HS256" }
    );

    const response = await request(app)
        .get("/protected")
        .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

    assertUnauthorized(response);
});

// 9. Incorrect session duration

test("Middleware rejects JWT with an incorrect session duration", async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = jwt.sign(
        {
            sub: USER_ID,
            iat: now,
            exp: now + 3600
        },
        JWT_SECRET,
        { algorithm: "HS256" }
    );

    const response = await request(app)
        .get("/protected")
        .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

    assertUnauthorized(response);
});

// 10. User does not exist

test("Middleware rejects a valid JWT when user no longer exists", async () => {
    const token = createToken();

    await withMockedUser(null, async () => {
        const response = await request(app)
            .get("/protected")
            .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

        assertUnauthorized(response);
    });
});

// 11. Database failure

test("Middleware returns 500 when database lookup fails", async () => {
    const token = createToken();
    const originalConsoleError = console.error;

    console.error = () => { };

    try {
        await withMockedUser(
            new Error("Database unavailable"),
            async () => {
                const response = await request(app)
                    .get("/protected")
                    .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);

                assert.equal(response.status, 500);
                assert.equal(
                    response.body.error.code,
                    "INTERNAL_ERROR"
                );
            }
        );
    } finally {
        console.error = originalConsoleError;
    }
});
