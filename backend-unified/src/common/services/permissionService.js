

import prisma from "../../utils/prisma.js";

class PermissionService {
  constructor() {
    this.cache = new Map();
    this.cacheTTL = 5 * 60 * 1000; // 5 min
  }

  // -------------------------------
  // CACHE INVALIDATION FOR UPDATED PERMISSIONS
  // -------------------------------
  clearCache(employeeId = null, companyId = null) {
    if (!employeeId && !companyId) {
      // Clear all cache
      this.cache.clear();
      // console.log("🗑️ Cleared ALL permission cache");
      return;
    }

    // Clear specific employee/company cache entries
    for (const key of this.cache.keys()) {
      if (employeeId && key.includes(`:${employeeId}:`)) {
        this.cache.delete(key);
      } else if (companyId && key.includes(`:${companyId}:`)) {
        this.cache.delete(key);
      }
    }
    // console.log(`🗑️ Cleared permission cache for employee:${employeeId} company:${companyId}`);
  }


  // -------------------------------
  // CHECK SINGLE PERMISSION
  // -------------------------------
  async hasPermission(employeeId, companyId, resource, action) {
    const r = resource.toLowerCase();
    const a = action.toLowerCase();

    const cacheKey = `perm:${employeeId}:${companyId}:${r}:${a}`;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const value = await this._checkDB(employeeId, companyId, r, a);

    this.cache.set(cacheKey, {
      value,
      expiresAt: Date.now() + this.cacheTTL,
    });

    return value;
  }

  // -------------------------------
  // LOAD ALL PERMISSIONS FOR EMPLOYEE
  // RETURNS:  { invoice: ['view','send'], customer: ['view'], ... }
  // -------------------------------
  async getEmployeePermissions(employeeId, companyId) {
    try {
      // console.log("🔍 getEmployeePermissions called with:", { employeeId, companyId });

      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          // team membership - TeamMember.role is an enum, not a relation
          teamMembers: {
            where: { team: { companyId } },
            include: {
              team: {
                include: { permissions: true }
              }
            }
          },
          // Employee's direct role relation (if roleId is set)
          role: {
            include: { permissions: true }
          }
        }
      });

      // console.log("📋 Employee found:", employee ? "Yes" : "No");
      // console.log("👥 Team members:", employee?.teamMembers?.length || 0);
      // console.log("🔐 Direct role:", employee?.role?.name || "None");

      if (!employee) return {};

      const map = {};

      // 1) Permissions via employee's direct role (if exists)
      if (employee.role?.permissions) {
        // console.log("📌 Role permissions count:", employee.role.permissions.length);
        for (const p of employee.role.permissions) {
          if (!map[p.resource]) map[p.resource] = [];
          if (!map[p.resource].includes(p.action))
            map[p.resource].push(p.action);
        }
      }

      // 2) Permissions directly attached to team
      for (const tm of employee.teamMembers) {
        // console.log(`📌 Team "${tm.team?.name}" permissions count:`, tm.team?.permissions?.length || 0);
        if (tm.team?.permissions) {
          for (const p of tm.team.permissions) {
            if (!map[p.resource]) map[p.resource] = [];
            if (!map[p.resource].includes(p.action))
              map[p.resource].push(p.action);
          }
        }
      }

      // console.log("✅ Final permissions map:", JSON.stringify(map));
      return map;
    } catch (err) {
      console.error("❌ PermissionService.getEmployeePermissions ERROR:", err);
      return {};
    }
  }

  // -------------------------------
  // INTERNAL PERMISSION CHECK
  // -------------------------------
  async _checkDB(employeeId, companyId, resource, action) {
    try {
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          teamMembers: {
            where: { team: { companyId } },
            include: {
              team: { include: { permissions: true } }
            }
          },
          role: { include: { permissions: true } }
        }
      });

      if (!employee) return false;

      // 1) check employee's direct role permissions
      if (
        employee.role?.permissions?.some(
          (p) =>
            p.resource.toLowerCase() === resource &&
            p.action.toLowerCase() === action
        )
      )
        return true;

      // 2) check team permissions
      for (const tm of employee.teamMembers) {
        if (
          tm.team?.permissions?.some(
            (p) =>
              p.resource.toLowerCase() === resource &&
              p.action.toLowerCase() === action
          )
        )
          return true;
      }

      return false;
    } catch (err) {
      console.error("❌ permission DB error:", err);
      return false;
    }
  }

  // -------------------------------
  // CHECK IF EMPLOYEE HAS ANY PERMISSION ON A RESOURCE
  // Used for list access - if employee can create/edit/delete, they can view list
  // -------------------------------
  async hasAnyPermission(employeeId, companyId, resource) {
    const r = resource.toLowerCase();
    const cacheKey = `any:${employeeId}:${companyId}:${r}`;
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    try {
      const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: {
          teamMembers: {
            where: { team: { companyId } },
            include: {
              team: { include: { permissions: true } }
            }
          },
          role: { include: { permissions: true } }
        }
      });

      if (!employee) {
        this.cache.set(cacheKey, { value: false, expiresAt: Date.now() + this.cacheTTL });
        return false;
      }

      // Check employee's direct role permissions for this resource
      if (employee.role?.permissions?.some((p) => p.resource.toLowerCase() === r)) {
        this.cache.set(cacheKey, { value: true, expiresAt: Date.now() + this.cacheTTL });
        return true;
      }

      // Check team permissions for this resource (any action)
      for (const tm of employee.teamMembers) {
        if (tm.team?.permissions?.some((p) => p.resource.toLowerCase() === r)) {
          this.cache.set(cacheKey, { value: true, expiresAt: Date.now() + this.cacheTTL });
          return true;
        }
      }

      this.cache.set(cacheKey, { value: false, expiresAt: Date.now() + this.cacheTTL });
      return false;
    } catch (err) {
      console.error("❌ hasAnyPermission error:", err);
      return false;
    }
  }
}

export const permissionService = new PermissionService();

