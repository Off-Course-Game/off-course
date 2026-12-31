
import jwt from "jsonwebtoken";

export const SESSION_COOKIE_NAME = "off_course_session";

export const SESSION_DURATION_SECONDS = 86400;
const SESSION_DURATION_MS = SESSION_DURATION_SECONDS * 1000;

export function assertSessionConfiguration() {
    const secret = process.env.JWT_SECRET;

    if (
        typeof secret !== "string" ||
        Buffer.byteLength(secret, "utf8") < 32
    ) {
        throw new Error("JWT_SECRET is missing or too short");
    }

    return secret;
}

// Create a signed JWT for an authenticated user.
export function createSessionToken(userId) {
    assertSessionConfiguration();

    const secret = process.env.JWT_SECRET;

    if (typeof userId !== "string" || !userId.trim()) {
        throw new Error("Invalid user ID");
    }

    return jwt.sign(
        { sub: userId },
        secret,
        {
            algorithm: "HS256",
            expiresIn: SESSION_DURATION_SECONDS
        }
    );
}

// Cookie options shared by login, registration and logout.
export function getSessionCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api",
        maxAge: SESSION_DURATION_MS
    };
}

// Attach the JWT to the HTTP response cookie.
export function setSessionCookie(res, token) {
    res.cookie(
        SESSION_COOKIE_NAME,
        token,
        getSessionCookieOptions()
    );
}

// Clear the authentication cookie.
export function clearSessionCookie(res) {
    const options = getSessionCookieOptions();
    delete options.maxAge;

    res.clearCookie(SESSION_COOKIE_NAME, options);
}
