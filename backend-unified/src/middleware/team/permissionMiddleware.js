export function buildContext(req, res, next) {
  const ctx = {
    tokenType: req.auth?.tokenType || null,
    userId: req.auth?.userId || null,
    employeeId: req.auth?.employeeId || null,
    companyId: req.auth?.companyId || null,
    role: req.auth?.role || null
  };

  // Attach both → compatible with all services
  req.context = ctx;
  if (!req.auth) {
    req.auth = ctx;
  }
  next();
}
