import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("whatsapp-identity");

export class WhatsAppIdentityService {
    /**
     * Resolve identity details for a given phone number
     * @param {string} phone - Incoming phone number (e.g. 919876543210)
     * @returns {Promise<Object|null>} - Resolved identity or null
     */
    async resolveIdentity(phone) {
        if (!phone) return null;

        // Clean phone number (Ensure it doesn't have '+' or spaces)
        const cleanedPhone = phone.replace(/\D/g, "");

        // Potential Indian number (10 digits) -> E.164 (without +)
        const possibleNumber = cleanedPhone.length === 10 ? `91${cleanedPhone}` : cleanedPhone;

        logger.info(`🔍 Identifying user for phone: ${possibleNumber}`);

        const results = [];

        // 1. Check Employees/Admins
        const suffix = cleanedPhone.length >= 10 ? cleanedPhone.slice(-10) : cleanedPhone;
        logger.info(`🔍 Suffix search: *${suffix}`);

        const employees = await prisma.employee.findMany({
            where: {
                OR: [
                    { phone: { contains: suffix } },
                    { phone: { contains: cleanedPhone } }
                ]
            },
            include: { company: true }
        });

        employees.forEach(e => results.push({
            entityType: 'employee',
            entityId: e.id,
            companyId: e.companyId,
            companyName: e.company.name,
            name: e.name,
            role: e.roleId || 'staff',
            whatsappEnabled: e.whatsappEnabled
        }));


        // 1.5. Check Company Admins (Users)
        const admins = await prisma.user.findMany({
            where: {
                OR: [
                    { phone: { contains: suffix } },
                    { phone: { contains: cleanedPhone } }
                ]
            },
            include: {
                activeCompany: true,
                companies: {
                    include: { company: true }
                }
            }
        });

        admins.forEach(a => {
            // Track companies we've already added to avoid duplicates
            const addedCompanyIds = new Set();

            // 1. Add active company context (high priority)
            if (a.activeCompanyId) {
                results.push({
                    entityType: 'admin',
                    entityId: a.id,
                    companyId: a.activeCompanyId,
                    companyName: a.activeCompany?.name || 'Unknown Company',
                    name: a.name,
                    role: 'admin',
                    whatsappEnabled: true // Admins always enabled by default
                });
                addedCompanyIds.add(a.activeCompanyId);
            }

            // 2. Add other companies they belong to (via CompanyUser)
            a.companies.forEach(cu => {
                if (!addedCompanyIds.has(cu.companyId)) {
                    results.push({
                        entityType: 'admin',
                        entityId: a.id,
                        companyId: cu.companyId,
                        companyName: cu.company.name,
                        name: a.name,
                        role: 'admin',
                        whatsappEnabled: true
                    });
                    addedCompanyIds.add(cu.companyId);
                }
            });
        });

        // 2. Check Vendors
        const vendors = await prisma.vendor.findMany({
            where: {
                OR: [
                    { phone: { contains: suffix } },
                    { phone: { contains: cleanedPhone } },
                    { alternatePhone: { contains: suffix } },
                    { alternatePhone: { contains: cleanedPhone } }
                ]
            },
            include: { company: true }
        });

        vendors.forEach(v => results.push({
            entityType: 'vendor',
            entityId: v.id,
            companyId: v.companyId,
            companyName: v.company.name,
            name: v.name,
            role: 'vendor',
            whatsappEnabled: v.whatsappEnabled
        }));

        // 3. Check Customers
        const customers = await prisma.customer.findMany({
            where: {
                OR: [
                    { phone: { contains: suffix } },
                    { phone: { contains: cleanedPhone } }
                ]
            },
            include: { company: true }
        });

        customers.forEach(c => results.push({
            entityType: 'customer',
            entityId: c.id,
            companyId: c.companyId,
            companyName: c.company.name,
            name: c.name,
            role: 'customer',
            whatsappEnabled: c.whatsappEnabled
        }));

        if (results.length === 0) {
            const customerCount = await prisma.customer.count();
            const employeeCount = await prisma.employee.count();
            const vendorCount = await prisma.vendor.count();
            logger.warn(`⚠️ No identity found for ${possibleNumber}. (Checked ${customerCount} customers, ${employeeCount} employees, ${vendorCount} vendors)`);
            return null;
        }

        // Return all results (Controller will handle selection/ambiguity)
        return results;
    }

    /**
     * Get the most likely identity or the active context
     * @param {string} phone - User phone
     * @param {string} overrideCompanyId - Force switch to this company (e.g. from socket)
     */
    async getActiveContext(phone, overrideCompanyId = null) {
        const identities = await this.resolveIdentity(phone);
        if (!identities || identities.length === 0) return null;

        const cleanedPhone = phone.replace(/\D/g, "");

        // 1. Check DB for persisted context preference (Phase 6 - Context Switching)
        const persisted = await prisma.whatsAppContext.findUnique({
            where: { phone: cleanedPhone }
        });

        if (persisted) {
            const match = identities.find(i => i.companyId === persisted.companyId);
            if (match) {
                logger.info(`🎯 Using persisted context for ${cleanedPhone}: ${match.companyName}`);
                return match;
            }
        }

        // 2. If no persisted preference, use the override (e.g. from the specific WhatsApp session/socket)
        if (overrideCompanyId) {
            const match = identities.find(i => i.companyId === overrideCompanyId);
            if (match) return match;
        }

        // 3. Fallback: Default to first identity
        const active = identities[0];

        // ALWAYS attach allIdentities if there are multiples, regardless of persisted context
        // This allows the chatbot to show "switch to" tips even if one is active.
        if (identities.length > 1) {
            active.isAmbiguous = !persisted; // isAmbiguous means "we had to guess"
            active.allIdentities = identities;
        }

        return active;
    }

    /**
     * Persist a specific company context for a phone number
     */
    async switchContext(phone, companyId) {
        const cleaned = phone.replace(/\D/g, "");
        logger.info(`🔄 Switching context for ${cleaned} to company ${companyId}`);

        return await prisma.whatsAppContext.upsert({
            where: { phone: cleaned },
            update: { companyId },
            create: { phone: cleaned, companyId }
        });
    }
}

export const whatsAppIdentityService = new WhatsAppIdentityService();
export default whatsAppIdentityService;
