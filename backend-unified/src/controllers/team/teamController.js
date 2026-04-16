// src/controllers/teamController.js
import prisma from "../../utils/prisma.js";
import { comparePassword } from "../../common/utils/hashUtils.js";
import { generateEmployeeToken } from "../../common/utils/jwtUtils.js";
import { createLogger } from "../../common/middleware/logger.js";
import { permissionService } from "../../common/services/permissionService.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";

const logger = createLogger("teamController");

/**
 * Login employee - supports login by email OR employeeId
 */
export async function loginEmployee(req, res) {
  try {
    const { employeeId, email, password } = req.body;

    if (!password) {
      return res.status(400).json({ success: false, message: "Password is required" });
    }

    if (!employeeId && !email) {
      return res.status(400).json({ success: false, message: "Employee ID or Email is required" });
    }

    let employee;

    if (email) {
      employee = await prisma.employee.findFirst({
        where: { email: email.toLowerCase().trim() },
        include: {
          teamMembers: {
            include: {
              team: { include: { permissions: true } }
            }
          },
          company: { select: { id: true, name: true, displayName: true, logoUrl: true } },
          role: { include: { permissions: true } }
        },
      });
    } else {
      employee = await prisma.employee.findFirst({
        where: { employeeId },
        include: {
          teamMembers: {
            include: {
              team: { include: { permissions: true } }
            }
          },
          company: { select: { id: true, name: true, displayName: true, logoUrl: true } },
          role: { include: { permissions: true } }
        },
      });
    }

    if (!employee) return res.status(404).json({ success: false, message: "Employee not found" });

    const isMatch = await comparePassword(password, employee.password);
    if (!isMatch) return res.status(401).json({ success: false, message: "Invalid credentials" });

    const role = employee.teamMembers?.[0]?.role;

    const { accessToken, refreshToken } = generateEmployeeToken({
      employeeId: employee.id,
      companyId: employee.companyId,
      role,
    });

    await prisma.employeeSession.create({
      data: { employeeId: employee.id, companyId: employee.companyId, token: refreshToken },
    });

    if (employee.company?.logoUrl) {
      employee.company.logoUrl = await getPresignedUrl(employee.company.logoUrl);
    }

    if (employee.profileImageUrl) {
      employee.profileImageUrl = await getPresignedUrl(employee.profileImageUrl);
    }

    const safeEmployee = { ...employee };
    delete safeEmployee.password;

    return res.json({
      success: true,
      message: "Login successful",
      data: { employee: safeEmployee, role, accessToken, refreshToken },
    });
  } catch (err) {
    logger.error("loginEmployee error:", err);
    return res.status(500).json({ success: false, message: "Login failed" });
  }
}

/**
 * Get employee profile
 */
export async function getEmployeeProfile(req, res) {
  try {
    if (req.auth?.tokenType !== "employee") {
      return res.status(403).json({ success: false, message: "Only employees can access this." });
    }

    const { employeeId, companyId } = req.auth;

    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId },
      include: {
        teamMembers: { include: { team: { include: { permissions: true } } } },
        company: { select: { id: true, name: true, displayName: true, logoUrl: true } }
      },
    });

    if (!employee) return res.status(404).json({ success: false, message: "Employee not found", data: null });

    const teamMember = employee.teamMembers[0];
    const teamInfo = teamMember
      ? {
        id: teamMember.team.id,
        name: teamMember.team.name,
        permissions: teamMember.team.permissions,
      }
      : null;

    if (employee.company?.logoUrl) {
      employee.company.logoUrl = await getPresignedUrl(employee.company.logoUrl);
    }

    if (employee.profileImageUrl) {
      employee.profileImageUrl = await getPresignedUrl(employee.profileImageUrl);
    }

    const safeEmployee = { ...employee };
    delete safeEmployee.password;

    return res.json({
      success: true,
      message: "Profile retrieved",
      data: {
        id: safeEmployee.id,
        employeeId: safeEmployee.employeeId,
        name: safeEmployee.name,
        email: safeEmployee.email,
        companyId: safeEmployee.companyId,
        company: safeEmployee.company,
        team: teamInfo,
      },
    });
  } catch (err) {
    logger.error("getEmployeeProfile error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch profile", data: null });
  }
}

/**
 * Get employee access permissions
 */
export async function getEmployeeAccess(req, res) {
  try {
    if (req.auth?.tokenType !== "employee") {
      return res.status(403).json({ success: false, message: "Only employees can access this." });
    }

    const { employeeId, companyId } = req.auth;
    const perms = await permissionService.getEmployeePermissions(employeeId, companyId);

    return res.json({
      message: "Access data fetched successfully",
      success: true,
      permissions: perms
    });
  } catch (err) {
    logger.error("getEmployeeAccess error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch access" });
  }
}

/**
 * Refresh employee token
 */
export async function refreshEmployeeToken(req, res) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: "Missing refresh token" });

    const stored = await prisma.employeeSession.findUnique({ where: { token: refreshToken } });
    if (!stored) return res.status(401).json({ success: false, message: "Invalid refresh token" });

    const employee = await prisma.employee.findUnique({
      where: { id: stored.employeeId },
      include: { teamMembers: true }
    });

    const role = employee.teamMembers?.[0]?.role;

    const newTokens = generateEmployeeToken({
      employeeId: employee.id,
      companyId: stored.companyId,
      role,
    });

    await prisma.employeeSession.update({
      where: { token: refreshToken },
      data: { token: newTokens.refreshToken }
    });

    return res.json({ success: true, message: "Token refreshed successfully", data: newTokens });
  } catch (err) {
    logger.error("refreshEmployeeToken error:", err);
    return res.status(500).json({ success: false, message: "Failed to refresh token" });
  }
}

/**
 * Logout employee
 */
export async function logoutEmployee(req, res) {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await prisma.employeeSession.deleteMany({ where: { token: refreshToken } });
    }
    return res.json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    logger.error("logoutEmployee error:", err);
    return res.status(500).json({ success: false, message: "Failed to logout" });
  }
}
