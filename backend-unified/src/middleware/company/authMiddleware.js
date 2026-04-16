
/**
 * Tenant Auth - Requires both user identity AND active company
 * Use for routes that operate on existing company data
 */
export const tenantAuth = (req, res, next) => {
  const userId = req.auth.userId || null;
  const employeeId = req.auth.employeeId || null;
  const companyId = req.auth.companyId || null;
  const tokenType = req.auth.tokenType || null;

  // Require one identity
  if (!userId && !employeeId) {
    return res.status(401).json({ success: false, message: "Unauthorized: missing identity" });
  }

  // Require company id always
  if (!companyId) {
    return res.status(400).json({ success: false, message: "No active company selected" });
  }

  req.auth = {
    userId,
    employeeId,
    companyId,
    tokenType,
  };

  next();
};

/**
 * User Auth - Only requires user identity, NOT company
 * Use for routes where user doesn't need an active company (e.g., creating first company)
 */
export const userAuth = (req, res, next) => {
  const userId = req.auth.userId || null;
  const tokenType = req.auth.tokenType || null;
  const companyId = req.auth.companyId || null; // Optional

  if (!userId) {
    return res.status(401).json({ success: false, message: "Unauthorized: user identity required" });
  }

  req.auth = {
    userId,
    companyId, // May be null for first company creation
    tokenType,
  };
  next();
};
