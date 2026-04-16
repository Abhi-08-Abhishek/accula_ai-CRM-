import jwt from "jsonwebtoken";
import prisma from "../../utils/prisma.js";
import { createLogger } from "./logger.js";

const JWT_SECRET = process.env.JWT_SECRET;
const logger = createLogger("auth");

export async function unifiedAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }

    /* ================= ADMIN ================= */
    if (decoded.tokenType === "admin") {
      req.auth = {
        tokenType: "admin",
        adminId: decoded.adminId,
        email: decoded.email,
        role: decoded.role,
        isSuperAdmin: decoded.role === "SuperAdmin",
        isAdmin: true,
      };
      req.context = req.auth; // Fallback for legacy controllers
      return next();
    }

    /* ================= USER ================= */
    if (decoded.userId) {
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, activeCompanyId: true },
      });

      if (!user) {
        return res.status(401).json({ success: false, message: "User not found" });
      }

      req.auth = {
        tokenType: "user",
        userId: user.id,
        email: user.email,
        companyId: user.activeCompanyId,
      };
      req.context = req.auth; // Fallback for legacy controllers

      return next();
      // console.log(req.auth);
    }

    /* ================= EMPLOYEE ================= */
    if (decoded.employeeId) {
      let companyId = decoded.companyId;
      let role = decoded.role || "member";

      if (!companyId) {
        const emp = await prisma.employee.findUnique({
          where: { id: decoded.employeeId },
          select: { companyId: true, role: true },
        });

        if (!emp) {
          return res.status(401).json({ success: false, message: "Employee not found" });
        }

        companyId = emp.companyId;
        role = emp.role;
      }

      req.auth = {
        tokenType: "employee",
        employeeId: decoded.employeeId,
        companyId,
        role,
      };
      req.context = req.auth; // Fallback for legacy controllers

      return next();
    }

    return res.status(403).json({ success: false, message: "Invalid token payload" });

  } catch (err) {
    logger.error("unifiedAuth ERROR:", err);
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
}
