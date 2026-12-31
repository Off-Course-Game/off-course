
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireCsrfProtection(req, res, next) {
    // Safe requests do not modify server data.
    if (SAFE_METHODS.has(req.method)) {
        return next();
    }

    const expectedOrigin = process.env.CLIENT_URL;
    const requestOrigin = req.get("Origin");
    const csrfHeader = req.get("X-CSRF-Protection");

    // Validate the request origin and CSRF header.
    if (
        !expectedOrigin ||
        requestOrigin !== expectedOrigin ||
        csrfHeader !== "1"
    ) {
        return res.status(403).json({
            success: false,
            error: {
                code: "CSRF_VALIDATION_FAILED",
                message: "Request origin or CSRF protection header is invalid"
            }
        });
    }

    return next();
}
