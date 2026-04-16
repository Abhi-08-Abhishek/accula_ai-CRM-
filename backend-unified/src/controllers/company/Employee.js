import prisma from "../../utils/prisma.js";
import crypto from "crypto";
import { hashPassword } from "../../common/utils/hashUtils.js";
import { createLogger } from "../../common/middleware/logger.js";
import { permissionService } from "../../common/services/permissionService.js";

const logger = createLogger("employeeController");

const PERMISSION_MATRIX = {
  invoice: new Set(["view", "send", "download", "edit"]),
  customer: new Set(["view", "create", "edit"]),
  product: new Set(["view", "create", "edit"]),
  report: new Set(["view", "download", "send"]),
  transaction: new Set(["view", "create"]),
};

export const sanitizePermissions = (permissions) => {
  if (!permissions || !Array.isArray(permissions)) return [];

  const clean = [];
  const seen = new Set();

  for (const p of permissions) {
    if (!p || typeof p !== 'object') continue;

    const resource = p.resource?.toLowerCase()?.trim();
    const action = p.action?.toLowerCase()?.trim();
    if (!resource || !action) continue;
    if (!PERMISSION_MATRIX[resource]?.has(action)) continue;
    const composite = `${resource}:${action}`;
    if (seen.has(composite)) continue;
    seen.add(composite);
    clean.push({ resource, action, description: p.description ?? null });
  }
  return clean;
};

export async function hasPermission(employeeId, companyId, resource, action) {
  try {
    const tm = await prisma.teamMember.findFirst({
      where: { employeeId, team: { companyId } },
      include: { team: { include: { permissions: true } } }
    });
    if (!tm) return false;
    return tm.team.permissions.some(p => p.resource === resource && p.action === action);
  } catch (err) {
    logger.error("hasPermission error:", err);
    return false;
  }
}

export async function getUserPermissions(employeeId, companyId) {
  try {
    const tm = await prisma.teamMember.findFirst({
      where: { employeeId, team: { companyId } },
      include: { team: { include: { permissions: true } } }
    });
    if (!tm) return [];
    return tm.team.permissions.map(p => ({ resource: p.resource, action: p.action }));
  } catch (err) {
    logger.error("getUserPermissions error:", err);
    return [];
  }
}

export async function isTeamMember(employeeId, companyId) {
  try {
    const tm = await prisma.teamMember.findFirst({
      where: { employeeId, team: { companyId } }
    });
    return !!tm;
  } catch (err) {
    logger.error("isTeamMember error:", err);
    return false;
  }
}

export const teamInclude = {
  members: { include: { employee: true } },
  permissions: true
};

export const formatTeam = (t) => ({
  id: t.id,
  name: t.name,
  description: t.description,
  companyId: t.companyId,
  members: t.members.map(m => ({ id: m.id, employeeId: m.employeeId, role: m.role, employee: m.employee })),
  permissions: t.permissions
});

// Generate secure random password
function generateSecurePassword() {
  return crypto.randomBytes(16).toString('base64').slice(0, 20);
}

/* ---------------------------
   Employee CRUD
   --------------------------- */

export const createEmployee = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { employeeId, name, email, password } = req.body;

    if (!employeeId || !name || !email) {
      return res.status(400).json({ success: false, message: "Employee ID, name, and email are required." });
    }

    if (!password) {
      return res.status(400).json({ success: false, message: "Password is required." });
    }

    const existingByEmail = await prisma.employee.findFirst({ where: { email, companyId } });
    if (existingByEmail) return res.status(400).json({ success: false, message: "Employee email already exists in this company." });

    const existingByEmployeeId = await prisma.employee.findFirst({ where: { employeeId, companyId } });
    if (existingByEmployeeId) return res.status(400).json({ success: false, message: "Employee ID already exists in this company." });

    const hashedPassword = await hashPassword(password);

    const employee = await prisma.employee.create({
      data: { employeeId, name, email, password: hashedPassword, companyId }
    });

    delete employee.password;
    return res.status(201).json({ success: true, message: "Employee created successfully", data: employee });
  } catch (err) {
    logger.error("createEmployee error:", err);
    return res.status(500).json({ success: false, message: "Failed to create employee", data: null });
  }
};

export const getEmployees = async (req, res) => {
  try {
    const { companyId } = req.auth;

    const employees = await prisma.employee.findMany({
      where: { companyId },
      include: { teamMembers: { include: { team: true } } }
    });
    return res.json({ success: true, message: "Employees retrieved successfully", data: employees });
  } catch (err) {
    logger.error("getEmployees error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch employees", data: null });
  }
};

export const updateEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { companyId } = req.auth;
    const { name, email, password, phone, whatsappEnabled } = req.body;

    if (!employeeId) return res.status(400).json({ success: false, message: "Employee ID is required" });

    const existing = await prisma.employee.findFirst({ where: { id: employeeId, companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Employee not found or does not belong to your company" });

    const data = {};
    if (name) data.name = name;
    if (email) data.email = email;
    if (phone) data.phone = phone;
    if (password) data.password = await hashPassword(password);
    if (whatsappEnabled !== undefined) data.whatsappEnabled = whatsappEnabled;

    if (Object.keys(data).length === 0) return res.status(400).json({ success: false, message: "No valid fields provided to update" });

    const updated = await prisma.employee.update({ where: { id: employeeId }, data });
    delete updated.password;
    return res.status(200).json({ success: true, message: "Employee updated successfully", data: updated });
  } catch (err) {
    logger.error("updateEmployee error:", err);
    return res.status(500).json({ success: false, message: "Internal server error", data: null });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { companyId } = req.auth;
    const existing = await prisma.employee.findFirst({ where: { id: employeeId, companyId } });
    if (!existing) return res.status(404).json({ success: false, message: "Employee not found or does not belong to your company" });

    await prisma.employee.delete({ where: { id: employeeId } });
    return res.json({ success: true, message: "Employee deleted.", data: null });
  } catch (err) {
    logger.error("deleteEmployee error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete employee", data: null });
  }
};

/* ---------------------------
   Team CRUD & membership
   --------------------------- */

export const createTeam = async (req, res) => {
  try {
    if (req.auth.tokenType !== "user") {
      return res.status(403).json({ success: false, message: "Only users can access this." });
    }

    const { userId, companyId } = req.auth;
    if (!companyId) return res.status(401).json({ success: false, message: "Missing companyId" });

    const { name, description, members, permissions } = req.body;
    if (!name?.trim()) return res.status(400).json({ success: false, message: "Team name is required" });

    const exists = await prisma.team.findFirst({ where: { name: name.trim(), companyId } });
    if (exists) return res.status(400).json({ success: false, message: "Team with this name already exists" });

    const validPerms = sanitizePermissions(permissions);
    const memberData = Array.isArray(members) ? members : [];

    const created = await prisma.team.create({
      data: {
        name: name.trim(),
        description: description || null,
        company: { connect: { id: companyId } },
        creator: { connect: { id: userId } },
        members: {
          create: memberData.map((m) => ({
            employeeId: m.employeeId,
            role: m.role,
          })),
        },
        permissions: { create: validPerms },
      },
      include: teamInclude,
    });

    return res.status(201).json({ success: true, message: "Team created successfully", data: formatTeam(created) });
  } catch (err) {
    logger.error("createTeam error:", err);
    return res.status(500).json({ success: false, message: "Failed to create team", data: null });
  }
};

export const getTeams = async (req, res) => {
  try {
    if (req.auth.tokenType !== "user") {
      return res.status(403).json({ success: false, message: "Only users can access this." });
    }
    const { companyId } = req.auth;

    const teams = await prisma.team.findMany({ where: { companyId }, include: teamInclude });
    return res.json({ success: true, message: "Teams retrieved successfully", data: teams.map(formatTeam) });
  } catch (err) {
    logger.error("getTeams error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch teams", data: null });
  }
};

export const updateTeam = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;
    const { name, description } = req.body;
    const team = await prisma.team.findFirst({ where: { id, companyId } });
    if (!team) return res.status(404).json({ success: false, message: "Team not found", data: null });

    const updatedTeam = await prisma.team.update({
      where: { id: team.id },
      data: {
        name: name ? name.trim() : team.name,
        description: description !== undefined ? description : team.description
      },
      include: teamInclude
    });

    return res.json({ success: true, message: "Team updated successfully", data: formatTeam(updatedTeam) });
  } catch (err) {
    logger.error("updateTeam error:", err);
    return res.status(500).json({ success: false, message: "Failed to update team", data: null });
  }
};

export const deleteTeam = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;
    const team = await prisma.team.findFirst({ where: { id, companyId } });
    if (!team) return res.status(404).json({ success: false, message: "Team not found", data: null });

    await prisma.team.delete({ where: { id: team.id } });
    return res.json({ success: true, message: "Team deleted successfully", data: null });
  } catch (err) {
    logger.error("deleteTeam error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete team", data: null });
  }
};

export const addEmployeeToTeam = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { teamId, employeeId, role } = req.body;

    if (!teamId || !employeeId) {
      return res.status(400).json({ success: false, message: "teamId and employeeId are required" });
    }

    const team = await prisma.team.findFirst({ where: { id: teamId, companyId } });
    if (!team) return res.status(404).json({ success: false, message: "Team not found or does not belong to your company" });

    const employee = await prisma.employee.findFirst({ where: { id: employeeId, companyId } });
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found or does not belong to your company" });

    const exists = await prisma.teamMember.findFirst({ where: { teamId, employeeId } });
    if (exists) return res.status(400).json({ success: false, message: "Employee already in team", data: null });

    if (!role) {
      return res.status(400).json({ success: false, message: "Role is required" });
    }

    const added = await prisma.teamMember.create({ data: { teamId, employeeId, role } });
    return res.status(201).json({ success: true, message: "Employee added to team successfully", data: added });
  } catch (err) {
    logger.error("addEmployeeToTeam error:", err);
    return res.status(500).json({ success: false, message: "Failed to add employee to team", data: null });
  }
};

export const removeEmployeeFromTeam = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { teamId, employeeId } = req.body;

    const team = await prisma.team.findFirst({ where: { id: teamId, companyId } });
    if (!team) return res.status(404).json({ success: false, message: "Team not found or does not belong to your company" });

    const employee = await prisma.employee.findFirst({ where: { id: employeeId, companyId } });
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found or does not belong to your company", data: null });

    await prisma.teamMember.deleteMany({ where: { teamId, employeeId } });
    return res.json({ success: true, message: "Employee removed from team successfully", data: null });
  } catch (err) {
    logger.error("removeEmployeeFromTeam error:", err);
    return res.status(500).json({ success: false, message: "Failed to remove employee from team", data: null });
  }
};

export const updateTeamPermissions = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;
    const { permissions } = req.body;

    const team = await prisma.team.findFirst({ where: { id, companyId } });
    if (!team) return res.status(404).json({ success: false, message: "Team not found or does not belong to your company", data: null });

    const validPerms = sanitizePermissions(permissions);

    await prisma.teamPermission.deleteMany({ where: { teamId: id } });

    if (validPerms.length) {
      await prisma.teamPermission.createMany({ data: validPerms.map(p => ({ ...p, teamId: id })) });
    }

    permissionService.clearCache(null, companyId);

    return res.json({ success: true, message: "Team permissions updated successfully", data: null });
  } catch (err) {
    logger.error("updateTeamPermissions error:", err);
    return res.status(500).json({ success: false, message: "Failed to update team permissions", data: null });
  }
};

export const getTeamMembers = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { teamId } = req.params;

    const team = await prisma.team.findFirst({ where: { id: teamId, companyId }, include: teamInclude });
    if (!team) return res.status(404).json({ success: false, message: "Team not found", data: null });

    return res.json({
      success: true,
      message: "Team members retrieved successfully",
      data: {
        team: { id: team.id, name: team.name, permissions: team.permissions },
        members: team.members.map(m => ({ id: m.id, role: m.role, employee: m.employee }))
      }
    });
  } catch (err) {
    logger.error("getTeamMembers error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch team members", data: null });
  }
};
