
// Neutralized validation middleware for GST-AI
export const validateGSTR1Generation = (req, res, next) => next();
export const validateGetReports = (req, res, next) => next();
export const validateDownloadReport = (req, res, next) => next();
export const validateAnalytics = (req, res, next) => next();

// Sanitizer - kept as it is harmless and might prevent basic XSS
export const sanitizeBody = (req, res, next) => {
    if (req.body && typeof req.body === 'object') {
        Object.keys(req.body).forEach((key) => {
            if (typeof req.body[key] === "string") {
                req.body[key] = req.body[key].trim().replace(/[<>]/g, "");
            }
        });
    }
    next();
};
