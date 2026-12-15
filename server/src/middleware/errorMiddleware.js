export function errorHandler(err, req, res, next) {
    // Delegate if the response has already started.
    if (res.headersSent) {
        return next(err);
    }

    // Handle malformed JSON request bodies.
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            error: {
                code: "VALIDATION_ERROR",
                message: "Invalid request data"
            }
        });
    }

    // Handle unexpected server errors.
    return res.status(500).json({
        success: false,
        error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected server error occurred"
        }
    });
}