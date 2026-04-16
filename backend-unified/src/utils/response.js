/**
 * Standardized API Response Helpers
 */

export const successResponse = (res, data, message = "Success", statusCode = 200) => {
    return res.status(statusCode).json({
        success: true,
        message,
        data,
    });
};

export const errorResponse = (res, message = "Internal Server Error", statusCode = 500, error = null) => {
    // Log 500 errors for debugging
    if (statusCode === 500) {
        console.error("API Error:", error || message);
    }

    return res.status(statusCode).json({
        success: false,
        message,
        error: process.env.NODE_ENV === "development" ? (error?.message || error) : undefined,
    });
};

export default {
    successResponse,
    errorResponse,
};
